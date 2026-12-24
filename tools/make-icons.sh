#!/bin/sh
# Regenerates icons/*.png using headless Edge or Chrome. Run from the project root: sh tools/make-icons.sh
BROWSER="${BROWSER:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
HERE="$(pwd -W 2>/dev/null || pwd)"
PAGE="file:///$HERE/tools/icon.html"
shot() { # pixel-size query outfile background  (page is always laid out at 512px, then scaled)
  "$BROWSER" --headless --disable-gpu --hide-scrollbars --default-background-color="$4" \
    --window-size=512,512 --force-device-scale-factor="$(awk "BEGIN{print $1/512}")" --screenshot="$HERE/icons/$3" "$PAGE$2" >/dev/null 2>&1
}
mkdir -p icons
shot 192 "" icon-192.png 00000000
shot 512 "" icon-512.png 00000000
shot 512 "?maskable=1" icon-maskable-512.png ff0b3b3a
shot 180 "?full=1" apple-touch-icon.png ff0b3b3a
ls -l icons
