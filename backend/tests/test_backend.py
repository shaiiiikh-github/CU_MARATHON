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
