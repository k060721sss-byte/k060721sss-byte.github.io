#!/bin/bash
# three + cannon-es를 한 파일로: vendor/lib.js
W=/tmp/claude-0/s/183381342805/scratchpad/web; D="$(cd "$(dirname "$0")" && pwd)"; cp $D/lib-entry.js $W/entry.js; cd $W && node_modules/.bin/esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=$D/../vendor/lib.js 2>&1 | tail -2; gzip -c $D/../vendor/lib.js | wc -c
