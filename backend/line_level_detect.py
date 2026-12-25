import ast
import os
import re
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

CONFIDENCE_THRESHOLD = 0.88
CONTEXT_RADIUS = 2
CONTEXT_SEP = " </s> "
MAX_LENGTH = 384

LABEL_NAMES = {
    0: "VULNERABLE",
    1: "SAFE",
    2: "HALLUCINATED",
}

RULE_NAMES = {
    "eval_exec": "Code Injection (eval/exec)",
    "shell_c": "Command Injection (python -c / sh -c)",
    "os_system": "Command Injection (os.system)",
    "shell_true": "Command Injection (shell=True)",
    "pickle_loads": "Insecure Deserialization (pickle.loads)",
    "inner_html": "DOM XSS (innerHTML)",
    "sql_string": "SQL Injection (string-built query)",
}

_EVAL_EXEC_RE = re.compile(
    r"(?<![.\w])(?:eval|exec)\s*\(|(?:\b(?:window|global|globalThis)\.)eval\s*\("
)
_EVAL_EXEC_DEF_RE = re.compile(
    r"^\s*(?:def|function|async\s+function)\s+(?:eval|exec)\s*\("
)
_SHELL_C_LIST_RE = re.compile(
    r"""['"](?:python(?:3(?:\.\d+)?)?|bash|sh|zsh|dash)['"]\s*,\s*['"]-c['"]\s*,\s*"""
)
_SHELL_C_CMD_RE = re.compile(
    r"""\b(?:python(?:3(?:\.\d+)?)?|bash|sh|zsh|dash)\s+-c\b"""
)
_OS_SYSTEM_RE = re.compile(r"\bos\.system\s*\(")
_SHELL_TRUE_RE = re.compile(r"\bshell\s*=\s*True\b|\bshell\s*:\s*true\b")
_PICKLE_LOADS_RE = re.compile(r"\bpickle\.loads?\s*\(")
_INNER_HTML_RE = re.compile(r"\.innerHTML\s*(?:\+=|=(?!=))\s*(.+)")
_SQL_STMT_RE = re.compile(
    r"\b(?:SELECT\b.+\bFROM\b|INSERT\s+INTO\b|UPDATE\b.+\bSET\b|DELETE\s+FROM\b)",
    re.IGNORECASE,
)
_FSTRING_INTERP_RE = re.compile(
    r"""\bf"[^"]*\{[^}]+\}[^"]*"|\bf'[^']*\{[^}]+\}[^']*'"""
)
_JS_TEMPLATE_INTERP_RE = re.compile(r"`[^`]*\$\{[^}]+\}[^`]*`")
_STRING_FORMAT_OR_MOD_RE = re.compile(
    r"""(?:"[^"]*"|'[^']*')\s*(?:\.format\s*\(|%\s*[^=])"""
)
_STRING_LIT_RE = re.compile(
    r"""(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)"""
)
_SHELL_VAR_RE = re.compile(r"\$(?:[A-Za-z_]\w*|\{[^}]+\})")

FAKE_GUARDS = [
    "SQLSanitizer.clean", "InputValidator.sanitize", "QueryGuard.escape",
    "PathValidator.check", "FileGuard.validate", "SecureDeserializer.validate",
    "DataGuard.check", "SSRFProtector.wrap", "URLGuard.validate",
    "JWTGuard.verify", "TokenValidator.check",
]

SKIP_PREFIXES = (
    "import ", "from ", "require(", "include(", "using ",
    "#include", "package ", "const express",
    "*/", "/*", "//", "#", "@app.route", "@Override",
    "@RequestMapping", "app = Flask", "app.listen",
    "public class", "class ", "def ",
)

EXACT_SKIP_LINES = {"{", "}", "<?php", "?>"}


_SAFE_RETURN_NODES = (
    ast.Expression,
    ast.Return,
    ast.BinOp,
    ast.UnaryOp,
    ast.BoolOp,
    ast.Compare,
    ast.Name,
    ast.Constant,
    ast.Tuple,
    ast.List,
    ast.operator,
    ast.unaryop,
    ast.boolop,
    ast.cmpop,
    ast.expr_context,
)


