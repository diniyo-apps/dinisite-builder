#!/bin/bash
# dini - one-word helper for the Oracle VM (phone friendly). Install: /usr/local/bin/dini
VER="2.3"
NGX=${NGX:-/etc/nginx/sites-enabled}
LE=${LE:-/etc/letsencrypt/live}
LOGD=${LOGD:-/var/log/nginx}
SELF=$(readlink -f "$0")
ok(){ echo "  OK    $*"; }
bad(){ echo "  FAIL  $*"; BAD=1; }
confirm(){ local a; read -rp "$1Type '${2:-yes}' to continue: " a || { echo; echo "Cancelled. Nothing changed."; return 1; }
  [ "$a" = "${2:-yes}" ] || { echo "Cancelled. Nothing changed."; return 1; }; }
freekb(){ df -Pk / | awk 'NR==2{print $4}'; }
hum(){ awk -v k="$1" 'BEGIN{if(k>=1048576)printf "%.1f GB",k/1048576;else if(k>=1024)printf "%.0f MB",k/1024;else printf "%d KB",k}'; }
domains(){ { echo dinibuilder.duckdns.org; awk '$1=="server_name"{for(i=2;i<=NF;i++){gsub(";","",$i); if($i!="_") print $i}}' $NGX/site-* 2>/dev/null; } | sort -u; }

status(){
  BAD=0
  echo "== Services"
  for s in nginx; do
    if systemctl is-active --quiet $s; then ok "$s running"; else bad "$s is NOT running"; fi
  done
  if systemctl cat dinisync >/dev/null 2>&1; then
    if systemctl is-active --quiet dinisync; then ok "dinisync running (device sync)"; else bad "dinisync is NOT running (run: dini sync fix)"; fi
  fi
  echo "== Nginx config"
  if sudo nginx -t >/dev/null 2>&1; then ok "config valid"; else bad "config has errors"; fi
  echo "== Firewall"
  for p in 80 443 8000; do
    if sudo iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null; then ok "port $p open"; else bad "port $p closed (run: dini fix)"; fi
  done
  echo "== Sites"
  me=$(curl -s -m 8 https://api.ipify.org)
  [ -n "$me" ] && echo "  VM public IP: $me" || bad "cannot read VM public IP"
  for d in $(domains); do
    dns=$(getent hosts $d | awk '{print $1; exit}')
    code=$(curl -s -m 8 -o /dev/null -w '%{http_code}' --resolve $d:443:127.0.0.1 https://$d/)
    msg="$d"
    if [ -n "$me" ] && [ "$dns" = "$me" ]; then :; else msg="$msg | DNS points to '${dns:-nothing}'"; BAD=1; fi
    case $code in 200|301|302|401) msg="$msg | web OK ($code)";; *) msg="$msg | web problem ($code)"; BAD=1;; esac
    f=$LE/$d/fullchain.pem
    if sudo test -f $f 2>/dev/null; then
      e=$(sudo openssl x509 -enddate -noout -in $f | cut -d= -f2)
      days=$(( ($(date -d "$e" +%s) - $(date +%s)) / 86400 ))
      msg="$msg | cert $days days"
      [ $days -lt 15 ] && BAD=1
    fi
    echo "  $msg"
  done
  echo "== Resources"
  free -m | awk '/Mem/{print "  Memory free: "$7" MB"}'
  df -h / | awk 'NR==2{print "  Disk used: "$5}'
  echo "  Load: $(cut -d' ' -f1 /proc/loadavg)"
  [ -f /var/run/reboot-required ] && echo "  Restart needed (do it at a quiet time: dini reboot)"
  echo
  if [ $BAD = 0 ]; then echo "ALL GOOD"; else echo "PROBLEMS FOUND - try: dini fix"; fi
}

