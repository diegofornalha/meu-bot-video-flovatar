# Vídeo Flovatar — o Livro de Mórmon em vídeo vertical, no traço do Flovatar

Vídeos verticais (1080×1920), curtos, em linguagem de bate-papo: personagens montados com peças no traço do Flovatar
sobre um palco SVG, com legenda presa a cada palavra da narração e cada evento da tela no segundo da palavra. Funciona
de dois jeitos: como módulo do **meu-bot** (o Estúdio) e **direto pelo terminal**.

A série dos vídeos **curtos** é vertical. O motor também faz a tela **horizontal** (1920×1080), a dos vídeos longos: a
cena pede com `"formato": "horizontal"` no `usa.json`, e a tabela dos dois formatos é o `video-flovatar/lib/formato.js`.

A história da série, as lições e o fluxo à mão (roteiro, narração, alinhamento) estão no [`LEIA-ME.md`](LEIA-ME.md).

## Instalar colando o link

No meu-bot, abra **Módulos → Importar pelo link** e cole:

```
https://github.com/diegofornalha/meu-bot-video-flovatar
```

O app lê o `modulos.json`, mostra a prévia, roda o `video-flovatar/instalar.sh` e abre o **Estúdio Flovatar** em
`127.0.0.1:8884`. Na primeira vez ele baixa o renderizador (lemo-opuscar, uns 300 MB). Depois falta uma coisa que o
módulo **não traz**: o catálogo de peças do Flovatar (veja [O catálogo](#o-catálogo-de-peças-do-flovatar)). O botão
"Testar" diz o que ainda falta.

A página do Estúdio é o **andamento da série**: quantos vídeos da rodada estão prontos, em andamento e na fila, a
porcentagem, o tempo desde o início, um quadrinho por vídeo (com a etapa em que está) e quantos já foram postados ou
programados no YouTube. Cada vídeo em produção mostra **quanto tempo passou em cada etapa** até agora, e o quadro
"Tempo por etapa" dá a mediana de cada uma entre os vídeos que já fecharam na rodada, a parte dela no tempo total e
os minutos de produção por minuto de vídeo (cada `pronto.sh etapa` fica guardado em `serie/etapas-historico.jsonl`). Uma **rodada** é um lote de narrações; "Começar nova rodada" guarda o retrato da que fechou e
zera a contagem (a numeração `vNNN` continua); o tempo da rodada nova fica parado no zero até o primeiro vídeo entrar
em produção (a primeira `pronto.sh etapa vNNN …`). Ela lê a pasta da série (`SERIE_DIR`, padrão `~/Desktop/vídeos/flovatar`:
o repositório em `motor/` e as entregas em `entregas/`: `1-textos` (os roteiros virais), `2-audios` (as narrações,
`NNN_slug.mp3` com os tempos ao lado) e `3-videos/<livro>/cap-CC/`); numa
máquina sem essa pasta, mostra a cópia publicada em [`serie/andamento.json`](serie/andamento.json).

A skill se importa por outro link, o do repositório dela: `https://github.com/diegofornalha/skill-gerar-videos-flovatar`.
O link deste repositório é o do **módulo** e não serve no campo das skills.

Quem faz os vídeos é a skill **`gerar-videos-flovatar`**, numa conversa do app: um construtor escreve a cena, um
revisor independente olha os quadros e aprova ou reprova, e só o aprovado vira o commit `vNNN:` que a página conta
como pronto. O formulário "Vídeo novo" (um vídeo avulso, do áudio à entrega, dentro da própria página) saiu da tela
na 0.7.0; o motor dele continua no código e só volta com `VIDEO_NOVO` posto à mão no `opcoes.json` do módulo.

Pelo terminal, de dentro do repositório:
```sh
sh ferramentas/fila.sh              # o que falta fazer (narração, vídeo vNNN, pasta de entrega)
sh ferramentas/rodada.sh            # a rodada atual; "nova" fecha e começa outra
sh ferramentas/andamento.sh         # publica a cópia do andamento (serie/andamento.json)
node video-flovatar/serie.mjs tempos           # o tempo de cada etapa: mediana da rodada, cada vídeo e quem está em produção
node video-flovatar/serie.mjs tempos v009      # o caminho de um vídeo, etapa por etapa, com a hora de cada mudança
node video-flovatar/serie.mjs postado v009 2027-01-05 12:00    # marca a data no YouTube (quem agenda)
```

A produção de cada vídeo (o que a skill segue) está em [`ferramentas/guia/`](ferramentas/guia/): as regras comuns e os
modelos de prompt do construtor e do revisor. As ferramentas dela:
```sh
node ferramentas/onde.mjs v009                      # onde fica tudo do vídeo: narração, tempos, história, entrega
node ferramentas/olhar.mjs <mp4> <pasta>            # folhas e tiras para OLHAR o vídeo; --antes mostra só o que mudou
node ferramentas/veredito.mjs v009 1 APROVADO       # o revisor registra cada rodada (REPROVADO --bloqueantes N)
sh ferramentas/pronto.sh checar v009 009-mosias-08 <pasta>     # decode, folha, stage só do código, varredura
sh ferramentas/pronto.sh commit v009 "Mosias 8: as placas de ouro"   # só passa com APROVADO para o mp4 da pasta
node ferramentas/medida.mjs --desde 2026-12-23      # horas e rodadas por vídeo, vídeos por dia e tempo por etapa
```

O **maestro** (`ferramentas/maestro.mjs`) toca a fila sem IA: abre uma conversa por vídeo no app, pelo controle local,
e manda "continue" quando ela para. Só roda da pasta principal do clone (nunca de um worktree) e recusa opção que não
conhece. `--seco` mostra o que faria, `--estado` o que ele acompanha, `--vagas N` quantas conversas ao mesmo tempo,
`--instalar` liga o launchd (a cada 3 min) e `--parar` desliga. O estado fica em `~/.cache/videos-flovatar-chat/`.

Os dados ficam em `MODULO_DADOS`, ou `$MEU_BOT_VIDEO_DADOS/flovatar`, ou `~/.local/share/meu-bot-video/flovatar`.
Desligar ou atualizar o módulo nunca os apaga.

## Rodar pelo terminal

### 1. Clonar e provar
```sh
git clone https://github.com/diegofornalha/meu-bot-video-flovatar
cd meu-bot-video-flovatar
sh ferramentas/checar.sh        # sintaxe, manifesto, Estúdio sem o Claude e uma instalação de teste: termina em "erros: 0"
```
Precisa de Node 20+, `ffmpeg`/`ffprobe` e, para a narração sem JSON, `python3`.

### 2. O renderizador (lemo-opuscar)
A auditoria, as folhas e o render abrem a página com o [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar), que
fica FORA deste repositório (dependência externa, com a licença dele), em `LEMO_DIR` (padrão
`~/.local/share/meu-bot-video/fontes/lemo-opuscar`):
```sh
sh video-flovatar/preparar-lemo.sh     # clona no commit 439b98a, instala as dependências e o navegador sem janela
```

### 3. O catálogo de peças do Flovatar
Veja a seção abaixo. Em resumo: `node video-flovatar/tools/catalogo.mjs <series1.js>`.

### 4. Uma cena nova
```sh
cd video-flovatar
cp -R modelo cenas/009-minha-cena
cp minha-narracao_timestamps.json cenas/009-minha-cena/tempos.json     # { "timestamps": [{ "word", "start", "end" }] }
node tools/montar.mjs --lista                                    # fichas, peças e fundos que existem
node tools/audit.mjs cenas/009-minha-cena --dur 61.3             # até "OK" (--dur = áudio + 0,8 s)
node tools/folha.mjs cenas/009-minha-cena --cada 1 --fiscais --saida folha.jpg
sh tools/render.sh cenas/009-minha-cena minha-narracao.mp3 saida.mp4   # um render por vez na máquina (trava em /tmp)
node tools/med.mjs saida.mp4 --audio minha-narracao.mp3
```
Como se escreve a cena: `video-flovatar/CONTRATO.md` (o que ela precisa cumprir), `MANUAL.md` (o motor) e
`REGRAS-CURTAS.md` (as lições que já reprovaram vídeos).

### 5. O Estúdio sozinho
```sh
MEU_BOT_VIDEO_DADOS=/tmp/x PORTA=8884 node video-flovatar/server.mjs     # http://127.0.0.1:8884
```

## O catálogo de peças do Flovatar

O corpo, os olhos, o nariz, a boca, os cabelos e parte das roupas e dos fundos dos personagens são **peças do
[Flovatar](https://flovatar.com)**, não deste projeto. Por isso o catálogo **não está no repositório** e o instalador
**não o baixa**: ele fica nos dados deste computador, em `<dados>/catalogo.json` (ou onde `FLOVATAR_CATALOGO` apontar).

Com o arquivo de peças que o builder do flovatar.com serve (`series1.js`) salvo no computador:
```sh
node video-flovatar/tools/catalogo.mjs caminho/do/series1.js      # lê sem executar e grava <dados>/catalogo.json
```
Antes de publicar vídeos feitos com essas peças, confira os termos de uso do Flovatar: este repositório não concede
nenhum direito sobre elas. Os testes e o CI usam um catálogo de mentira (retângulos), gerado na hora.

O que é deste projeto e está aqui: o motor (`lib/flov.js`), as peças novas desenhadas no mesmo traço
(`video-flovatar/pecas/*.svg`: cenários, coroa, trono, placas…), as fichas dos personagens (`personagens/*.json`, que
só listam números de peças), os roteiros e as cenas.

## Estrutura

A pasta do módulo é **`video-flovatar/`**: ela se basta (o meu-bot copia só ela) e traz o Estúdio e o motor.
- `server.mjs` + `serie.mjs` + `ui/` — o Estúdio (a página do andamento, tema claro e escuro); `estudio/` é o motor do
  vídeo avulso, desligado; `instalar.sh`,
  `desinstalar.sh`, `testar.sh`, `config.sh` (ID e PORTA), `preparar-lemo.sh`, `voz.py` (tempos sem o JSON), `CHANGELOG.md`.
- `lib/` — `flov.js` (palco, personagem, câmera, legenda, luz), `tempos.js` (a linha do tempo), `index.html`, a fonte;
  `fundo3d.js` (o cenário 3D atrás dos personagens), `vales/` (os vales, feitos só por código) e `vendor/` (o three.js).
- `tools/` — `montar.mjs`, `audit.mjs` + `regras.mjs`, `folha.mjs`, `render.sh`, `med.mjs`, `catalogo.mjs`.
- `pecas/`, `personagens/`, `modelo/` — as peças próprias, as fichas e o ponto de partida de uma cena.
- `CONTRATO.md`, `MANUAL.md`, `REGRAS-CURTAS.md`.

Na raiz: `modulos.json` (a ficha do módulo), `ferramentas/checar.sh` (a prova), `tests/`, `serie/` (o andamento
publicado, as rodadas fechadas, as datas do YouTube; nunca um caminho de máquina), e o acervo da série feita à
mão: `historias/` (as cenas de Mosias 1–7), `roteiros/`, `audio/` (só os tempos das palavras, em JSON),
`ferramentas/` e `narrador/` (o fluxo antigo, descrito no `LEIA-ME.md`). `pecas`, `personagens` e os arquivos de
`motor/` na raiz são links para dentro do módulo, para esse fluxo continuar funcionando.

**Fork:** o `id` e a `porta` do módulo ficam no `modulos.json` e no `video-flovatar/config.sh` (o teste confere que
batem). Num fork, troque os dois para instalar a sua versão ao lado da original. Nenhum caminho do código depende do
dono do repositório ou da máquina: as pastas vêm de variáveis (`MODULO_DADOS`, `MEU_BOT_VIDEO_DADOS`, `LEMO_DIR`,
`FLOVATAR_CATALOGO`, `RENDER_TRAVA`, `RENDER_WORKERS`) com padrões que funcionam sem elas.

## Áudio e vídeo

Nenhum áudio ou vídeo entra no repositório (o `.gitignore` barra e o `checar.sh` confere). As narrações da série foram
feitas numa voz sintética de terceiros e ficam só na máquina de quem as gerou; aqui ficam os tempos das palavras
(`audio/*_timestamps.json`), que são texto. Os testes usam um tom gerado na hora pelo ffmpeg.

## Licenças e créditos

- O código, as peças novas, as fichas, os roteiros e as cenas deste repositório: **MIT** (`LICENSE`).
- As peças do [Flovatar](https://flovatar.com): do Flovatar; não estão aqui e não são cobertas pela licença acima.
- A fonte Staatliches (`video-flovatar/lib/fontes/`): SIL Open Font License 1.1 (`OFL.txt`).
- [three.js](https://threejs.org) (`video-flovatar/lib/vendor/`): MIT, © three.js authors (`lib/vendor/THREE-LICENSE`).
  O `fundo3d.js` é adaptado do motor do meu-bot-video-biblia (do mesmo autor, MIT).
- [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar), de Lemomo (LemoLab): renderizador externo, nunca copiado
  para cá; tem licença própria.
- O texto do Livro de Mórmon não é copiado: os roteiros são paráfrases escritas para a série.

Contribuições são bem-vindas, em português ou inglês: veja `CONTRIBUTING.md`.
