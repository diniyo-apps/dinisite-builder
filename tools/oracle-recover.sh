#!/usr/bin/env bash
# Builds DiniSite Builder (and optionally your sites) on a NEW Ubuntu VM.
#   First time (no backup):   bash oracle-recover.sh
#   Recovery from a backup:   bash oracle-recover.sh ~/dini-backup-XXXX.tar.gz
# Safe to run again. It never deletes anything.
set -euo pipefail
BK="${1:-}"
REPO="${REPO:-https://github.com/diniyo-apps/dinisite-builder.git}"
SRC="$HOME/dinisite-builder-src"
DINI_BIN="${DINI_BIN:-/usr/local/bin/dini}"      # (tests replace these three)
SETUP_SH="${SETUP_SH:-$HOME/setup-builder.sh}"
SYNC_SH="${SYNC_SH:-}"
DEPLOY_SH="${DEPLOY_SH:-}"
say() { printf '\n== %s ==\n' "$1"; }
die() { echo "STOP: $*" >&2; exit 1; }

[ "$(id -u)" -ne 0 ] || die "Run this as the normal user (ubuntu), not root. Do not use sudo in front of it."
if [ -n "$BK" ]; then
  [ -f "$BK" ] || die "Backup file not found: $BK"
  gzip -t "$BK" 2>/dev/null || die "That backup file is damaged or not a .tar.gz."
fi
curl -fsS -m 15 -o /dev/null https://github.com || die "No internet access to GitHub from this VM."
[ "$(df -Pk / | awk 'NR==2{print $4}')" -gt 1500000 ] || die "Less than 1.5 GB free disk space."

say "1/8 Extra memory (swap)"
if ! swapon --show | grep -q .; then
  sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

say "2/8 Programs (Nginx, certificates, Node, firewall saver)"
sudo apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nginx git apache2-utils certbot curl ca-certificates tmux iptables-persistent >/dev/null
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - >/dev/null
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs >/dev/null
fi
sudo rm -f /etc/nginx/sites-enabled/default
sudo mkdir -p /var/www/dinibuilder /var/www/letsencrypt /var/www/sites
sudo systemctl enable nginx >/dev/null 2>&1 || true

say "3/8 Open the web ports (80, 443, 8000) on this VM"
n=$(sudo iptables -L INPUT -n --line-numbers | awk '/REJECT/{print $1; exit}')
for p in 80 443 8000; do
  if ! sudo iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null; then
    if [ -n "$n" ]; then sudo iptables -I INPUT "$n" -p tcp --dport $p -j ACCEPT; n=$((n+1)); else sudo iptables -A INPUT -p tcp --dport $p -j ACCEPT; fi
  fi
done
sudo netfilter-persistent save >/dev/null 2>&1 || true

say "4/8 Get the builder files from GitHub"
if [ -d "$SRC/.git" ]; then git -C "$SRC" pull --ff-only -q; else git clone -q --depth 1 "$REPO" "$SRC"; fi
TOOLS="$(dirname "$(find "$SRC" -maxdepth 3 -name oracle-setup.sh -not -path '*/node_modules/*' | head -1)")"
[ -f "$TOOLS/oracle-setup.sh" ] || die "Could not find the setup files in the repo."
cp "$TOOLS/oracle-setup.sh" "$HOME/setup-builder.sh"
cp "$TOOLS/add-site.sh" "$HOME/add-site.sh"
sudo install -m 755 "$TOOLS/dini.sh" /usr/local/bin/dini

if [ -n "$BK" ]; then
  say "5/8 Bring back your sites, login, certificates and projects"
  "$DINI_BIN" restore "$BK" all --yes
else
  say "5/8 No backup given: a fresh start (you will choose a login and get a certificate in step 6)"
fi

say "6/8 Build the builder and set up the web server (a few minutes)"
bash "$SETUP_SH"

say "7/8 Device sync and Deploy to this VM"
bash "${SYNC_SH:-$TOOLS/oracle-sync.sh}"
bash "${DEPLOY_SH:-$TOOLS/oracle-deploy.sh}" || echo "  (Deploy to this VM setup skipped: run later with: dini deploy install)"

say "8/8 Check"
[ -f "$HOME/health-setup.sh" ] && { bash "$HOME/health-setup.sh" || echo "  (health page setup skipped: run it later if you need it)"; }
sudo nginx -t
sudo systemctl reload nginx
IP="$(curl -fsS -m 8 https://api.ipify.org || true)"
echo "This VM's public IP: ${IP:-unknown}"
for d in $(awk '$1=="server_name"{for(i=2;i<=NF;i++){gsub(";","",$i); if($i!="_") print $i}}' /etc/nginx/sites-enabled/* 2>/dev/null | sort -u); do
  dns="$(getent hosts "$d" | awk '{print $1; exit}')"
  if [ -n "$IP" ] && [ "$dns" = "$IP" ]; then echo "  OK    $d points here"; else echo "  FIX   $d points to '${dns:-nothing}', not here. Set its IP to $IP at duckdns.org"; fi
done
echo
echo "Next: run  dini status  (some lines stay red until DuckDNS points to this VM)."
echo "Also check in the Oracle console that ports 80 and 443 are allowed (Networking > Security List)."
