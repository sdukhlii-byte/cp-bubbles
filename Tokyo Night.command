#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v ffmpeg >/dev/null; then
 echo "Нужны Node.js 18+ и ffmpeg"; exit 1
fi
if [[ ! -d node_modules/playwright || ! -d node_modules/ws ]]; then
 npm ci --include=dev --no-audit --no-fund
fi
node launch.mjs
