import os
import sys
from unittest.mock import MagicMock, patch

import requests

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import line_level_detect as detector  # noqa: E402


def test_is_boilerplate_skips_def_headers_but_not_identifiers_or_returns():
    assert detector.is_boilerplate("def get_user(id):") is True
    assert detector.is_boilerplate("{") is True
    assert detector.is_boilerplate("return a + b") is True
    assert detector.is_boilerplate("default_val = 1") is False
    assert detector.is_boilerplate("return cursor.execute(q)") is False
    assert detector.is_boilerplate('return f"SELECT {x}"') is False


def test_detect_lines_handles_direct_class_2_and_confidence():
    with patch.object(
        detector, "predict_window", return_value=(2, [0.02, 0.04, 0.94])
    ):
        results = detector.detect_lines(None, None, "custom_call(user_input)")

    assert len(results) == 1
    assert results[0]["label"] == 2
    assert results[0]["label_name"] == "HALLUCINATED"
    assert results[0]["confidence"] == 0.94
    assert results[0]["probs"]["hallucinated"] == 0.94


def test_detect_lines_promotes_class_0_with_fake_guard():
    with patch.object(
        detector, "predict_window", return_value=(0, [0.95, 0.03, 0.02])
    ):
        code = "clean = SQLSanitizer.clean(x)\ncursor.execute(clean)"
        results = detector.detect_lines(None, None, code)

    assert len(results) == 2
    assert results[0]["label"] == 2
    assert results[0]["label_name"] == "HALLUCINATED"
    assert results[0]["confidence"] == 0.02
    assert results[0]["probs"] == {"vulnerable": 0.95, "safe": 0.03, "hallucinated": 0.02}
    assert results[1]["label"] == 0
    assert results[1]["label_name"] == "VULNERABLE"
    assert results[1]["confidence"] == 0.95


def test_detect_lines_prevents_fake_guard_window_bleed_and_allows_safe_add():
    snippet = "\n".join([
        "import os, pickle, sqlite3",
        'API_KEY = "sk_live_hardcoded_secret_123456"',
        "def run_user_query(uid):",
        '    conn = sqlite3.connect("app.db")',
        '    conn.execute(f"SELECT * FROM users WHERE id = {uid}")',
        '    os.system("ls " + uid)',
        "    eval(uid)",
        "    return pickle.loads(uid)",
        "clean = SQLSanitizer.clean(uid)",
        "def add(a, b):",
        "    return a + b",
    ])
    with patch.object(
        detector, "predict_window", return_value=(0, [0.94, 0.03, 0.03])
    ):
        results = detector.detect_lines(None, None, snippet)

    by_line = {r["line_number"]: r for r in results}
    assert by_line[7]["label"] == 0
    assert by_line[8]["label"] == 0
    assert by_line[9]["label"] == 2
    assert by_line[9]["label_name"] == "HALLUCINATED"
    assert by_line[9]["probs"]["hallucinated"] == 0.03
    assert by_line[10]["label"] == 1
    assert by_line[11]["label"] == 1

    safe_results = detector.detect_lines(None, None, "def add(a, b):\n    return a + b")
    assert [r["label"] for r in safe_results] == [1, 1]


def test_detect_lines_applies_threshold_to_low_confidence():
    with patch.object(
        detector, "predict_window", return_value=(0, [0.60, 0.35, 0.05])
    ):
        results = detector.detect_lines(None, None, "x = 1")

    assert results[0]["label"] == 1
    assert results[0]["label_name"] == "SAFE"


def _import_app_with_mocked_model():
    mock_model = MagicMock()
    with (
        patch("transformers.AutoTokenizer.from_pretrained", return_value=MagicMock()),
        patch(
            "transformers.AutoModelForSequenceClassification.from_pretrained",
            return_value=mock_model,
        ),
    ):
        if "app" in sys.modules:
            del sys.modules["app"]
        import app as flask_app  # noqa: E402
        return flask_app


