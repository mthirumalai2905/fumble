#!/bin/sh
# Records public/clips from a throwaway staging server. Needs Chrome, ffmpeg and a finished "npm run build". Usage: sh scripts/record-clips.sh hi
D=$(mktemp -d); export PORT=${PORT:-3191}; mkdir -p public/clips
DATA_DIR="$D/db" node --import tsx server/index.ts > "$D/log" 2>&1 & S=$!
for i in $(seq 60); do curl -sf localhost:$PORT/api/config >/dev/null && break; sleep 0.5; done
BASE=http://localhost:$PORT timeout 110 npx tsx scripts/record-clips.ts "$1" "$D/f"; R=$?
kill $S; wait $S 2>/dev/null; rm -rf "$D"; exit $R
