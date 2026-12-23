# Manual da cena (Vídeo Flovatar)

O vídeo curto é vertical (1080×1920) e conta um capítulo na voz da narração, com legenda presa a cada palavra.
Os personagens são montados com peças no traço do Flovatar (corpo, roupa, cabelo, olhos, nariz, boca) sobre um palco
SVG; tudo é função do tempo. O contrato está em `CONTRATO.md`; as lições, em `REGRAS-CURTAS.md`; o ponto de partida,
em `modelo/main.js` (com mundo 3D, `modelo/main-3d.js`); o motor, em `lib/flov.js` (leia os comentários: cada função
diz o que recebe).

## 1. Os espaços

- A **tela** tem o tamanho do **formato** da cena: 1080×1920 no vertical (o padrão, dos vídeos curtos) e 1920×1080 no
  horizontal (dos vídeos longos). A cena pede o horizontal no `usa.json`: `"formato": "horizontal"`. A tabela dos dois
  (tela, legenda, planos prontos) é o `lib/formato.js`; `W`, `H`, `LEGENDA`, `PLANOS` e `PLANOS3D` já vêm do formato da
  cena, e a legenda se põe sozinha no lugar (não passe `y` nem `tam`). O **cenário** de cada cena é o quadrado
  3000×3000 do fundo, nos dois formatos.
- `c.camera(cx, cy, h)`: `h` é a altura visível do cenário; a largura visível é `h × W/H` (`h × 0,5625` no vertical,
  `h × 1,7778` no horizontal, em que `h` passa de 1687 já mostra o cenário de lado a lado). A câmera não mostra além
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

### 5.1 A luz do lugar

Cada mundo traz a luz dele: os ambientes, o sol, as tochas. A cena escolhe o ambiente e, se quiser, anima uma luz.

- **Ambientes do próprio mundo:** `vale.ambiente('tochas')` procura primeiro nos ambientes do mundo (`vale.ambientes`)
  e depois nos gerais; a mistura vale entre quaisquer dois (`vale.ambiente('salao', 'tochas', k)` anoitece o salão). Aos
  seis gerais juntou-se o `estrelada`: noite de verdade, com o céu escuro, as estrelas e a lua (o `noite` continua
  como era).
- **O que um ambiente pode trazer**, além de `tom`, `ceu`, `sol`, `forca`, `amb`, `fog`, `luz`, `top` e `hor`: `foto:
  false` (o céu vira o degradê `top` → `hor` em vez da foto: interior e noite), `estrelas` (0 a 1), `astro` (0 a 1: o
  disco da lua, ou do sol num céu sem foto), `nuvens` (0 a 1: nuvens por código no céu sem foto), `dens` (a névoa),
  `exp` (a exposição do filme: num interior o olho se acostuma), `fogo` (0 a 1: quanto as tochas e os braseiros estão
  acesos) e `raios` (0 a 1: a força da luz do dia que entra). Na mistura, cada uma anda de um valor ao outro.
- **O sol (ou a lua):** `vale.solDe(azimute, altura)`, em graus: azimute 0 = do fundo, 90 = da direita, 180 = de trás
  da câmera. A direção fica em `vale.dirSol`; a foto do céu gira junto e a sombra acompanha.
- **Fogo:** `vale.tocha(x, y, z, { giro })` (tocha de parede: o cabo, a chama e a luz), `vale.braseiro(x, y, z)` (a
  bacia de barro com as brasas, a chama e a luz) e `vale.luz(x, y, z, { cor, forca, alcance, treme })` (uma luz
  solta, sem sombra). A chama é desenhada a cada quadro pelo tempo do vídeo: treme sempre igual para o mesmo `t`.
  Um mundo aguenta umas 10 luzes; a tocha com `luz: false` traz só a chama e o clarão pintado na parede atrás dela,
  sem gastar uma.
- **Holofote:** `vale.holofote(de, para, { cor, forca, angulo, penumbra, alcance })` é a luz principal de um interior
  ou de uma noite, com sombra. O primeiro fica em `vale.luzDeSombra` (é para ele que a sombra dos personagens se vira;
  sem holofote, para o sol). Uma luz principal por plano: as outras só enchem.
- **Facho de luz no ar:** `vale.facho3d(de, para, { larg, cor, forca })`: a luz da janela, da fresta, e também Deus
  ou uma visão, que aparecem só como luz (o facho nasce fora do quadro). A cena anima com `facho.forca = k`.
- **Chão com degrau:** `vale.altura(x, z)` diz a altura do chão naquele ponto (o estrado do trono, os degraus do
  altar, o pátio mais baixo que o salão).
- **Mexer numa luz depois:** `luz.userData.forca`, `tocha.chama.userData.forca` (0 apaga a chama) e `facho.forca`.
- Atrás de um rosto, o fundo mais calmo e mais escuro: no salão, o pano liso atrás do trono existe para isso.

