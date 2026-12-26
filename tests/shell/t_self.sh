source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
skeleton; R=$HOME/dinisite-builder-src/tools; mkdir -p $R $ROOT/usr/local/bin; export DINI_TARGET=$ROOT/usr/local/bin/dini
printf '#!/bin/bash\nVER="2.0"\n' > $DINI_TARGET
echo "== S1 a newer valid dini is installed"
printf '#!/bin/bash\nVER="9.9"\necho hi\n' > $R/dini.sh
out=$(D selfupdate 2>&1); chk "installed 9.9, old kept as dini.old" "grep -q 'VER=\"9.9\"' $DINI_TARGET && grep -q 'VER=\"2.0\"' $DINI_TARGET.old && echo '$out' | grep -q 'updated to 9.9' && [ \$(stat -c %a $DINI_TARGET) = 755 ]"
echo "== S2 same file: nothing happens"
out=$(D selfupdate 2>&1); chk "no change, no message" "[ -z \"$out\" ]"
echo "== S3 a broken file is never installed"
printf '#!/bin/bash\nVER="10.0"\nif then fi fi (\n' > $R/dini.sh; before=$(md5sum < $DINI_TARGET)
out=$(D selfupdate 2>&1); chk "syntax error: current dini kept" "[ \"$before\" = \"\$(md5sum < $DINI_TARGET)\" ] && echo '$out' | grep -q 'has an error'"
printf '#!/bin/bash\necho nothing\n' > $R/dini.sh
out=$(D selfupdate 2>&1); chk "file without a version line: current dini kept" "[ \"$before\" = \"\$(md5sum < $DINI_TARGET)\" ] && echo '$out' | grep -q 'looks wrong'"
echo "== S4 no downloaded files: silent"
skeleton; export DINI_TARGET=$ROOT/usr/local/bin/dini; mkdir -p $ROOT/usr/local/bin; echo keep > $DINI_TARGET
out=$(D selfupdate 2>&1); chk "nothing to do" "[ -z \"$out\" ] && grep -q keep $DINI_TARGET"
echo; echo "RESULT $PASS passed, $FAIL failed"
