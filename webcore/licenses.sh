#!/bin/sh
# Runs in the rust container (`make web`): the wasm core's crate graph and each crate's licence files
# → ui/licenses/ (git-ignored), read by ui/scripts/licenses.mjs. Folders are named <crate>-<version>.
set -e
cd /app/webcore
mkdir -p ../ui/licenses/crates
cargo metadata -q --format-version 1 --filter-platform wasm32-unknown-unknown > ../ui/licenses/cargo.json
grep -o '"manifest_path":"[^"]*"' ../ui/licenses/cargo.json | cut -d'"' -f4 | while read -r m; do
  d=$(dirname "$m")
  out=../ui/licenses/crates/$(basename "$d")
  mkdir -p "$out"
  find "$d" -maxdepth 1 -type f \( -iname 'licen[cs]e*' -o -iname 'copying*' -o -iname 'notice*' \) -exec cp {} "$out"/ \;
done
