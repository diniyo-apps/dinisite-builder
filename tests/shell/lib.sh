# Test helpers for dini backup/restore. NOTHING here deletes anything: every test makes a brand-new folder.
S="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$S/../.." && pwd)"
W=${DINI_TEST_WORK:-${TMPDIR:-/tmp}/dini-shell-tests}; mkdir -p "$W"
DINI=$REPO/tools/dini.sh
PASS=0; FAIL=0
t(){ if [ "$2" = 0 ]; then PASS=$((PASS+1)); echo "PASS $1"; else FAIL=$((FAIL+1)); echo "FAIL $1"; fi; }
chk(){ eval "$2" >/dev/null 2>&1; t "$1" $?; }
inbox(){ case "$1" in "$W"/*) return 0;; *) echo "REFUSED path outside sandbox: $1"; return 1;; esac; }
rmf(){ inbox "$1" && rm -f -- "$1"; }                       # delete ONE file, only inside the sandbox
trash(){ inbox "$1" && mkdir -p "$W/trash" && mv -- "$1" "$W/trash/$(date +%s%N)"; }   # "delete" a folder by moving it aside
mkbin(){ B=$1; mkdir -p $B
printf '#!/bin/bash\nexec env "$@"\n' > $B/sudo
cat > $B/systemctl <<'X'
#!/bin/bash
echo "systemctl $*" >> $ST/log
case "$1" in is-active) [ -e "$ST/active-${@: -1}" ]; exit $?;; stop) rm -f "$ST/active-$2";; start) touch "$ST/active-$2";; esac; exit 0
X
cat > $B/nginx <<'X'
#!/bin/bash
[ -e "$ST/nginx_fail" ] && { echo "nginx: [emerg] bad config" >&2; exit 1; }; exit 0
X
cat > $B/iptables <<'X'
#!/bin/bash
R=$ST/rules; touch $R
case "$1" in -C) grep -qx "ACCEPT $6" $R; exit $?;; -L) i=1; echo h; echo h; while read l; do echo "$i $l"; i=$((i+1)); done < $R;; -I) sed -i "${3}i ACCEPT $7" $R;; -A) echo "ACCEPT $6" >> $R;; esac
X
printf '#!/bin/bash\nexit 0\n' > $B/netfilter-persistent
cat > $B/getent <<'X'
#!/bin/bash
if [ "$1" = passwd ]; then [ -e "$ST/user-$2" ] && echo "$2:x:1:1::/:/bin/false" && exit 0; exit 2; fi; echo "1.2.3.4 $2"
X
chmod +x $B/*; }
newdir(){ mktemp -d "$W/vm.XXXXXX"; }
skeleton(){ V=$(newdir); mkdir -p $V/root/etc/nginx/sites-available $V/root/etc/nginx/sites-enabled $V/root/var/www $V/home $V/st $V/bin; mkbin $V/bin
  export ROOT=$V/root HOME=$V/home ST=$V/st DINI_HOMEREL=home/ubuntu PATH=$V/bin:$PATH USER=ubuntu; unset DINI_FREEKB; touch $ST/active-nginx; }
mkvm(){ skeleton; R=$ROOT
 mkdir -p $R/var/www/sites/rison1-duckdns-org/images $R/var/www/sites/rison1-duckdns-org/si $R/var/www/sites/demo-duckdns-org
 echo "<h1>Rison</h1>" > $R/var/www/sites/rison1-duckdns-org/index.html; head -c 3000 /dev/urandom > $R/var/www/sites/rison1-duckdns-org/images/a.webp; echo si > $R/var/www/sites/rison1-duckdns-org/si/index.html; echo demo > $R/var/www/sites/demo-duckdns-org/index.html
 mkdir -p $R/etc/nginx/snippets $R/etc/nginx/conf.d
 for n in dinibuilder site-rison1-duckdns-org site-demo-duckdns-org; do echo "server { server_name $n; # conf }" > $R/etc/nginx/sites-available/$n; ln -s /etc/nginx/sites-available/$n $R/etc/nginx/sites-enabled/$n; done
 echo "client_max_body_size 45m;" > $R/etc/nginx/snippets/dinibuilder-sync.conf; echo "limit_req_zone x;" > $R/etc/nginx/conf.d/dinibuilder-limit.conf; echo 'sajan:$2y$05$hash' > $R/etc/nginx/.dinibuilder.htpasswd
 L=$R/etc/letsencrypt; for d in dinibuilder.duckdns.org rison1.duckdns.org; do mkdir -p $L/archive/$d $L/live/$d $L/renewal; echo "cert-$d-1" > $L/archive/$d/fullchain1.pem; echo "key-$d" > $L/archive/$d/privkey1.pem; ln -s ../../archive/$d/fullchain1.pem $L/live/$d/fullchain.pem; ln -s ../../archive/$d/privkey1.pem $L/live/$d/privkey.pem; echo "renew $d" > $L/renewal/$d.conf; done
 mkdir -p $L/accounts/acme/x; echo acct > $L/accounts/acme/x/regr.json
 mkdir -p $R/var/lib/dinisync/hist; echo '{"version":1,"items":{"p1":{"name":"Rison","size":10}}}' > $R/var/lib/dinisync/index.json; echo '{"name":"Rison"}' > $R/var/lib/dinisync/p1.json; echo '{"old":1}' > $R/var/lib/dinisync/hist/p1.r1.json
 mkdir -p $R/home/ubuntu $R/usr/local/bin $R/etc/cron.d $R/var/lib/dinihealth $R/etc/systemd/system
 for x in setup-builder health-setup add-site; do echo "#!/bin/bash # $x" > $R/home/ubuntu/$x.sh; done
 echo "#!/bin/bash dini" > $R/usr/local/bin/dini; echo "#!/bin/bash health" > $R/usr/local/bin/dini-health.sh; echo "* * * * * root x" > $R/etc/cron.d/dini-health; echo "t,cpu" > $R/var/lib/dinihealth/history.csv; echo "[Unit]" > $R/etc/systemd/system/dinisync.service
 touch $ST/active-dinisync $ST/user-dinisync; }
hashroot(){ (cd $ROOT && find . -type f -exec md5sum {} + | sort -k2 | md5sum | cut -c1-12; find . -type l -printf '%p>%l\n' | sort | md5sum | cut -c1-12) | tr '\n' ' '; }
D(){ bash $DINI "$@"; }
newest(){ ls -1t $HOME/backups/dini-backup-*.tar.gz | head -1; }
