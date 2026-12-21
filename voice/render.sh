#!/bin/sh
# Runs in the `voice` container, cwd /app. Reads film/narration/<lang>/<id>.txt, writes
# web/film/audio/<lang>/<id>.mp3 and web/film/audio/durations.json.
# Models are untrusted downloads: fetched into voice/models/, sha256-checked against voices.tsv,
# never executed. Only the .onnx is loaded by piper.
set -eu
M=voice/models
OUT=web/film/audio
mkdir -p "$M"

tail -n +2 voice/voices.tsv | while IFS="$(printf '\t')" read -r lang file url sha licence; do
  if [ ! -f "$M/$file" ]; then
    curl -fsSL -o "$M/$file.part" "$url" || { rm -f "$M/$file.part"; echo "voice: download failed for $file" >&2; exit 1; }
    echo "$sha  $M/$file.part" | sha256sum -c --quiet - || { rm -f "$M/$file.part"; echo "voice: sha256 mismatch for $file" >&2; exit 1; }
    mv "$M/$file.part" "$M/$file"
  else
    echo "$sha  $M/$file" | sha256sum -c --quiet - || { echo "voice: sha256 mismatch for $file" >&2; exit 1; }
  fi
done

# start empty: a scene without a narration text (removed or renamed) leaves no mp3 and no duration
rm -rf "$OUT"
mkdir -p "$OUT"
J="$OUT/durations.json"
printf '{' > "$J"
firstlang=1
for lang in de en; do
  model=$(awk -F'\t' -v l="$lang" '$1==l && $2 ~ /\.onnx$/ {print $2}' voice/voices.tsv)
  mkdir -p "$OUT/$lang"
  [ $firstlang = 1 ] || printf ',' >> "$J"
  firstlang=0
  printf '"%s":{' "$lang" >> "$J"
  first=1
  for txt in film/narration/$lang/*.txt; do
    [ -f "$txt" ] || { echo "no narration for $lang" >&2; exit 1; }
    id=$(basename "$txt" .txt)
    piper -m "$M/$model" --sentence-silence 0.3 -f "$OUT/$lang/$id.wav" < "$txt" >/dev/null
    ffmpeg -loglevel error -y -i "$OUT/$lang/$id.wav" -ac 1 -b:a 96k "$OUT/$lang/$id.mp3"
    rm "$OUT/$lang/$id.wav"
    dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$lang/$id.mp3")
    [ -n "$dur" ] || { echo "voice: no duration for $lang/$id" >&2; exit 1; }
    [ $first = 1 ] || printf ',' >> "$J"
    first=0
    printf '"%s":%.2f' "$id" "$dur" >> "$J"
  done
  printf '}' >> "$J"
done
printf '}\n' >> "$J"
