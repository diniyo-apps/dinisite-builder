source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
echo "== T1 backup"
mkvm; SRC=$ROOT; SRCHOME=$HOME
out=$(D backup 2>&1); echo "$out" | sed 's/^/   /'
BK=$(newest); cp $BK $W/main.tar.gz; BK=$W/main.tar.gz
chk "backup made, private (600), no .part left" "[ \$(stat -c %a $BK) = 600 ] && ! ls $SRCHOME/backups/*.part"
chk "summary: 2 sites, 1 project, 2 certificates" "echo '$out' | grep -q 'Inside: 2 site(s), 1 project(s), 2 certificate(s)'"
chk "tells you to copy it off the VM" "echo '$out' | grep -q 'copy it off this VM'"
L=$(tar -tzf $BK)
for p in var/lib/dinisync/index.json var/lib/dinisync/p1.json var/lib/dinisync/hist/p1.r1.json var/www/sites/rison1-duckdns-org/images/a.webp etc/letsencrypt/renewal/rison1.duckdns.org.conf etc/nginx/.dinibuilder.htpasswd home/ubuntu/add-site.sh etc/systemd/system/dinisync.service; do chk "backup holds $p" "echo \"$L\" | grep -qx $p"; done
echo "== T1b only 5 backups are kept"
for i in 1 2 3 4 5 6; do touch -d "2026-01-0$i" $SRCHOME/backups/dini-backup-2026010$i-0000.tar.gz; done
D backup >/dev/null 2>&1; chk "newest 5 kept" "[ \$(ls $SRCHOME/backups/dini-backup-*.tar.gz | wc -l) = 5 ]"

echo "== T2 NEW VM: restore everything into an empty machine"
skeleton; V2ROOT=$ROOT
out=$(echo restore | D restore $BK all 2>&1); echo "$out" | sed 's/^/   /' | tail -16
cmpf(){ (cd $1 && find . -type f -not -path './tmp/*' -not -path './home/ubuntu/backups/*' -exec md5sum {} + | sort -k2) ; }
diff <(cmpf $SRC | grep -v 'sites-enabled\|usr/local/bin/dini$') <(cmpf $V2ROOT | grep -v 'sites-enabled\|usr/local/bin/dini$') | head -8 > $W/diff.txt
chk "all backed-up files are back, identical" "[ ! -s $W/diff.txt ]"
chk "certificate links kept (live -> archive)" "[ \"\$(readlink $V2ROOT/etc/letsencrypt/live/rison1.duckdns.org/fullchain.pem)\" = ../../archive/rison1.duckdns.org/fullchain1.pem ]"
chk "all 3 sites switched on" "[ \$(ls $V2ROOT/etc/nginx/sites-enabled | wc -l) = 3 ] && [ -L $V2ROOT/etc/nginx/sites-enabled/dinibuilder ]"
chk "projects came back, folder private (700)" "[ -s $V2ROOT/var/lib/dinisync/p1.json ] && [ \$(stat -c %a $V2ROOT/var/lib/dinisync) = 700 ]"
chk "firewall ports opened" "grep -q 'ACCEPT 80' $ST/rules && grep -q 'ACCEPT 443' $ST/rules"
chk "Nginx reloaded" "grep -q 'reload nginx' $ST/log"
chk "safety copy made first" "ls $HOME/backups/dini-before-restore-*.tar.gz"
chk "no temp folders left behind" "! ls -d $HOME/.dini-restore.* $HOME/.dini-ngxbak.*"
echo "== T2b run it again"
h1=$(hashroot); out=$(echo restore | D restore $BK all 2>&1); h2=$(hashroot)
chk "second restore: files unchanged" "[ '$h1' = '$h2' ]"
chk "second restore keeps projects already here" "echo '$out' | grep -q 'already has projects'"
chk "second restore keeps certificates already here" "echo '$out' | grep -q 'kept the one already here'"

