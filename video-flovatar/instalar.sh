#!/bin/sh
# Liga o módulo: copia esta pasta (o Estúdio e o motor: lib/, tools/, pecas/, personagens/, modelo/, o contrato) para a pasta do
# módulo na máquina e sobe o Estúdio só em 127.0.0.1:<PORTA>. Quem roda é o meu-bot (página Módulos), neste Mac ou por
# SSH numa cópia desta pasta: nada aqui olha para fora dela. Recebe MODULO_DIR, MODULO_PAGINA_TOKEN (arquivo com o token
# da página), MODULO_OPCOES, MODULO_PRODUTO e MODULO_VERSAO; MODULO_DADOS muda onde ficam os vídeos e PORTA_DE_TESTE a porta.
# Sem o lemo-opuscar em LEMO_DIR, prepara em segundo plano (clone fixado + npm + navegador): o teste avisa até ficar pronto.
# O catálogo de peças do Flovatar não é baixado por aqui (é de terceiros): o teste diz como colocar em <dados>/catalogo.json.
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
: "${MODULO_DIR:?rode pelo meu-bot (página Módulos): falta MODULO_DIR}"
: "${MODULO_PAGINA_TOKEN:?rode pelo meu-bot (página Módulos): falta MODULO_PAGINA_TOKEN}"
. "$AQUI/config.sh"
command -v node >/dev/null 2>&1 || { echo "falta o Node 20 ou mais novo nesta máquina (comando node)"; exit 2; }
[ "$(node -p 'Number(process.versions.node.split(".")[0]) >= 20')" = "true" ] || { echo "o Node desta máquina é antigo: o Estúdio precisa do 20 ou mais novo"; exit 2; }
mkdir -p "$MODULO_DIR" "$DADOS"
chmod go-rwx "$MODULO_DIR" "$DADOS"

# Cópia inteira ou nenhuma: monta ao lado e troca.
rm -rf "$MODULO_DIR/app.novo"; mkdir "$MODULO_DIR/app.novo"
(cd "$AQUI" && tar cf - --exclude './node_modules' --exclude './out' .) | (cd "$MODULO_DIR/app.novo" && tar xf -)
parar
rm -rf "$MODULO_DIR/app"; mv "$MODULO_DIR/app.novo" "$MODULO_DIR/app"

# O renderizador: se faltar, prepara em segundo plano (pode levar alguns minutos na 1ª vez).
if ! lemo_pronto; then
  nohup sh "$MODULO_DIR/app/preparar-lemo.sh" >"$DADOS/lemo.log" 2>&1 &
fi

# Vigia: um laço em volta do node que sobe a página de novo se ela sair; ao receber o sinal de parada leva a página junto.
export PORTA MODULO_PAGINA_TOKEN MODULO_PRODUTO="$PRODUTO" MODULO_VERSAO="${MODULO_VERSAO:-}" MODULO_OPCOES="${MODULO_OPCOES:-$MODULO_DIR/opcoes.json}" MODULO_DADOS="$DADOS" LEMO_DIR FLOVATAR_CATALOGO="$CATALOGO"
nohup sh -c 'echo $$ >"$1"; trap "kill \$F 2>/dev/null; exit 0" TERM INT; while :; do node "$2" & F=$!; wait $F; echo "[vigia] a página saiu; volta em 3 s"; sleep 3; done' vigia "$MODULO_DIR/servico.pid" "$MODULO_DIR/app/server.mjs" >"$MODULO_DIR/servico.log" 2>&1 &

i=0; while [ $i -lt 40 ]; do porta_aberta && { echo "$ID=no-ar porta=$PORTA"; exit 0; }; sleep 0.25; i=$((i+1)); done
echo "o Estúdio não subiu em 127.0.0.1:$PORTA: $(tail -n 3 "$MODULO_DIR/servico.log" | tr '\n' ' ')"; exit 3