open_ports(){
  n=$(sudo iptables -L INPUT -n --line-numbers | awk '/REJECT/{print $1; exit}')
  for p in 80 443 8000; do
    if ! sudo iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null; then
      if [ -n "$n" ]; then sudo iptables -I INPUT $n -p tcp --dport $p -j ACCEPT; n=$((n+1)); else sudo iptables -A INPUT -p tcp --dport $p -j ACCEPT; fi
      echo "  opened port $p"
    fi
  done
  if command -v netfilter-persistent >/dev/null; then sudo netfilter-persistent save >/dev/null 2>&1 && echo "  firewall saved"; fi
}

fix(){
  echo "Fixing..."
  open_ports
  if sudo nginx -t >/dev/null 2>&1; then sudo systemctl restart nginx && echo "  nginx restarted"; else echo "  nginx config has errors - NOT restarted"; fi
  echo
  status
  echo
  echo "If DNS is wrong, fix the IP at duckdns.org."
}

logs(){
  n=${1:-20}; [[ "$n" =~ ^[0-9]+$ ]] || n=20
  echo "== Nginx errors (last $n)"
  if sudo test -s $LOGD/error.log; then sudo tail -n "$n" $LOGD/error.log | cut -c1-170; else echo "  none"; fi
  echo "== Requests today (all sites)"
  if sudo test -f $LOGD/access.log; then
    sudo grep -h "\[$(date +%d/%b/%Y):" $LOGD/access.log | awk '{n[substr($9,1,1)]++; t++} END{ if(!t){print "  no requests yet"} else { printf "  total %d |", t; split("2 3 4 5",a," "); for(i=1;i<=4;i++) if(n[a[i]]) printf " %sxx=%d", a[i], n[a[i]]; print "" } }'
    echo "  (2xx ok, 3xx redirect, 4xx not found or denied, 5xx server error)"
  else echo "  no access log yet"; fi
}

certs(){
  echo "== Certificates"
  for d in $(domains); do
    f=$LE/$d/fullchain.pem; sudo test -f $f 2>/dev/null || continue
    e=$(sudo openssl x509 -enddate -noout -in $f | cut -d= -f2)
    days=$(( ($(date -d "$e" +%s) - $(date +%s)) / 86400 ))
    printf "  %-34s %3d days left (until %s)\n" "$d" "$days" "$(date -d "$e" +'%d %b %Y')"
  done
  if systemctl is-active --quiet certbot.timer; then ok "auto-renew is on"; else bad "auto-renew is OFF"; fi
  if [ "$1" = test ]; then echo "== Renewal test (safe, takes about a minute)"; sudo certbot renew --dry-run 2>&1 | tail -n 12; else echo "  Tip: dini certs test  (tries a renewal without changing anything)"; fi
}

security(){
  echo "== Logged in now"; who | awk '{print "  "$1" from "$NF" since "$3" "$4}'
  echo "== Last logins"; last -n 6 -a 2>/dev/null | head -n 6 | sed 's/^/  /'
  echo "== Failed SSH attempts, last 24 hours"
  j=$(sudo journalctl -u ssh -u sshd --since "24 hours ago" --no-pager 2>/dev/null | grep -E "Invalid user|Failed password|authentication failure")
  echo "  $(printf '%s' "$j" | grep -c .) attempts"
  printf '%s' "$j" | grep -oE "from [0-9a-fA-F:.]+" | sort | uniq -c | sort -rn | head -n 3 | awk '{print "  "$1" tries from "$3}'
  pw=$(sudo sshd -T 2>/dev/null | awk '/^passwordauthentication/{print $2}')
  if [ "$pw" = no ]; then ok "SSH password login is off (keys only)"; elif [ -z "$pw" ]; then echo "  (could not read the SSH setting)"; else bad "SSH password login is ON"; fi
  echo "  Ports listening: $(ss -tlnH 2>/dev/null | awk '{print $4}' | sed 's/.*://' | sort -un | tr '\n' ' ')"
}

