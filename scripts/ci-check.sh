#!/usr/bin/env bash
set -euo pipefail

mode="${1:-fast}"
if [[ "$mode" != fast && "$mode" != stage ]]; then
  echo 'Usage: bash scripts/ci-check.sh [fast|stage]' >&2
  exit 2
fi

if [[ -e .env.local || -L .env.local ]]; then
  echo 'CI requires a clean, disposable checkout without .env.local' >&2
  exit 1
fi

test "$(node --version)" = 'v22.23.1'
export ZEUS_COMPOSE_PROJECT=zeusci

npm ci
if [[ "$mode" == stage ]]; then
  npx playwright install --with-deps chromium
fi
npm run setup:local
trap 'docker compose down -v' EXIT
docker compose up --wait -d db
npm run db:migrate
npm run "qa:$mode"
