#!/bin/sh
# Builds nothing: run "npm run build" first. Starts a throwaway server, runs the browser scenarios, stops it.
D=$(mktemp -d); export PORT=${PORT:-3177}
DATA_DIR="$D" node --import tsx server/index.ts > "$D/log" 2>&1 & S=$!
for i in $(seq 60); do curl -sf localhost:$PORT/api/config >/dev/null && break; sleep 0.5; done
BASE=http://localhost:$PORT timeout 100 npx tsx tests/e2e.ts "$@"; R=$?
kill $S; wait $S 2>/dev/null; grep -E "\[api\]|\[tick\]|Error" "$D/log"; rm -rf "$D"; exit $R
