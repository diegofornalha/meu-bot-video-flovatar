#!/bin/sh
# Publica o andamento da série no repositório: gera serie/andamento.json (a cópia que o Estúdio mostra nas máquinas sem
# a pasta da série) e leva junto o serie/postados.json (o que foi para o YouTube), o serie/etapas.json (a etapa de cada vídeo em
# produção), o serie/etapas-historico.jsonl (a hora de cada mudança de etapa: é dele que sai o tempo por etapa) e as rodadas
# (serie/rodada.json e serie/rodadas/). Um commit só, com autor genérico; ANDAMENTO_MSG troca a mensagem.
#   sh ferramentas/andamento.sh            (de qualquer lugar; a pasta da série é SERIE_DIR ou a do perfil: ~/Desktop/vídeos/flovatar nos vídeos curtos)
# Recusa se houver outro arquivo em stage no motor, e não publica nada com caminho da máquina, e-mail ou chave.
set -e
M=$(cd "$(dirname "$0")/.." && pwd)
cd "$M"
V="${SERIE_DIR:-${VIDEOS_DIR:-$(node video-flovatar/serie.mjs pasta)}}"
[ -z "$(git diff --cached --name-only)" ] || { echo "há arquivos em stage no motor: publique o andamento depois do commit deles"; exit 1; }
node video-flovatar/serie.mjs exportar "$V" serie/andamento.json
git add serie/andamento.json; for f in serie/audios-aprovados.json serie/postados.json serie/etapas.json serie/etapas-historico.jsonl serie/rodada.json serie/rodadas; do [ -e "$f" ] && git add "$f"; done
if git diff --cached --quiet; then echo "andamento: sem mudança"; exit 0; fi
# A trava olha o que ENTRA na cópia (as linhas com "+"): linha que sai não publica nada, e barrá-la deixava a cópia parada
# no tempo quando um nome saía dela.
n=$(git diff --cached | grep -E '^\+' | grep -icE '(api[_-]?key|secret|password|sk-[a-z0-9]{10,}|@[a-z0-9-]+\.(com|br)|/Us''ers/|/home/|/private/tmp)' || true)
[ "$n" = "0" ] || { git reset -q -- serie; echo "PARADO: a cópia do andamento tem algo que não pode sair ($n linhas)"; exit 1; }
git -c user.name="meu-""box" -c user.email=noreply@example.com commit -q -m "${ANDAMENTO_MSG:-andamento da série}"
# Empurra direto: o pull com rebase recusa enquanto uma conversa tem arquivo mexido e sem commit no motor (quase sempre), e
# a cópia publicada parava no tempo. Só quando o repositório andou por outro lado é que tenta o rebase.
git push -q 2>/dev/null || { git pull -q --rebase && git push -q; }
git log --oneline -1
