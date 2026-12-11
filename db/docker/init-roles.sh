#!/bin/sh
# Runs once when the PostgreSQL volume is first created (docker-entrypoint-initdb.d).
# Creates the application and worker login roles; db/migrations/002_roles.sql grants their privileges.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_password="$APP_DB_PASSWORD" -v worker_password="$WORKER_DB_PASSWORD" <<'SQL'
CREATE ROLE growtern_app LOGIN PASSWORD :'app_password';
CREATE ROLE growtern_worker LOGIN PASSWORD :'worker_password';
GRANT CONNECT ON DATABASE growtern TO growtern_app, growtern_worker;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SQL
