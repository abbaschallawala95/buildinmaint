#!/usr/bin/env bash
# Copies the dev Supabase DB's public schema (tables, data, migration history) into the local
# Docker DB, replacing what is there. Source URL: .env.dev-supabase-backup's DATABASE_URL.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=$(node -e 'require("dotenv").config({path:".env.dev-supabase-backup",quiet:true}); process.stdout.write(process.env.DATABASE_URL||"")')
[ -n "$SRC" ] || { echo "No DATABASE_URL in .env.dev-supabase-backup"; exit 1; }
DUMP=$(mktemp)
docker run --rm postgres:17-alpine pg_dump "$SRC" --schema=public --no-owner --no-privileges > "$DUMP"
docker exec -i onecircle-db psql -U postgres -d onecircle -v ON_ERROR_STOP=1 -q \
  -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"
grep -v '^CREATE SCHEMA public;' "$DUMP" | docker exec -i onecircle-db psql -U postgres -d onecircle -v ON_ERROR_STOP=1 -q
rm -f "$DUMP"
docker exec onecircle-db psql -U postgres -d onecircle -Atc \
  "select 'buildings', count(*) from buildings union all select 'profiles', count(*) from profiles union all select 'migrations', count(*) from _prisma_migrations"