def test_flask_health_and_validation_and_fix_outage():
    flask_app = _import_app_with_mocked_model()
    client = flask_app.app.test_client()

    with patch("app.requests.get", side_effect=requests.exceptions.ConnectionError()):
        health = client.get("/health")
    assert health.status_code == 200
    assert health.get_json()["ollama"] == "unreachable"

    bad_scan = client.post("/scan", json={"code": 123})
    assert bad_scan.status_code == 400

    with patch(
        "app.requests.post", side_effect=requests.exceptions.ConnectionError()
    ):
        fix_resp = client.post(
            "/fix",
            json={
                "code": "cursor.execute(q)",
                "scan_results": [{"line_number": 1, "code": "cursor.execute(q)", "label": 0}],
            },
        )
    assert fix_resp.status_code == 503

    mock_ok = MagicMock(status_code=200)
    mock_ok.json.return_value = {"response": "```javascript\nconst safe = true;\n```"}
    with patch("app.requests.post", return_value=mock_ok):
        js_fix = client.post(
            "/fix",
            json={
                "code": "eval(x)",
                "scan_results": [{"line_number": 1, "code": "eval(x)", "label": 0}],
            },
        )
    assert js_fix.status_code == 200
    assert js_fix.get_json()["fixed_code"] == "const safe = true;"


def test_rule_engine_matches_required_patterns_and_skips_safe_constructs():
    unsafe_cases = [
        ("eval(user_input)", "Code Injection (eval/exec)"),
        ("exec(user_code)", "Code Injection (eval/exec)"),
        ("window.eval(req.body.expr)", "Code Injection (eval/exec)"),
        ('subprocess.run(f"python -c {code}")', "Command Injection (python -c / sh -c)"),
        ('subprocess.run(["sh", "-c", user_cmd])', "Command Injection (python -c / sh -c)"),
        ('execSync(`sh -c "${cmd}"`)', "Command Injection (python -c / sh -c)"),
        ("os.system(cmd)", "Command Injection (os.system)"),
        ("subprocess.run(cmd, shell=True)", "Command Injection (shell=True)"),
        ("execSync(cmd, { shell: true })", "Command Injection (shell=True)"),
        ("obj = pickle.loads(raw_bytes)", "Insecure Deserialization (pickle.loads)"),
        ("el.innerHTML = req.body.html", "DOM XSS (innerHTML)"),
        ("el.innerHTML = `<p>${name}</p>`", "DOM XSS (innerHTML)"),
        ('cursor.execute(f"SELECT * FROM users WHERE id = {uid}")', "SQL Injection (string-built query)"),
        ("const q = `SELECT * FROM users WHERE email = '${email}'`;", "SQL Injection (string-built query)"),
        ('db.query("DELETE FROM orders WHERE id = " + req.params.id)', "SQL Injection (string-built query)"),
        ('cursor.execute("SELECT * FROM users WHERE name = \'%s\'" % name)', "SQL Injection (string-built query)"),
        ('cursor.execute("UPDATE users SET role = \'{}\' WHERE id = {}".format(role, uid))', "SQL Injection (string-built query)"),
    ]
    for line, expected_rule in unsafe_cases:
        assert detector.check_rules(line) == expected_rule, f"Failed for: {line}"

    safe_cases = [
        "# os.system(cmd)",
        "// eval(user_input)",
        'eval("1 + 2")',
        "const match = pattern.exec(text);",
        'subprocess.run(["sh", "-c", "echo ok"])',
        'el.innerHTML = ""',
        'el.innerHTML = "<p>Loading</p>"',
        'cursor.execute("SELECT * FROM users WHERE id = %s", (uid,))',
        'db.query("SELECT * FROM users WHERE id = $1", [uid])',
        'q = "SELECT id, name " + "FROM users"',
    ]
    for line in safe_cases:
        assert detector.check_rules(line) is None, f"Unexpected rule match for: {line}"


def test_rule_match_overrides_safe_model_prediction_without_fake_confidence():
    code = "\n".join([
        'cursor.execute(f"SELECT * FROM users WHERE id = {uid}")',
        "os.system(cmd)",
        "el.innerHTML = userHtml",
    ])
    with patch.object(
        detector, "predict_window", return_value=(1, [0.01, 0.98, 0.01])
    ):
        results = detector.detect_lines(None, None, code)

    assert len(results) == 3
    for row in results:
        assert row["label"] == 0
        assert row["label_name"] == "VULNERABLE"
        assert row["detection_source"] == "rule"
        assert row["rule_name"]
        assert row["confidence"] is None
        assert row["probs"] is None


