#!/bin/bash
set -euo pipefail

echo "Starting Ollama..."
ollama serve &

echo "Waiting for Ollama..."
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "Pulling model..."
if ! ollama pull qwen2.5-coder:1.5b; then
  echo "Warning: failed to pull qwen2.5-coder:1.5b; /fix will return 503 until model is available." >&2
fi

echo "Starting API..."
exec gunicorn -b 0.0.0.0:7860 app:app --timeout 300