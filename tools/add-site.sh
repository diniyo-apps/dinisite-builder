#!/usr/bin/env bash
# Put a website exported from DiniSite Builder on this VM, with its own address and free HTTPS.
#   bash ~/add-site.sh add    mysite1.duckdns.org  ~/mysite.zip     (add a site, or update it with a new ZIP)
#   bash ~/add-site.sh list
#   bash ~/add-site.sh remove mysite1.duckdns.org                    (asks you to confirm)
# Other sites and apps on this VM are not touched.
set -euo pipefail
SITES_DIR="${SITES_DIR:-/var/www/sites}"
AVAIL="${NGX_AVAIL:-/etc/nginx/sites-available}"
ENABLED="${NGX_ENABLED:-/etc/nginx/sites-enabled}"
ACME="${ACME_DIR:-/var/www/letsencrypt}"
usage() { sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
slug() { echo "$1" | tr '.' '-'; }
valid_domain() { [[ "$1" =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$ ]] && [ "${#1}" -le 100 ]; }
reload_nginx() {  # $1 = conf file to undo on failure
  if sudo nginx -t 2>/dev/null; then sudo systemctl reload nginx
  else sudo nginx -t; sudo rm -f "$ENABLED/site-$2"; echo "Nginx check failed, the new site was not switched on."; exit 1; fi
}

write_conf() {  # $1 domain  $2 slug  $3 http|https  $4 "names"
  local D="$1" S="$2" M="$3" NAMES="$4" HEAD
  if [ "$M" = http ]; then HEAD="listen 80;"; else HEAD="listen 443 ssl http2;
    ssl_certificate /etc/letsencrypt/live/$D/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$D/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;"; fi
  {
    if [ "$M" = https ]; then cat <<NGX
server {
    listen 80;
    server_name $NAMES;
    location ^~ /.well-known/acme-challenge/ { root $ACME; }
    location / { return 301 https://$D\$request_uri; }
}
NGX
    fi
    cat <<NGX
server {
    $HEAD
    server_name $NAMES;
    root $SITES_DIR/$S;
    index index.html;
    location ^~ /.well-known/acme-challenge/ { root $ACME; }
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml text/plain;
    location ~* \.(?:css|js|png|jpe?g|webp|gif|svg|ico|woff2?)\$ { expires 30d; try_files \$uri =404; }
    location / { try_files \$uri \$uri/ \$uri.html =404; }
    error_page 404 /404.html;
}
NGX
  } | sudo tee "$AVAIL/site-$S" >/dev/null
  sudo ln -sf "$AVAIL/site-$S" "$ENABLED/site-$S"
}

cmd="${1:-}"; shift || true
case "$cmd" in
list)
  echo "Sites on this VM:"; [ -d "$SITES_DIR" ] && ls -1 "$SITES_DIR" | sed 's/^/  /' || echo "  (none yet)"; exit 0 ;;
remove)
  D="${1:-}"; valid_domain "$D" || usage; S="$(slug "$D")"
  [ -d "$SITES_DIR/$S" ] || { echo "No site named $D."; exit 1; }
  echo "This will remove the site $D from the VM (its files and its Nginx site)."
  read -rp "Type the domain name again to confirm: " C
  [ "$C" = "$D" ] || { echo "Not the same. Nothing was removed."; exit 1; }
  sudo rm -f "$ENABLED/site-$S" "$AVAIL/site-$S"; sudo nginx -t 2>/dev/null && sudo systemctl reload nginx
  sudo rm -rf "${SITES_DIR:?}/$S"
  echo "Removed $D. (Your exported ZIP and project file are not affected.)"; exit 0 ;;
add) ;;
*) usage ;;
esac