disk(){
  echo "== Free space"; df -h / | awk 'NR==2{print "  Used "$3" of "$2" ("$5"), "$4" free"}'
  echo "== Biggest folders on the disk"; sudo du -xh --max-depth=1 / 2>/dev/null | sort -rh | sed -n '2,8p' | sed 's/^/  /'
  echo "== Biggest in /var"; sudo du -xh --max-depth=1 /var 2>/dev/null | sort -rh | sed -n '2,5p' | sed 's/^/  /'
  echo "== Biggest in your home"; du -xh --max-depth=1 "$HOME" 2>/dev/null | sort -rh | sed -n '2,5p' | sed 's/^/  /'
}

clean(){
  echo "This frees space by removing:"
  echo "  - downloaded package files ($(sudo du -sh /var/cache/apt 2>/dev/null | cut -f1))"
  echo "  - system logs older than 14 days ($(sudo journalctl --disk-usage 2>/dev/null | grep -oE '[0-9.]+[KMGT]' | head -1) now)"
  echo "  - old compressed logs (30+ days) and temp files (7+ days)"
  echo "  - the npm download cache"
  echo "It does NOT touch your sites, certificates or settings."
  confirm "" yes || return
  before=$(freekb)
  sudo apt-get clean
  sudo journalctl --vacuum-time=14d >/dev/null 2>&1
  sudo find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' -o -name '*.old' \) -mtime +30 -delete 2>/dev/null
  sudo find /tmp -xdev -type f -atime +7 -delete 2>/dev/null
  command -v npm >/dev/null && npm cache clean --force >/dev/null 2>&1
  after=$(freekb); g=$((after-before)); [ $g -lt 0 ] && g=0
  echo "Done. Freed about $(hum $g)."
  df -h / | awk 'NR==2{print "Disk: "$5" used, "$4" free"}'
}

backup(){
  d=$HOME/backups; mkdir -p "$d"; chmod 700 "$d"
  [ "$(freekb)" -gt 400000 ] || { echo "Less than 400 MB free. Run: dini clean"; return 1; }
  f=$d/dini-backup-$(date +%Y%m%d-%H%M).tar.gz
  echo "Saving backup..."
  h=${HOME#/}
  sudo tar -czf "$f" --ignore-failed-read -C "${ROOT:-/}" var/www/sites etc/nginx/sites-available etc/nginx/snippets etc/nginx/conf.d etc/nginx/.dinibuilder.htpasswd etc/letsencrypt etc/cron.d/dini-health usr/local/bin/dini usr/local/bin/dini-health.sh var/lib/dinihealth/history.csv var/lib/dinisync etc/systemd/system/dinisync.service $h/setup-builder.sh $h/health-setup.sh $h/add-site.sh 2>/dev/null
  sudo chown "$(id -u):$(id -g)" "$f"; chmod 600 "$f"
  ls -1t "$d"/dini-backup-*.tar.gz 2>/dev/null | tail -n +6 | xargs -r rm -f
  echo "Saved: $f ($(du -h "$f" | cut -f1))"
  echo "Newest 5 backups are kept in ~/backups."
  echo "To copy it to your phone: Termius > SFTP > backups folder."
  echo "It holds your certificate keys and login hash: keep it private (no WhatsApp or email)."
}

zips(){
  d=$HOME
  case "$1" in
  ""|list)
    echo "== ZIP files in your home folder"
    n=$(find "$d" -maxdepth 1 -type f -iname '*.zip' | wc -l)
    [ "$n" -gt 0 ] || { echo "  none"; return; }
    find "$d" -maxdepth 1 -type f -iname '*.zip' -printf '%TY-%Tm-%Td\t%s\t%f\n' | sort | awk -F'\t' '{printf "  %s  %6.1f MB  %s\n",$1,$2/1048576,$3}'
    echo "  Total: $n file(s). Live sites keep their own copy, so old ZIPs are safe to remove."
    echo "  Remove old ones: dini zips clean [DAYS]   (default 7 days)";;
  clean)
    days=${2:-7}
    case $days in ''|*[!0-9]*) echo "Days must be a number. Example: dini zips clean 14"; return 1;; esac
    list=$(find "$d" -maxdepth 1 -type f -iname '*.zip' -mtime +"$days" -printf '%f\n' | sort)
    [ -n "$list" ] || { echo "No ZIP files older than $days days."; return; }
    echo "These ZIP files are older than $days days and will be deleted:"
    echo "$list" | sed 's/^/  - /'
    echo "Your live sites are not touched."
    confirm "" yes || return
    find "$d" -maxdepth 1 -type f -iname '*.zip' -mtime +"$days" -delete
    echo "Done. Deleted $(echo "$list" | wc -l) file(s)."
    df -h / | awk 'NR==2{print "Disk: "$5" used, "$4" free"}';;
  *) echo "Usage: dini zips [list|clean [DAYS]]";;
  esac
}