### 5.1.1 Os momentos fortes: luz dramática, destaque, marcador e voo

`import { mundo3d, dramatico, trilha } from './fundo3d.js'`. Tudo o que segue é criado uma vez, ANTES das cenas; dentro
da cena só se anima. O que uma cena mexe volta ao normal no começo de cada quadro (o mesmo `t` dá o mesmo quadro).

- **Luz dramática:** `const DRAMA = dramatico(vale.ambientes.tarde)` (ou `AMB.tarde`, nos ambientes gerais) e, na cena,
  `luz(vale.ambiente('tarde', DRAMA, k), 0.45)`. No máximo 2 ou 3 momentos por vídeo (gancho, virada, revelação): é o
  contraste com o resto claro que dá o impacto.
- **Destaque:** `const d = vale.destaque(x, y, z, { cor, luz, alcance, larg, facho, de })` e, na palavra, `d.forca = k`
  (0 a 1; nasce em 0). Gasta uma das luzes do mundo.
- **Marcador:** `const n = vale.marcador('24', x, y, z, { alt: 0.38, giro, estilo })`, com (x, y, z) na face da pedra ou
  da parede; `estilo` `gravado` ou `pintado`; `n.material.opacity = k` o faz surgir. Um por cena, um número ou uma
  palavra, acima da legenda, sem repetir uma etiqueta.
- **Voo:** `const T = trilha([{ t, de, para, fov }, ...])` e `const p = T(t); vale.camera(p.de, p.para, p.fov)`. De 1 a
  2 s, sem personagem em quadro ou com ele longe. Olhe a tira do voo: a câmera não atravessa parede, chão nem árvore.
- **Número e peça no mesmo plano:** comece no marcador e feche na peça na palavra dela; sem isso o número rouba a cena.

### 5.2 Os mundos prontos

| mundo (`"vale3d"`) | o que é | ambientes dele |
|---|---|---|
| `zaraenla` | o vale de Zaraenla, com a praça, o templo e a torre | os gerais |
| `palacio` | o salão do rei Lími na terra de Néfi (adobe, madeira e palha) e o pátio murado na frente | `salao`, `tochas`, `dia`, `tarde`, `noite` |
| `ruinas` | a terra desolada de Mosias 8: colunas caídas, muros, armas velhas e as 24 placas de ouro | `tarde`, `dia`, `porDoSol`, `crepusculo` |
| `jerusalem` | a Jerusalém de Leí: a casa, o largo, o portão, a cidade vista de fora e o monte da coluna de fogo | `dia`, `tarde`, `noite`, `sombrio`, `casa`, `lamparina` |
| `deserto` | a trilha no deserto, a rocha onde Néfi ora e o acampamento no vale do rio | `aurora`, `dia`, `tarde`, `noite` |

Os lugares de cada mundo ficam em `vale.lugares.<nome>` (`[x, y, z]`, em metros; os de pisar já vêm na altura do
chão). As câmeras abaixo enquadram bem com gente de 1,7 m a uns 5 a 8 m; a lista completa está no alto de `lib/vales/<mundo>.js`.

**`palacio`** — o salão tem 12 × 16 m em volta de (0, 0, 0), com o trono no fundo e a porta em z = 8; o patamar e os
dois degraus dão no pátio (0,45 m mais baixo), que vai até o portão, em z = 30. Lugares: `trono`, `estrado`, `meio`,
`naveEsquerda`, `naveDireita`, `porta`, `patamar`, `patio`, `portao`, `fogoEsquerdo`, `fogoDireito`.

| plano | `de` | `para` | fov | ambiente |
|---|---|---|---|---|
| salão, geral | `[0, 1.7, 7.2]` | `[0, 2.3, -7]` | 48 | `salao` ou `tochas` |
| o rei no trono | `[0.9, 1.6, 0.2]` | `[0, 1.55, -6.9]` | 36 | `salao` ou `tochas` |
| conversa, olhos a 1,6 m | `[-1.6, 1.6, 4.6]` | `[1.2, 1.5, -3]` | 40 | `salao` ou `tochas` |
| detalhe (braseiro e potes) | `[1.3, 1.25, -1.4]` | `[4.7, 0.75, -6.6]` | 40 | `salao` ou `tochas` |
| do trono para a porta | `[0, 1.6, -3.6]` | `[0, 1.6, 8]` | 44 | `salao` ou `tochas` |
| pátio, geral | `[0, 1.7, 27.5]` | `[0, 3.2, 8]` | 50 | `dia`, `tarde` ou `noite` |
| o rei no patamar | `[1.4, 1.3, 17.5]` | `[0, 1.9, 9.6]` | 40 | `dia`, `tarde` ou `noite` |
| do patamar para o povo | `[1.6, 2.0, 9.0]` | `[0, 0.5, 21]` | 46 | `dia`, `tarde` ou `noite` |

