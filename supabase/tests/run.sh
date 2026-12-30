#!/usr/bin/env bash
# Builds a throwaway database from the SQL files and checks who may do what.
# It only ever talks to the local PostgreSQL. Usage: bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
unset PGHOST PGHOSTADDR PGSERVICE PGUSER PGPASSWORD PGPORT DATABASE_URL
DB=tdjamaat_access_test
run() { sudo -u postgres psql -X -q -d "$1" -v ON_ERROR_STOP=1 "${@:2}"; }
run postgres -c "drop database if exists $DB" -c "create database $DB" 2>/dev/null
{ cat tests/stub.sql; while read -r f; do cat "$f"; echo; done < tests/order.txt; } | run "$DB" > /dev/null 2> /tmp/access-build.log || { tail -5 /tmp/access-build.log; exit 1; }
run "$DB" < tests/access.sql
# 40 guesses at the same moment must still count as 40
run "$DB" -c 'truncate login_attempts'
seq 40 | xargs -P 20 -I{} sudo -u postgres psql -X -q -d "$DB" -c "set role anon; select staff_email('admin','wrong{}')" > /dev/null 2>&1 || true
n=$(run "$DB" -At -c 'select count(*) from login_attempts')
[ "$n" = 10 ] || { echo "40 guesses at once: $n let through, not 10"; exit 1; }
run postgres -c "drop database $DB"
echo "access rules: all as expected"
