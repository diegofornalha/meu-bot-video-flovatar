# O que os scripts do módulo dividem. O ID e a PORTA são os do modulos.json (o tests/modulos.test.mjs confere que batem).
# Num fork, troque os dois aqui E no modulos.json.
ID=video-flovatar
PORTA=${PORTA_DE_TESTE:-8884}
# Outro módulo que usa este motor (o dos vídeos longos) roda estes mesmos scripts com o nome e a porta dele: MODULO_ID e
# MODULO_PORTA (e MODULO_DADOS, logo abaixo). O perfil dele fica em $MODULO_DIR/perfil.json, ao lado da pasta app/.
if [ -n "${MODULO_ID:-}" ]; then ID=$MODULO_ID; fi
if [ -n "${MODULO_PORTA:-}" ] && [ -z "${PORTA_DE_TESTE:-}" ]; then PORTA=$MODULO_PORTA; fi
PRODUTO=${MODULO_PRODUTO:-meu-bot-video-flovatar}
# Os dados (projetos, entregas, as regras aprendidas) ficam fora da pasta do módulo: desligar ou atualizar nunca apaga.
DADOS=${MODULO_DADOS:-${MEU_BOT_VIDEO_DADOS:+$MEU_BOT_VIDEO_DADOS/flovatar}}
DADOS=${DADOS:-$HOME/.local/share/meu-bot-video/flovatar}
# O renderizador (externo, com a licença dele), fixado no commit testado.
LEMO_DIR=${LEMO_DIR:-$HOME/.local/share/meu-bot-video/fontes/lemo-opuscar}
LEMO_COMMIT=439b98a
# O catálogo de peças do Flovatar (de terceiros: nunca vem no repositório). Veja tools/catalogo.mjs.
CATALOGO=${FLOVATAR_CATALOGO:-$DADOS/catalogo.json}

# Para o serviço: primeiro o vigia (que subiria a página de novo), depois espera a porta soltar.
parar() {
  PIDF="$MODULO_DIR/servico.pid"
  if [ -f "$PIDF" ]; then kill "$(cat "$PIDF")" 2>/dev/null || true; rm -f "$PIDF"; fi
  i=0; while [ $i -lt 20 ] && porta_aberta; do sleep 0.25; i=$((i+1)); done
}
porta_aberta() { node -e 'require("net").connect(+process.argv[1],"127.0.0.1").on("connect",()=>process.exit(0)).on("error",()=>process.exit(1))' "$PORTA" 2>/dev/null; }
lemo_pronto() { [ -f "$LEMO_DIR/core/render/page.mjs" ] && [ -d "$LEMO_DIR/node_modules/playwright-core" ]; }