Dentro do salão use `salao` (de dia: a luz entra pelas janelas do nascente e pela porta) ou `tochas` (de noite: fogo
e luar); no pátio, `dia`, `tarde` ou `noite`. A luz principal do salão (`vale.luzDeSombra`) muda de lugar sozinha
entre o dia e a noite.

**`ruinas`** — o altar fica em (0, 0, -7), com as placas a 1,4 m do chão; as colunas, em x = ±3,3; o portal, em
z = -20. Lugares: `placas`, `altar`, `peDoAltar`, `chegada`, `colunas`, `portal`, `muro`, `armas`, `colunaCaida`.

| plano | `de` | `para` | fov |
|---|---|---|---|
| geral (a chegada) | `[0, 1.7, 10]` | `[0, 2.4, -8]` | 48 |
| médio, o altar ao fundo | `[1.6, 1.6, 1.4]` | `[-0.2, 1.5, -7]` | 40 |
| olhos a 1,6 m, as placas | `[-1.5, 1.6, -2.6]` | `[0.3, 1.45, -7]` | 36 |
| detalhe das placas | `[0.55, 1.78, -5.7]` | `[0, 1.44, -7]` | 30 |
| detalhe das armas | `[-3.4, 0.85, 5.1]` | `[-2.35, 0.45, 2.5]` | 38 |
| de lado, contra o sol | `[7.5, 1.5, 2.5]` | `[-3, 1.9, -9]` | 46 |

O facho que desce sobre as placas é `vale.fachoDasPlacas` (`.forca` de 0 a 1; nasce em 0,2) e o brilho dourado em
volta delas, `vale.luzDasPlacas` (`.userData.forca`). Nada ali lembra violência: só metal velho, pedra e mato.

**`jerusalem`** — Jerusalém, 600 a.C.: o largo em (0, 0, 0), a casa de Leí por dentro em (-24, 0, 2), o portão por fora
em (0, -6, 34), o mirante em (0, -22, 162) e o monte da oração em (72,6; -22; 150,6). Lugares: `largo`, `beco`, `poco`,
`rua`, `casa`, `cama`, `baus`, `lamparina`, `portaDaCasa`, `portao`, `adro`, `templo`, `topoDoTemplo`, `mirante`,
`monte`, `rocha`. O chão não é todo em y = 0: use `vale.plano` e `c.pe`, que já contam com isso.

| plano | `de` | `para` | fov | ambiente |
|---|---|---|---|---|
| a casa, geral | `[-24, 1.5, 5.3]` | `[-24, 1.25, -2]` | 48 | `casa` ou `lamparina` |
| a cama de Leí | `[-24.9, 1.5, 2.6]` | `[-26.3, 0.75, -1.4]` | 44 | `casa` ou `lamparina` |
| os baús | `[-23.6, 1.3, 2.4]` | `[-22.7, 0.6, -1.6]` | 40 | `casa` ou `lamparina` |
| o largo, geral | `[0, 1.6, 8.6]` | `[0, 2.1, -5]` | 44 | `dia`, `tarde` ou `noite` |
| o largo, o grupo | `[0, 1.16, 9.3]` | `[0, 1.78, 0]` | 40 | `dia`, `tarde` ou `noite` |
| o largo, de lado | `[-6.4, 1.6, 5.6]` | `[4, 1.7, -3]` | 44 | `dia`, `tarde` ou `noite` |
| o portão, por fora | `[0, -4.4, 50]` | `[0, -2.2, 32]` | 44 | `dia` ou `tarde` |
| a cidade vista do mirante | `[0, -20.84, 172.5]` | `[0, -14.4, 72.5]` | 36 | `dia`, `tarde` ou `sombrio` |
| o monte, a rocha | `[73.5, -20.7, 157.2]` | `[73.6, -19.5, 144.6]` | 44 | `tarde` ou `noite` |
| o monte, a cidade ao fundo | `[75.8, -20.84, 157.4]` | `[33.6, -13.6, 66.6]` | 40 | `dia` ou `tarde` |

A coluna de fogo é `vale.colunaDeFogo.forca` e a luz da visão, `vale.luzDaVisao.forca` (0 a 1; nascem em 0).

**`deserto`** — a trilha em (0, 0, 0), a rocha da oração em (-34; 1,4; 26) e o acampamento do vale do rio em (230, 0, 0).
Lugares: `trilha`, `trilhaEsquerda`, `trilhaDireita`, `ramal`, `rocha`, `altoDaRocha`, `acampamento`, `tendaDoPai`,
`fogueira`, `margem`, `rio`, `mar`. As câmeras sugeridas estão no alto de `lib/vales/deserto.js`. A resposta de Deus é
`vale.fachoDaResposta.forca` (0 a 1); o fogo do acampamento, `vale.fogueira`, acende sozinho na `noite`.