sync_cmd(){
  D=${SYNC_DIR:-/var/lib/dinisync}
  case "$1" in
  install)
    f=$(find "$HOME/dinisite-builder-src" -maxdepth 3 -name oracle-sync.sh 2>/dev/null | head -1)
    [ -n "$f" ] || { echo "Installer not found. Upload the new builder zip to GitHub, run: dini update, then try again."; return 1; }
    bash "$f";;
  fix)
    sudo systemctl restart dinisync && sleep 2
    if systemctl is-active --quiet dinisync; then ok "dinisync running"; else bad "still not running. See: sudo journalctl -u dinisync -n 20"; fi;;
  ""|status)
    systemctl cat dinisync >/dev/null 2>&1 || { echo "Device sync is not installed. Run: dini sync install"; return 1; }
    echo "== Device sync"
    if systemctl is-active --quiet dinisync; then ok "service running"; else bad "service NOT running (run: dini sync fix)"; fi
    if curl -fs -m 5 -H 'X-DS-Sync: 1' http://127.0.0.1:8787/api/sync/ping >/dev/null; then ok "answers requests"; else bad "does not answer"; fi
    if sudo test -f "$D/index.json"; then
      sudo node -e 'const i=Object.values(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).items||{});const a=i.filter(x=>!x.deleted);const mb=a.reduce((n,x)=>n+(x.size||0),0)/1048576;console.log("  Projects: "+a.length+" ("+mb.toFixed(1)+" MB), removed: "+(i.length-a.length));a.sort((x,y)=>y.savedAt-x.savedAt).slice(0,5).forEach(x=>console.log("   - "+x.name+"  saved "+new Date(x.savedAt).toLocaleString("en-GB",{timeZone:"Asia/Colombo"})))' "$D/index.json"
    else echo "  Projects: none yet"; fi
    echo "  Disk used: $(sudo du -sh "$D" 2>/dev/null | cut -f1). Free it with: dini sync clean";;
  clean)
    systemctl is-active --quiet dinisync || { echo "Sync is not running. Run: dini sync fix"; return 1; }
    echo "This deletes older copies of projects and projects removed more than 7 days ago, on the server only."
    echo "Your current projects are not touched."
    confirm "" yes || return
    curl -fs -m 60 -X POST -H 'X-DS-Sync: 1' -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:8787/api/sync/clean | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{const j=JSON.parse(d);console.log("Done. Freed about "+(j.freed/1048576).toFixed(1)+" MB, removed "+j.purged+" old project record(s).")}catch{console.log("Clean failed.")}})';;
  limits)
    systemctl is-active --quiet dinisync || { echo "Sync is not running. Run: dini sync fix"; return 1; }
    if [ -n "$2" ]; then
      [ $# -eq 5 ] || { echo "Usage: dini sync limits MAXPROJECT_MB MAXTOTAL_MB COPIES MINFREE_MB   (example: dini sync limits 20 1000 1 1024)"; return 1; }
      for v in "$2" "$3" "$4" "$5"; do case $v in ''|*[!0-9]*) echo "Numbers only, please."; return 1;; esac; done
      curl -fs -m 20 -X POST -H 'X-DS-Sync: 1' -H 'Content-Type: application/json' -d "{\"maxMb\":$2,\"maxTotalMb\":$3,\"keepHistory\":$4,\"minFreeMb\":$5}" http://127.0.0.1:8787/api/sync/config >/dev/null || { echo "Could not save."; return 1; }
      echo "Saved."
    fi
    curl -fs -m 10 -H 'X-DS-Sync: 1' http://127.0.0.1:8787/api/sync/stats | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const l=JSON.parse(d).limits;console.log("Biggest project: "+l.maxMb+" MB\nAll projects:    "+l.maxTotalMb+" MB\nOlder copies:    "+l.keepHistory+" per project\nKeep disk free:  "+l.minFreeMb+" MB\nChange: dini sync limits MAXPROJECT MAXTOTAL COPIES MINFREE")})';;
  *) echo "Usage: dini sync [status|clean|limits|install|fix]";;
  esac
}

