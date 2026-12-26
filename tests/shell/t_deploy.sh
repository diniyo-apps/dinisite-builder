#!/usr/bin/env bash
# Tests add-site keep-files mode, oracle-deploy.sh and dini deploy. Fresh temp folders only; system commands are stand-ins that only log.
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
T=$REPO/tools
W=$(mktemp -d "${TMPDIR:-/tmp}/dini-dep-sh-XXXXXX"); PASS=0; FAIL=0
ck(){ if eval "$2"; then PASS=$((PASS+1)); echo "ok   $1"; else FAIL=$((FAIL+1)); echo "FAIL $1"; fi; }
BIN=$W/bin; mkdir -p $BIN; LOG=$W/cmd.log; : > $LOG
cat > $BIN/sudo <<'S'; chmod +x $BIN/sudo
#!/bin/sh
exec "$@"
S
for c in systemctl certbot netfilter-persistent useradd; do printf '#!/bin/sh\necho "%s $*" >> %s\nexit 0\n' $c $LOG > $BIN/$c; chmod +x $BIN/$c; done
printf '#!/bin/sh\necho "nginx $*" >> %s\n[ -n "$NGX_FAIL" ] && exit 1\nexit 0\n' $LOG > $BIN/nginx; chmod +x $BIN/nginx
cat > $BIN/curl <<'S'; chmod +x $BIN/curl
#!/bin/sh
case "$*" in *deploy/info*) echo '{"ok":true,"enabled":true}';; *ipify*) echo 10.0.0.5;; *) printf 200;; esac
S
printf '#!/bin/sh\ncase "$1" in hosts) echo "10.0.0.5 $2";; *) exit 2;; esac\n' > $BIN/getent; chmod +x $BIN/getent
export PATH=$BIN:$PATH

# ---------- add-site.sh
A=$W/a; mkdir -p $A/sites $A/avail $A/enabled $A/acme
export SITES_DIR=$A/sites NGX_AVAIL=$A/avail NGX_ENABLED=$A/enabled ACME_DIR=$A/acme
mkdir -p $A/sites/new-example-org; echo '<h1>keep</h1>' > $A/sites/new-example-org/index.html; H1=$(md5sum $A/sites/new-example-org/index.html | cut -d' ' -f1)
out=$(ADD_SITE_KEEP_FILES=1 bash $T/add-site.sh add new.example.org 2>&1); rc=$?
ck "keep-files mode: succeeds without a ZIP" "[ $rc = 0 ]"
ck "keep-files mode: the files are untouched" "[ \"\$(md5sum $A/sites/new-example-org/index.html | cut -d' ' -f1)\" = $H1 ]"
ck "keep-files mode: Nginx site written and switched on" "[ -f $A/avail/site-new-example-org ] && [ -L $A/enabled/site-new-example-org ] && grep -q 'server_name new.example.org' $A/avail/site-new-example-org"
ck "keep-files mode: certificate requested for the domain" "grep -q 'certbot certonly.*-d new.example.org' $LOG"
ck "keep-files mode: says the files are already in place" "echo \"\$out\" | grep -q 'already in place'"
out=$(ADD_SITE_KEEP_FILES=1 bash $T/add-site.sh add empty.example.org 2>&1); rc=$?
ck "keep-files mode: refuses when the files are not there" "[ $rc != 0 ] && echo \"\$out\" | grep -q 'not in place'"
ck "keep-files mode: nothing was created for the refused domain" "[ ! -e $A/avail/site-empty-example-org ] && [ ! -e $A/sites/empty-example-org ]"
# normal mode (with a ZIP) still works exactly as before
Z=$W/z; mkdir -p $Z/s; echo '<h1>zip</h1>' > $Z/s/index.html; (cd $Z/s && zip -qr $Z/site.zip .)
out=$(bash $T/add-site.sh add zip.example.org $Z/site.zip 2>&1); rc=$?
ck "normal mode with a ZIP: still works" "[ $rc = 0 ] && grep -q zip $A/sites/zip-example-org/index.html && [ -f $A/avail/site-zip-example-org ]"
out=$(bash $T/add-site.sh add zip2.example.org 2>&1); rc=$?
ck "normal mode without a ZIP: still refuses" "[ $rc != 0 ] && echo \"\$out\" | grep -q 'Cannot find the ZIP'"
unset SITES_DIR NGX_AVAIL NGX_ENABLED ACME_DIR

