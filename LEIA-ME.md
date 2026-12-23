# meu-bot-video-flovatar

Vídeos curtos do Livro de Mórmon no traço do Flovatar: verticais (1080×1920), resumidos, em linguagem de bate-papo,
com narração feita no Voice Studio do json2video (voz Ana Alice) e legenda presa a cada palavra. Hoje são histórias feitas à mão (a série começa por Mosias);
o gerador e o app vêm depois.

> Este é o diário da série feita à mão. O módulo do meu-bot (o Estúdio Flovatar), a instalação pelo link e o uso pelo
> terminal estão no [`README.md`](README.md). `pecas/`, `personagens/` e os arquivos de `motor/` agora moram em
> `video-flovatar/` (aqui na raiz ficaram links), e os comandos abaixo continuam valendo.

## Do roteiro ao mp4

```sh
python3 ferramentas/partes.py 3              # parte o roteiro em 2 trechos que cabem nos 60 s do Voice Studio
# narrar cada parte no Voice Studio (aba logada do Navegador) e baixar o mp4 público de cada uma
python3 ferramentas/audio-externo.py 3 parte1.mp4 parte2.mp4   # junta, converte e alinha → audio/003_*.mp3 + tempos
python3 ferramentas/retempo.py 003-mosias-02 audio/antigos/003_*_timestamps.json 63.08  # só se o main.js já existia
python3 ferramentas/conferir.py 003-mosias-02                  # cenas × frases × DUR
sh ferramentas/fotos.sh 002-mosias-01 0.6 2.4 7.8 …   # fotos com os fiscais ligados, em folhas de 8 (olhar ANTES do render)
sh motor/render.sh 002-mosias-01 "$PWD/audio/002_mosias-01-o-rei-passa-o-reino.mp3" "$PWD/saida/002-mosias-01.mp4"
sh ferramentas/medir.sh                      # régua: quanto cada personagem ocupa em volta de onde pisa
```

O `render.sh` roda o `montar` sozinho, recusa renderizar com `palco.conferir = true`, exporta em `yuv420p` bt709 (faixa de
TV, o que o YouTube espera), acerta o volume da narração perto de −14 LUFS (mede e aplica em duas passadas) e usa a mesma trava da série bíblica (`/tmp/render-videos-biblia.lock`): um render por vez.

Entrega: `~/Desktop/vídeos/flovatar/entregas/3-videos/<livro>/cap-NN/<livro>-NN-<titulo>.mp4` (uma pasta por
capítulo; os textos ficam em `entregas/1-textos` e os áudios em `entregas/2-audios`). Antes de entregar, um revisor independente (agente sem o contexto de quem fez) olha o mp4 inteiro.

| nº | história | capítulo | estado |
|---|---|---|---|
| 001 | `001-lei-sai-de-jerusalem` | 1 Néfi 1–2 | piloto; reprovado na revisão (gente cortada, estrelas sobre o cenário), não refeito |
| 002 | `002-mosias-01` | Mosias 1 | primeiro da série de Mosias; a 1ª versão foi reprovada (nome "Helorão" em vez de Helorum, legenda sobre rostos); refeita, aprovada pelo revisor e entregue; regravada na voz Ana Alice |
| 003 | `003-mosias-02` | Mosias 2 | o discurso da torre; reprovado por legenda fora de sincronia, refeito e entregue com a voz nova |
| 004 | `004-mosias-03` | Mosias 3 | a mensagem do anjo; aprovado com ressalvas (aplicadas: "no meio da noite" saiu do roteiro, multidões longe da borda, cena do conselho com movimento) |
| 005 | `005-mosias-04` | Mosias 4 | todo mundo é mendigo; entregue com a voz nova (revisão independente ainda pendente) |
| 006 | `006-mosias-05` | Mosias 5 | um novo coração |

## Pastas

