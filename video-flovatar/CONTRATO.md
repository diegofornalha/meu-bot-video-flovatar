# Contrato da cena (Vídeo Flovatar)

O que uma cena precisa cumprir para o Estúdio e as ferramentas (`tools/`) conseguirem montar, auditar e renderizar.
As lições que já reprovaram vídeos estão em `REGRAS-CURTAS.md`; o jeito de escrever, em `MANUAL.md`.

## 1. A pasta da cena

| arquivo | quem escreve | o que é |
|---|---|---|
| `main.js` | você | as cenas (módulo ES carregado pelo `index.html`) |
| `usa.json` | você | os personagens e as peças que a cena usa |
| `tempos.json` | vem pronto | `{ "timestamps": [{ "word", "start", "end" }] }`: o tempo de cada palavra da narração |
| `planos.json` | o Estúdio | os planos aprovados (quando a cena nasce no Estúdio) |
| `pecas.json`, `flov.js`, `tempos.js`, `index.html`, `Staatliches-Regular.ttf` | o `montar` | gerados a cada auditoria, folha ou render: nunca edite |
| `fundo3d.js`, `vendor/`, `vales/`, `ceus/` | o `montar` | só com `"vale3d"` no `usa.json`: o motor 3D, o three.js, os mundos pedidos e a foto do céu |

O renderizador serve só a pasta da cena: por isso o `montar` copia o motor para dentro dela. Importe sempre
`./flov.js` e `./tempos.js` (nunca `./lib/...`).

## 2. O `usa.json`

```json
{
  "personagens": ["benjamim", "guarda"],
  "pecas": [834, "fundo-zaraenla", "trono", "tunica-cinza"],
  "fichas": { "guarda": { "nome": "Guarda", "corpo": 50, "roupa": "tunica-vinho", "cabelo": 322, "nariz": 455 } },
  "derivadas": { "tunica-cinza": { "base": 143, "troca": { "#eaeaea": "#888888" } } }
}
```

- `personagens`: nomes de ficha. A ficha vem de `personagens/<nome>.json` ou de `fichas` (personagem novo, só desta cena).
- `pecas`: tudo o que o `main.js` pede com `c.peca(...)` ou como fundo de `palco.cena(...)`. Número = id do catálogo do
  Flovatar; texto = uma derivada (`pecas/derivadas.json` ou `derivadas` daqui) ou um arquivo de `pecas/<nome>.svg`.
- Ficha: `corpo` e `nariz` são obrigatórios; `roupa`, `cabelo`, `barba`, `chapeu` e `acessorios` (`{ nome: peça }`) são
  opcionais; `olhos` é `"padrao"` ou `"cilios"`; `boca` é `"padrao"`.
- Derivada: `base` (id do catálogo) e `troca` (cor `#hex` → cor `#hex`).
- `vale3d` (opcional): o nome de um mundo 3D de `lib/vales/` (ou uma lista deles), para usar como fundo de cena. Um
  `main.js` que importa o `fundo3d.js` sem `vale3d` no `usa.json` é recusado na montagem.
- Nomes: letras, números, `-` e `_`. O que existe para usar está em `catalogo.txt` (`node tools/montar.mjs --lista`).
- O catálogo do Flovatar não vem no repositório (é de terceiros): fica em `<dados>/catalogo.json` ou em
  `FLOVATAR_CATALOGO`. Sem ele, a montagem para com a explicação.

## 3. O `main.js`

A página precisa definir, nesta ordem:

1. `const palco = new Palco(document.getElementById('palco'), await carregar())` — o construtor publica o palco em
   `window.PALCO` (é por ele que a auditoria lê as cenas e os personagens).
2. As cenas, com `palco.cena(nome, ini, fim, fundo)`: emendadas (cada `ini` = o `fim` da anterior), a primeira em 0 e
   a última com `fim` ≥ `DUR`. Cada cena dura pelo menos 0,8 s.
3. A legenda por cima de tudo: `new Legenda(dados.palavras, palco.frente, { y: 1520 })` com
   `legenda.cortes = <o início de cada cena>`.
