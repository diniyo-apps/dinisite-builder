#!/usr/bin/env bash
# Installs DiniSite Builder on a fresh Oracle Cloud Always-Free VM (or any Ubuntu / Oracle Linux / Debian / RHEL server).
# Usage:  sudo ./oracle-setup.sh [domain] [email-for-https]
# Re-run any time to update the app (replace the app/ folder first).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/common.sh"
need_root
DOMAIN="${1:-_}"; EMAIL="${2:-}"
ROOT=/var/www/dinisite
[ -f "$HERE/app/index.html" ] || { echo "app/ folder not found next to this script."; exit 1; }
install_nginx
mkdir -p "$ROOT" && rm -rf "${ROOT:?}"/* && cp -r "$HERE/app/." "$ROOT/"
chmod -R a+rX "$ROOT"; fix_selinux "$ROOT"
sed -e "s#__DOMAIN__#$DOMAIN#" -e "s#__ROOT__#$ROOT#" "$HERE/nginx-app.conf" > /etc/nginx/conf.d/dinisite.conf
open_firewall
systemctl enable --now nginx >/dev/null 2>&1 || true
reload_nginx
[ "$DOMAIN" != "_" ] && [ -n "$EMAIL" ] && enable_https "$EMAIL" "$DOMAIN"
echo; echo "Done. Open:  http://$( [ "$DOMAIN" = "_" ] && public_ip || echo "$DOMAIN" )"
echo "If the page does not load, open ports 80 and 443 in the Oracle console (see DEPLOY.md step 3)."
