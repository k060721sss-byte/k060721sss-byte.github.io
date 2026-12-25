#!/bin/bash
# pack.sh <이름> [텍스처최대]
S=/tmp/claude-0/s/183381342805/scratchpad; G=$S/web/node_modules/.bin/gltf-transform; O="$(cd "$(dirname "$0")" && pwd)/../assets"
$G webp $S/$1_raw.glb $S/$1_a.glb --quality 84 >/dev/null && $G meshopt $S/$1_a.glb $O/$1.glb --level medium --quantize-texcoord 15 --quantize-position 15 --quantize-normal 10 > /dev/null; ls -la $O/$1.glb
# 다 끝나면 src/glz.py로 한 번 더 눌러 .glz로 바꾼다 (게임은 .glz만 읽는다)