4. `window.DUR` = duração do áudio + 0,8 s (`TL.DUR` quando o áudio acaba na última palavra).
5. `window.render = t => { … }`: função pura do tempo (o mesmo `t` dá sempre o mesmo quadro; nada de `Date`,
   `Math.random` sem semente ou estado que dependa da ordem das chamadas). Dentro dela: `palco.mostrar(t)`, o desenho
   da cena atual, `palco.pintar()` (desenha o mundo 3D da cena; em cena sem mundo não faz nada), `legenda.mostrar(t)` e,
   por último, `palco.fiscal(atual)`.
6. `window.READY = true` no fim. Em história com mundo 3D, `await palco.pronto()` na linha de cima (em história sem
   mundo ele não faz nada).
7. `palco.conferir = false` (o `folha.mjs --fiscais` liga as faixas de conferência sozinho; o render recusa `true`).
8. Em cena com mundo 3D (parte 5 do `MANUAL.md`), a cada quadro: primeiro a câmera do mundo (`mundo.camera` ou
   `mundo.cameraMove`), depois as poses, e a pose de cada personagem leva `...c.pe(x, z)` (ele pisa no mundo) ou
   `solto: true` (fica preso à tela de propósito).

## 4. O que a auditoria confere (`node audit.mjs`, zero erros para seguir)

| regra | erro |
|---|---|
| corte de cena entre palavras (até 0,04 s dentro da palavra passa) | `o corte de X em 12.3 cai dentro de "palavra"` |
| cenas emendadas, a primeira em 0, a última até o fim | `cena X começa em … mas a anterior termina em …` |
| cena com pelo menos 0,8 s | `CENA CURTA` |
| `DUR` = áudio + 0,8 s (±0,06) e nunca antes da última palavra | `DUR = …, mas o áudio + 0,8 s = …` |
| `palco.conferir` desligado | `palco.conferir está ligado` |
| ninguém cortado na borda esquerda ou direita (folga de 30 px), a não ser com `sai: true` | `nome cortado na borda direita` |
| queixo de todo mundo acima da faixa da legenda (y de 1425 a 1535 px) | `nome com o rosto na faixa da legenda` |
| cena com mundo 3D chama `palco.pintar()` em todo quadro | `a cena X tem vale 3D e o render(t) não chamou palco.pintar()` |
| história com mundo 3D chama `await palco.pronto()` antes do `window.READY = true` | `a cena X tem mundo 3D e a história não chamou await palco.pronto()` |
| em cena com mundo 3D, todo personagem pisa no mundo (`...c.pe(x, z)`) ou leva `solto: true` | `nome está na cena X, que tem mundo 3D, sem pisar nele` |
| cada plano aprovado termina num corte de cena (±0,07 s) | `o plano aprovado N termina em …, mas nenhuma cena começa aí` |
| quem o plano aprovado põe no foco aparece em algum quadro dele | `nome é o foco do plano N e não aparece` |
| a página abre sem erro de JavaScript e o `usa.json` monta | `a página da cena não abriu…`, `montagem (usa.json): …` |

A saída termina em `OK: …` ou em `TOTAL de quadros com problema: N`.

## 5. O que a auditoria NÃO confere (fica com o revisor e com você)

Ela usa a medida fixa do corpo (`MED` no `flov.js`), não os pixels. Não vê: legenda sobre o rosto de quem está de
lado ou inclinado além da medida, etiqueta sobre rosto, objeto cortado ou flutuando, plano parado por mais de 3 s,
estrela sobre casa, luz lavando o personagem, fidelidade ao capítulo, nome próprio errado, sincronia da legenda com a
voz. No mundo 3D, não vê quem ficou escondido atrás de uma parede, enterrado num relevo ou com a sombra caindo para
fora do quadro. Por isso o revisor olha as folhas de quadros e a pessoa aprova a folha de teste.

## 6. Conteúdo

- Deus, Jesus, anjos e visões aparecem só como luz (`facho`, `halo`), nunca como personagem.
- Nenhuma peça com marca de terceiros; nada anacrônico; sem a palavra "FLOVATAR" escrita no vídeo.
- Roteiro próprio (paráfrase conferida contra o capítulo), tom leve e respeitoso.
