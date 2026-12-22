# Manual da cena (Vídeo Flovatar)

O vídeo é vertical (1080×1920), curto, e conta um capítulo na voz da narração, com legenda presa a cada palavra.
Os personagens são montados com peças no traço do Flovatar (corpo, roupa, cabelo, olhos, nariz, boca) sobre um palco
SVG; tudo é função do tempo. O contrato está em `CONTRATO.md`; as lições, em `REGRAS-CURTAS.md`; o ponto de partida,
em `modelo/main.js` (com mundo 3D, `modelo/main-3d.js`); o motor, em `lib/flov.js` (leia os comentários: cada função
diz o que recebe).

## 1. Os espaços

- A **tela** tem 1080×1920. O **cenário** de cada cena é o quadrado 3000×3000 do fundo.
- `c.camera(cx, cy, h)`: `h` é a altura visível do cenário; a largura visível é `h × 0,5625`. A câmera não mostra além
  do cenário (prende `cx` e `cy`).
- Camadas da cena: `fundo`, `atras`, `meio`, `frente` (andam com a câmera) e `tela` (presa à tela: etiquetas, véus).
- `c.naTela(x, y)` leva um ponto do cenário para px da tela; `c.vista()` diz o pedaço visível; `c.piso(s)` devolve o
  `y` mais baixo em que alguém de tamanho `s` pisa sem o queixo entrar na legenda.

## 2. Personagens e objetos

- `const rei = c.ator('benjamim')` e, a cada quadro, `rei.pose({ x, y, s, dir, e, fala, pisca, inclina, pulo, sx, sy,
  op, acess, vis, sai }, t)`. `x, y` é onde ele pisa; `s` é o tamanho (0,5 ≈ meio corpo de tela em plano fechado).
- O corpo é uma peça só: não há braço solto. O gesto é o corpo inteiro (`pulo`, `inclina`, `sx/sy`) mais olhos e boca.
- Expressões (`e`): neutro, feliz, surpreso, bravo, furioso, medo, chora, triste, desconfiado, tedio, ora, dorme, ri, serio.
- Medida do corpo (`MED`): de onde pisa, `609 × s` para a esquerda, `1022 × s` para a direita e `2050 × s` para cima
  (virado, esquerda e direita trocam). `lugares(n, { de, ate, s })` distribui uma fileira sem cortar ninguém.
- Planos prontos (`PLANOS`): `solo`, `dupla`, `trio`, `umEtres`, `aberto`: câmera e lugares já conferidos contra a
  legenda e as bordas. `multidao(c, nomes, { x0, x1, y, s })` faz as fileiras.
- Objetos: `const o = c.peca('trono', 'meio')` e `o.pose({ x, y, s, rot, sx, sy, op, vis })`.

## 3. Tempo

- `linhaDoTempo(tempos.json)` (`./tempos.js`): `TL.palavra('reino')` é o início da palavra; `TL.palavra('de', 3)` o
  3º "de"; `TL.fim(...)` o fim; `TL.DUR` a duração.
- Curvas: `rampa(t, a, b)`, `kf(t, [[t0, v0], [t1, v1]])`, `pulinho(t, t0)`, `respira(t)`, `passo(t)`, `mola`, `solta`.
- O corte de cena cai no começo da frase seguinte; a legenda não atravessa o corte (`legenda.cortes`).

## 4. Letreiros e luz

- `etiqueta(c.tela, 'Rei Benjamim')` (faixa com nome), `letreiro(c.tela, '?')` (texto solto), `veu(c.tela, cor)`.
- `facho(c, 'atras')`, `halo(c, 'atras')`, `noite(c, { ceu, evita })`, `fogueira(c)`.

## 5. Cenário 3D (os personagens dentro do mundo)

O fundo de uma cena pode ser um mundo 3D em vez de um cenário SVG. O mundo é desenhado pelo three.js num canvas embaixo
do palco. Os personagens continuam desenhados no SVG, com o traço de sempre, mas **pisam no mundo**: o tamanho vem da
distância à câmera, cada um lança no chão a sombra do próprio desenho, e o que do mundo está na frente (uma pedra, o
capim, uma coluna) passa na frente dele. O ponto de partida é `modelo/main-3d.js` com `modelo/usa-3d.json`.

- No `usa.json`: `"vale3d": "zaraenla"` (os mundos que existem saem no `node tools/montar.mjs --lista`).
- No `main.js`: `import { mundo3d } from './fundo3d.js'` e `const vale = await mundo3d('zaraenla', { ambiente: 'manha' })`
  antes das cenas; o mundo entra no lugar do fundo: `palco.cena('gancho', 0, CORTE, vale)`.
- No `render(t)`: `palco.pintar()` depois de desenhar a cena e antes da legenda. No fim do arquivo:
  `await palco.pronto()` antes do `window.READY = true` (tira a silhueta de cada personagem: a sombra e o que passa na
  frente dependem dela). A auditoria reprova a cena com mundo sem um ou sem o outro.
