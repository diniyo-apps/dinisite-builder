#!/usr/bin/env bash
# DiniSite Builder on an Ubuntu VM: builds the app, serves it with Nginx, adds a password login and free HTTPS.
# Safe to run again: it updates the app and keeps your password and certificate.
# Your other sites and apps on this VM are not touched (only new files are added).
set -euo pipefail
DOMAIN="dinibuilder.duckdns.org"
REPO="https://github.com/diniyo-apps/dinisite-builder.git"
SRC="$HOME/dinisite-builder-src"
WEB="/var/www/dinibuilder"
AUTHF="/etc/nginx/.dinibuilder.htpasswd"
CONF="/etc/nginx/sites-available/dinibuilder"
say() { printf '\n== %s ==\n' "$1"; }

say "1/7 Extra memory (swap)"
if ! swapon --show | grep -q .; then
  sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

say "2/7 Tools"
sudo apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git apache2-utils certbot curl ca-certificates >/dev/null
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - >/dev/null
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs >/dev/null
fi

say "3/7 Get and build the builder (takes a few minutes)"
if [ -d "$SRC/.git" ]; then git -C "$SRC" pull --ff-only -q; else git clone -q --depth 1 "$REPO" "$SRC"; fi
PKG="$(find "$SRC" -maxdepth 2 -name package.json -not -path '*/node_modules/*' | head -1)"
[ -n "$PKG" ] || { echo "Could not find package.json in the repo"; exit 1; }
cd "$(dirname "$PKG")"
export NODE_OPTIONS=--max-old-space-size=600
npm ci --no-audit --no-fund --silent || npm install --no-audit --no-fund --silent
npm run build --silent
[ -f dist/index.html ] || { echo "Build did not produce dist/index.html"; exit 1; }
sudo mkdir -p "$WEB" /var/www/letsencrypt
sudo find "$WEB" -mindepth 1 -delete
sudo cp -r dist/. "$WEB"/
sudo chown -R www-data:www-data "$WEB"

say "4/7 Password login"
if [ ! -f "$AUTHF" ]; then
  read -rp "Choose a username: " U
  sudo htpasswd -B -c "$AUTHF" "$U"
  sudo chown root:www-data "$AUTHF"; sudo chmod 640 "$AUTHF"
fi

say "5/7 Web server"
sudo tee /etc/nginx/conf.d/dinibuilder-limit.conf >/dev/null <<'NGX'
limit_req_zone $binary_remote_addr zone=dinibuilder:10m rate=5r/s;
NGX
write_site() {  # $1 = http | https
  if [ "$1" = http ]; then HEAD="listen 80;"; else HEAD="listen 443 ssl http2;
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;"; fi
  { if [ "$1" = https ]; then cat <<NGX
server {
    listen 80;
    server_name $DOMAIN;
    location ^~ /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
    location / { return 301 https://\$host\$request_uri; }
}
NGX
  fi
  cat <<NGX
server {
    $HEAD
    server_name $DOMAIN;
    root $WEB;
    index index.html;
    location ^~ /.well-known/acme-challenge/ { root /var/www/letsencrypt; auth_basic off; }
    auth_basic "DiniSite Builder";
    auth_basic_user_file $AUTHF;
    limit_req zone=dinibuilder burst=30 nodelay;
    include /etc/nginx/snippets/dinibuilder-*.conf;
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;
    location = /__status { auth_basic off; add_header x-ds-auth 1 always; default_type application/json; return 200 '{"protected":true}'; }
    location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
    location = /sw.js { add_header Cache-Control "no-cache"; }
    location / { try_files \$uri /index.html; add_header Cache-Control "no-cache"; }
}
NGX
  } | sudo tee "$CONF" >/dev/null
  sudo ln -sf "$CONF" /etc/nginx/sites-enabled/dinibuilder
  if sudo nginx -t 2>/dev/null; then sudo systemctl reload nginx
  else sudo nginx -t; sudo rm -f /etc/nginx/sites-enabled/dinibuilder; echo "Nginx config failed, change undone."; exit 1; fi
}
if [ -d "/etc/letsencrypt/live/$DOMAIN" ]; then write_site https; else write_site http; fi

say "6/7 HTTPS certificate"
if [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
  IP="$(curl -fsS https://api.ipify.org || true)"; DNS="$(getent hosts "$DOMAIN" | awk '{print $1}' | head -1)"
  [ -z "$IP" ] || [ "$IP" = "$DNS" ] || { echo "DuckDNS points to '$DNS' but this VM is '$IP'. Fix the IP at duckdns.org and run again."; exit 1; }
  read -rp "Your email (for certificate alerts): " E
  sudo certbot certonly --webroot -w /var/www/letsencrypt -d "$DOMAIN" -m "$E" --agree-tos --no-eff-email -n --deploy-hook "systemctl reload nginx"
  write_site https
fi

say "7/7 Check"
curl -sS -o /dev/null -w "HTTPS answer: %{http_code} (401 means the login is working)\n" "https://$DOMAIN/" || true
echo; echo "Done. Open: https://$DOMAIN"
