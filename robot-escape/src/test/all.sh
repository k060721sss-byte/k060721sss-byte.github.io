#!/bin/sh
# 1장 시험 묶음을 넷씩 나란히 돌린다. sh src/test/all.sh [quick]   (OUT 폴더에 기록이 남는다)
cd "$(dirname "$0")" && export OUT=${OUT:-/tmp}
L='ch1_walk.js mouse
ch1_walk.js crumb
ch1_layout.js
ch1_script.mjs
ch1_scenes.js 1 s5
ch1_scenes.js 5 s9
ch1_scenes.js 9 s11
ch1_scenes.js 11
ch1_melt.js
ch1_wrong.js a
ch1_wrong.js b
ch1_wrong.js c
ch1_wrong.js d
ch1_wrong.js e'
[ "$1" = quick ] || L="$L
ch1_mash.js 1 1 90
ch1_mash.js 2 3 90 crumb
ch1_mash.js 3 5 100
ch1_mash.js 4 7 90
ch1_mash.js 5 8 150 crumb
ch1_mash.js 6 9 90
ch1_mash.js 7 10 100
ch1_mash.js 8 11 120
ch1_idle.js 1 420
ch1_idle.js 8 300
ch1_idle.js 9 200
ch1_idle.js 11 200"
echo "$L" | xargs -P4 -I{} sh -c 'f="$OUT/log_$(echo {} | tr " ." "__").txt"; timeout 400 node {} > "$f" 2>&1
r=$?; echo "$([ $r = 0 ] && echo 통과 || echo "실패($r)") {}"'
