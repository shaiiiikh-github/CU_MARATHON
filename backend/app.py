import os
import re
import requests
import torch

from flask import Flask, request, jsonify
from flask_cors import CORS

from transformers import AutoTokenizer, AutoModelForSequenceClassification
from line_level_detect import detect_lines


app = Flask(__name__)

allowed_origins = [
    origin.strip()
    for origin in os.environ.get(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]
CORS(app, origins=allowed_origins)


# -------------------------------
# Load GraphCodeBERT security model
# -------------------------------

print("Loading GraphCodeBERT scanner into memory...")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.environ.get(
    "MODEL_PATH", os.path.join(BASE_DIR, "securecode_model_v5_final")
)
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")

# Load tokenizer + model
tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

model.to(device)
model.eval()

print(f"Scanner loaded successfully on {device}!")


# -------------------------------
# Vulnerability Scan Endpoint
# -------------------------------

@app.route("/health", methods=["GET"])
def health_check():
    ollama_status = "unreachable"
    try:
        resp = requests.get(f"{OLLAMA_URL}/api/tags", timeout=2)
        if resp.status_code == 200:
            ollama_status = "reachable"
    except requests.RequestException:
        pass

    return jsonify({
        "status": "ok",
        "model_loaded": model is not None and tokenizer is not None,
        "device": str(device),
        "ollama": ollama_status,
    }), 200


@app.route("/scan", methods=["POST"])
def scan_code():
    """
    Scans code using GraphCodeBERT and returns line-level labels.
    """

    data = request.get_json(silent=True)

    if not data or not isinstance(data.get("code"), str):
        return jsonify({"error": "No valid code provided"}), 400

    code = data["code"]

    try:
        results = detect_lines(model, tokenizer, code)
        return jsonify({"scan_results": results}), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# -------------------------------
# Fix Vulnerabilities with Ollama
# -------------------------------

@app.route("/fix", methods=["POST"])
def fix_code():
    """
    Uses local Ollama model (Qwen) to fix vulnerabilities.
    """

    data = request.get_json(silent=True)

    if (
        not data
        or not isinstance(data.get("code"), str)
        or not isinstance(data.get("scan_results"), list)
    ):
        return jsonify({"error": "Missing or invalid code or scan_results"}), 400

    original_code = data["code"]
    scan_results = data["scan_results"]

    issues = [res for res in scan_results if res["label"] in [0, 2]]

    if not issues:
        return jsonify({
            "fixed_code": original_code,
            "message": "No issues to fix!"
        }), 200


    prompt = f"""
You are a strict secure coding assistant. Rewrite the following code to fix the security vulnerabilities.
Maintain the exact same functionality, but ensure proper secure coding practices.

CRITICAL RULES:
1. Do not include fake security wrappers or explanations.
2. Return ONLY the raw fixed code, ready to compile.
3. For SQL, strictly use parameterized queries.
4. For OS commands, NEVER use `os.system` or string formatting.
5. Use subprocess.run(["command", arg]) style calls.

Original Code:
{original_code}

Vulnerable Lines to Fix:
{issues}
"""


    try:

        response = requests.post(
            f"{OLLAMA_URL}/api/generate",
            json={
                "model": "qwen2.5-coder:1.5b",
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.1
                }
            },
            timeout=60,
        )

        if response.status_code == 200:

            raw_response = response.json().get("response", "")

            match = re.search(
                r"```[a-zA-Z0-9_+-]*\s*(.*?)\s*```",
                raw_response,
                re.IGNORECASE | re.DOTALL,
            )

            fixed_code = match.group(1).strip() if match else raw_response.strip()

            return jsonify({"fixed_code": fixed_code}), 200

        else:
            return jsonify({
                "error": f"Ollama failed with status {response.status_code}"
            }), 500


    except (requests.exceptions.ConnectionError, requests.exceptions.Timeout):
        return jsonify({
            "error": "Cannot connect to Ollama. Ensure the Ollama server is running."
        }), 503

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# -------------------------------
# Start Flask server
# -------------------------------

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=7860)