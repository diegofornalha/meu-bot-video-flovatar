# Regras curtas (Vídeo Flovatar)

As lições que já reprovaram vídeos da série, tiradas do `LEIA-ME.md` do repositório. Leia antes de escrever ou revisar
uma cena. No Estúdio, cada revisão reprovada acrescenta uma linha no fim da cópia desta lista que fica na pasta de
dados (nunca no repositório). As que citam `ferramentas/` ou a narração valem para quem produz a série à mão, pelo
terminal, na raiz do repositório.

## Regras do traço e do conteúdo

- A cara da marca vem do catálogo: corpo, olhos, nariz e boca. Roupas e objetos de época são peças do catálogo
  recoloridas ou peças novas desenhadas no mesmo traço: contorno preto de 11 a 13 px com ponta redonda, cor chapada,
  sombra em opacidade.
- Nenhuma peça com marca de terceiros (ex.: roupas "Jedi", "Star Ranger").
- Roteiro escrito do zero, conferido contra o capítulo; não copia a tradução oficial. Tom leve e respeitoso.
  Deus e visões aparecem como luz, nunca como personagem.
- Narração: sem a palavra "juro", sem marcações entre colchetes; falas em narração indireta.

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
4. **Legenda em y=1520 da tela; o texto ocupa de 1425 a 1535** (no vertical; no horizontal, y=985 e de 910 a 1000: os
   números de cada formato estão no `lib/formato.js`, e `c.piso(s)` já faz a conta do formato da cena). O queixo de todo mundo fica acima dela (a legenda cai no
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

**Mundo 3D** (cena com `"vale3d"` no `usa.json`; a parte 5 do `MANUAL.md` tem o jeito inteiro)
26. **Em cena com mundo 3D, todo mundo pisa no mundo**: `...c.pe(x, z)` na pose, com a câmera do mundo posta ANTES das
   poses no mesmo quadro. Sem isso o personagem flutua sobre o cenário, sem sombra, e a auditoria reprova. `solto: true`
   é só para quem fica preso à tela de propósito.
27. **`await palco.pronto()` antes do `window.READY = true`**: sem ele ninguém tem a sombra com o próprio desenho e nada
   do mundo passa na frente de ninguém.
28. **Com mundo 3D não se chama `c.camera(...)`**: a câmera é `mundo.plano(x, z, { plano: 'dupla' })` e
   `mundo.camera(P.de, P.para, P.fov)`. O `queixo` do plano (1330 px) já deixa o rosto acima da legenda.
29. **Dois de frente um para o outro: pés a 1,96 m** (`c.pe(-0.98, 0)` e `c.pe(0.98, 0.2)`); mais perto, um braço entra
   no outro. Três ou mais: profundidades diferentes (o `z`), nunca em fileira única.
