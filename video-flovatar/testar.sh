#!/bin/sh
# Teste do módulo (contrato do meu-bot): uma linha "ferramenta<TAB>nome<TAB>descrição" por coisa que o módulo oferece
# e, no fim, "teste=ok" ou "teste=erro <motivo>" (o motivo aparece para a pessoa).
AQUI=$(cd "$(dirname "$0")" && pwd)
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
MODULO_DIR=${MODULO_DIR:-$HOME/.local/share/meu-bot/modulos/${MODULO_ID:-video-flovatar}}
. "$AQUI/config.sh"
# o nome da página é o do perfil: o dos vídeos curtos (a base) ou o do módulo que usa este motor (perfil.json ao lado da pasta app/)
NOME=$(node -e 'import(process.argv[1]).then(m => { const p = m.lerPerfil(); console.log(`${p.titulo} ${p.marca}`); }).catch(() => console.log("Estúdio Flovatar"))' "$AQUI/perfil.mjs" 2>/dev/null || echo "Estúdio Flovatar")
printf 'ferramenta\testudio-flovatar\t%s (o andamento da série) em 127.0.0.1:%s\n' "$NOME" "$PORTA"
printf 'ferramenta\tauditoria\tConferência quadro a quadro da cena: cortes, bordas e legenda (tools/audit.mjs)\n'
printf 'ferramenta\trender\tRender com o áudio na tela da cena, 1080x1920 (vertical) ou 1920x1080 (horizontal) (tools/render.sh, um por vez na máquina)\n'
command -v node >/dev/null 2>&1 || { echo "teste=erro falta o Node (20 ou mais novo)"; exit 0; }
command -v ffmpeg >/dev/null 2>&1 || { echo "teste=erro falta o ffmpeg (no Mac: brew install ffmpeg)"; exit 0; }
command -v claude >/dev/null 2>&1 || { echo "teste=erro falta o Claude Code (comando claude)"; exit 0; }
lemo_pronto || { echo "teste=erro o renderizador lemo-opuscar ainda está sendo preparado em $LEMO_DIR (veja $DADOS/lemo.log) ou falta: sh preparar-lemo.sh"; exit 0; }
# O catálogo de peças só faz falta para construir cenas NESTA máquina; a página (o andamento da série) não depende dele.
if [ -f "$CATALOGO" ]; then printf 'ferramenta\tcatalogo\tCatálogo de peças do Flovatar em %s\n' "$CATALOGO"
else printf 'ferramenta\tcatalogo\tFalta o catálogo de peças do Flovatar em %s: só é preciso para construir cenas nesta máquina (ele não vem no repositório: node tools/catalogo.mjs <series1.js>)\n' "$CATALOGO"; fi
TOKEN=""
for f in "${MODULO_PAGINA_TOKEN:-}" "$MODULO_DIR/pagina.token"; do [ -n "$f" ] && [ -f "$f" ] && { TOKEN=$(cat "$f"); break; }; done
[ -n "$TOKEN" ] || { echo "teste=erro o módulo não está ligado nesta máquina (sem o token da página)"; exit 0; }
R=$(node -e '
fetch(`http://127.0.0.1:${process.argv[1]}/api/saude`, { headers: { authorization: `Bearer ${process.argv[2]}` }, signal: AbortSignal.timeout(5000) })
  .then(async r => { const j = await r.json().catch(() => ({})); console.log(r.ok && j.ok ? "ok" : `resposta ${r.status}`); })
  .catch(() => console.log("fora"));' "$PORTA" "$TOKEN")
case "$R" in
  ok) echo "teste=ok" ;;
  fora) echo "teste=erro o Estúdio não respondeu em 127.0.0.1:$PORTA (desligue e ligue o módulo)" ;;
  *) echo "teste=erro o Estúdio respondeu errado ($R)" ;;
esac
