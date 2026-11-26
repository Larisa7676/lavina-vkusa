#!/bin/sh
# Renders brand/emblem.svg to brand/emblem-4k.png (4096x4096, transparent) with headless Chrome.
cd "$(dirname "$0")"
SIZE=${1:-4096}
cat > _render.html <<HTML
<!doctype html><html><head><style>html,body{margin:0;background:transparent}img{display:block;width:${SIZE}px;height:${SIZE}px}</style></head>
<body><img src="emblem.svg"></body></html>
HTML
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --default-background-color=00000000 --window-size=${SIZE},${SIZE} --screenshot="$PWD/emblem-4k.png" \
  "file://$PWD/_render.html" 2>/dev/null
rm -f _render.html