### 5.3 Um mundo novo, com o kit de peças

Um mundo é um arquivo em `lib/vales/<nome>.js` que monta o lugar com as peças de `lib/pecas3d.js`, como um cenário de
teatro. Medidas em metros (uma pessoa tem 1,7 m); a câmera de sempre olha para -z. O `montar` leva o kit para a pasta
da cena quando o mundo pedido o usa.

```js
// Casa de Fulano (Livro 1): a primeira linha diz o que o mundo é (sai no `montar --lista`).
import { AMB } from '../fundo3d.js';
import { chao, parede, esteira, pote } from '../pecas3d.js';
export const altura = (x, z) => 0;                       // onde os personagens pisam
export default function casa(m) {
  m.altura = altura; m.solDe(120, 35); m.sombraEm(0, 0, 20);
  m.ambientes = { dentro: { ...AMB.dia, exp: 1.5, fogo: 0.4 }, noite: { ...AMB.estrelada, fogo: 1, raios: 0 } };
  chao(m.scene, { solo: () => ({ terra: 1, tom: [1, 1, 1] }) });                             // terra batida
  parede(m.scene, 0, 0, -4, { larg: 8, alt: 3, vaos: [{ x: 2, y: 1.4, w: 0.8, h: 1 }] });   // a parede do fundo, com uma janela
  esteira(m.scene, 0, 0, -1.5); pote(m.scene, -3, 0, -3.2, { tipo: 'jarro' });
  m.tocha(-2, 2, -3.7); m.facho3d([2, 1.9, -3.7], [0.5, 0, -1], { larg: 1.2 });               // o fogo e a luz da janela
  return { meio: [0, 0, 0] };                            // os lugares ([x, y, z])
}
```

- **O lugar:** `chao` (o terreno, com a altura e o que o cobre), `manchas` (a sombra de contato embaixo do que é
  pesado) e `abrigar` (lugar coberto: lá dentro a luz do céu só entra pelos vãos).
- **Arquitetura:** `parede` (com vãos de porta e janela, rodapé de pedra, friso e vergas), `paredeGeo`, `empenaGeo`,
  `colunaDeMadeira`, `viga` (viga, tirante, escora ou caibro entre dois pontos), `telhadoDePalha`, `degraus`,
  `estrado`, `casaDeAdobe` (a vila ao longe).
- **Móveis e coisas:** `trono`, `esteira`, `banco`, `mesaBaixa`, `pote` e `poteGeo` (bojudo, jarro, tigela), `cesto`
  (vazio, com milho ou com frutas), `pano` (liso, pendurado numa vara). A tocha de parede e o braseiro são do mundo
  (`m.tocha`, `m.braseiro`), porque trazem a chama e a luz.
- **Ruínas:** `colunaDePedra`, `tocoDeColuna`, `colunaCaida`, `muroEmRuina`; e, para a história das 24 placas,
  `espadaGeo` e `peitoralGeo` (ferro carcomido e cobre com azinhavre: sem sangue e sem ossos) e `placasDeOuro`.
- **Plantas e pedras:** `tufo` (capim verde ou seco), `peDeMilho`, `flores`, `copa` e `tronco` (com as `ARVORES`
  prontas), `palmeiraGeo`, `arbustoSecoGeo`, `arvoreSecaGeo`, `tendaGeo`, `pedraGeo`.
- **Superfícies:** `matKit(nome)` com `reboco`, `cantaria`, `laje`, `palha`, `esteira`, `ferrugem`, `azinhavre` ou
  `ouro` (e as do motor: `terra`, `grama`, `pedra`, `adobe`, `madeira`, `pano`, `casca`); `matBarro`, `matOuro`.
- O que termina em `Geo` devolve só a forma (para `instancias` e `juntar` do `fundo3d.js`: muitas cópias num desenho
  só); o resto põe a peça no grupo dado e devolve o grupo dela. Cada construtor diz as medidas no comentário.
- Regras do mundo: tudo por código (sem modelo nem imagem de fora), sempre igual (sorteio só com `rnd(semente)`),
  nada de tocar na página ao importar (os testes montam o mundo sem navegador) e nada que o tempo do vídeo não mande.
  Palácio do Livro de Mórmon é simples: pedra, adobe, madeira e palha, sem estandarte, vitral ou cara de castelo.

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

**Vinheta da série.** Se o perfil da série tem `"vinhetas": { "fecho": "vinhetas/fecho.mp4" }` e este computador tem a
pasta da série, o `render.sh` emenda esse vídeo no fim (depois do respiro de 0,8 s) e o `med.mjs` conta com ele na
duração. `node tools/vinheta.mjs fecho` diz qual arquivo vale; `SEM_VINHETA=1` renderiza sem ela (cena de teste).
