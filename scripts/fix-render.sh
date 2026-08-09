#!/usr/bin/env bash
# Fix Render FitCheck API — run after pasting Neon DATABASE_URL below or as argument.
set -euo pipefail

NEON_URL="${1:-}"
CLIENT_URL="${2:-https://fitcheck-2-store.vercel.app}"
RENDER_SERVICE_ID="srv-d9q442m1egvs73d9239g"

if [[ -z "$NEON_URL" ]]; then
  echo "Usage: ./scripts/fix-render.sh 'postgresql://...@ep-xxx.neon.tech/neondb?sslmode=require'"
  echo "Get pooled URL from: https://console.neon.tech/app/projects/dark-lab-94830439"
  exit 1
fi

echo "=== Manual steps in Render dashboard ==="
echo "1. Open: https://dashboard.render.com/web/${RENDER_SERVICE_ID}/settings"
echo "2. Root Directory: server"
echo "3. Build: npm install && npm run db:generate"
echo "4. Start: npm run start:prod"
echo "5. Environment:"
echo "   DATABASE_URL   = (Neon pooled URL — include -pooler hostname)"
echo "   DIRECT_URL     = (optional — direct Neon URL without -pooler for migrations)"
echo "   CLIENT_URL   = ${CLIENT_URL}"
echo "   JWT_SECRET   = (long random string)"
echo "   GOOGLE_CLIENT_ID = (your Google client ID)"
echo "   OPENAI_API_KEY   = (optional — OpenAI fallback for RAG)"
echo "   GEMINI_API_KEY   = (optional — Gemini for RAG embeddings + fit answers)"
echo "   DELETE PORT if set manually"
echo "6. Manual Deploy → Deploy latest commit"
echo ""
echo "=== Verify ==="
echo "curl https://fit-check.onrender.com/api/health"
echo "→ must return JSON: {\"ok\":true,\"service\":\"fitcheck-2.0\",...}"
echo ""
echo "Live shop: ${CLIENT_URL}"
