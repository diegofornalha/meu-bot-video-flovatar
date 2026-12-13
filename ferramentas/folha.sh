#!/bin/sh
# folha.sh <saida.jpg> <foto1> <foto2> ...: junta até 8 fotos verticais numa folha 4×2, na ordem dada, para conferir de uma vez
set -e
O="$1"; shift; T=$(mktemp -d); i=0
for f in "$@"; do i=$((i+1)); ffmpeg -v error -y -i "$f" -vf "scale=400:-2" "$T/$(printf %02d $i).jpg"; done
ffmpeg -v error -y -pattern_type glob -i "$T/*.jpg" -vf "tile=4x2:padding=6:color=0x202020" -frames:v 1 -q:v 3 "$O"; rm -rf "$T"; echo "→ $O"
