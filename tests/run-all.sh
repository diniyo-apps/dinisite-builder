#!/usr/bin/env bash
# Runs every DiniSite Builder test. Nothing here deletes anything outside fresh temp folders.
# Before the first run:  (in repo root) npm i && npm run build   then   (here) npm i && npx playwright install chromium
cd "$(dirname "${BASH_SOURCE[0]}")"
[ -d ../dist ] || { echo "No ../dist folder. Run 'npm run build' in the repo root first."; exit 1; }
node -e "require.resolve('playwright')" 2>/dev/null || { echo "Run 'npm i' in the tests folder first."; exit 1; }
LIST="topbar swhalf rec dep-ui auto rs look ic wa aichat aichat-look lang lang2 sc cf a b c d f l bl p q w k k2 s v dd dl r tb tx tx2 sy sy-ui lim sweep"
[ -n "$1" ] && LIST="$*"
for t in $LIST; do echo -n "$t: "; timeout 280 node $t.cjs 2>&1 | grep -E "FAIL|RESULT|SWEEP" | head -4 | tr '\n' ' '; echo; done
if [ -z "$1" ]; then
  for t in sync-server sync-server2 deploy auth; do echo -n "$t: "; timeout 120 node $t.test.mjs 2>&1 | tail -1; done
  for t in t_main t_recover t_self t_deploy; do echo -n "$t: "; timeout 280 bash shell/$t.sh 2>&1 | grep -cE "^(PASS|ok)" | tr '\n' ' '; echo -n "pass, fail lines: "; timeout 280 bash shell/$t.sh 2>&1 | grep -c "^FAIL"; done
fi
echo DONE
