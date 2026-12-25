#!/usr/bin/env bash
# Installs (or updates) the DiniSite sync server on the Oracle VM, behind your existing Nginx login.
# Safe to run again: it only adds its own files and never touches your sites or certificates.
# Usage: bash ~/dinisite-builder-src/tools/oracle-sync.sh
set -euo pipefail
R="${ROOT:-}"                                   # empty on the real VM (tests use a fake root)
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$HERE/sync/server.mjs"
CONF="$R/etc/nginx/sites-available/dinibuilder"
SNIP="$R/etc/nginx/snippets/dinibuilder-sync.conf"
UNIT="$R/etc/systemd/system/dinisync.service"
[ -f "$SRC" ] && [ -f "$HERE/sync/deploy.mjs" ] || { echo "Cannot find $SRC. Run: dini update   (it downloads the newest builder files first)"; exit 1; }
[ -f "$CONF" ] || { echo "Builder site not found. Run setup-builder.sh first."; exit 1; }
NODE="$(command -v node || true)"; [ -n "$NODE" ] || { echo "Node.js is missing. Run setup-builder.sh first."; exit 1; }
grep -q 'snippets/dinibuilder-' "$CONF" || { echo "Your Nginx file has no snippets line. Run: dini update   then try again."; exit 1; }

echo "== 1/4 Sync server files"
getent passwd dinisync >/dev/null || sudo useradd --system --no-create-home --shell /usr/sbin/nologin dinisync
sudo mkdir -p "$R/opt/dinisync" "$R/var/lib/dinisync"
sudo install -m 644 "$SRC" "$R/opt/dinisync/server.mjs"
sudo install -m 644 "$HERE/sync/deploy.mjs" "$R/opt/dinisync/deploy.mjs"
sudo chown -R dinisync:dinisync "$R/var/lib/dinisync" 2>/dev/null || true
sudo chmod 700 "$R/var/lib/dinisync"

echo "== 2/4 Service"
sudo tee "$UNIT" >/dev/null <<UNITEOF
[Unit]
Description=DiniSite sync server (keeps your projects the same on every device)
After=network.target

[Service]
ExecStart=$NODE /opt/dinisync/server.mjs
Environment=PORT=8787 HOST=127.0.0.1 SYNC_DIR=/var/lib/dinisync
User=dinisync
Group=dinisync
Restart=always
RestartSec=3
MemoryMax=300M
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=/var/lib/dinisync

[Install]
WantedBy=multi-user.target
UNITEOF
sudo systemctl daemon-reload
sudo systemctl enable dinisync >/dev/null 2>&1 || true
sudo systemctl restart dinisync
for i in 1 2 3 4 5 6 7 8 9 10; do
  curl -fs -H 'X-DS-Sync: 1' http://127.0.0.1:8787/api/sync/ping >/dev/null 2>&1 && break
  sleep 1
done
curl -fs -H 'X-DS-Sync: 1' http://127.0.0.1:8787/api/sync/ping >/dev/null 2>&1 || { echo "The sync service did not start. Look at: sudo journalctl -u dinisync -n 20"; exit 1; }

echo "== 3/4 Nginx (behind your login)"
sudo mkdir -p "$R/etc/nginx/snippets"
[ -f "$SNIP" ] && sudo cp "$SNIP" "$SNIP.bak"
sudo tee "$SNIP" >/dev/null <<'NGX'
location /api/sync/ {
    proxy_pass http://127.0.0.1:8787/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_request_buffering off;
    client_max_body_size 45m;
    proxy_read_timeout 180s;
    proxy_send_timeout 180s;
}
NGX
if sudo nginx -t 2>/dev/null; then
  sudo systemctl reload nginx
else
  sudo nginx -t || true
  if [ -f "$SNIP.bak" ]; then sudo mv -f "$SNIP.bak" "$SNIP"; else sudo rm -f "$SNIP"; fi
  echo "Nginx check failed, change undone. Nothing else was changed."; exit 1
fi
sudo rm -f "$SNIP.bak"

echo "== 4/4 dini helper"
if [ -f "$HERE/dini.sh" ]; then
  sudo install -m 755 "$HERE/dini.sh" "$R/usr/local/bin/dini.new" && sudo mv -f "$R/usr/local/bin/dini.new" "$R/usr/local/bin/dini"
  echo "dini updated to $(grep -m1 '^VER=' "$HERE/dini.sh" | cut -d'"' -f2)"
fi
code=$(curl -s -o /dev/null -w '%{http_code}' --resolve dinibuilder.duckdns.org:443:127.0.0.1 -H 'X-DS-Sync: 1' https://dinibuilder.duckdns.org/api/sync/ping || true)
echo
echo "Done. Sync server is running."
echo "Check through Nginx: HTTP $code (401 is right: it asks for your login)."
echo "Now open the builder on each device, sign in, and your projects will sync by themselves."
