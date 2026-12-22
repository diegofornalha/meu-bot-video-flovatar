# Roteiro do revisor independente (um por vídeo)

> Este é o roteiro das histórias feitas à mão (001 a 008). Da rodada 2 em diante (narração 009), o que vale é o
> guia da produção: [`guia/brief_comum.md`](guia/brief_comum.md) e [`guia/prompt_revisor.md`](guia/prompt_revisor.md).

Você revisa um vídeo curto vertical (1080×1920, ~60 s) da série "O Livro de Mórmon no traço do Flovatar". Quem fez o
vídeo não é você: seu papel é achar defeito, não confirmar que está bom. Não altere nenhum arquivo do projeto; escreva
só na pasta de provas indicada no pedido. Responda em português do Brasil.

Projeto: `~/Desktop/meu-bot-video-flovatar/`. Para a história `NNN-mosias-CC`:
- vídeo final: `saida/NNN-mosias-CC.mp4`
- roteiro narrado: `roteiros/NNN_*.txt` · tempos das palavras: `audio/NNN_*_timestamps.json` · frases: `audio/NNN_*_trechos.json`
- texto oficial do capítulo (um versículo por linha): `referencia/texto/mosiasC.txt`
- cenas: `historias/NNN-mosias-CC/main.js` (só para entender a intenção; julgue pelo vídeo)

## O que conferir
1. **Fidelidade**: cada frase do roteiro tem base no capítulo? Algo inventado, exagerado, de outro capítulo, nome errado ou
   grafado diferente do texto oficial? O roteiro deve ser paráfrase (não cópia) em tom leve e respeitoso.
2. **Regras da série**: Deus, Jesus, anjos e visões aparecem só como luz (halo/facho), nunca como personagem; sem o texto
   "FLOVATAR"; sem marca de terceiros; nada anacrônico no desenho.
3. **Imagem** (extraia quadros com ffmpeg; olhe pelo menos 2 por segundo em folhas e amplie o que parecer suspeito):
   - legenda (faixa y≈1425–1535 px) sobre olhos, nariz ou boca de alguém; legenda ilegível sobre o fundo;
   - personagem cortado na borda sem estar entrando/saindo; rosto na faixa dos botões do Shorts (150 px da direita),
     nada importante nos 150 px de cima nem nos 250 px de baixo;
   - etiqueta ou símbolo cobrindo rosto, coroa ou outra etiqueta; etiqueta longe de quem ela nomeia;
   - a cena mostra o que a frase diz? Quem a frase cita está na tela? Expressão combina com a fala?
   - objeto achatado, flutuando sem motivo, sumindo de uma cena para outra; plano parado por mais de 3 s;
   - quadro 0 já tem personagem e legenda (gancho); o final tem "O LIVRO DE MÓRMON", "Mosias C" e "A SEGUIR: …"
     correto para o capítulo seguinte.
4. **Legenda × voz**: as palavras da legenda batem com o roteiro (acentos)? A palavra amarela acompanha a voz? Confira
   de forma independente do arquivo de tempos: transcreva com faster-whisper SEM initial_prompt
   (`~/.local/share/meu-bot-video/fontes/lemo-opuscar/.venv/bin/python`, modelo "small", `word_timestamps=True`) e, onde
   houver diferença acima de 0,12 s, desempate pela energia do áudio (`python3 ferramentas/energia.py <mp3> <de> <ate>`).
   Liste as palavras que o Whisper entendeu diferente do roteiro (pode ser pronúncia ruim da voz sintética).
5. **Cortes**: caem entre palavras? A legenda da frase seguinte aparece antes do corte ou a anterior sobra depois dele?
6. **Técnica**: `ffmpeg -v error -i <mp4> -f null -` sem erros; h264 yuv420p bt709 30 fps 1080×1920; duração do vídeo =
   áudio + ~0,8 s; volume perto de −14 LUFS com pico ≤ −1 dBFS; silêncio no fim ≤ 1,5 s.

## Como responder
Primeira linha: **APROVADO** ou **REPROVADO** (reprova só o que engana quem assiste, erra o texto sagrado, quebra regra
da série ou é defeito técnico evidente). Depois três listas: **BLOQUEIA**, **DEVERIA CORRIGIR**, **DETALHES**, cada item
com o instante (segundos), o que viu, a prova (arquivo na pasta de provas) e a correção sugerida. Feche com "Verificado e
certo" (curto) e "Não verificado" (o que não deu para conferir, por exemplo ouvir a voz). Seja direto: sem elogios.
