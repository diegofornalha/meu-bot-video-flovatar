#!/bin/sh
# foto.sh <pagina.html> <saida.png> [largura] [altura]: fotografa uma página local com o Chrome sem janela.
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
W="${3:-1600}"; H="${4:-1360}"
PERFIL=$(mktemp -d)
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$PERFIL" \
  --allow-file-access-from-files --virtual-time-budget=4000 --window-size="$W,$H" --screenshot="$2" "file://$1" >/dev/null 2>&1
rm -rf "$PERFIL"
echo "→ $2"
