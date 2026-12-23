#!/bin/sh
# tools/render.sh <cena> <audio.mp3> <saida.mp4>
#   <cena> = a pasta com main.js e usa.json. Monta a cena (peças, motor), renderiza a página com o lemo-opuscar (LEMO_DIR),
#   junta o áudio com o volume acertado perto de −14 LUFS (duas passadas), exporta em yuv420p bt709 (faixa de TV, o que o
#   YouTube espera) e deixa 0,8 s de respiro no fim. Recusa renderizar com palco.conferir = true.
#   Um render por vez na máquina: a trava fica em /tmp/render-videos-biblia.lock (a mesma dos outros módulos de vídeo;
#   RENDER_TRAVA muda o caminho). RENDER_WORKERS (padrão 4) = quantas abas renderizam em paralelo.
set -e
M="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -eq 3 ] || { echo "uso: tools/render.sh <cena> <audio.mp3> <saida.mp4>" >&2; exit 2; }
H="$1"; A="$2"; O="$3"
for c in "$1" "$M/cenas/$1" "$M/../cenas/$1" "$M/../historias/$1"; do [ -f "$c/main.js" ] && { H="$(cd "$c" && pwd)"; break; }; done
[ -f "$H/main.js" ] || { echo "não achei main.js em \"$1\"" >&2; exit 2; }
[ -f "$A" ] || { echo "não achei o áudio \"$A\"" >&2; exit 2; }
L="${LEMO_DIR:-$HOME/.local/share/meu-bot-video/fontes/lemo-opuscar}"
[ -f "$L/core/render/video.mjs" ] || { echo "lemo-opuscar não encontrado em $L (defina LEMO_DIR ou rode o preparar-lemo.sh)" >&2; exit 2; }
for c in ffmpeg ffprobe node; do command -v $c >/dev/null || { echo "falta o programa: $c" >&2; exit 2; }; done
if grep -q "conferir = true" "$H/main.js"; then echo "desligue palco.conferir em $H/main.js antes do render (a faixa vermelha sairia no vídeo)" >&2; exit 1; fi
node "$M/tools/montar.mjs" "$H"
TAM=$(node "$M/tools/formato.mjs" "$H")   # a tela da cena: 1080x1920 (vertical) ou 1920x1080 (horizontal), do usa.json dela
# trava: um render por vez na máquina (os outros esperam a vez)
TRAVA="${RENDER_TRAVA:-/tmp/render-videos-biblia.lock}"
while ! mkdir "$TRAVA" 2>/dev/null; do
  dono=$(cat "$TRAVA/pid" 2>/dev/null); if [ -n "$dono" ] && ! kill -0 "$dono" 2>/dev/null; then rm -rf "$TRAVA"; continue; fi
  sleep 5
done
echo $$ > "$TRAVA/pid"; trap 'rm -rf "$TRAVA"' EXIT INT TERM
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$A")
(cd "$L" && node core/render/video.mjs "$H" --fps 30 --workers "${RENDER_WORKERS:-4}" --size "$TAM" --out "$H/out/video.mp4" | tail -1)
mkdir -p "$(dirname "$O")"
# volume em duas passadas: mede a narração e aplica o ganho com as medidas (uma passada só errava 1 dB)
MED=$(ffmpeg -hide_banner -nostats -i "$A" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const j=JSON.parse(t.slice(t.lastIndexOf("{"),t.lastIndexOf("}")+1));console.log(`measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}`)})')
# respiro final: 0,8 s de imagem parada e silêncio depois do fim do áudio (a última palavra nunca fica cortada)
FIM=$(node -e 'console.log((Number(process.argv[1]) + 0.8).toFixed(3))' "$DUR")
ffmpeg -v error -y -i "$H/out/video.mp4" -i "$A" -filter_complex "[0:v]scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,tpad=stop_mode=clone:stop_duration=1.5[v];[1:a]loudnorm=I=-14:TP=-1.5:LRA=11:$MED,aresample=44100,apad=pad_dur=1.0[a]" -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -x264-params colorprim=bt709:transfer=bt709:colormatrix=bt709 -c:a aac -b:a 192k -t "$FIM" -movflags +faststart "$O"
ffprobe -v error -show_entries stream=codec_type,duration -of csv=p=0 "$O"; echo "→ $O"
