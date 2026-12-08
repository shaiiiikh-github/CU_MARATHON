import os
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


def is_boilerplate(line):
    """Returns True if the line is an import, declaration header, brace, or comment."""
    stripped = line.strip()
    if not stripped or stripped in EXACT_SKIP_LINES:
        return True
    return stripped.startswith(SKIP_PREFIXES)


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
    Scans code line-by-line using the 3-class model plus fake-guard cascade.
    Returns JSON-ready list for the Next.js frontend.
    """
    lines = code.split("\n")
    results = []

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        if is_boilerplate(line):
            results.append({
                "line_number": i + 1,
                "code": stripped,
                "label": 1,
                "label_name": LABEL_NAMES[1],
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

        promoted_by_guard = False
        if label == 0 and any(guard in window_text for guard in FAKE_GUARDS):
            label = 2
            promoted_by_guard = True

        label_name = LABEL_NAMES.get(label, "SAFE")
        confidence = (
            max(prob_vuln, prob_hallucinated)
            if promoted_by_guard
            else float(probs[label]) if label < len(probs) else prob_safe
        )

        results.append({
            "line_number": i + 1,
            "code": stripped,
            "label": label,
            "label_name": label_name,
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