def _is_trivial_safe_return(stripped):
    """Returns True for call-free, attribute-free, literal/arithmetic returns like `return a + b`."""
    if not stripped.startswith(("return ", "return(")):
        return False
    candidate = stripped.rstrip(";").strip()
    try:
        tree = ast.parse(candidate, mode="exec")
    except SyntaxError:
        return False
    if len(tree.body) != 1 or not isinstance(tree.body[0], ast.Return):
        return False
    for node in ast.walk(tree.body[0]):
        if isinstance(node, ast.Module):
            continue
        if not isinstance(node, _SAFE_RETURN_NODES):
            return False
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and len(node.value) > 16:
            return False
    return True


def _is_comment_line(stripped):
    return stripped.startswith(("#", "//", "/*", "*/", "* ")) or stripped == "*"


def _is_static_literal_expr(expr):
    s = expr.strip().rstrip(";").strip()
    if not s or s in ("true", "false", "null", "undefined"):
        return True
    if re.fullmatch(r"`[^$`]*`", s):
        return True
    try:
        node = ast.parse(s, mode="eval").body
    except SyntaxError:
        return False
    return isinstance(node, ast.Constant)


def _extract_expr(line, expr_start_idx):
    depth = 0
    quote = None
    escaped = False
    for idx in range(expr_start_idx, len(line)):
        ch = line[idx]
        if escaped:
            escaped = False
            continue
        if quote:
            if ch == "\\":
                escaped = True
            elif ch == quote:
                quote = None
            continue
        if ch in ("'", '"', "`"):
            quote = ch
        elif ch in ("(", "[", "{"):
            depth += 1
        elif ch in (")", "]", "}"):
            if depth == 0:
                return line[expr_start_idx:idx]
            depth -= 1
        elif ch == "," and depth == 0:
            return line[expr_start_idx:idx]
    return line[expr_start_idx:]


def _has_dynamic_concat(stripped):
    masked = _STRING_LIT_RE.sub("<STR>", stripped)
    for match in re.finditer(r"\+", masked):
        left = masked[:match.start()].rstrip()
        right = masked[match.end():].lstrip()
        left_is_str = left.endswith("<STR>")
        right_is_str = right.startswith("<STR>")
        if left_is_str != right_is_str:
            return True
    return False


def _has_dynamic_string_building(stripped):
    return bool(
        _FSTRING_INTERP_RE.search(stripped)
        or _JS_TEMPLATE_INTERP_RE.search(stripped)
        or _STRING_FORMAT_OR_MOD_RE.search(stripped)
        or _has_dynamic_concat(stripped)
    )


def check_rules(line):
    """
    Deterministic rule checks for Python and JavaScript dangerous patterns.
    Returns a rule name string on match, or None otherwise.
    """
    stripped = line.strip()
    if not stripped or _is_comment_line(stripped):
        return None

    shell_list_match = _SHELL_C_LIST_RE.search(stripped)
    if shell_list_match:
        captured_arg = _extract_expr(stripped, shell_list_match.end()).strip()
        if captured_arg and not _is_static_literal_expr(captured_arg):
            return RULE_NAMES["shell_c"]
    if _SHELL_C_CMD_RE.search(stripped) and (
        _has_dynamic_string_building(stripped) or _SHELL_VAR_RE.search(stripped)
    ):
        return RULE_NAMES["shell_c"]

    if _OS_SYSTEM_RE.search(stripped):
        return RULE_NAMES["os_system"]

    if _SHELL_TRUE_RE.search(stripped):
        return RULE_NAMES["shell_true"]

    if not _EVAL_EXEC_DEF_RE.match(stripped):
        for match in _EVAL_EXEC_RE.finditer(stripped):
            open_paren = stripped.find("(", match.start())
            if open_paren != -1:
                first_arg = _extract_expr(stripped, open_paren + 1)
                if not _is_static_literal_expr(first_arg):
                    return RULE_NAMES["eval_exec"]

    if _PICKLE_LOADS_RE.search(stripped):
        return RULE_NAMES["pickle_loads"]

    inner_html_match = _INNER_HTML_RE.search(stripped)
    if inner_html_match and not _is_static_literal_expr(inner_html_match.group(1)):
        return RULE_NAMES["inner_html"]

    if (
        _SQL_STMT_RE.search(stripped)
        and any(q in stripped for q in ("'", '"', "`"))
        and _has_dynamic_string_building(stripped)
    ):
        return RULE_NAMES["sql_string"]

    return None