SAFE_SNIPPETS_CORPUS = [
    ("py_add", "def add(a, b):\n    return a + b"),
    ("py_sql_qmark", 'cursor.execute("SELECT * FROM users WHERE id = ?", (uid,))'),
    ("py_sql_percent_param", 'cursor.execute("SELECT * FROM users WHERE email = %s", (email,))'),
    ("js_sql_pg_param", 'await db.query("SELECT * FROM users WHERE id = $1", [userId]);'),
    ("js_sql_update_param", 'await db.query("UPDATE accounts SET balance = $1 WHERE id = $2", [bal, acctId]);'),
    ("py_subprocess_list", 'subprocess.run(["ls", "-la", target_dir], check=True)'),
    ("py_subprocess_static_python_c", 'subprocess.run(["python3", "-c", "print(\'healthy\')"], check=True)'),
    ("py_subprocess_shell_false", 'subprocess.run(["git", "status"], shell=False, check=True)'),
    ("js_execfile_safe", 'execFileSync("node", ["script.js", arg], { shell: false });'),
    ("py_json_loads", "data = json.loads(raw_payload)"),
    ("py_literal_eval", "parsed = ast.literal_eval(user_expr)"),
    ("js_json_parse", "const obj = JSON.parse(rawBody);"),
    ("js_textcontent", "element.textContent = userComment;"),
    ("js_createtextnode", "node.appendChild(document.createTextNode(userName));"),
    ("js_innerhtml_clear", 'el.innerHTML = "";'),
    ("js_innerhtml_static", 'statusEl.innerHTML = "<span>Ready</span>";'),
    ("js_regex_exec", "const m = /^[a-z0-9]+$/i.exec(username);"),
    ("py_eval_static_literal", 'val = eval("2 + 2")'),
    ("py_static_sql_concat", 'query = "SELECT id, name " + "FROM users WHERE active = 1"'),
    ("py_comment_os_system", "# os.system(user_cmd)"),
    ("js_comment_eval", "// eval(req.body.code)"),
    ("py_hash_pbkdf2", 'digest = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, 100000)'),
]

UNSAFE_SNIPPETS_CORPUS = [
    ("py_eval_var", "eval(user_input)", "Code Injection (eval/exec)"),
    ("py_exec_var", "exec(req_code)", "Code Injection (eval/exec)"),
    ("js_window_eval", "result = window.eval(payload);", "Code Injection (eval/exec)"),
    ("js_eval_template", "eval(`return ${expr}`);", "Code Injection (eval/exec)"),
    ("py_python_c_fstring", 'subprocess.run(f"python -c {code}")', "Command Injection (python -c / sh -c)"),
    ("py_sh_c_list_var", 'subprocess.run(["sh", "-c", user_cmd])', "Command Injection (python -c / sh -c)"),
    ("js_sh_c_template", 'execSync(`sh -c "${cmd}"`);', "Command Injection (python -c / sh -c)"),
    ("js_python3_c_concat", 'execSync("python3 -c " + userScript);', "Command Injection (python -c / sh -c)"),
    ("py_os_system_var", "os.system(user_cmd)", "Command Injection (os.system)"),
    ("py_os_system_fstring", 'os.system(f"ping -c 1 {host}")', "Command Injection (os.system)"),
    ("py_shell_true", "subprocess.run(cmd, shell=True)", "Command Injection (shell=True)"),
    ("py_popen_shell_true", 'subprocess.Popen(f"cat {path}", shell=True)', "Command Injection (shell=True)"),
    ("js_shell_true", "execSync(cmd, { shell: true });", "Command Injection (shell=True)"),
    ("py_pickle_loads", "obj = pickle.loads(untrusted_bytes)", "Insecure Deserialization (pickle.loads)"),
    ("py_pickle_load", "data = pickle.load(uploaded_file)", "Insecure Deserialization (pickle.loads)"),
    ("js_innerhtml_var", "el.innerHTML = req.body.bio;", "DOM XSS (innerHTML)"),
    ("js_innerhtml_template", "card.innerHTML = `<h3>${title}</h3>`;", "DOM XSS (innerHTML)"),
    ("js_innerhtml_plus_eq", 'container.innerHTML += "<p>" + comment + "</p>";', "DOM XSS (innerHTML)"),
    ("py_sql_fstring", 'cursor.execute(f"SELECT * FROM users WHERE id = {uid}")', "SQL Injection (string-built query)"),
    ("js_sql_template", "const q = `SELECT * FROM users WHERE email = '${email}'`;", "SQL Injection (string-built query)"),
    ("js_sql_concat", 'db.query("DELETE FROM orders WHERE id = " + req.params.id);', "SQL Injection (string-built query)"),
    ("py_sql_percent_mod", 'cursor.execute("SELECT * FROM users WHERE name = \'%s\'" % name)', "SQL Injection (string-built query)"),
    ("py_sql_format", 'cursor.execute("UPDATE users SET role = \'{}\' WHERE id = {}".format(role, uid))', "SQL Injection (string-built query)"),
]


