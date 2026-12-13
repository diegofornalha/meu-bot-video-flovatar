#!/bin/sh
# Desliga o módulo: para o Estúdio (e o que ele rodava). Nunca apaga os vídeos, as regras aprendidas nem o catálogo (os dados), nem o lemo-opuscar.
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
: "${MODULO_DIR:?rode pelo meu-bot (página Módulos): falta MODULO_DIR}"
. "$AQUI/config.sh"
parar
echo "$ID=parado (os dados ficaram em $DADOS)"
