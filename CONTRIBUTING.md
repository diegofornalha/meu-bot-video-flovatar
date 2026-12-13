# Contribuindo / Contributing

Contribuições são bem-vindas, **em português ou em inglês** — issues, PRs e comentários nos dois idiomas.
Contributions are welcome **in Portuguese or English** — issues, PRs and comments in either language.

## Rodar localmente / Running locally
```sh
sh ferramentas/checar.sh                   # a prova inteira / the whole check: ends with "erros: 0"
npm test                                   # unidade / unit: lib, tools, manifesto, Estúdio (sem navegador, sem o Claude)
export LEMO_DIR=/caminho/do/lemo-opuscar   # veja o README / see the README (commit 439b98a)
npm run test:integracao                    # abre a página de verdade / opens the real page (skipped without lemo-opuscar)
```
Nada aqui precisa do app meu-bot, de rede ou do catálogo do Flovatar: os testes geram um catálogo de mentira.
Nothing here needs the meu-bot app, the network or the Flovatar catalogue: tests build a fake catalogue on the fly.

## O que nunca entra no repositório / What never goes into the repository
- **Áudio e vídeo** (`*.mp3`, `*.wav`, `*.mp4`…): o `.gitignore` barra e o `checar.sh` confere. Para testar, gere um
  tom com o ffmpeg (`tests/ajuda.mjs`). / **Audio and video**: blocked by `.gitignore` and checked by `checar.sh`;
  tests use an ffmpeg tone.
- **Peças do Flovatar** (o catálogo, `referencia/`): são de terceiros. As fichas só citam o número da peça.
  / **Flovatar pieces** (the catalogue): third-party. Character sheets only reference piece ids.
- **Segredos e dados pessoais**: tokens, e-mails, caminhos de uma máquina (`/Users/...`). / **Secrets and personal
  data**: tokens, e-mails, machine paths.
- Peças com marca de terceiros. / Pieces carrying third-party brands.

## Uma cena nova / A new scene
1. `cp -R video-flovatar/modelo video-flovatar/cenas/NNN-nome` e o JSON de tempos como `tempos.json` na pasta.
2. Escreva o `main.js` e o `usa.json` seguindo `CONTRATO.md`, `MANUAL.md` e `REGRAS-CURTAS.md`.
3. `node video-flovatar/tools/audit.mjs <cena> --dur <áudio + 0,8>` até `OK`; olhe a folha (`tools/folha.mjs`); render e `tools/med.mjs` sem `✗`.

In English: copy `modelo/`, add the word timings as `tempos.json`, write `main.js` and `usa.json` following the
contract, run the audit until `OK`, look at the frame sheet, then render and check the MP4.

## Uma peça ou ficha nova / A new piece or character sheet
- Peça nova em `video-flovatar/pecas/<nome>.svg`, no quadrado 3000×3000, desenhada por você no traço da série:
  contorno preto de 11 a 13 px com ponta redonda, cor chapada, sombra em opacidade. Nunca cópia de peça do catálogo.
- Ficha em `video-flovatar/personagens/<nome>.json`: só números de peça e nomes de peças próprias.
- New pieces must be your own drawing in the series' style; never a copy of a catalogue piece.

## Toda regra nova precisa de um teste que falha / Every new rule needs a must-fail test
Uma regra da auditoria (`tools/regras.mjs`) só entra com um caso que **precisa falhar** em `tests/tools.test.mjs`
e, se depende da página, em `tests/integracao.test.mjs`. Teste também o limite exato (0,8 s, 0,04 s, 30 px).
An audit rule only lands with a case that **must fail**; test the exact threshold too.

Mudança no `lib/flov.js` não pode mudar um vídeo aprovado sem querer: audite as `historias/` (`node
video-flovatar/tools/audit.mjs historias/007-mosias-06`) e compare a folha de quadros antes e depois.
Engine changes must not alter approved videos: audit `historias/` and compare frame sheets before and after.

## Commits e PRs / Commits and PRs
- Mudou o módulo: suba a `versao` no `modulos.json` e escreva a seção nova no topo do
  `video-flovatar/CHANGELOG.md` (o `checar.sh` confere que batem). / Bump `versao` and the changelog together.
- Um assunto por commit, 1ª linha curta (`lib: …`, `tools: …`, `estudio: …`, `docs: …`), com o porquê no corpo.
  / One topic per commit, short first line, the why in the body.
- PR pequeno, com: o que muda, como testou e, se for visual, uma folha de quadros antes/depois.
  / Small PRs: what changes, how you tested, and a before/after frame sheet for visual changes.
