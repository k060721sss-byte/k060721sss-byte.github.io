#!/bin/bash
# bakeall.sh <기본해상도> <기본샘플> <동적해상도> <동적샘플>
B=/tmp/claude-0/s/183381342805/scratchpad/bl/v/bin/python; cd "$(dirname "$0")"
for g in kid living kitchen hall; do $B bake.py $g base $1 $2 2>&1 | grep -E "BAKED|Error|Trace"; done
for j in "kid r" "living r" "living g" "living b" "kitchen r" "kitchen g" "kitchen b" "hall r" "hall g" "hall b"; do $B bake.py $j $3 $4 2>&1 | grep -E "BAKED|Error|Trace"; done
for g in base r g b; do $B bake.py probe $g 160 96 2>&1 | grep -E "BAKED|Error|Trace"; done
echo ALLDONE
