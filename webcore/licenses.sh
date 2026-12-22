#!/bin/sh
# Runs in the rust container (`make web`): the wasm core's crate graph and each crate's licence files
# → ui/licenses/ (git-ignored), read by ui/scripts/licenses.mjs. Folders are named <crate>-<version>.
set -e
cd /app/webcore
mkdir -p ../ui/licenses/crates
cargo metadata -q --format-version 1 --filter-platform wasm32-unknown-unknown > ../ui/licenses/cargo.json
grep -o '"manifest_path":"[^"]*"' ../ui/licenses/cargo.json | cut -d'"' -f4 | while read -r m; do
  case "$m" in /cargo/*) ;; *) continue ;; esac # registry crates only; ours are MIT (LICENSE)
  d=$(dirname "$m")
  out=../ui/licenses/crates/$(basename "$d")
  mkdir -p "$out"
  # the only place that picks licence files (licenses.mjs reads all it finds). Depth 2: font crates keep
  # their licences in fonts/ (OFL.txt, Hack-Regular.txt); some name files after the licence (MPL-2.0.txt)
  find "$d" -maxdepth 2 -type f ! -iname '*.png' \( -iname '*licen[cs]e*' -o -iname 'copying*' -o -iname 'copyright*' \
    -o -iname 'notice*' -o -iname 'mpl*' -o -iname 'lgpl*' -o -iname 'ofl*' -o -iname 'ufl*' -o -path '*/fonts/*.txt' \) \
    -exec cp {} "$out"/ \;
done
