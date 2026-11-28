#!/bin/bash
# Double-click to DELETE the database and start over with a fresh install (demo data again).
cd "$(dirname "$0")"
read -r -p "This deletes every record in the local database. Type DELETE to continue: " ans
if [ "$ans" = "DELETE" ]; then
  docker compose down -v && echo "Database deleted. Run Start-System.command to install it again."
else
  echo "Cancelled."
fi
echo; read -n 1 -s -r -p "Press any key to close this window."
