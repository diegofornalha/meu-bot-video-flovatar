#!/bin/sh
# A rodada da série: um lote de narrações. O painel do Estúdio mostra só a rodada atual; as fechadas ficam guardadas.
#   sh ferramentas/rodada.sh                  mostra a rodada atual, o que falta para fechar e as anteriores
#   sh ferramentas/rodada.sh nova             fecha a rodada completa e começa a seguinte, do zero, e publica o andamento
#   sh ferramentas/rodada.sh nova --forcar    fecha mesmo com vídeo em andamento, na fila ou sem data no YouTube
#   sh ferramentas/rodada.sh apagar N         apaga de vez o registro da rodada fechada N e publica o andamento
# Fechar guarda o retrato em serie/rodadas/NN.json, grava serie/rodada.json, esvazia serie/etapas.json e troca o
# ESTADO-FILA.md da pasta da série por um novo (o antigo vira ESTADO-FILA-rodada-NN.md). Não apaga áudio, vídeo, história
# nem o registro do YouTube, e a numeração continua: a rodada nova começa na narração seguinte à última.
# É o mesmo que o botão "Começar nova rodada" do Estúdio faz.
set -e
M=$(cd "$(dirname "$0")/.." && pwd); cd "$M"
case "${1:-}" in
'') node video-flovatar/serie.mjs rodada ;;
nova)
  case "${2:-}" in ''|--forcar) ;; *) echo "uso: rodada.sh [nova [--forcar]]"; exit 2;; esac
  [ -z "$(git diff --cached --name-only)" ] || { echo "há arquivos em stage no motor: feche o commit deles antes de começar a rodada"; exit 1; }
  node video-flovatar/serie.mjs rodada nova ${2:+"$2"}
  n=$(sed -n 's/.*"numero": *\([0-9][0-9]*\).*/\1/p' serie/rodada.json | head -1)
  ANDAMENTO_MSG="rodada $n da série: começa" sh ferramentas/andamento.sh
  ;;
apagar)
  case "${2:-}" in ''|*[!0-9]*) echo "uso: rodada.sh apagar N   (o número da rodada fechada)"; exit 2;; esac
  [ -z "$(git diff --cached --name-only)" ] || { echo "há arquivos em stage no motor: feche o commit deles antes de apagar a rodada"; exit 1; }
  node video-flovatar/serie.mjs rodada apagar "$2"
  ANDAMENTO_MSG="rodada $2 da série: registro apagado" sh ferramentas/andamento.sh
  ;;
*) echo "uso: rodada.sh [nova [--forcar] | apagar N]"; exit 2 ;;
esac
