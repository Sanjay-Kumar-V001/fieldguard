#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

if command -v node >/dev/null 2>&1; then
  exec node server.js
fi

echo "Node.js not found. Starting Python static server (camera & local visual check will still work)."
if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "${PORT:-3000}"
fi
exec python -m http.server "${PORT:-3000}"
