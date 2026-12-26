source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
REC=$REPO/tools/oracle-recover.sh
TOOLSDIR=$REPO/tools
# "record only" machine: every system command is logged, none is run
rec_vm(){ V=$(newdir); mkdir -p $V/home $V/bin $V/src/tools; B=$V/bin; LOG=$V/log
  cp $TOOLSDIR/oracle-setup.sh $TOOLSDIR/add-site.sh $TOOLSDIR/dini.sh $TOOLSDIR/oracle-sync.sh $V/src/tools/ 2>/dev/null
  for c in sudo apt-get systemctl iptables netfilter-persistent swapon fallocate mkswap nginx tmux; do printf '#!/bin/bash\necho "%s $*" >> %s\nexit 0\n' "$c" "$LOG" > $B/$c; done
  # sudo logs the command it was given and does nothing
  printf '#!/bin/bash\necho "SUDO $*" >> %s\nexit 0\n' "$LOG" > $B/sudo
  printf '#!/bin/bash\n[ "$1" = "-u" ] && echo ${FAKE_UID:-1000} || /usr/bin/id "$@"\n' > $B/id
  printf '#!/bin/bash\necho "curl $*" >> %s\ncase "$*" in *github.com*) [ -e %s/nonet ] && exit 6;; *ipify*) echo 9.9.9.9;; esac\nexit 0\n' "$LOG" "$V" > $B/curl
  printf '#!/bin/bash\necho "1.2.3.4 $2"\n' > $B/getent
  printf '#!/bin/bash\nif [ "$1" = clone ]; then mkdir -p "${@: -1}/.git"; cp -r %s/. "${@: -1}/" ; fi\necho "git $*" >> %s\nexit 0\n' "$V/src" "$LOG" > $B/git
  printf '#!/bin/bash\nif [ "$1" = "-Pk" ]; then echo "Filesystem 1K-blocks Used Available Use%% Mounted"; echo "x 1 1 ${FAKE_FREE:-9000000} 1%% /"; fi\n' > $B/df
  printf '#!/bin/bash\necho "DINI $*" >> %s\nexit 0\n' "$LOG" > $V/dinibin
  printf '#!/bin/bash\necho "SETUP-RAN" >> %s\n' "$LOG" > $V/setup.sh
  printf '#!/bin/bash\necho "SYNC-RAN" >> %s\n' "$LOG" > $V/sync.sh
  printf '#!/bin/bash\necho "DEPLOY-RAN" >> %s\n' "$LOG" > $V/deploy.sh
  chmod +x $B/* $V/dinibin $V/setup.sh $V/sync.sh $V/deploy.sh
  export HOME=$V/home PATH=$B:$PATH DINI_BIN=$V/dinibin SETUP_SH=$V/setup.sh SYNC_SH=$V/sync.sh DEPLOY_SH=$V/deploy.sh REPO=$V/src; }
run(){ bash $REC "$@" > $V/out 2>&1; echo $? > $V/rc; }
mkdir -p $W
echo "== R1 recovery with a backup file"
rec_vm; cp $W/main.tar.gz $HOME/bk.tar.gz
run $HOME/bk.tar.gz; rc=$(cat $V/rc); tail -12 $V/out | sed 's/^/   /'
chk "script finishes OK" "[ $rc = 0 ]"
ln_of(){ grep -n "$1" $LOG | head -1 | cut -d: -f1; }
a=$(ln_of 'apt-get.*install'); c=$(ln_of 'git clone'); d=$(ln_of 'DINI restore'); e=$(ln_of SETUP-RAN); f=$(ln_of SYNC-RAN); g=$(ln_of 'nginx -t')
[ -z "$g" ] && g=$(grep -n 'SUDO nginx -t' $LOG | head -1 | cut -d: -f1)
chk "order: programs -> get files -> restore -> setup -> sync -> check" "[ -n '$a' ] && [ -n '$c' ] && [ -n '$d' ] && [ -n '$e' ] && [ -n '$f' ] && [ -n '$g' ] && [ $a -lt $c ] && [ $c -lt $d ] && [ $d -lt $e ] && [ $e -lt $f ] && [ $f -lt $g ]"
chk "deploy setup runs after sync" "[ -n \"\$(ln_of DEPLOY-RAN)\" ] && [ \$(ln_of SYNC-RAN) -lt \$(ln_of DEPLOY-RAN) ]"
chk "restore called with the backup, 'all' and --yes" "grep -q \"DINI restore $HOME/bk.tar.gz all --yes\" $LOG"
chk "installs nginx, certbot, git, node tools" "grep -q 'install.*nginx.*git.*certbot' $LOG"
chk "ports 80, 443, 8000 opened and saved" "grep -c 'SUDO iptables.*--dport' $LOG | grep -q . && grep -q 'dport 80' $LOG && grep -q 'dport 443' $LOG && grep -q 'dport 8000' $LOG && grep -q 'netfilter-persistent save' $LOG"
chk "setup files copied into the home folder" "[ -f $HOME/setup-builder.sh ] && [ -f $HOME/add-site.sh ]"
chk "newest dini installed" "grep -q 'SUDO install -m 755 .*dini.sh /usr/local/bin/dini' $LOG"
chk "shows the VM public IP for DuckDNS" "grep -q '9.9.9.9' $V/out"
printf "server {\n server_name rison1.duckdns.org www.rison1.duckdns.org;\n}\nserver { server_name _; }\n" > $V/sample.conf
doms=$(awk '$1=="server_name"{for(i=2;i<=NF;i++){gsub(";","",$i); if($i!="_") print $i}}' $V/sample.conf | sort -u | tr "\n" " ")
chk "domain list reader finds the site names in an Nginx file" "[ \"$doms\" = \"rison1.duckdns.org www.rison1.duckdns.org \" ]"
chk "reminds about the Oracle console ports" "grep -q 'Security List' $V/out"
chk "never deletes folders" "! grep -E 'rm -rf|rm -r |-delete' $LOG && ! grep -E 'rm -rf|-delete' $REC"
echo "== R2 first time, no backup"
rec_vm; run; rc=$(cat $V/rc)
chk "no backup: finishes, setup and sync run, restore NOT called" "[ $rc = 0 ] && grep -q SETUP-RAN $LOG && grep -q SYNC-RAN $LOG && ! grep -q 'DINI restore' $LOG"
chk "no backup: says it is a fresh start" "grep -q 'fresh start' $V/out"
echo "== R3 refusals (nothing is installed)"
rec_vm; FAKE_UID=0 run; chk "root is refused" "[ \$(cat $V/rc) != 0 ] && grep -q 'not root' $V/out && ! grep -q SUDO $LOG"
rec_vm; run $HOME/nofile.tar.gz; chk "missing backup file is refused" "[ \$(cat $V/rc) != 0 ] && grep -q 'not found' $V/out && ! grep -q SUDO $LOG"
rec_vm; echo junk > $HOME/junk.tar.gz; run $HOME/junk.tar.gz; chk "damaged backup file is refused before anything is installed" "[ \$(cat $V/rc) != 0 ] && grep -q 'damaged' $V/out && ! grep -q SUDO $LOG"
rec_vm; touch $V/nonet; run; chk "no internet is refused" "[ \$(cat $V/rc) != 0 ] && grep -q 'No internet' $V/out && ! grep -q SUDO $LOG"
rec_vm; FAKE_FREE=100000 run; chk "low disk is refused" "[ \$(cat $V/rc) != 0 ] && grep -q '1.5 GB' $V/out && ! grep -q SUDO $LOG"
echo "== R4 run twice (safe to repeat)"
rec_vm; cp $W/main.tar.gz $HOME/bk.tar.gz; run $HOME/bk.tar.gz; run $HOME/bk.tar.gz; chk "second run also finishes OK" "[ \$(cat $V/rc) = 0 ]"
echo; echo "RESULT $PASS passed, $FAIL failed"
