#!/bin/bash
# Double-click in Finder to stop the system. Your data stay in the Docker volume.
cd "$(dirname "$0")" && docker compose stop && echo "Stopped. Start again with Start-System.command."
echo; read -n 1 -s -r -p "Press any key to close this window."
