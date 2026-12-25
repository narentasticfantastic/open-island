#!/bin/bash
# Publishes the current dist/ to https://open-island.vercel.app (build and test first).
set -e; cd "$(dirname "$0")/.."; T=$(mktemp -d); cp -R dist/. "$T/"; cp tools/vercel-site.json "$T/vercel.json"; cp CREDITS.md "$T/credits.txt"; echo '[]' > "$T/radio.json"
du -sm "$T"; cd "$T"; vercel link --yes --project open-island < /dev/null; vercel deploy --prod --yes < /dev/null
