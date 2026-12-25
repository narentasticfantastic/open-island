#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
[ -s "$HOME/.nvm/nvm.sh" ] && ! command -v node >/dev/null && . "$HOME/.nvm/nvm.sh"
if command -v node >/dev/null; then node serve.mjs
elif command -v python3 >/dev/null; then (sleep 1; open "http://localhost:4200/") & python3 -m http.server 4200 --bind 127.0.0.1 -d dist
else echo "Please install Node.js from nodejs.org, then open this again."; read -r; fi
