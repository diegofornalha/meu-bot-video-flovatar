#!/bin/sh
# medir.sh: mede quanto cada personagem de historias/000-medidas/usa.json ocupa em volta do ponto onde pisa (em unidades de s).
set -e
R="$(cd "$(dirname "$0")/.." && pwd)"; H="$R/historias/000-medidas"; L="$HOME/.local/share/meu-bot-video/fontes/lemo-opuscar"
node "$R/ferramentas/montar.mjs" "$H" >/dev/null
N=$(node -e 'console.log(require(process.argv[1]).personagens.length)' "$H/usa.json")
T=$(node -e 'console.log([...Array(+process.argv[1]).keys()].join(" "))' "$N")
rm -rf "$H/stills"; (cd "$L" && node core/render/still.mjs "$H" $T --size 1080x1920 --out "$H/stills" >/dev/null 2>&1)
"$L/.venv/bin/python" - "$H" <<'PY'
import sys, json, glob, os
from PIL import Image
import numpy as np
H = sys.argv[1]; nomes = json.load(open(os.path.join(H, 'usa.json')))['personagens']
esc = 1920 / 3000; ox = 540 - 1500 * esc   # câmera (1500, 1500, 3000): px = (x - 1500) * esc + 540
print(f"{'personagem':12} {'esq':>6} {'dir':>6} {'topo':>6}   (multiplique por s; virado, troque esq e dir)")
for i, n in enumerate(nomes):
    f = sorted(glob.glob(os.path.join(H, 'stills', f't_{i}*.jpg')))[0]
    a = np.asarray(Image.open(f).convert('RGB')).astype(int)
    m = ~((a[..., 0] > 200) & (a[..., 1] < 90) & (a[..., 2] > 200))
    ys, xs = np.where(m)
    x0, x1, y0 = xs.min() / esc - ox / esc, xs.max() / esc - ox / esc, ys.min() / esc
    print(f"{n:12} {(1500 - x0) / 0.5:6.0f} {(x1 - 1500) / 0.5:6.0f} {(2690 - y0) / 0.5:6.0f}")
PY
