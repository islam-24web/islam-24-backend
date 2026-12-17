#!/bin/sh
# Throwaway Strapi for the editorial policy (plan R8).
# - compiles this checkout into a temporary folder
# - SQLite database in that temporary folder (never a shared database)
# - local upload provider, random secrets, telemetry off, no HTTP server
# - starts from an empty environment (env -i) so no DATABASE_URL or cloud
#   credentials from the caller's shell can leak in
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${1:?usage: run.sh <empty-temp-dir>}"
mkdir -p "$WORK"
[ -z "$(ls -A "$WORK")" ] || { echo "temp dir must be empty: $WORK" >&2; exit 2; }
cd "$ROOT"
npx tsc -p tsconfig.json --outDir "$WORK/dist" --noEmitOnError false --incremental false >/dev/null 2>&1 || true
[ -f "$WORK/dist/src/index.js" ] || { echo "compile failed" >&2; exit 3; }
ln -s "$ROOT/node_modules" "$WORK/node_modules"   # resolution only, nothing is copied
rnd() { node -e "process.stdout.write(require('crypto').randomBytes(24).toString('base64'))"; }
exec env -i PATH="$PATH" HOME="$WORK" NODE_ENV=test \
  STRAPI_TELEMETRY_DISABLED=true \
  DATABASE_CLIENT=sqlite DATABASE_FILENAME="$WORK/test.db" \
  APP_KEYS="$(rnd),$(rnd)" API_TOKEN_SALT="$(rnd)" ADMIN_JWT_SECRET="$(rnd)" \
  TRANSFER_TOKEN_SALT="$(rnd)" JWT_SECRET="$(rnd)" ENCRYPTION_KEY="$(rnd)" \
  EDITORIAL_OWNER_EMAIL="owner@example.test" \
  HARNESS_WORK="$WORK" HARNESS_ROOT="$ROOT" \
  node "$ROOT/tests/integration/harness.cjs"
