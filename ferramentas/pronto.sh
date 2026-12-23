#!/bin/sh
# Fecha um vídeo APROVADO pelo revisor (fica no repositório, para qualquer sessão alcançar; a skill só chama este):
#   pronto.sh checar vNNN <pasta-da-historia> <scratch>
#       decode completo + folha de contato em <scratch>/sheet_vNNN.png (OLHE a folha) + stage só do código da
#       história (e das peças e fichas novas que o usa.json dela cita) + varredura de segredos no diff.
#   pronto.sh commit vNNN "<titulo curto>"
#       só passa se o REVISOR registrou APROVADO para o mp4 que está na pasta de entrega agora
#       (ferramentas/veredito.mjs: o mesmo md5); commit com autor genérico e o assunto
#       "vNNN: <titulo> (aprovado na rodada K)", push, atualiza a cópia do andamento (serie/andamento.json), abre o mp4.
#   pronto.sh andamento
#       só publica a cópia do andamento (o que o Estúdio mostra nas máquinas sem a pasta da série), se mudou.
#   pronto.sh postado vNNN "AAAA-MM-DD HH:MM" [programado|publicado]   |   pronto.sh postado vNNN removido
#       marca no serie/postados.json o que foi para o YouTube e publica o andamento (para vários: marque cada um com
#       node video-flovatar/serie.mjs postado ... e rode pronto.sh andamento uma vez no fim).
#   pronto.sh etapa vNNN <planos|construindo|auditoria|render|conferencias|correcao|revisao|aprovado> "nota"
#       marca a etapa do vídeo em produção (o painel mostra a barra; outras sessões não pegam esse vNNN) e publica.
# Ex.: pronto.sh checar v009 009-mosias-08 "$SCRATCH"
#      pronto.sh commit v009 "Mosias 8: as placas de ouro"
set -e
M=$(cd "$(dirname "$0")/.." && pwd)
modo="$1"; v="$2"
onde() { node "$M/ferramentas/onde.mjs" "$v" "$1"; }
case "$modo" in
checar)
  h="$3"; S="${4:-${TMPDIR:-.}}"
  [ -n "$v" ] && [ -n "$h" ] || { echo "uso: pronto.sh checar vNNN pasta [scratch]"; exit 2; }
  v=$(onde v) || { echo "o vídeo é vNNN (ex.: v009) e precisa da narração em entregas/2-audios"; exit 2; }
  F=$(onde mp4) || { echo "não achei o mp4 de $v em $(onde pasta)"; exit 1; }
  [ -f "$M/historias/$h/main.js" ] || { echo "não achei historias/$h/main.js"; exit 1; }
  ffmpeg -v error -i "$F" -f null - && echo "decode OK: $F"
  ffmpeg -v error -y -i "$F" -vf "fps=1/3,scale=216:384,tile=6x5" -frames:v 1 "$S/sheet_$v.png"
  echo "folha: $S/sheet_$v.png  (OLHE antes do commit)"
  cd "$M"
  git add "historias/$h"
  # As peças e as fichas novas desta história (só as que o usa.json dela cita; nunca as de outra conversa).
  node -e '
    const fs = require("fs"), u = JSON.parse(fs.readFileSync(process.argv[1] + "/usa.json", "utf8")), ok = /^[\w-]+$/;
    for (const p of u.pecas || []) if (typeof p === "string" && ok.test(p)) console.log("video-flovatar/pecas/" + p + ".svg");
    for (const p of u.personagens || []) if (ok.test(String(p))) console.log("video-flovatar/personagens/" + p + ".json");
  ' "historias/$h" | while read -r f; do [ -f "$f" ] && git add "$f"; done
  git diff --cached --name-only | grep -iE '\.(png|jpe?g|mp3|mp4|m4a|wav)$|\.env' | xargs -r git reset -q --
  n=$(git diff --cached | grep -icE '(api[_-]?key|secret|password|sk-[a-z0-9]{10,}|@[a-z0-9-]+\.(com|br)|/Us''ers/|/private/tmp)' || true)
  [ "$n" = "0" ] || { echo "PARADO: possível segredo ou caminho de máquina no diff ($n linhas). Confira com git diff --cached e não faça commit."; exit 1; }
  git diff --cached --stat | tail -1
  ;;
commit)
  t="$3"; [ -n "$v" ] && [ -n "$t" ] || { echo "uso: pronto.sh commit vNNN \"titulo\""; exit 2; }
  v=$(onde v) || { echo "o vídeo é vNNN (ex.: v009) e precisa da narração em entregas/2-audios"; exit 2; }
  cd "$M"
  [ -n "$(git diff --cached --name-only)" ] || { echo "nada em stage: rode 'checar' antes"; exit 1; }
  # O portão: vídeo aprovado é o vídeo do commit. A rodada sai do veredito registrado, não do texto de quem fecha.
  # (PRONTO_SEM_VEREDITO="motivo" pula o portão: é da pessoa no terminal, para história antiga; nunca de um agente.)
  if [ -n "${PRONTO_SEM_VEREDITO:-}" ]; then
    echo "aviso: commit sem veredito registrado ($PRONTO_SEM_VEREDITO)"
  else
    K=$(node "$M/ferramentas/veredito.mjs" --confere "$v") || { echo "PARADO: $K"; exit 1; }
    t="$(printf '%s' "$t" | sed -E 's/[ ,;:(-]*aprovad[oa] na rodada [0-9]+\)?[ .]*$//') (aprovado na rodada $K)"
  fi
  git -c user.name="meu-""box" -c user.email=noreply@example.com commit -q -m "$v: $t

Co-Authored-By: Claude <noreply@anthropic.com>"
  git push -q
  git log --oneline -1
  node video-flovatar/serie.mjs etapa "$v" limpar >/dev/null 2>&1 || true
  sh "$0" andamento || echo "aviso: a cópia do andamento não foi publicada (o vídeo já está no commit)"
  F=$(onde mp4) && open "$F" 2>/dev/null || true
  ;;
andamento)
  sh "$M/ferramentas/andamento.sh"
  ;;
etapa)
  cd "$M"
  node video-flovatar/serie.mjs etapa "$v" "$3" "$4"
  sh "$0" andamento
  ;;
postado)
  cd "$M"
  node video-flovatar/serie.mjs postado "$v" "$3" "$4"
  sh "$0" andamento
  ;;
*) echo "uso: pronto.sh checar|commit|andamento|etapa|postado ..."; exit 2;;
esac
