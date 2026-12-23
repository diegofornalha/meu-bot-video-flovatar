#!/bin/sh
# fotos.sh <historia> <t1> <t2> ... | fotos.sh <historia> auto: fotos de conferência com o fiscal de bordas ligado (faixa vermelha = alguém cortado),
# juntas em folhas de 8 em historias/<historia>/stills/folha-N.jpg. Olhar TODAS antes de renderizar.
set -e
R="$(cd "$(dirname "$0")/.." && pwd)"; H="$R/historias/$1"; shift; L="$HOME/.local/share/meu-bot-video/fontes/lemo-opuscar"
# "auto": um instante logo após cada corte e um a cada 1,6 s (o vídeo inteiro); antes, confere cortes e duração
if [ "$1" = "auto" ]; then python3 "$R/ferramentas/conferir.py" "$(basename "$H")"; set -- $(python3 "$R/ferramentas/conferir.py" "$(basename "$H")" --tempos); fi
node "$R/ferramentas/montar.mjs" "$H" >/dev/null
cp "$H/main.js" "$H/main.js.orig"; trap 'mv "$H/main.js.orig" "$H/main.js"' EXIT
sed -i '' 's/palco.conferir = false/palco.conferir = true/' "$H/main.js"
rm -rf "$H/stills"; (cd "$L" && node core/render/still.mjs "$H" "$@" --size "$(node "$R/video-flovatar/tools/formato.mjs" "$H")" --out "$H/stills" 2>&1 | grep -v "jpg \|tempos.json" || true)
n=0; lote=""; k=0
for t in "$@"; do lote="$lote $H/stills/t_$t.jpg"; k=$((k+1)); if [ $k -eq 8 ]; then n=$((n+1)); sh "$R/ferramentas/folha.sh" "$H/stills/folha-$n.jpg" $lote; lote=""; k=0; fi; done
if [ $k -gt 0 ]; then n=$((n+1)); sh "$R/ferramentas/folha.sh" "$H/stills/folha-$n.jpg" $lote; fi