def test_fix_prompt_forbids_unsafe_patterns():
    flask_app = _import_app_with_mocked_model()
    client = flask_app.app.test_client()
    captured_prompts = []

    def _capture_prompt(url, json=None, timeout=60):
        captured_prompts.append(json["prompt"])
        resp = MagicMock(status_code=200)
        resp.json.return_value = {"response": "```python\ncursor.execute('SELECT * FROM users WHERE id = ?', (uid,))\n```"}
        return resp

    with patch("app.requests.post", side_effect=_capture_prompt):
        res = client.post(
            "/fix",
            json={
                "code": 'cursor.execute(f"SELECT * FROM users WHERE id = {uid}")',
                "scan_results": [{"line_number": 1, "code": 'cursor.execute(f"SELECT * FROM users WHERE id = {uid}")', "label": 0}],
            },
        )

    assert res.status_code == 200
    assert len(captured_prompts) == 1
    prompt_lower = captured_prompts[0].lower()
    for forbidden in ("eval()", "exec()", "python -c", "sh -c", "os.system()", "shell=true", "pickle.loads()", ".innerhtml", "parameterized"):
        assert forbidden in prompt_lower, f"Prompt missing restriction for {forbidden}"


def test_fix_accepts_22_safe_snippets_and_rejects_23_unsafe_snippets():
    assert len(SAFE_SNIPPETS_CORPUS) >= 20
    assert len(UNSAFE_SNIPPETS_CORPUS) >= 20

    flask_app = _import_app_with_mocked_model()
    client = flask_app.app.test_client()

    for name, safe_code in SAFE_SNIPPETS_CORPUS:
        assert detector.find_rule_violations(safe_code) == [], f"Rule false positive on {name}"
        mock_ok = MagicMock(status_code=200)
        mock_ok.json.return_value = {"response": f"```python\n{safe_code}\n```"}
        with patch("app.requests.post", return_value=mock_ok):
            resp = client.post(
                "/fix",
                json={
                    "code": "os.system(cmd)",
                    "scan_results": [{"line_number": 1, "code": "os.system(cmd)", "label": 0}],
                },
            )
        assert resp.status_code == 200, f"/fix unexpectedly rejected safe snippet {name}: {resp.get_json()}"
        assert resp.get_json()["fixed_code"] == safe_code.strip()

    for name, unsafe_code, expected_rule in UNSAFE_SNIPPETS_CORPUS:
        violations = detector.find_rule_violations(unsafe_code)
        assert violations and violations[0]["rule_name"] == expected_rule, f"Rule missed {name}"

        mock_unsafe = MagicMock(status_code=200)
        mock_unsafe.json.return_value = {"response": f"```python\n{unsafe_code}\n```"}
        with patch("app.requests.post", return_value=mock_unsafe):
            resp = client.post(
                "/fix",
                json={
                    "code": unsafe_code,
                    "scan_results": [{"line_number": 1, "code": unsafe_code, "label": 0}],
                },
            )
        assert resp.status_code == 422, f"/fix failed to reject unsafe snippet {name}"
        body = resp.get_json()
        assert "fixed_code" not in body
        assert expected_rule in body["error"]
        assert body["violations"][0]["rule_name"] == expected_rule


def test_ml_api_secret_protects_scan_and_fix_while_health_remains_open(monkeypatch):
    flask_app = _import_app_with_mocked_model()
    client = flask_app.app.test_client()

    monkeypatch.setenv("ML_API_SECRET", "shared-secret-value")

    with patch("app.requests.get", side_effect=requests.exceptions.ConnectionError()):
        assert client.get("/health").status_code == 200

    assert client.post("/scan", json={"code": "x = 1"}).status_code == 401
    assert (
        client.post(
            "/scan",
            json={"code": "x = 1"},
            headers={"X-ML-Secret": "wrong-secret"},
        ).status_code
        == 401
    )
    assert client.post("/fix", json={"code": "x = 1", "scan_results": []}).status_code == 401

    with patch("app.detect_lines", return_value=[]):
        ok_scan = client.post(
            "/scan",
            json={"code": "x = 1"},
            headers={"X-ML-Secret": "shared-secret-value"},
        )
    assert ok_scan.status_code == 200

    ok_fix = client.post(
        "/fix",
        json={"code": "x = 1", "scan_results": []},
        headers={"X-ML-Secret": "shared-secret-value"},
    )
    assert ok_fix.status_code == 200

    monkeypatch.delenv("ML_API_SECRET", raising=False)
    monkeypatch.setenv("SPACE_ID", "shaiiiikh1305/backend")
    assert client.post("/scan", json={"code": "x = 1"}).status_code == 503
    assert client.post("/fix", json={"code": "x = 1", "scan_results": []}).status_code == 503



