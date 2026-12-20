#!/bin/sh
# Every check, the way CLAUDE.md asks before finishing: typecheck, lint, a production build,
# then the whole e2e suite against that build. Run by .githooks/pre-push before anything
# goes to staging or main; `npm run verify` runs it by hand.
# Needs the API running locally on 5001 (the e2e tests make and delete @test.local accounts).
set -e
cd "$(dirname "$0")/.."
PORT=3210
# The website's pages are checked too; live they stay closed until this is set there
export MARKETING_OPEN=true

if ! curl -sf -m 5 http://localhost:5001/health > /dev/null; then
  echo "verify: the API isn't answering on localhost:5001. Start ../shiftbuddy-api (npm run dev), then try again." >&2
  exit 1
fi
if lsof -tiTCP:$PORT -sTCP:LISTEN > /dev/null 2>&1; then
  echo "verify: port $PORT is busy (an old next start?). Stop it, then try again." >&2
  exit 1
fi

npm run typecheck
npm run lint
npm run build

npx next start -p $PORT > .next/verify-server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
for i in $(seq 1 60); do curl -sf -o /dev/null http://localhost:$PORT/login && break; sleep 1; done

npm run test:e2e
echo "verify: everything passed"