upgrade(){
  if command -v tmux >/dev/null && [ -z "$TMUX" ]; then exec tmux new-session -A -s dini-upgrade "$SELF upgrade; echo; read -rp 'Press Enter to close. '"; fi
  echo "Checking for updates..."
  sudo apt-get update -qq 2>&1 | tail -n 2
  n=$(apt list --upgradable 2>/dev/null | grep -c upgradable)
  [ "$n" -gt 0 ] || { ok "Everything is up to date"; return; }
  echo "$n updates are waiting."
  confirm "Install them now? " yes || return
  sudo DEBIAN_FRONTEND=noninteractive apt-get -y -o Dpkg::Options::=--force-confold upgrade
  echo
  if [ -f /var/run/reboot-required ]; then echo "A restart is needed. Run: dini reboot (at a quiet time)"; else echo "No restart needed."; fi
  status
}

reboot_vm(){
  if [ -f /var/run/reboot-required ]; then echo "Updates are waiting for a restart."; else echo "No restart is required right now."; fi
  echo "Your sites will be offline for about 1-2 minutes."
  confirm "" reboot || return
  open_ports
  echo "Restarting now. Reconnect in 2 minutes and run: dini status"
  sudo systemctl reboot
}

update(){
  echo "Updating the builder. Keep the screen on, takes a few minutes."
  if command -v tmux >/dev/null && [ -z "$TMUX" ]; then
    tmux new-session -A -s dini-update "bash $HOME/setup-builder.sh; echo; read -rp 'Finished. Press Enter to close. '"
  else
    bash $HOME/setup-builder.sh
  fi
}

show_help(){
  case "$1" in
  "") cat <<'H'
dini - helper for your Oracle VM          Usage: dini <command> [options]

CHECK
  status            Health check: services, firewall, sites, memory, disk
  logs [N]          Last N Nginx errors (default 20) and today's request counts
  certs [test]      Certificate days left. "test" tries a renewal safely
  security          Logins, failed SSH attempts, open ports
  disk              Free space and the biggest folders
FIX
  fix               Reopen ports 80/443/8000, restart Nginx, then run status
FILES
  zips [clean [DAYS]]         List old site ZIPs in your home folder, or delete those older than DAYS (default 7)
DEVICE SYNC
  sync [status|clean|limits|install|fix]   Check, free space, set limits, install or restart sync
SITES
  sites             List your sites
  add DOMAIN ZIP    Add a site (or update it with a new ZIP)
  remove DOMAIN     Remove a site (asks you to type the domain)
MAINTAIN
  clean             Free disk space (asks first)
  backup            Save sites, certificates and settings to ~/backups
  upgrade           Install Ubuntu updates (asks first)
  reboot            Restart the VM (you type "reboot" to confirm)
  update            Update the builder app
OTHER
  help [command]    This list, or details for one command
  version           Show the dini version
  (no command)      Number menu

