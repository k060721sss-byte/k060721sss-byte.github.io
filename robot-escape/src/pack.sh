#!/bin/bash
# pack.sh <이름> [텍스처최대]
S=/tmp/claude-0/s/183381342805/scratchpad; G=$S/web/node_modules/.bin/gltf-transform; O="$(cd "$(dirname "$0")" && pwd)/../assets"
case $1 in house|props|yard) $S/bl/v/bin/python "$(dirname "$0")/uvr.py" $S/$1_raw.glb $S/$1_u.glb;; *) cp $S/$1_raw.glb $S/$1_u.glb;; esac   # 그림 좌표를 1/1024로 골라 더 잘 눌리게
$G webp $S/$1_u.glb $S/$1_a.glb --quality 84 >/dev/null
[ "$1" = yard ] && $G simplify $S/yard_a.glb $S/yard_s.glb --ratio 0.3 --error 0.0002 >/dev/null && mv $S/yard_s.glb $S/yard_a.glb   # 눈밭은 삼각형을 12만에서 5만으로
$G meshopt $S/$1_a.glb $O/$1.glb --level high --quantize-texcoord 15 --quantize-position 15 --quantize-normal 8 > /dev/null; ls -la $O/$1.glb
# 다 끝나면 src/glz.py로 한 번 더 눌러 .glz로 바꾼다 (게임은 .glz만 읽는다)
