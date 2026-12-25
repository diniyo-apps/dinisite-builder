#!/usr/bin/env bash
# Installs (or updates) "Deploy to this VM": one tap in the builder puts a website on this VM.
# Needs device sync installed first (dini sync install). Safe to run again. Never touches your sites or certificates.
# Usage: bash ~/dinisite-builder-src/tools/oracle-deploy.sh      (or: dini deploy install)
set -euo pipefail
R="${ROOT:-}"                                   # empty on the real VM (tests use a fake root)
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKER="$HERE/deploy/worker.mjs"; ADDSITE="$HERE/add-site.sh"
[ -f "$WORKER" ] && [ -f "$ADDSITE" ] || { echo "Cannot find the deploy files. Run: dini update   then try again."; exit 1; }
[ -f "$R/opt/dinisync/server.mjs" ] || { echo "Device sync is not installed yet. Run: dini sync install   then run this again."; exit 1; }
[ -f "$R/opt/dinisync/deploy.mjs" ] || { echo "The sync server is the old version. Run: dini sync install   then run this again."; exit 1; }
NODE="$(command -v node || true)"; [ -n "$NODE" ] || { echo "Node.js is missing. Run setup-builder.sh first."; exit 1; }
CONF="$R/etc/nginx/sites-available/dinibuilder"
[ -f "$CONF" ] && grep -q 'snippets/dinibuilder-' "$CONF" || { echo "Builder Nginx file not ready. Run: dini update   then: dini sync install"; exit 1; }
SNIP="$R/etc/nginx/snippets/dinibuilder-deploy.conf"
DIR="$R/var/lib/dinideploy"

echo "== 1/5 Tools"
command -v unzip >/dev/null || { sudo apt-get update -qq; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq unzip >/dev/null; }
command -v curl >/dev/null || { sudo apt-get update -qq; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq curl >/dev/null; }

echo "== 2/5 Folders and files"
sudo mkdir -p "$DIR/inbox" "$DIR/status" "$R/opt/dinideploy" "$R/var/www/.dinideploy-prev" "$R/var/www/.dinideploy-stage"
sudo chown -R dinisync:dinisync "$DIR" 2>/dev/null || true
sudo chmod 700 "$DIR"; sudo chmod 755 "$R/var/www/.dinideploy-prev" "$R/var/www/.dinideploy-stage"
sudo install -m 644 "$WORKER" "$R/opt/dinideploy/worker.mjs"
sudo install -m 755 "$ADDSITE" "$R/opt/dinideploy/add-site.sh"

echo "== 3/5 Background worker (lowest priority)"
sudo mkdir -p "$R/etc/systemd/system/dinisync.service.d"
sudo tee "$R/etc/systemd/system/dinisync.service.d/deploy.conf" >/dev/null <<'EOF2'
[Service]
ReadWritePaths=/var/lib/dinideploy
EOF2
sudo tee "$R/etc/systemd/system/dinideploy.service" >/dev/null <<EOF2
[Unit]
Description=DiniSite deploy worker (installs websites uploaded from the builder)

[Service]
Type=oneshot
ExecStart=$NODE /opt/dinideploy/worker.mjs
Environment=DEPLOY_DIR=/var/lib/dinideploy
Nice=19
IOSchedulingClass=idle
CPUWeight=10
MemoryMax=250M
TimeoutStartSec=300
PrivateTmp=yes
EOF2
sudo tee "$R/etc/systemd/system/dinideploy.path" >/dev/null <<'EOF2'
[Unit]
Description=Start the deploy worker when a website is uploaded

[Path]
PathExistsGlob=/var/lib/dinideploy/inbox/*.job
Unit=dinideploy.service

[Install]
WantedBy=multi-user.target
EOF2
sudo systemctl daemon-reload
sudo systemctl enable --now dinideploy.path >/dev/null 2>&1 || { echo "Could not start dinideploy.path. See: sudo journalctl -u dinideploy -n 20"; exit 1; }

echo "== 4/5 Nginx (behind your login)"
sudo mkdir -p "$R/etc/nginx/snippets"
[ -f "$SNIP" ] && sudo cp "$SNIP" "$SNIP.bak"
sudo tee "$SNIP" >/dev/null <<'NGX'
location = /api/sync/deploy/upload {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_request_buffering off;
    client_max_body_size 65m;
    proxy_read_timeout 300s;
    proxy_send_timeout 300s;
}
NGX
if sudo nginx -t 2>/dev/null; then
  sudo systemctl reload nginx
else
  sudo nginx -t || true
  if [ -f "$SNIP.bak" ]; then sudo mv -f "$SNIP.bak" "$SNIP"; else sudo mv -f "$SNIP" "$SNIP.failed"; fi
  echo "Nginx check failed, change undone. Nothing else was changed."; exit 1
fi
sudo rm -f "$SNIP.bak"

echo "== 5/5 Switch on"
sudo touch "$DIR/enabled"; sudo chown dinisync:dinisync "$DIR/enabled" 2>/dev/null || true
sudo systemctl restart dinisync
ok=0; for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fs -H 'X-DS-Sync: 1' http://127.0.0.1:8787/api/sync/deploy/info 2>/dev/null | grep -q '"enabled":true'; then ok=1; break; fi; sleep 1
done
[ "$ok" = 1 ] || { echo "Deploy did not switch on. Look at: sudo journalctl -u dinisync -n 20"; exit 1; }
echo
echo "Done. Open the builder > Export & publish > Deploy to this VM."
echo "Check any time with: dini deploy status"
