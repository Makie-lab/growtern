#!/bin/bash
# Double-click in Finder to start the system (first time: right-click > Open).
cd "$(dirname "$0")" && ./setup-mac.sh "$@"
echo; read -n 1 -s -r -p "Press any key to close this window."
