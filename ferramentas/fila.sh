#!/bin/sh
# Mostra a fila: para cada narração da série (entregas/2-audios/NNN_<livro>-CC-<titulo>.mp3), o vídeo vNNN (o mesmo número), se já tem mp4
# na pasta de entrega (entregas/3-videos/<livro>/cap-CC), se está "pronto" (commit no motor com "vNNN:") e o título.
# Uso: fila.sh [de] [até]     (números da narração; padrão: os da rodada atual da série, serie/rodada.json; "fila.sh 0" mostra todas)
M=$(cd "$(dirname "$0")/.." && pwd)
exec node "$M/video-flovatar/serie.mjs" fila "$@"
