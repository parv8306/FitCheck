#!/usr/bin/env bash
# Set GEMINI_API_KEY on Render via API (requires RENDER_API_KEY env).
# Usage: RENDER_API_KEY=... ./scripts/set-render-gemini.sh [service-id] [api-key]
set -euo pipefail

SERVICE_ID="${1:-}"
GEMINI_KEY="${2:-${GEMINI_API_KEY:-}}"
RENDER_API_KEY="${RENDER_API_KEY:-}"

if [[ -z "$RENDER_API_KEY" ]]; then
  echo "Set RENDER_API_KEY (from Render Account Settings → API Keys)."
  exit 1
fi

if [[ -z "$GEMINI_KEY" ]]; then
  echo "Usage: RENDER_API_KEY=... $0 <service-id> <gemini-api-key>"
  exit 1
fi

if [[ -z "$SERVICE_ID" ]]; then
  echo "Fetching services…"
  curl -s -H "Authorization: Bearer $RENDER_API_KEY" \
    "https://api.render.com/v1/services?limit=20" | python3 -m json.tool | head -40
  echo "Pass service id as first argument (srv-...)."
  exit 1
fi

curl -s -X PUT \
  -H "Authorization: Bearer $RENDER_API_KEY" \
  -H "Content-Type: application/json" \
  "https://api.render.com/v1/services/${SERVICE_ID}/env-vars/GEMINI_API_KEY" \
  -d "{\"value\":\"${GEMINI_KEY}\"}"

echo ""
echo "Triggering deploy…"
curl -s -X POST \
  -H "Authorization: Bearer $RENDER_API_KEY" \
  -H "Content-Type: application/json" \
  "https://api.render.com/v1/services/${SERVICE_ID}/deploys" \
  -d '{"clearCache":"do_not_clear"}'

echo ""
echo "Done. Check https://dashboard.render.com/web/${SERVICE_ID}/env"
