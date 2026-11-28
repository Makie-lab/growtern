#!/bin/bash
# Puts the system online for free: database on Azure SQL Database (free offer, Microsoft SQL),
# web app (Next.js) on Vercel (Hobby plan). Run on your Mac from this folder:
#
#   ./setup-online.sh              full setup (Azure database + install + Vercel)
#   ./setup-online.sh --app-only   redeploy the web app only (after code changes)
#
# You need: Docker Desktop running (it runs the database installer), a Microsoft account with an
# Azure subscription (Azure for Students works without a credit card), and a free Vercel account.
# The script asks before it creates anything. Settings and passwords are saved in .env.online
# (private, never committed or uploaded). Full guide: docs/ONLINE_SETUP.md
set -euo pipefail
cd "$(dirname "$0")"

step() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31m%s\033[0m\n' "$*"; exit 1; }
ask()  { local q=$1 d=$2 a; read -r -p "$q [$d]: " a; echo "${a:-$d}"; }
yes_no() { local a; read -r -p "$1 [y/N]: " a; [[ "$a" =~ ^[Yy] ]]; }
pw() { printf 'Cp-%s-Zq9' "$(LC_ALL=C openssl rand -hex 12)"; }

APP_ONLY=no; [ "${1:-}" = "--app-only" ] && APP_ONLY=yes
ENVFILE=.env.online
[ -f "$ENVFILE" ] && { set -a; . "./$ENVFILE"; set +a; }

save() {   # save KEY=VALUE pairs to .env.online
  touch "$ENVFILE"; chmod 600 "$ENVFILE"
  for kv in "$@"; do k=${kv%%=*}; grep -v "^$k=" "$ENVFILE" > "$ENVFILE.tmp" || true; mv "$ENVFILE.tmp" "$ENVFILE"; echo "$kv" >> "$ENVFILE"; done
  chmod 600 "$ENVFILE"
}

step "1/7 Checking the tools on this Mac"
if ! command -v npx >/dev/null 2>&1; then
  command -v brew >/dev/null 2>&1 || fail "Install Node.js (https://nodejs.org, the LTS version), then run this again."
  echo "Installing Node.js (needed for the Vercel command-line tool) ..."; brew install node
fi
if [ "$APP_ONLY" = no ]; then
  command -v docker >/dev/null 2>&1 || export PATH="$PATH:/Applications/Docker.app/Contents/Resources/bin"
  docker info >/dev/null 2>&1 || fail "Start Docker Desktop first (Applications > Docker), then run this again."
  if ! command -v az >/dev/null 2>&1; then
    command -v brew >/dev/null 2>&1 || fail "Install the Azure CLI: https://learn.microsoft.com/cli/azure/install-azure-cli-macos"
    echo "Installing the Azure CLI ..."; brew install azure-cli
  fi
fi
echo "Tools ready."

if [ "$APP_ONLY" = no ]; then
  step "2/7 Signing in to Azure (a browser window opens)"
  az account show >/dev/null 2>&1 || az login --only-show-errors >/dev/null
  az account list --query "[?state=='Enabled'].{name:name, id:id, default:isDefault}" -o table
  SUB=$(ask "Subscription id to use" "$(az account show --query id -o tsv)")
  az account set --subscription "$SUB"

  step "3/7 Planning the free Azure SQL database"
  AZ_RG=${AZ_RG:-careerpath-rg}
  AZ_REGION=${AZ_REGION:-southeastasia}
  AZ_SERVER=${AZ_SERVER:-careerpath-$(LC_ALL=C openssl rand -hex 3)}
  AZ_ADMIN=${AZ_ADMIN:-cpadmin}
  AZ_ADMIN_PASSWORD=${AZ_ADMIN_PASSWORD:-$(pw)}
  APP_DB_PASSWORD=${APP_DB_PASSWORD:-$(pw)}
  AZ_RG=$(ask "Resource group" "$AZ_RG")
  AZ_REGION=$(ask "Region (southeastasia = Singapore, closest to Manila; the web app runs in Singapore too)" "$AZ_REGION")
  AZ_SERVER=$(ask "Server name (lowercase letters, digits, hyphens; must be unique in Azure)" "$AZ_SERVER")
  save "AZ_RG=$AZ_RG" "AZ_REGION=$AZ_REGION" "AZ_SERVER=$AZ_SERVER" "AZ_ADMIN=$AZ_ADMIN" \
       "AZ_ADMIN_PASSWORD=$AZ_ADMIN_PASSWORD" "APP_DB_PASSWORD=$APP_DB_PASSWORD"
  cat <<PLAN
Will create (or reuse):
  resource group  $AZ_RG ($AZ_REGION)
  SQL server      $AZ_SERVER.database.windows.net   admin login: $AZ_ADMIN
  database        careerpath  General Purpose serverless, FREE OFFER, auto-pause when the monthly free limit is used
  firewall        your current IP address, and 0.0.0.0-255.255.255.255 for Vercel (Vercel has no fixed IP
                  addresses on the free plan; logins still need the passwords and every connection is encrypted)
Cost: 0 as long as the database stays on the free offer with auto-pause (it never switches to paid by itself).
PLAN
  yes_no "Create these Azure resources now?" || fail "Cancelled; nothing was created."

  az group create -n "$AZ_RG" -l "$AZ_REGION" -o none
  if ! az sql server show -g "$AZ_RG" -n "$AZ_SERVER" -o none 2>/dev/null; then
    az sql server create -g "$AZ_RG" -n "$AZ_SERVER" -l "$AZ_REGION" --admin-user "$AZ_ADMIN" --admin-password "$AZ_ADMIN_PASSWORD" --minimal-tls-version 1.2 -o none
  fi
  if ! az sql db show -g "$AZ_RG" -s "$AZ_SERVER" -n careerpath -o none 2>/dev/null; then
    az sql db create -g "$AZ_RG" -s "$AZ_SERVER" -n careerpath --edition GeneralPurpose --family Gen5 --capacity 2 \
      --compute-model Serverless --use-free-limit true --free-limit-exhaustion-behavior AutoPause -o none
  fi
  FREE=$(az sql db show -g "$AZ_RG" -s "$AZ_SERVER" -n careerpath --query useFreeLimit -o tsv)
  [ "$FREE" = "true" ] || fail "The database is not on the free offer (useFreeLimit=$FREE). Stopping so you are not charged; check the Azure portal."
  MYIP=$(curl -s https://api.ipify.org)
  az sql server firewall-rule create -g "$AZ_RG" -s "$AZ_SERVER" -n this-mac --start-ip-address "$MYIP" --end-ip-address "$MYIP" -o none
  az sql server firewall-rule create -g "$AZ_RG" -s "$AZ_SERVER" -n vercel-any --start-ip-address 0.0.0.0 --end-ip-address 255.255.255.255 -o none
  echo "Azure SQL database ready (free offer confirmed: useFreeLimit=true)."

  step "4/7 Installing the tables, procedures, views and the web-app user on Azure"
  echo "Building the installer image (a few minutes the first time) ..."
  docker build -q -t growtern-app:local . >/dev/null
  DEMO=$(ask "Load the demo data (sample postings, 60 synthetic respondents) for the defense? yes/no" "yes")
  FLAG=""; [ "$DEMO" = yes ] && FLAG="--demo"
  DBENV=(-e DB_HOST="$AZ_SERVER.database.windows.net" -e DB_NAME=careerpath -e DB_ENCRYPT=yes -e DB_TRUST_CERT=no)
  docker run --rm "${DBENV[@]}" -e DB_ADMIN_USER="$AZ_ADMIN" -e DB_ADMIN_PASSWORD="$AZ_ADMIN_PASSWORD" \
    -e DB_USER=careerpath_app -e DB_PASSWORD="$APP_DB_PASSWORD" \
    growtern-app:local node scripts/db-install.mjs --no-create-db --if-missing $FLAG
  if [ "$DEMO" != yes ] && yes_no "Create your researcher account now?"; then
    R_EMAIL=$(ask "Researcher e-mail" "")
    R_NAME=$(ask "Researcher name" "Researcher")
    read -r -s -p "Researcher password (at least 10 characters): " R_PASS; echo
    docker run --rm "${DBENV[@]}" -e DB_USER=careerpath_app -e DB_PASSWORD="$APP_DB_PASSWORD" -e RESEARCHER_PASSWORD="$R_PASS" \
      growtern-app:local node scripts/create-researcher.mjs "$R_EMAIL" "$R_NAME"
  fi
fi

[ -n "${AZ_SERVER:-}" ] && [ -n "${APP_DB_PASSWORD:-}" ] || fail "No database settings in .env.online. Run ./setup-online.sh without --app-only first."

step "5/7 Signing in to Vercel (a browser window opens the first time)"
VC="npx --yes vercel@latest"
$VC whoami >/dev/null 2>&1 || $VC login
VERCEL_PROJECT=${VERCEL_PROJECT:-growtern}
echo "Use 'growtern' to put the thesis system on your existing growtern.vercel.app (it replaces the old app there),"
echo "or type a new name (for example growtern-thesis) to keep the old site unchanged."
VERCEL_PROJECT=$(ask "Vercel project name" "$VERCEL_PROJECT")
save "VERCEL_PROJECT=$VERCEL_PROJECT"
$VC project add "$VERCEL_PROJECT" >/dev/null 2>&1 || true
$VC link --yes --project "$VERCEL_PROJECT" >/dev/null

step "6/7 Setting the database connection on Vercel (stored encrypted by Vercel)"
setenv() {   # name value (production deployments)
  $VC env rm "$1" production --yes >/dev/null 2>&1 || true
  printf '%s' "$2" | $VC env add "$1" production >/dev/null
  echo "  $1 set"
}
setenv DB_HOST "$AZ_SERVER.database.windows.net"
setenv DB_NAME careerpath
setenv DB_USER careerpath_app
setenv DB_PASSWORD "$APP_DB_PASSWORD"
setenv DB_ENCRYPT yes
setenv DB_TRUST_CERT no
setenv DB_CONNECT_RETRIES 6

step "7/7 Deploying the web app to Vercel (the first build takes 2-4 minutes)"
URL=$($VC deploy --prod --yes 2>/dev/null | grep -Eo 'https://[^ ]+\.vercel\.app' | tail -1)
[ -n "$URL" ] || fail "The deployment did not return an address. Run: npx vercel deploy --prod   and read the error."
save "VERCEL_URL=$URL"
echo "Deployed: $URL - waiting for it to answer (the free database may need a minute to wake up) ..."
code=000
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$URL/sign-in" || true)
  [ "$code" = "200" ] && break; sleep 10
done
[ "$code" = "200" ] || echo "Not answering yet (HTTP $code). Open $URL/sign-in in a minute; see docs/ONLINE_SETUP.md, Troubleshooting."

cat <<MSG

Online:     $URL
Researcher: researcher@demo.local / Researcher!2026   (demo data only; change it before real data)
Database:   $AZ_SERVER.database.windows.net, database careerpath (VS Code mssql: SQL login ${AZ_ADMIN:-<admin>})
Settings:   .env.online (keep it private)
Redeploy after code changes: ./setup-online.sh --app-only
MSG
open "$URL" 2>/dev/null || true