echo "== T3 REPAIR: a site was lost and an Nginx file is broken"
SITE=$ROOT/var/www/sites/rison1-duckdns-org; trash $SITE
echo "BROKEN" > $ROOT/etc/nginx/sites-available/site-demo-duckdns-org
echo restore | D restore $BK sites >/dev/null 2>&1
chk "restore sites: the lost site is back (photo identical)" "[ \"\$(md5sum < $SRC/var/www/sites/rison1-duckdns-org/images/a.webp)\" = \"\$(md5sum < $SITE/images/a.webp)\" ]"
chk "restore sites: Nginx file NOT touched" "grep -q BROKEN $ROOT/etc/nginx/sites-available/site-demo-duckdns-org"
echo restore | D restore $BK nginx >/dev/null 2>&1
chk "restore nginx: the broken file is fixed" "! grep -q BROKEN $ROOT/etc/nginx/sites-available/site-demo-duckdns-org"
echo "== T3b Nginx rejects the restored settings: they are undone"
echo "MYCONF" > $ROOT/etc/nginx/sites-available/site-demo-duckdns-org; rmf $ROOT/etc/nginx/sites-enabled/site-demo-duckdns-org; touch $ST/nginx_fail
out=$(echo restore | D restore $BK nginx 2>&1); rc=$?
chk "bad Nginx: restore reports failure" "[ $rc != 0 ] && echo '$out' | grep -q 'did not accept'"
chk "bad Nginx: the earlier file is back as it was" "grep -q MYCONF $ROOT/etc/nginx/sites-available/site-demo-duckdns-org"
chk "bad Nginx: the link it added is removed again" "[ ! -e $ROOT/etc/nginx/sites-enabled/site-demo-duckdns-org ]"
rmf $ST/nginx_fail
echo "== T4 a NEWER certificate is never replaced by an older one"
L=$ROOT/etc/letsencrypt; echo new > $L/archive/rison1.duckdns.org/fullchain2.pem; rmf $L/live/rison1.duckdns.org/fullchain.pem; ln -s ../../archive/rison1.duckdns.org/fullchain2.pem $L/live/rison1.duckdns.org/fullchain.pem
echo restore | D restore $BK all >/dev/null 2>&1
chk "cert link still points to the newer file" "[ \"\$(readlink $L/live/rison1.duckdns.org/fullchain.pem)\" = ../../archive/rison1.duckdns.org/fullchain2.pem ]"
echo "== T5 projects"
echo '{"version":1,"items":{"p9":{"name":"NEWER"}}}' > $ROOT/var/lib/dinisync/index.json; echo '{"name":"NEWER"}' > $ROOT/var/lib/dinisync/p9.json
echo restore | D restore $BK all >/dev/null 2>&1
chk "restore all: current projects kept (NEWER still there, index untouched)" "grep -q NEWER $ROOT/var/lib/dinisync/p9.json && grep -q p9 $ROOT/var/lib/dinisync/index.json"
touch $ST/active-dinisync; echo restore | D restore $BK projects >/dev/null 2>&1
chk "restore projects: replaced with backup ones" "[ -s $ROOT/var/lib/dinisync/p1.json ] && [ ! -e $ROOT/var/lib/dinisync/p9.json ]"
chk "restore projects: the newer ones are in the safety copy" "ls $HOME/backups/dini-before-restore-*.tar.gz | while read f; do tar -tzf \$f | grep -q var/lib/dinisync/p9.json && echo yes; done | grep -q yes"
chk "restore projects: service stopped and started again" "grep -q 'stop dinisync' $ST/log && grep -q 'start dinisync' $ST/log && [ -e $ST/active-dinisync ]"
echo "== T6 safety checks on the backup file"
h0=$(hashroot)
python3 - "$W" <<'PY'
import tarfile, io, sys, os
W=sys.argv[1]
def mk(name, entries):
    with tarfile.open(os.path.join(W,name),'w:gz') as t:
        for e in entries:
            kind,path=e[0],e[1]; ti=tarfile.TarInfo(path)
            if kind=='f': d=b'x'; ti.size=len(d); t.addfile(ti,io.BytesIO(d))
            elif kind=='l': ti.type=tarfile.SYMTYPE; ti.linkname=e[2]; t.addfile(ti)
            elif kind=='h': ti.type=tarfile.LNKTYPE; ti.linkname=e[2]; t.addfile(ti)
mk('bad-dotdot.tar.gz',[('f','var/www/sites/../../../evil.txt')])
mk('bad-abs.tar.gz',[('f','/etc/evil.txt')])
mk('bad-prefix.tar.gz',[('f','etc/passwd')])
mk('bad-link-abs.tar.gz',[('l','var/www/sites/x','/etc/shadow')])
mk('bad-link-dotdot.tar.gz',[('l','var/www/sites/x','../../../../etc/shadow')])
mk('bad-hard.tar.gz',[('f','var/www/sites/a'),('h','var/www/sites/b','var/www/sites/a')])
open(os.path.join(W,'bad-notgz.tar.gz'),'wb').write(b'this is not a backup at all')
PY
for b in bad-dotdot bad-abs bad-prefix bad-link-abs bad-link-dotdot bad-hard bad-notgz; do
  out=$(D restore $W/$b.tar.gz all --yes 2>&1); rc=$?
  chk "$b is refused" "[ $rc != 0 ]"
done
chk "after all refused files nothing changed" "[ '$h0' = '$(hashroot)' ]"
chk "nothing was written outside the VM folder" "[ ! -e $W/evil.txt ] && [ ! -e $(dirname $ROOT)/evil.txt ]"
echo "== T7 careful behaviour"
h0=$(hashroot); echo no | D restore $BK all >/dev/null 2>&1; chk "wrong confirmation: nothing changed" "[ '$h0' = '$(hashroot)' ]"
D restore $BK --list >/dev/null 2>&1; chk "--list changes nothing" "[ '$h0' = '$(hashroot)' ]"
out=$(DINI_FREEKB=1000 D restore $BK all --yes 2>&1); chk "low disk space: refused, nothing changed" "echo '$out' | grep -q 'Not enough free space' && [ '$h0' = '$(hashroot)' ]"
out=$(DINI_FREEKB=1000 D backup 2>&1); chk "backup refuses when disk is nearly full" "echo '$out' | grep -q 'Less than 400 MB'"
out=$(D restore $W/does-not-exist.tar.gz 2>&1); chk "missing file: clear message" "echo '$out' | grep -q 'No backup file found'"
out=$(D restore $BK --bogus 2>&1); chk "unknown option refused" "echo '$out' | grep -q 'Unknown option'"
echo "== T8 newest backup is used when no file is given"
cp $BK $HOME/backups/dini-backup-20260101-0000.tar.gz
chk "restore with no file name uses the newest" "D restore --list 2>&1 | grep -q 'Backup: .*dini-backup-20260101-0000'"
echo; echo "RESULT $PASS passed, $FAIL failed"