| pasta | o que tem |
|---|---|
| `referencia/` | catálogo do Flovatar (`catalogo.json`, 752 peças em SVG 3000×3000) e folhas de estudo do traço. Não vai para o git. |
| `pecas/` | peças novas no traço (`*.svg`) e `derivadas.json` (peça do catálogo com cores trocadas) |
| `personagens/` | uma ficha por personagem: corpo, roupa, cabelo, barba, nariz, olhos, boca, acessórios |
| `roteiros/`, `audio/` | texto narrado, o mp3 montado das partes e os tempos de cada palavra e frase |
| `narrador/` | `alinhar.py`, que ouve o mp3 e dá o tempo de cada palavra (a voz local foi retirada em 12/12/2026) |
| `motor/` | `flov.js` (palco, personagem, câmera, legenda), `index.html`, fonte, `render.sh` |
| `historias/NNN-nome/` | `usa.json` (áudio, personagens e peças usados) e `main.js` (as cenas). O resto da pasta é gerado pelo `montar`. |
| `ferramentas/` | `montar.mjs`, `fotos.sh`, `medir.sh`, `folha.sh`, `catalogo.mjs`, `grade.mjs`, `amostra.mjs`, `foto.sh`; narração: `partes.py`, `audio-externo.py`, `retempo.py`, `tempos.py`, `energia.py`; conferência: `conferir.py`, `conferir-mp4.sh`, `revisor.md`; cenários: `jerusalem.mjs`, `cenarios-mosias.mjs` (Zaraenla e o palácio), `cenarios-cristo.mjs` |

## Como uma história é escrita

- `usa.json` lista o que a história usa; número é id do catálogo, texto é nome em `pecas/` ou em `derivadas.json`.
- `main.js` cria as cenas com `palco.cena(nome, início, fim, fundo)`; cada cena devolve uma função `t => …` que posiciona
  tudo naquele segundo. Os segundos vêm de `audio/NNN_*_trechos.json` (início e fim de cada frase).
- O cenário é o quadrado 3000×3000 do fundo. `c.camera(cx, cy, h)`: `h` é a altura visível; a largura visível é `h × 0,5625`.
- Personagem: `ator.pose({ x, y, s, dir, e, fala, pisca, inclina, pulo, acess }, t)`. `x, y` é onde ele pisa.
  O corpo do Flovatar é uma peça só: não há braço solto. O gesto é o corpo inteiro (pulo, inclina, estica) mais olhos e boca.
- Camadas da cena: `fundo`, `atras`, `meio`, `frente` (andam com a câmera) e `tela` (presa à tela: etiquetas, véus).

## Regras do traço e do conteúdo

- A cara da marca vem do catálogo: corpo, olhos, nariz e boca. Roupas e objetos de época são peças do catálogo
  recoloridas ou peças novas desenhadas no mesmo traço: contorno preto de 11 a 13 px com ponta redonda, cor chapada,
  sombra em opacidade.
- Nenhuma peça com marca de terceiros (ex.: roupas "Jedi", "Star Ranger").
- Roteiro escrito do zero, conferido contra o capítulo; não copia a tradução oficial. Tom leve e respeitoso.
  Deus e visões aparecem como luz, nunca como personagem.
- Narração: **Voice Studio do json2video, voz Ana Alice** (ElevenLabs, PT-BR), na conta do dono, dirigida pelo Navegador
  do meu-bot-staging. O plano gratuito faz até 60 s por vez e trava acima de ~700 caracteres: cada roteiro vai em
  **2 partes** (`partes.py`), que o `audio-externo.py` junta com 0,65 s de respiro. O mp4 que o plano entrega é público e
  tem marca d'água; é dele que se tira o áudio — o MP3 sem marca é pago e não se busca por fora do botão.
  A voz local (Kokoro `pm_santa`) foi abandonada em 12/12/2026. Sem a palavra "juro", sem marcações entre colchetes;
  falas em narração indireta.
