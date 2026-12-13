#!/bin/sh
# conferir-mp4.sh <video.mp4> [pasta]: confere o mp4 final (decodifica sem erro, formato, volume) e tira um quadro por segundo
# em folhas de 18 na pasta (padrão: saida/conf-<nome>/) para olhar o resultado de verdade, não só as fotos.
set -e
R="$(cd "$(dirname "$0")/.." && pwd)"; V="$1"; N=$(basename "$V" .mp4); P="${2:-$R/saida/conf-$N}"
rm -rf "$P"; mkdir -p "$P"
E=$(ffmpeg -v error -i "$V" -f null - 2>&1 | head -5); [ -z "$E" ] && echo "decodifica sem erros" || { echo "ERROS: $E"; exit 1; }
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,color_space,duration -of csv=p=0 "$V"
ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I:|Peak:)" | tr -s ' ' | tr '\n' ' '; echo
ffmpeg -v error -i "$V" -vf "fps=1,scale=270:-2,tile=6x3:padding=4:color=0x202020" -q:v 3 "$P/folha-%d.jpg"
echo "$(ls "$P" | wc -l | tr -d ' ') folhas (18 quadros cada, 1 por segundo) em $P"