Examples:  dini status      dini logs 50      dini certs test
           dini add rison.example.com ~/site.zip      dini help clean
H
  ;;
  status) echo "dini status - checks nginx, config, firewall, each site (DNS, web, certificate), memory, disk. Changes nothing." ;;
  fix) echo "dini fix - reopens ports 80/443/8000 if missing, saves the firewall, restarts Nginx (only if its config is valid), then runs status." ;;
  logs) echo "dini logs [N] - last N lines of the Nginx error log (default 20) and how many requests came today. Changes nothing. Example: dini logs 50" ;;
  certs) echo "dini certs [test] - days left on each certificate and whether auto-renew is on. With 'test' it runs a safe renewal rehearsal." ;;
  security) echo "dini security - who is logged in, last logins, failed SSH attempts in 24 hours, whether SSH passwords are off, open ports. Changes nothing." ;;
  disk) echo "dini disk - free space and the biggest folders. Changes nothing." ;;
  zips) echo "dini zips - lists the site ZIP files in your home folder with size and date. 'dini zips clean 14' deletes the ones older than 14 days after showing the list and asking you to type yes. Live sites are never touched." ;;
  sync) echo "dini sync - shows if project sync is running, how many projects it holds and the newest saves. 'dini sync install' sets it up (after dini update). 'dini sync clean' frees server space (asks first). 'dini sync limits' shows or sets the limits. 'dini sync fix' restarts it." ;;
  sites) echo "dini sites - lists the sites hosted on this VM." ;;
  add) echo "dini add DOMAIN ZIP - hosts a website ZIP on a domain (gets the HTTPS certificate too). Run again with a new ZIP to update it. Example: dini add rison1.duckdns.org ~/rison-website.zip" ;;
  remove) echo "dini remove DOMAIN - removes a site. You must type the domain to confirm." ;;
  clean) echo "dini clean - removes package download files, old logs and temp files, and the npm cache. Never touches sites or certificates. Asks you to type 'yes' first." ;;
  backup) echo "dini backup - saves sites, Nginx settings, certificates, helper scripts and health history to ~/backups. Keeps the newest 5. The file is private to you." ;;
  upgrade) echo "dini upgrade - lists waiting Ubuntu updates, asks 'yes', installs them, then runs status. Runs in tmux so a dropped connection will not stop it (run dini upgrade again to reconnect)." ;;
  reboot) echo "dini reboot - restarts the VM. Type 'reboot' to confirm. Sites are offline about 1-2 minutes. Firewall rules are saved first." ;;
  update) echo "dini update - updates the builder app from GitHub (runs your setup-builder.sh). Runs in tmux." ;;
  *) echo "No help for '$1'. Try: dini help" ;;
  esac
}

menu(){
  cat <<'M'
DINI MENU
  1 status     2 fix        3 logs       4 certs
  5 security   6 disk       7 sites      8 clean
  9 backup    10 upgrade   11 reboot    12 update
  h help       q quit
M
  read -rp "> " c
  set -- status fix logs certs security disk sites clean backup upgrade reboot update
  case $c in
    [1-9]|1[0-2]) exec "$SELF" "${!c}";;
    h) show_help;;
  esac
}

cmd=${1:-menu}; shift 2>/dev/null
case "$cmd" in
  menu) menu;;
  help|-h|--help) show_help "$1";;
  version|-v|--version) echo "dini $VER";;
  status) status;;
  fix) fix;;
  logs) logs "$1";;
  certs) certs "$1";;
  security) security;;
  disk) disk;;
  zips) zips "$@";;
  sync) sync_cmd "$@";;
  sites) bash "$HOME/add-site.sh" list;;
  add|remove) bash "$HOME/add-site.sh" "$cmd" "$@";;
  clean) clean;;
  backup) backup;;
  upgrade) upgrade;;
  reboot) reboot_vm;;
  update) update;;
  *) echo "dini: unknown command '$cmd'"; echo "Try: dini help"; exit 1;;
esac
