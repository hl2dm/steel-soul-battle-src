#!/usr/bin/env bash
# Normalize delivered voice lines to -16.4 LUFS (integrated) the way the shipped voices were done.
# usage: tools/qa/normalize_voice.sh <in_dir> <out_dir>      (all *.mp3 in in_dir)
# Then copy out_dir/*.mp3 into public/voice/ and put the ffprobe duration of each into VOICE_LEN (BattleDirector.ts).
set -euo pipefail
IN="$1"; OUT="$2"; mkdir -p "$OUT"
for f in "$IN"/*.mp3; do
  b=$(basename "$f")
  I=$(ffmpeg -hide_banner -i "$f" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
  # +0.28 dB compensates the small loss of the mp3 re-encode so the result measures -16.4
  G=$(python3 -c "print(round(-16.4-($I)+0.28,2))")
  ffmpeg -y -v error -i "$f" -af "volume=$G"dB -ar 44100 -b:a 192k "$OUT/$b"
  D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$b")
  M=$(ffmpeg -hide_banner -i "$OUT/$b" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | tail -2 | tr -s ' ' | tr '\n' ' ')
  echo "$b  dur=$D  $M"
done