# ---------- oracle-deploy.sh (fake root)
R=$W/root; mkdir -p $R/opt/dinisync $R/etc/nginx/sites-available $R/etc/nginx/snippets $R/var/www
touch $R/opt/dinisync/server.mjs
echo 'include /etc/nginx/snippets/dinibuilder-*.conf;' > $R/etc/nginx/sites-available/dinibuilder
export ROOT=$R
out=$(bash $T/oracle-deploy.sh 2>&1); rc=$?
ck "installer refuses when the sync server is the old version" "[ $rc != 0 ] && echo \"\$out\" | grep -q 'old version'"
touch $R/opt/dinisync/deploy.mjs
: > $LOG; out=$(bash $T/oracle-deploy.sh 2>&1); rc=$?
ck "installer succeeds" "[ $rc = 0 ] && echo \"\$out\" | grep -q '^Done'"
ck "worker and add-site installed" "[ -f $R/opt/dinideploy/worker.mjs ] && [ -x $R/opt/dinideploy/add-site.sh ] && cmp -s $T/deploy/worker.mjs $R/opt/dinideploy/worker.mjs && cmp -s $T/add-site.sh $R/opt/dinideploy/add-site.sh"
ck "folders created, prev/stage folders hidden (dot names)" "[ -d $R/var/lib/dinideploy/inbox ] && [ -d $R/var/lib/dinideploy/status ] && [ -d $R/var/www/.dinideploy-prev ] && [ -d $R/var/www/.dinideploy-stage ] && [ \"\$(stat -c %a $R/var/lib/dinideploy)\" = 700 ]"
ck "worker service is low priority and limited" "grep -q 'Nice=19' $R/etc/systemd/system/dinideploy.service && grep -q 'IOSchedulingClass=idle' $R/etc/systemd/system/dinideploy.service && grep -q 'MemoryMax=250M' $R/etc/systemd/system/dinideploy.service && grep -q 'CPUWeight=10' $R/etc/systemd/system/dinideploy.service && grep -q 'Type=oneshot' $R/etc/systemd/system/dinideploy.service"
ck "path unit watches the inbox for job files" "grep -q 'PathExistsGlob=/var/lib/dinideploy/inbox/\*.job' $R/etc/systemd/system/dinideploy.path"
ck "sync service may write the deploy folder (drop-in)" "grep -q 'ReadWritePaths=/var/lib/dinideploy' $R/etc/systemd/system/dinisync.service.d/deploy.conf"
ck "Nginx upload location has its own size limit, only for the upload address" "grep -q 'location = /api/sync/deploy/upload' $R/etc/nginx/snippets/dinibuilder-deploy.conf && grep -q 'client_max_body_size 65m' $R/etc/nginx/snippets/dinibuilder-deploy.conf"
ck "switched on, path unit enabled, Nginx reloaded" "[ -f $R/var/lib/dinideploy/enabled ] && grep -q 'enable --now dinideploy.path' $LOG && grep -q 'reload nginx' $LOG"
H2=$(md5sum $R/etc/nginx/snippets/dinibuilder-deploy.conf | cut -d' ' -f1)
out=$(bash $T/oracle-deploy.sh 2>&1); rc=$?
ck "second run is safe and changes nothing" "[ $rc = 0 ] && [ \"\$(md5sum $R/etc/nginx/snippets/dinibuilder-deploy.conf | cut -d' ' -f1)\" = $H2 ]"
# Nginx rejects the snippet: undone, nothing left behind
printf 'location = /api/sync/deploy/upload { client_max_body_size 1m; }\n' > $R/etc/nginx/snippets/dinibuilder-deploy.conf; H3=$(md5sum $R/etc/nginx/snippets/dinibuilder-deploy.conf | cut -d' ' -f1)
out=$(NGX_FAIL=1 bash $T/oracle-deploy.sh 2>&1); rc=$?
ck "Nginx check fails: change undone and the script stops" "[ $rc != 0 ] && echo \"\$out\" | grep -q 'change undone' && [ \"\$(md5sum $R/etc/nginx/snippets/dinibuilder-deploy.conf | cut -d' ' -f1)\" = $H3 ] && [ ! -e $R/etc/nginx/snippets/dinibuilder-deploy.conf.bak ]"
unset ROOT

# ---------- oracle-sync.sh installs deploy.mjs too (fake root)
R2=$W/root2; mkdir -p $R2/etc/nginx/sites-available $R2/etc/nginx/snippets
echo 'include /etc/nginx/snippets/dinibuilder-*.conf;' > $R2/etc/nginx/sites-available/dinibuilder
out=$(ROOT=$R2 bash $T/oracle-sync.sh 2>&1); rc=$?
ck "sync installer puts server.mjs AND deploy.mjs on the VM" "[ -f $R2/opt/dinisync/server.mjs ] && [ -f $R2/opt/dinisync/deploy.mjs ] && cmp -s $T/sync/deploy.mjs $R2/opt/dinisync/deploy.mjs"
ck "installed server starts (imports deploy.mjs)" "(cd $R2/opt/dinisync && PORT=18899 SYNC_DIR=$W/sd timeout 3 node server.mjs 2>&1 | grep -q listening)"

# ---------- dini deploy
D=$W/dd; mkdir -p $D/status; : > $D/enabled
echo '{"id":"a","updatedAt":1,"state":"done","action":"deploy","domain":"rison1.example.org"}' > $D/status/aaaaaaaaaaaaaaaa.json
out=$(DEPLOY_DIR=$D bash $T/dini.sh deploy status 2>&1)
ck "dini deploy status shows on, last deploy" "echo \"\$out\" | grep -q 'switched on' && echo \"\$out\" | grep -q 'rison1.example.org: done'"
DEPLOY_DIR=$D bash $T/dini.sh deploy off >/dev/null 2>&1
ck "dini deploy off hides the button (flag renamed, not deleted)" "[ ! -e $D/enabled ] && [ -e $D/enabled.off ]"
DEPLOY_DIR=$D bash $T/dini.sh deploy on >/dev/null 2>&1
ck "dini deploy on brings it back" "[ -e $D/enabled ] && [ ! -e $D/enabled.off ]"
out=$(DEPLOY_DIR=$W/nothing bash $T/dini.sh deploy status 2>&1)
ck "dini deploy status when not installed says what to do" "echo \"\$out\" | grep -q 'dini deploy install'"
out=$(bash $T/dini.sh deploy bogus 2>&1); ck "dini deploy unknown option shows usage" "echo \"\$out\" | grep -q 'Usage: dini deploy'"
ck "dini help lists deploy" "bash $T/dini.sh help | grep -q 'deploy \[status'"
echo; echo "RESULT: $PASS/$((PASS+FAIL)) passed (work folder $W)"; [ $FAIL = 0 ]
