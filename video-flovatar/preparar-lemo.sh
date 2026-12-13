#!/bin/sh
# Prepara o renderizador lemo-opuscar em LEMO_DIR (padrão ~/.local/share/meu-bot-video/fontes/lemo-opuscar), fixado no
# commit testado: clona se faltar, instala as dependências (npm) e o navegador sem janela do playwright. Pode rodar de
# novo à vontade. O instalar.sh chama em segundo plano; também serve à mão: sh preparar-lemo.sh
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
MODULO_DIR=${MODULO_DIR:-/nenhum}
. "$AQUI/config.sh"
command -v git >/dev/null 2>&1 || { echo "lemo=erro falta o git"; exit 2; }
command -v npm >/dev/null 2>&1 || { echo "lemo=erro falta o npm"; exit 2; }
if [ ! -f "$LEMO_DIR/core/render/page.mjs" ]; then
  mkdir -p "$(dirname "$LEMO_DIR")"
  rm -rf "$LEMO_DIR.baixando"
  git clone -q https://github.com/lemomo-ai/lemo-opuscar "$LEMO_DIR.baixando"
  (cd "$LEMO_DIR.baixando" && git checkout -q "$LEMO_COMMIT")
  mv "$LEMO_DIR.baixando" "$LEMO_DIR"
fi
cd "$LEMO_DIR"
[ -d node_modules/playwright-core ] || npm install --no-audit --no-fund --silent
# o navegador da versão do playwright do lemo (nunca o "npx playwright install", que baixa o de outra versão)
node node_modules/playwright-core/cli.js install chromium-headless-shell >/dev/null
echo "lemo=pronto $LEMO_DIR"
