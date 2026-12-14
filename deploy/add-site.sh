#!/usr/bin/env bash
# Hosts (or updates) a client website exported from DiniSite Builder.
# Usage:  sudo ./add-site.sh example.com website.zip [email-for-https]
# One small VM can host many client sites: run this once per domain.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/common.sh"
need_root
DOMAIN="${1:-}"; ZIP="${2:-}"; EMAIL="${3:-}"
[ -n "$DOMAIN" ] && [ -f "$ZIP" ] || { echo "Usage: sudo ./add-site.sh example.com website.zip [email]"; exit 1; }
DOMAIN="${DOMAIN#www.}"
ROOT="/var/www/sites/$DOMAIN"
install_nginx
TMP="$(mktemp -d)"; unzip -q -o "$ZIP" -d "$TMP"
[ -f "$TMP/index.html" ] || { d="$(dirname "$(find "$TMP" -maxdepth 2 -name index.html | head -1)")"; [ -n "$d" ] && TMP="$d"; }
[ -f "$TMP/index.html" ] || { echo "No index.html found in the ZIP."; exit 1; }
rm -rf "$TMP/_source"
mkdir -p "$ROOT" && rm -rf "${ROOT:?}"/* && cp -r "$TMP/." "$ROOT/"
chmod -R a+rX "$ROOT"; fix_selinux "$ROOT"
sed -e "s#__DOMAINS__#$DOMAIN www.$DOMAIN#" -e "s#__ROOT__#$ROOT#" "$HERE/nginx-site.conf" > "/etc/nginx/conf.d/site-$DOMAIN.conf"
open_firewall
systemctl enable --now nginx >/dev/null 2>&1 || true
reload_nginx
[ -n "$EMAIL" ] && enable_https "$EMAIL" "$DOMAIN" "www.$DOMAIN"
echo "Done. $DOMAIN is live (point its DNS A record to $(public_ip))."
