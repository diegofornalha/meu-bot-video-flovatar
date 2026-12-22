# Manual da cena (Vídeo Flovatar)

O vídeo é vertical (1080×1920), curto, e conta um capítulo na voz da narração, com legenda presa a cada palavra.
Os personagens são montados com peças no traço do Flovatar (corpo, roupa, cabelo, olhos, nariz, boca) sobre um palco
SVG; tudo é função do tempo. O contrato está em `CONTRATO.md`; as lições, em `REGRAS-CURTAS.md`; o ponto de partida,
em `modelo/main.js`; o motor, em `lib/flov.js` (leia os comentários: cada função diz o que recebe).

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

## 5. Cenário 3D (o vale atrás dos personagens)

O fundo de uma cena pode ser um vale 3D em vez de um cenário SVG. O vale é desenhado pelo three.js num canvas embaixo
do palco; personagens, letreiros, legenda e auditoria continuam no SVG, por cima, como sempre.

- No `usa.json`: `"vale3d": "zaraenla"` (os vales que existem saem no `node tools/montar.mjs --lista`).
- No `main.js`: `import { mundo3d } from './fundo3d.js'` e `const vale = await mundo3d('zaraenla', { ambiente: 'manha' })`
  antes das cenas; o vale entra no lugar do fundo: `palco.cena('gancho', 0, CORTE, vale)`.
- No `render(t)`: `palco.pintar()` depois de desenhar a cena e antes da legenda (a auditoria reprova cena com vale sem ele).
- **Câmera 3D**, dentro do desenho da cena, a cada quadro: `vale.camera(de, para, fov)` ou
  `vale.cameraMove(t, a, b, de0, de1, para0, para1, fov0, fov1)`, em metros. A praça fica em (0, 0, 0). A câmera de
  sempre: `de` = `[0, 1.6, 9]` (1,6 m do chão), olhando para o fundo (`para` com z negativo). Os lugares do vale ficam
  em `vale.lugares` (no zaraenla: `templo`, `topoTemplo`, `torre`, `topoTorre`, `praca`).
- **A câmera 2D continua mandando nos personagens** (`c.camera`, `PLANOS`, `piso`). Com a câmera 3D perto de 1,6 m e
  olhando reto, o chão do vale passa sob os pés dos planos prontos (no `dupla`, a uns 6 m). Câmera 3D muito alta ou
  muito baixa faz o personagem parecer flutuar.
- **Movimento:** aproximar, subir devagar e virar pouco funcionam; deslizar de lado faz o personagem "patinar" sobre o
  chão (só junto com `passo(t)`, quando ele anda para o mesmo lado).
- **Luz:** `vale.ambiente('manha')` ou a mistura `vale.ambiente('manha', 'dia', k)` devolve a cor da luz; com
  `const luz = tinge(c)` (uma vez) e `luz(vale.ambiente(...), 0.45)` (a cada quadro), os personagens pegam a luz do
  lugar. Ambientes: `manha`, `dia`, `tarde`, `porDoSol`, `crepusculo`, `noite`.
- **Filme:** `vinheta(c.tela)` escurece as bordas, por cima do vale e embaixo da legenda.
- O corpo do Flovatar já traz a sombra no chão (`body_ground`): o personagem não precisa de outra sombra sobre o vale.

## 6. A forma da história

1. **Gancho**: no quadro zero já tem gente em tamanho cheio e a legenda; os objetos da frase já estão em silhueta.
2. **Cada frase, uma cena** (ou mais): quem a frase cita está em quadro; cada palavra-chave ganha um evento (pulo,
   etiqueta, objeto que surge). Plano parado tem `respira(t)`.
3. **Três ou mais em quadro**: dois na frente e um atrás, no meio e mais alto.
4. **Fecho**: o título da série, o capítulo e o "a seguir".

## 7. Passo a passo (pelo terminal, na pasta do módulo)

```sh
cp -R modelo cenas/009-minha-cena && cp meus_timestamps.json cenas/009-minha-cena/tempos.json
node tools/montar.mjs --lista                      # o que existe para usar
node tools/audit.mjs cenas/009-minha-cena --dur 61.3      # até "OK" (--dur = áudio + 0,8 s)
node tools/folha.mjs cenas/009-minha-cena --cada 1 --fiscais --saida folha.jpg   # olhar ANTES do render
sh tools/render.sh cenas/009-minha-cena narracao.mp3 saida.mp4
node tools/med.mjs saida.mp4 --audio narracao.mp3
```
