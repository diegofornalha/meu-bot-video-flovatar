#!/bin/sh
# A prova do repositório (a mesma do modelo de módulos do meu-bot). Só lê: não muda nada.
#   sh ferramentas/checar.sh
RAIZ=$(cd "$(dirname "$0")/.." && pwd); cd "$RAIZ"; export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"; ERROS=0
for f in ferramentas/*.mjs tests/*.mjs video-flovatar/*.mjs video-flovatar/estudio/*.mjs video-flovatar/tools/*.mjs video-flovatar/ui/*.js video-flovatar/lib/*.js video-flovatar/lib/vales/*.js video-flovatar/modelo/main.js historias/*/main.js; do
  [ -f "$f" ] || continue; node --check "$f" 2>/dev/null && echo "ok   js    $f" || { echo "ERRO js    $f"; ERROS=$((ERROS+1)); }; done
for f in video-flovatar/*.sh video-flovatar/tools/*.sh ferramentas/*.sh motor/*.sh; do
  [ -f "$f" ] || continue; sh -n "$f" 2>/dev/null && echo "ok   sh    $f" || { echo "ERRO sh    $f"; ERROS=$((ERROS+1)); }; done
for f in video-flovatar/voz.py ferramentas/*.py narrador/*.py; do
  [ -f "$f" ] || continue; python3 -c "import ast,sys; ast.parse(open(sys.argv[1], encoding='utf-8').read())" "$f" 2>/dev/null && echo "ok   py    $f" || { echo "ERRO py    $f"; ERROS=$((ERROS+1)); }; done
for f in modulos.json serie/*.json serie/rodadas/*.json video-flovatar/modelo/usa.json video-flovatar/pecas/derivadas.json video-flovatar/personagens/*.json historias/*/usa.json; do
  [ -f "$f" ] || continue; node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" "$f" 2>/dev/null && echo "ok   json  $f" || { echo "ERRO json  $f"; ERROS=$((ERROS+1)); }; done
# Áudio e vídeo nunca entram no repositório.
M=$(git ls-files 2>/dev/null | grep -Ei '\.(mp3|wav|m4a|ogg|flac|mp4|mov|webm)$' | head -5)
[ -z "$M" ] && echo "ok   mídia nenhum áudio ou vídeo no repositório" || { echo "ERRO mídia no repositório: $M"; ERROS=$((ERROS+1)); }
# A versão de cada módulo: o modulos.json e a seção de cima do CHANGELOG.md da pasta dele andam juntos.
node -e "for (const m of require('$RAIZ/modulos.json').modulos) console.log(m.id, m.pasta || m.id, m.versao)" 2>/dev/null | while read -r ID PASTA V; do
  C=$(sed -n 's/^## \([0-9][0-9.]*\).*/\1/p' "$PASTA/CHANGELOG.md" 2>/dev/null | head -1)
  [ "$V" = "$C" ] && echo "ok   versão $ID $V no modulos.json e no $PASTA/CHANGELOG.md" || { echo "ERRO versão $ID: modulos.json diz $V e o $PASTA/CHANGELOG.md diz ${C:-nada}"; exit 1; }
  git rev-parse -q --verify "refs/tags/$ID-v$V" >/dev/null 2>&1 && echo "ok   marca $ID-v$V no git" || echo "aviso falta a marca $ID-v$V no git (criar ao mesclar)"
done || ERROS=$((ERROS+1))
# Os testes: unidade, o contrato do manifesto, o Estúdio sem o Claude, uma instalação de verdade numa pasta temporária,
# o andamento da série (com as rodadas e o botão Atualizar) e o tema da página.
SAIDA=$(mktemp)
if node --test tests/lib.test.mjs tests/tools.test.mjs tests/modulos.test.mjs tests/estudio.test.mjs tests/serie.test.mjs tests/rodada.test.mjs tests/serie-agora.test.mjs tests/tema.test.mjs ferramentas/olhar.test.mjs ferramentas/veredito.test.mjs ferramentas/medida.test.mjs ferramentas/maestro.test.mjs >"$SAIDA" 2>&1; then echo "ok   testes (node --test)"; else echo "ERRO testes:"; tail -n 40 "$SAIDA"; ERROS=$((ERROS+1)); fi
rm -f "$SAIDA"
echo "erros: $ERROS"; [ $ERROS -eq 0 ]