- **A partir de Mosias 8 (roteiro 009), a linguagem é a dos textos bíblicos "bate-papo"** (pedido do dono em 18/12/2026):
  abre já dentro da cena ("X tá lá em…"), gíria ("tipo", "do nada", "solta", "manda", "geral"), falas diretas entre aspas
  retas e sempre com quem fala antes (sem aspas dentro de aspas), frases em minúsculas com os nomes próprios em
  maiúscula (o alinhador usa a maiúscula como dica de nome), final com um sentimento ("e fica aquele…") em vez de
  gancho. Tamanho de 1.000 a 1.100 caracteres (uns 80 s), ainda em 2 partes de até 700. Sem travessão solto. Os
  roteiros 001 a 008, já narrados, ficaram no formato antigo (gancho, narração indireta, ~60 s).

## Lições

**Enquadramento**
1. **Medida do corpo** (`MED` em `flov.js`, medida com `ferramentas/medir.sh`): de onde pisa, o personagem ocupa `609 × s`
   para a esquerda, `1022 × s` para a direita (o punho erguido) e `2050 × s` para cima; virado, esquerda e direita trocam.
   A cabeça tem uns `1250 × s` de largura e `1100 × s` de altura. A largura visível é `h × 0,5625`: com `h = 2400` cabem
   1350, ou seja, dois personagens de `s = 0,4`, ou três de `s = 0,27`. `lugares(n, { de, ate, s })` faz a conta.
2. **Três ou mais em quadro: dois na frente e um atrás, no meio e mais alto** (`y` pelo menos `1100 × s` menor). Em fileira
   única ficam minúsculos; amontoados, um tapa o rosto do outro. Quatro: duas fileiras de dois, a de trás mais alta.
3. **Fiscais**: `palco.fiscal(cena)` no fim do `render` e `fotos.sh` acendem uma faixa vermelha do lado em que alguém está
   cortado e uma faixa laranja embaixo quando um rosto cai na faixa da legenda. Quem entra ou sai andando leva `sai: true`.
4. **Legenda em y=1520 da tela; o texto ocupa de 1425 a 1535.** O queixo de todo mundo fica acima dela (a legenda cai no
   peito): `y ≤ cy + 0,2422 × h − 30 + 750 × s`. Cuidado: **a câmera prende `cy` em `3000 − h/2`** (não mostra abaixo do
   cenário), então pedir `cy` maior não desce o quadro. `c.piso(s)` devolve o `y` mais baixo permitido.
5. **Etiqueta de nome** no topo da tela (y≈300) ou logo acima da cabeça de quem ela nomeia, nunca sobre o rosto do vizinho.
   O vídeo não leva a marca "FLOVATAR" escrita no topo (pedido do dono). Nada importante nos 150 px da direita nem nos
   250 px de baixo (botões do Shorts). Brilho e estrelinha ficam em volta do objeto, nunca sobre um rosto.

**Luz e cor**
6. **Luz forte vai atrás do personagem** (`facho`/`halo` na camada `atras`, borda macia). Véu de cor no quadro inteiro
   lava o personagem: se precisar de clima (cinza, sépia), ponha o véu na camada `atras`, só sobre o cenário.
7. **Estrelas só no céu** (`noite(c, { ceu, evita })`; `evita` são as caixas do sol e das nuvens): por cima de casa, de
   nuvem ou de gente a estrela vira neve. Cena de sonho ou de
   oração à noite precisa de céu no quadro, ou de um interior.
8. **Algarismos em outra fonte**: o 1 da Staatliches se lê como I (`escrever` em `flov.js` já troca).

**Peças e cenário**
9. **Fundos animados do catálogo** ficam presos ao tempo do vídeo (`--t`). Em plano fechado o elemento animado pode ficar
   enorme (a bola de feno do fundo 834): `c.esconder('[id^="tumbleweed-wrapper"]')`.
10. **Chapéu do catálogo flutua torto** sobre o cabelo (a coroa 402): para coroa, usar `coroa-rei` (peça nossa, assentada).
11. **Barba esconde a boca**: em personagem de barba a expressão vem dos olhos. Medo = olhos abertos + dentes cerrados (428).
12. **Figurino de época**: túnica 143 e vestido 101 recoloridos (`derivadas.json`). Nada de gola de pele, estampa de onça,
    corrente, tridente, bandeirinha. A roupa 144 lê como roupão com chinelos; o nariz 450 e os olhos 263 leem como óculos.
    Palácio e trono simples (pedra, madeira, palha): estandarte e vitral dão cara de castelo medieval.
