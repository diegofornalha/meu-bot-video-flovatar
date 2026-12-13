#!/bin/sh
# render.sh <historia> <audio.mp3> <saida.mp4>: monta a história (peças, tempos, motor) e renderiza com o áudio
set -e
M="$(cd "$(dirname "$0")" && pwd)"; R="$(dirname "$M")"; H="$R/historias/$1"; A="$2"; O="$3"
if grep -q "conferir = true" "$H/main.js"; then echo "desligue palco.conferir em $H/main.js antes do render (a faixa vermelha sairia no vídeo)"; exit 1; fi
node "$R/ferramentas/montar.mjs" "$H"
L="$HOME/.local/share/meu-bot-video/fontes/lemo-opuscar"
# trava: um render por vez na máquina (os outros esperam a vez)
TRAVA=/tmp/render-videos-biblia.lock
while ! mkdir "$TRAVA" 2>/dev/null; do
  dono=$(cat "$TRAVA/pid" 2>/dev/null); if [ -n "$dono" ] && ! kill -0 "$dono" 2>/dev/null; then rm -rf "$TRAVA"; continue; fi
  sleep 5
done
echo $$ > "$TRAVA/pid"; trap 'rm -rf "$TRAVA"' EXIT INT TERM
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$A")
(cd "$L" && node core/render/video.mjs "$H" --fps 30 --workers 4 --size 1080x1920 --out "$H/out/video.mp4" | tail -1)
mkdir -p "$(dirname "$O")"
# volume em duas passadas: mede a narração e aplica o ganho com as medidas (uma passada só errava 1 dB)
MED=$(ffmpeg -hide_banner -nostats -i "$A" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys,json; t=sys.stdin.read(); j=json.loads(t[t.rindex('{'):t.rindex('}')+1]); print('measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s' % (j['input_i'], j['input_tp'], j['input_lra'], j['input_thresh'], j['target_offset']))")
# respiro final: 0,8 s de imagem parada e silêncio depois do fim do áudio (a última palavra nunca fica cortada)
FIM=$(python3 -c "print(round($DUR + 0.8, 3))")
ffmpeg -v error -y -i "$H/out/video.mp4" -i "$A" -filter_complex "[0:v]scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,tpad=stop_mode=clone:stop_duration=1.5[v];[1:a]loudnorm=I=-14:TP=-1.5:LRA=11:$MED,aresample=44100,apad=pad_dur=1.0[a]" -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -x264-params colorprim=bt709:transfer=bt709:colormatrix=bt709 -c:a aac -b:a 192k -t "$FIM" -movflags +faststart "$O"
ffprobe -v error -show_entries stream=codec_type,duration -of csv=p=0 "$O"; echo "→ $O"
