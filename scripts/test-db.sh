#!/usr/bin/env bash
# Runs migrations + seed + SQL tests against a THROWAWAY local Postgres (never a real Supabase project).
# Usage: PGHOST=localhost PGPORT=5432 PGUSER=postgres PGDATABASE=gw_test ./scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -c "drop schema if exists auth cascade; drop schema if exists public cascade; create schema public;" >/dev/null 2>&1
$P -f supabase/tests/00_local_auth_stub.sql
for f in supabase/migrations/*.sql; do echo "migrate: $f"; $P -f "$f"; done
$P -f supabase/seed.sql
$P -f supabase/tests/01_security_and_grading.sql | grep -E "PASSED|FAIL|ERROR"