D="${1:-}"; ZIP="${2:-}"
valid_domain "$D" || { echo "'$D' does not look like a domain name (example: mysite1.duckdns.org)."; exit 1; }
S="$(slug "$D")"
# ADD_SITE_KEEP_FILES=1 (used by "Deploy to this VM"): the files are already in place, only set up the web address and HTTPS.
if [ -n "${ADD_SITE_KEEP_FILES:-}" ]; then
  [ -f "$SITES_DIR/$S/index.html" ] || { echo "The site files for $D are not in place."; exit 1; }
else
  [ -f "$ZIP" ] || { echo "Cannot find the ZIP file: $ZIP"; exit 1; }
fi

echo "== 1/5 Tools =="
command -v unzip >/dev/null || { sudo apt-get update -qq; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq unzip >/dev/null; }
command -v certbot >/dev/null || { sudo apt-get update -qq; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq certbot >/dev/null; }

if [ -n "${ADD_SITE_KEEP_FILES:-}" ]; then
  echo "== 2/5 Website files already in place =="; sudo mkdir -p "$ACME"
else
  echo "== 2/5 Unpack the website =="
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  unzip -q "$ZIP" -d "$TMP"
  if [ ! -f "$TMP/index.html" ]; then   # ZIP has one top folder? use it
    ONE="$(find "$TMP" -mindepth 1 -maxdepth 1 -type d | head -2)"
    if [ "$(echo "$ONE" | wc -l)" = 1 ] && [ -f "$ONE/index.html" ]; then TMP2="$ONE"; else echo "This ZIP has no index.html. Export the website ZIP from the builder (not the project file)."; exit 1; fi
  else TMP2="$TMP"; fi
  sudo mkdir -p "$SITES_DIR/$S" "$ACME"
  sudo find "$SITES_DIR/$S" -mindepth 1 -delete
  sudo cp -r "$TMP2"/. "$SITES_DIR/$S"/
  sudo find "$SITES_DIR/$S" -type d -exec chmod 755 {} +; sudo find "$SITES_DIR/$S" -type f -exec chmod 644 {} +
  sudo chown -R www-data:www-data "$SITES_DIR/$S"
  echo "   $(find "$SITES_DIR/$S" -type f | wc -l) files"
fi

echo "== 3/5 Web address =="
NAMES="$D"
if [ -d "/etc/letsencrypt/live/$D" ]; then HAVECERT=1; else HAVECERT=0; fi
write_conf "$D" "$S" http "$NAMES"; reload_nginx "$AVAIL/site-$S" "$S"
if [ "$HAVECERT" = 1 ]; then write_conf "$D" "$S" https "$NAMES"; reload_nginx "$AVAIL/site-$S" "$S"; fi

echo "== 4/5 HTTPS certificate =="
if [ "$HAVECERT" = 0 ]; then
  IP="$(curl -fsS https://api.ipify.org || true)"; DNS="$(getent hosts "$D" | awk '{print $1}' | head -1)"
  if [ -n "$IP" ] && [ "$IP" != "$DNS" ]; then
    echo "The address $D points to '${DNS:-nothing}', but this VM is $IP."
    echo "Add a DNS A record for $D -> $IP (at DuckDNS or your domain registrar), wait a few minutes, then run this again."
    echo "The site files are already saved, so running the same command again will finish the job."
    exit 1
  fi
  WWW=""; if [[ "$D" =~ ^[a-z0-9-]+\.[a-z]{2,}$ ]] && [ "$(getent hosts "www.$D" | awk '{print $1}' | head -1)" = "$IP" ]; then WWW="-d www.$D"; NAMES="$D www.$D"; fi
  sudo certbot certonly --webroot -w "$ACME" -d "$D" $WWW --agree-tos -n --deploy-hook "systemctl reload nginx"
  write_conf "$D" "$S" https "$NAMES"; reload_nginx "$AVAIL/site-$S" "$S"
fi

echo "== 5/5 Check =="
curl -sS -o /dev/null -w "HTTPS answer: %{http_code} (200 means the site is live)\n" --resolve "$D:443:127.0.0.1" "https://$D/" || true
echo; echo "Done. Open: https://$D"
