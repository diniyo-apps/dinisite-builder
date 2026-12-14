# shared helpers (sourced by the other scripts)
need_root() { [ "$(id -u)" = 0 ] || { echo "Please run with sudo."; exit 1; }; }

install_nginx() {
  if command -v nginx >/dev/null 2>&1 && command -v unzip >/dev/null 2>&1; then return; fi
  echo "-> Installing nginx..."
  if command -v apt-get >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -y && apt-get install -y nginx unzip
    rm -f /etc/nginx/sites-enabled/default
  elif command -v dnf >/dev/null 2>&1; then dnf install -y nginx unzip
  elif command -v yum >/dev/null 2>&1; then yum install -y nginx unzip
  else echo "Unsupported system. Install nginx + unzip by hand, then run this again."; exit 1; fi
  systemctl enable nginx
}

# Oracle Cloud images block ports 80/443 inside the VM as well as in the cloud console.
open_firewall() {
  if command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld; then
    firewall-cmd --permanent --add-service=http --add-service=https >/dev/null && firewall-cmd --reload >/dev/null
  elif command -v iptables >/dev/null 2>&1; then
    for p in 80 443; do iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport $p -j ACCEPT; done
    if command -v netfilter-persistent >/dev/null 2>&1; then netfilter-persistent save >/dev/null 2>&1 || true
    elif [ -d /etc/iptables ]; then iptables-save > /etc/iptables/rules.v4 || true
    elif [ -d /etc/sysconfig ]; then iptables-save > /etc/sysconfig/iptables || true; fi
  fi
}

fix_selinux() { command -v restorecon >/dev/null 2>&1 && restorecon -R "$1" 2>/dev/null || true; }

reload_nginx() { nginx -t && (systemctl reload nginx 2>/dev/null || systemctl restart nginx); }

enable_https() { # $1=email  rest = domains
  local email="$1"; shift
  if ! command -v certbot >/dev/null 2>&1; then
    if command -v apt-get >/dev/null 2>&1; then apt-get install -y certbot python3-certbot-nginx
    else dnf install -y certbot python3-certbot-nginx || { echo "Could not install certbot automatically (see DEPLOY.md)."; return; }; fi
  fi
  local args=(); for d in "$@"; do args+=(-d "$d"); done
  certbot --nginx "${args[@]}" -m "$email" --agree-tos -n --redirect || echo "HTTPS step failed. Check that the domain points to this server's IP, then run again."
}

public_ip() { curl -s -m 5 https://api.ipify.org 2>/dev/null || curl -s -m 5 ifconfig.me 2>/dev/null || echo "<your-server-ip>"; }