- **A câmera é a do mundo**, em metros, e é posta a cada quadro ANTES das poses. O jeito fácil:
  `const P = vale.plano(x, z, { plano: 'dupla' })` devolve `{ de, para, fov }` para quem pisa em (x, z), e
  `vale.camera(P.de, P.para, P.fov)` a põe. Com mundo não se chama `c.camera(...)`.
  - Planos (`PLANOS3D`, a altura do personagem na tela): `rosto` 1400 px, `solo` 900, `dupla` 600, `grupo` 480,
    `aberto` 380, `geral` 240.
  - Opções: `giro` (graus em volta dele; 0 = de frente, a câmera olhando para −z), `olho` (altura da câmera, em metros),
    `queixo` (o px da tela em que cai o queixo; padrão 1330, logo acima da legenda), `lado` (px para a direita),
    `dist` (metros, no lugar do nome do plano) e `alt` (a altura dele; padrão 1,7).
  - Movimento: `vale.cameraMove(t, a, b, A.de, B.de, A.para, B.para)` entre dois planos `A` e `B`. A câmera pode
    aproximar, girar e subir à vontade: os pés ficam presos ao chão.
- **Quem pisa no mundo:** `rei.pose({ ...c.pe(x, z), e: 'feliz' }, t)`. O `c.pe(x, z, { alt })` dá o `x`, o `y` e o `s`
  da pose pelo ponto do chão e pela câmera do quadro (`alt` = a altura em metros: 1,7 o adulto, 1,1 a criança). No
  zaraenla a praça fica em (0, 0); +x é a direita e −z é o fundo. O relevo do chão já entra na conta (`vale.altura`).
  - Dois de frente um para o outro: pés a 1,96 m (`c.pe(-0.98, 0)` e `c.pe(0.98, 0.2)`). Mais perto, um braço entra
    no outro.
  - Três ou mais: profundidades diferentes (o `z`). Quem está mais perto da câmera é desenhado por cima, sozinho.
  - Quem anda muda o `x, z` do `c.pe` a cada quadro, com `passo(t)`.
- **Quem não pisa** (um rosto preso à tela, um narrador no canto): `solto: true` na pose, com `x, y, s` à mão. Sem
  `c.pe` e sem `solto`, a auditoria reprova: é o personagem flutuando sobre o cenário.
- **O que passa na frente:** tudo do mundo que fica entre a câmera e o personagem o cobre (com 12 cm de folga: quem
  encosta numa parede não é comido por ela). Peça SVG (`c.peca`) não entra nessa conta: fica na camada em que nasceu.
- **Preso a um ponto do mundo:** `vale.naTela(...vale.lugares.topoTorre)` dá o px da tela (para a etiqueta);
  `c.doMundo(x, y, z)` dá o ponto do cenário (para `c.peca`, `halo` e `facho`). Os lugares ficam em `vale.lugares`
  (no zaraenla: `praca`, `templo`, `topoTemplo`, `torre`, `topoTorre`).
- **Luz:** `vale.ambiente('manha')` ou a mistura `vale.ambiente('manha', 'dia', k)` devolve a cor da luz; com
  `const luz = tinge(c)` (uma vez) e `luz(vale.ambiente(...), 0.45)` (a cada quadro), os personagens pegam a luz do
  lugar. Ambientes: `manha`, `dia`, `tarde`, `porDoSol`, `crepusculo`, `noite`.
- **Foco:** o filme foca sozinho em quem está mais perto; `vale.foco(distancia, desfoque)` troca (desfoque 0 = tudo
  nítido).
- **Filme:** `vinheta(c.tela)` escurece as bordas, por cima do mundo e embaixo da legenda.
- A sombra chapada do corpo do Flovatar (`body_ground`) some sozinha em cena com mundo: quem lança a sombra é a luz
  do lugar.

## 6. A forma da história

1. **Gancho**: no quadro zero já tem gente em tamanho cheio e a legenda; os objetos da frase já estão em silhueta.
2. **Cada frase, uma cena** (ou mais): quem a frase cita está em quadro; cada palavra-chave ganha um evento (pulo,
   etiqueta, objeto que surge). Plano parado tem `respira(t)`.
3. **Três ou mais em quadro**: dois na frente e um atrás, no meio e mais alto.
4. **Fecho**: o título da série, o capítulo e o "a seguir".

## 7. Passo a passo (pelo terminal, na pasta do módulo)

```sh
mkdir cenas/009-minha-cena && cp modelo/main.js modelo/usa.json cenas/009-minha-cena/   # com mundo 3D: modelo/main-3d.js como main.js e modelo/usa-3d.json como usa.json
cp meus_timestamps.json cenas/009-minha-cena/tempos.json
node tools/montar.mjs --lista                      # o que existe para usar
node tools/audit.mjs cenas/009-minha-cena --dur 61.3      # até "OK" (--dur = áudio + 0,8 s)
node tools/folha.mjs cenas/009-minha-cena --cada 1 --fiscais --saida folha.jpg   # olhar ANTES do render
sh tools/render.sh cenas/009-minha-cena narracao.mp3 saida.mp4
node tools/med.mjs saida.mp4 --audio narracao.mp3
```
