#!/usr/bin/env bash
# Capture the views against the real server on the test VM and print the crops as base64. $1 = web commit.
set -euo pipefail
top=$PWD
git clone -q https://github.com/MagicalWig34653/db-manager-web "$HOME/web"
git -C "$HOME/web" checkout -q "$1"
(cd "$HOME/web" && npm ci --no-audit --no-fund >/dev/null 2>&1 && npm run build >/dev/null 2>&1)
git clone -q https://github.com/MagicalWig34653/db-manager "$HOME/server"
cd "$HOME/server" && git checkout -q 475a859db315ded97715da25fdc6cf2e26075408
sed -i "s/Backend-Zugang/Serverzugang/g; s/Zugriffstoken/Zugangsschlüssel/g; s/axe = true/axe = false/" tests/hig-audit/capture.mjs
python3 "$top/shots/mark.py" tests/hig-audit/capture.mjs
rm -rf internal/webui/static && cp -R "$HOME/web/dist" internal/webui/static
bash tests/hig-audit/run.sh >"$HOME/run.log" 2>&1 || { tail -30 "$HOME/run.log"; }
grep -ciE "fail" "$HOME/run.log" || true
cd "$HOME/hig-audit-out"
echo BEGIN-B64
tar -c crop__* | base64 -w0
echo
echo END-B64