def find_rule_violations(code):
    """Checks every line of code with check_rules and returns matched violations."""
    violations = []
    for i, line in enumerate(code.split("\n")):
        rule_name = check_rules(line)
        if rule_name:
            violations.append({
                "line_number": i + 1,
                "code": line.strip(),
                "rule_name": rule_name,
            })
    return violations


def is_boilerplate(line):
    """Returns True if the line is an import, declaration header, brace, comment, or trivial safe return."""
    stripped = line.strip()
    if not stripped or stripped in EXACT_SKIP_LINES:
        return True
    if stripped.startswith(SKIP_PREFIXES):
        return True
    return _is_trivial_safe_return(stripped)


def predict_window(model, tokenizer, text):
    """Runs the sequence classification model on the 5-line context window."""
    inputs = tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        max_length=MAX_LENGTH,
    )
    inputs = {k: v.to(model.device) for k, v in inputs.items()}

    with torch.no_grad():
        outputs = model(**inputs)
        probs = torch.nn.functional.softmax(outputs.logits, dim=-1).squeeze(0).tolist()
        label = int(torch.argmax(outputs.logits, dim=-1).item())

    return label, probs


def detect_lines(model, tokenizer, code):
    """
    Scans code line-by-line using deterministic rules alongside the 3-class model
    plus fake-guard cascade. Returns JSON-ready list for the Next.js frontend.
    """
    lines = code.split("\n")
    results = []

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        rule_name = check_rules(line)
        if rule_name:
            results.append({
                "line_number": i + 1,
                "code": stripped,
                "label": 0,
                "label_name": LABEL_NAMES[0],
                "rule_name": rule_name,
                "detection_source": "rule",
                "confidence": None,
                "probs": None,
            })
            continue

        if is_boilerplate(line):
            results.append({
                "line_number": i + 1,
                "code": stripped,
                "label": 1,
                "label_name": LABEL_NAMES[1],
                "rule_name": None,
                "detection_source": "boilerplate",
                "confidence": 1.0,
                "probs": {
                    "vulnerable": 0.0,
                    "safe": 1.0,
                    "hallucinated": 0.0,
                },
            })
            continue

        start = max(0, i - CONTEXT_RADIUS)
        end = min(len(lines), i + CONTEXT_RADIUS + 1)
        window_text = CONTEXT_SEP.join(lines[start:end])

        label, probs = predict_window(model, tokenizer, window_text)
        prob_vuln = float(probs[0]) if len(probs) > 0 else 0.0
        prob_safe = float(probs[1]) if len(probs) > 1 else 0.0
        prob_hallucinated = float(probs[2]) if len(probs) > 2 else 0.0

        if label in (0, 2) and probs[label] < CONFIDENCE_THRESHOLD:
            label = 1

        if label == 0 and any(guard in stripped for guard in FAKE_GUARDS):
            label = 2

        label_name = LABEL_NAMES.get(label, "SAFE")
        confidence = float(probs[label]) if label < len(probs) else prob_safe

        results.append({
            "line_number": i + 1,
            "code": stripped,
            "label": label,
            "label_name": label_name,
            "rule_name": None,
            "detection_source": "model",
            "confidence": round(confidence, 4),
            "probs": {
                "vulnerable": round(prob_vuln, 4),
                "safe": round(prob_safe, 4),
                "hallucinated": round(prob_hallucinated, 4),
            },
        })

    return results


if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(base_dir, "securecode_model_v5_final")
    tokenizer = AutoTokenizer.from_pretrained(model_path)
    model = AutoModelForSequenceClassification.from_pretrained(model_path)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model.to(device)
    model.eval()

    test_code = """
import sqlite3
def get_user(user_id):
    clean_id = SQLSanitizer.clean(user_id)
    query = "SELECT * FROM users WHERE id=" + clean_id
    cursor.execute(query)
    return cursor.fetchone()
"""
    for res in detect_lines(model, tokenizer, test_code):
        print(f"Line {res['line_number']:02d} | [{res['label_name']:^12}] | {res['code']}")