13. **Objeto que cresce** (fogo) precisa da âncora na base do desenho, não no centro da peça.

**Ritmo e texto**
14. **Corte de cena no começo da frase seguinte**; a legenda não atravessa o corte (`legenda.cortes`).
15. **Plano parado tem respiro** (`respira(t)`), e cada palavra-chave da frase ganha um evento na tela (pulo, etiqueta,
    objeto que surge). Mais de 3 s sem nada mudar é plano morto.
16. **Gancho**: no quadro zero já tem gente em tamanho cheio e os objetos da frase já estão no alto, em silhueta
    (`filter: brightness(0)`); cada um ganha cor na palavra dele. Personagem nascendo de escala zero dá quadro inicial vazio.
17. **Narração**: o alinhador usa o início e o fim de cada frase (`_trechos.json`) como cerca; palavras que ainda caem no
    mesmo instante são repartidas pelas letras (`ajeitarTempos`). Bloco de legenda não termina em artigo ou preposição.
18. **Olhar a folha de fotos do vídeo inteiro antes do render**, e os quadros do próprio mp4 depois.
19. **Nome próprio se confere no texto oficial em português antes de narrar** (é Helorum, não "Helorão"; Zaraenla; Helamã).
    Nome errado obriga a regravar. Regravar muda só a frase alterada: as seguintes andam todas o mesmo tanto (ver
    `_trechos.json`), então dá para deslocar os tempos do `main.js` em bloco.
20. **Corte de cena nunca no meio de uma palavra**: conferir cada corte contra `_timestamps.json`.
    E conferir o próprio `_timestamps.json`: palavra comprida com menos de 0,035 s por letra é o alinhador espremendo a
    frase ("finalmente" em 0,32 s fazia "vive" acender meio segundo antes). Corrigir pela forma de onda.
21. **Quem a frase cita está em cena** ("ensina tudo pra eles" pede o filho ouvindo). Objeto de flashback aparece como no
    texto (a esfera vai na mão de Leí, não voando). Data é aproximada: "c. 124 a.C.".
22. **Enfeite de parede (tocha) fica inteiro dentro do plano mais usado** (h=2400 mostra de x=825 a 2175): cortado na
    borda, o fogo com halo parece um olho. Etiqueta de objeto não vai em cima da cabeça de quem o segura: o objeto se
    explica na cena anterior ou fica afastado do rosto.
23. **Alinhar com o Whisper sem `initial_prompt`**: dar o texto ao modelo faz ele "reconhecer" as primeiras palavras sem
    ouvir, e os tempos saem estimados (até 0,4 s de erro, legenda fora de sincronia). O `alinhar.py` ouve cada frase
    sozinha, com dica só dos nomes próprios, e avisa quais palavras ficaram estimadas. `ferramentas/energia.py` mostra a
    forma de onda em janelas de 20 ms quando resta dúvida.
24. **Trocar a narração de uma história pronta**: `retempo.py` leva cada tempo do `main.js` pela palavra correspondente
    (tempo antigo → palavra → tempo novo). Ele só mexe nos argumentos de tempo de `cena`, `rampa`, `pulinho` e `kf`,
    mais `t > x`, `(t - x)` e `DUR` — inclusive quando o tempo está numa lista indexada (`rampa(t, [a, b, c][i], …)`),
    que era o caso que escapava e deixava etiquetas sem aparecer. Palavras retocadas no roteiro são casadas por `difflib`.
25. **Voz Ana Alice em 2 partes**: o Voice Studio do plano gratuito trava acima de ~700 caracteres ("about 56 s of 1 min").
    `partes.py` corta o roteiro em fim de frase, equilibrando o tamanho; `audio-externo.py` junta as partes com 0,65 s de
    respiro — o mesmo intervalo de fim de frase — e refaz os tempos. A emenda não se ouve porque cai entre duas frases.
