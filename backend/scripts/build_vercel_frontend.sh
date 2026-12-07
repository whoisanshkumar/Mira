#!/usr/bin/env bash
# Ship the web UI on the protected API origin, so Vercel auth cookies and
# API calls do not cross between unrelated preview hostnames.
set -euo pipefail
cd "$(dirname "$0")/../../web-demo"
npm ci --include=dev
VITE_API_URL= npm run build
cd ../backend
mkdir -p public
cp -R ../web-demo/dist/. public/
