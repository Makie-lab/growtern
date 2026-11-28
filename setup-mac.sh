#!/bin/bash
# One-command setup for a Mac (made for a MacBook Air M2; works on any Apple Silicon or Intel Mac).
#   ./setup-mac.sh              SQL Server 2022 container (Rosetta 2 on Apple Silicon)  [default; tested on the team's M2]
#   ./setup-mac.sh --azure-sql  Azure SQL Database container (native ARM64, Microsoft preview)
# It checks Docker Desktop, creates .env with random passwords, starts the database and the
# GrowTern web app (Next.js), waits until the app answers, and opens it in the browser.
set -euo pipefail
cd "$(dirname "$0")"

ENGINE=sqlserver
[ "${1:-}" = "--azure-sql" ] && ENGINE=azure
step() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31m%s\033[0m\n' "$*"; exit 1; }

step "1/6 Checking this Mac"
[ "$(uname -s)" = "Darwin" ] || echo "Not macOS: continuing anyway (any computer with Docker works)."
ARCH=$(uname -m)
echo "Processor: $ARCH ($( [ "$ARCH" = arm64 ] && echo 'Apple Silicon' || echo 'Intel' )), engine: $ENGINE"
FREE_GB=$( (df -g . 2>/dev/null || df -BG . ) | awk 'NR==2 {gsub("G","",$4); print $4}' || true)
[ "${FREE_GB:-20}" -lt 10 ] && echo "Warning: only ${FREE_GB} GB free disk space; about 10 GB is needed the first time."

step "2/6 Checking Docker Desktop"
if ! command -v docker >/dev/null 2>&1 && [ -x /Applications/Docker.app/Contents/Resources/bin/docker ]; then
  export PATH="$PATH:/Applications/Docker.app/Contents/Resources/bin"
fi
if ! command -v docker >/dev/null 2>&1; then
  open "https://docs.docker.com/desktop/setup/install/mac-install/" 2>/dev/null || true
  fail "Docker Desktop is not installed. The download page is open: choose 'Docker Desktop for Mac with Apple silicon', install it, open it once, then run this again."
fi
if ! docker info >/dev/null 2>&1; then
  echo "Starting Docker Desktop ..."
  open -a Docker 2>/dev/null || true
  for i in $(seq 1 90); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || fail "Docker Desktop did not start. Open it from Applications, accept the terms, wait for 'Engine running', then run this again."
fi
MEM_GB=$(( $(docker info --format '{{.MemTotal}}') / 1024 / 1024 / 1024 ))
echo "Docker is running with ${MEM_GB} GB of memory."
[ "$MEM_GB" -lt 4 ] && echo "Warning: give Docker at least 4 GB (Docker Desktop > Settings > Resources > Memory), then Apply & restart."

if [ "$ENGINE" = sqlserver ] && [ "$ARCH" = arm64 ]; then
  if ! /usr/bin/pgrep -q oahd; then
    echo "Installing Rosetta 2 (needed to run SQL Server, which is x86-64 only) ..."
    softwareupdate --install-rosetta --agree-to-license
  fi
  echo "Make sure Docker Desktop > Settings > General > 'Use Rosetta for x86_64/amd64 emulation on Apple Silicon' is on."
fi

step "3/6 Preparing .env (passwords stay on this Mac)"
pw() { printf 'Cp-%s-Zq9' "$(LC_ALL=C openssl rand -hex 10)"; }
if [ ! -f .env ]; then
  {
    echo "# Created by setup-mac.sh on $(date). Keep this file private; never commit it."
    echo "SA_PASSWORD=$(pw)"
    echo "APP_DB_PASSWORD=$(pw)"
    echo "TDE_BACKUP_PASSWORD=$(pw)"
    echo "INSTALL_DEMO=yes"
    echo "APP_PORT=3000"
    echo "APP_BIND=127.0.0.1"
    echo "DB_HOST_PORT=1433"
  } > .env
  chmod 600 .env
  echo "Created .env with random passwords."
else
  echo ".env already exists; keeping its passwords."
fi
grep -v '^COMPOSE_FILE=' .env > .env.tmp && mv .env.tmp .env && chmod 600 .env
[ "$ENGINE" = sqlserver ] && echo "COMPOSE_FILE=docker-compose.yml:compose.sqlserver.yml" >> .env
APP_PORT=$(grep '^APP_PORT=' .env | cut -d= -f2); APP_PORT=${APP_PORT:-3000}

# Another SQL Server (for example the earlier PHP version, or a container you started yourself) may
# already use the database port; pick the next free one instead of failing.
busy() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
DBP=$(grep '^DB_HOST_PORT=' .env | cut -d= -f2); DBP=${DBP:-1433}
if busy "$DBP" && ! docker compose ps --status running --services 2>/dev/null | grep -qx mssql; then
  for p in 1434 1435 1436 1437; do busy "$p" || { DBP=$p; break; }; done
  grep -v '^DB_HOST_PORT=' .env > .env.tmp && mv .env.tmp .env && echo "DB_HOST_PORT=$DBP" >> .env && chmod 600 .env
  echo "Port 1433 is in use by another program, so this database uses port $DBP (connect VS Code to localhost,$DBP)."
fi
if busy "$APP_PORT" && ! docker compose ps --status running --services 2>/dev/null | grep -qx app; then
  for p in 3001 3002 3003 3004; do busy "$p" || { APP_PORT=$p; break; }; done
  grep -v '^APP_PORT=' .env > .env.tmp && mv .env.tmp .env && echo "APP_PORT=$APP_PORT" >> .env && chmod 600 .env
  echo "Port 3000 is in use, so the web app uses port $APP_PORT."
fi

step "4/6 Building and starting (the first time downloads about 2.5 GB and builds the app; allow 5-15 minutes)"
docker compose up -d --build

step "5/6 Waiting for the database installer and the web app"
for i in $(seq 1 180); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${APP_PORT}/sign-in" || true)
  [ "$code" = "200" ] && break
  state=$(docker compose ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}' 2>/dev/null | awk '$1=="installer"{print $2" "$3}')
  case "$state" in exited\ [1-9]*) docker compose logs --tail 40 installer; fail "The database installer failed (log above).";; esac
  [ $((i % 10)) -eq 0 ] && echo "  still starting ... ($(docker compose ps --format '{{.Service}}={{.Status}}' | tr '\n' ' '))"
  sleep 3
done
[ "$code" = "200" ] || { docker compose ps; docker compose logs --tail 30 mssql; fail "The app did not answer. See docs/MAC_SETUP.md, Troubleshooting."; }
docker compose logs installer | grep -E "Engine:|Encryption|Web-app user|Demo data|already installed" || true

step "6/6 Ready"
SA=$(grep '^SA_PASSWORD=' .env | cut -d= -f2)
cat <<MSG
Web app:   http://localhost:${APP_PORT}
           Researcher: researcher@demo.local / Researcher!2026
           Respondents: demo001@demo.local ... demo060@demo.local / demo1234
Database:  VS Code (extension "SQL Server (mssql)") or DBeaver
           Server localhost,$(grep '^DB_HOST_PORT=' .env | cut -d= -f2)   Authentication: SQL login   User: sa   Password: ${SA}
           Database careerpath   Trust server certificate: yes
Stop:      double-click Stop-System.command (or: docker compose stop)
MSG
open "http://localhost:${APP_PORT}" 2>/dev/null || true
