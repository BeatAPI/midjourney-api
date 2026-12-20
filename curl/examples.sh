#!/usr/bin/env bash
set -euo pipefail

: "${BEATAPI_API_KEY:?Export BEATAPI_API_KEY from https://beatapi.io/dashboard/apikeys}"
BASE_URL="${BEATAPI_BASE_URL:-https://api.beatapi.io}"

echo "=== 1. Midjourney V9 — Generate 4 native ~2K HD images ($0.085/call) ==="
curl -sS -X POST "${BASE_URL}/v1/images/tasks" \
  -H "Authorization: Bearer ${BEATAPI_API_KEY}" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen 2>/dev/null || date +%s)" \
  -d '{
    "model": "mj-v9",
    "action": "generate",
    "prompt": "Minimal architectural concrete villa overlooking a misty pine valley at dawn --s 150",
    "aspect_ratio": "16:9",
    "quality": "hd"
  }' | jq .

echo "=== 2. Midjourney V9 — Single ~6K 4K hero render ($0.10/call) ==="
curl -sS -X POST "${BASE_URL}/v1/images/tasks" \
  -H "Authorization: Bearer ${BEATAPI_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mj-v9",
    "action": "generate",
    "prompt": "Macro editorial photography of an amber perfume bottle on wet slate, warm rim light",
    "aspect_ratio": "3:4",
    "quality": "4k"
  }' | jq .

echo "=== 3. Midjourney V8.2 — Relax HD 4-image grid ($0.055/call) ==="
curl -sS -X POST "${BASE_URL}/v1/images/tasks" \
  -H "Authorization: Bearer ${BEATAPI_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mj-v8.2",
    "action": "generate",
    "prompt": "1962 Kodak Portra 400 street portrait of a jazz saxophonist in New York, backlit dusk --s 120",
    "aspect_ratio": "3:4",
    "speed": "relax",
    "quality": "hd"
  }' | jq .

echo "=== 4. Poll task status ==="
echo "curl -sS ${BASE_URL}/v1/tasks/<task_id> -H \"Authorization: Bearer \${BEATAPI_API_KEY}\" | jq ."
