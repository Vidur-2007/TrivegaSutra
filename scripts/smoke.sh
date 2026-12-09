#!/usr/bin/env bash
# Smoke test: starts `next start` on a port, POSTs the fixture input to /api/plan,
# asserts an NDJSON line with "type":"run.completed", then stops the server.
# Requires a production build (npm run build).  Usage: scripts/smoke.sh [port]
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

PORT="${1:-3210}"
BASE="http://127.0.0.1:$PORT"
TMP="$(mktemp -d)"
LOG="$TMP/server.log"

[ -d .next ] || { echo "smoke: no build found — run npm run build first"; exit 1; }

npx tsx -e "import { fixtureInput } from './lib/contracts/fixtures'; process.stdout.write(JSON.stringify(fixtureInput));" > "$TMP/input.json"

node node_modules/next/dist/bin/next start -p "$PORT" > "$LOG" 2>&1 &
PID=$!
cleanup() { kill "$PID" 2>/dev/null || true; wait "$PID" 2>/dev/null || true; rm -rf "$TMP"; }
trap cleanup EXIT

for _ in $(seq 1 60); do
  if curl -s -o /dev/null "$BASE/"; then break; fi
  sleep 1
done
curl -s -o /dev/null "$BASE/" || { echo "smoke: server did not start"; cat "$LOG"; exit 1; }

echo "smoke: POST $BASE/api/plan"
curl -sN --max-time 180 -X POST -H 'content-type: application/json' --data-binary @"$TMP/input.json" "$BASE/api/plan" > "$TMP/out.ndjson" || true

lines=$(wc -l < "$TMP/out.ndjson" | tr -d ' ')
echo "smoke: received $lines NDJSON lines"
if grep -q '"type":"run.completed"' "$TMP/out.ndjson"; then
  echo "smoke: OK — run.completed received"
else
  echo "smoke: FAILED — no run.completed line. Last lines:"
  tail -5 "$TMP/out.ndjson" | cut -c1-300
  exit 1
fi
