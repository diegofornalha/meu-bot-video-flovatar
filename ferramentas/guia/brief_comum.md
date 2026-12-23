# Série "O Livro de Mórmon no traço do Flovatar": regras comuns para orquestrador, construtores e revisores

Esta é a versão em vigor: vale mais que qualquer cópia (a da skill importada, a de `~/.cache/videos-flovatar-chat/`).
`$SERIE_DIR` é a pasta da série (padrão `~/Desktop/vídeos/flovatar`). `$M` = `$SERIE_DIR/motor` (o clone do
repositório, com as narrações em `audio/` e o catálogo em `referencia/`). `$SCRATCH` é a pasta de trabalho que o
orquestrador passou (no chat do app, `~/.cache/videos-flovatar-chat`).

Vídeos curtos verticais (1080×1920, 30 fps), de uns 60 a 90 s, em linguagem de bate-papo: personagens montados com peças no
traço do Flovatar sobre um palco SVG, com a legenda presa a cada palavra da narração.

- **Onde fica cada coisa de um vídeo:** `node $M/ferramentas/onde.mjs vNNN` (narração, tempos, frases, roteiro, texto
  oficial do capítulo, pasta da história, pasta de entrega e o nome do mp4). O vídeo `vNNN` é o da narração `NNN`.
- Narração: `$M/audio/NNN_slug.mp3`, com `_timestamps.json` (cada palavra) e `_trechos.json` (cada frase).
  O roteiro e a narração estão PRONTOS: não mude texto nem tempos. Erro na narração (nome errado, palavra engolida)
  não se conserta no vídeo: pare e avise o orquestrador.
- História: `$M/historias/NNN-<livro>-CC/`, com dois arquivos seus: `main.js` (as cenas) e `usa.json` (com
  `"audio": "NNN_slug"`, os personagens e as peças). O resto da pasta é gerado pelo `montar`: nunca edite nem conte.
- Entrega: `$SERIE_DIR/entregas/3-videos/<livro>/cap-CC/<slug>.mp4` (o campo `saida` do `onde.mjs`, que é quem manda).
- Leia inteiros: `$M/video-flovatar/REGRAS-CURTAS.md` (as lições que já reprovaram vídeos), `CONTRATO.md` (o que a
  cena precisa cumprir) e `MANUAL.md` (o motor). Modelo de história pronta: `$M/historias/008-mosias-07/main.js`.
- Catálogo de peças: `export FLOVATAR_CATALOGO="$M/referencia/catalogo.json"` antes de qualquer ferramenta.
  `node $M/video-flovatar/tools/montar.mjs --lista` mostra as fichas, as peças e os fundos que existem.
- O render é um por vez na máquina (a trava do `render.sh` cuida, e é a mesma da série bíblica: espere a vez).

## Conteúdo
- Deus, Jesus, anjos e visões aparecem só como luz (`facho`, `halo`, atrás do personagem), nunca como personagem.
- Nenhuma peça com marca de terceiros; nada anacrônico; sem a palavra "FLOVATAR" escrita no vídeo.
- Sem sangue nem golpe à mostra. Batalha, prisão e morte se contam por sugestão: o antes, o depois, poeira, silhueta.
- Nome próprio na tela igual ao texto oficial em português (`texto` do `onde.mjs`): Helorum, Zaraenla, Helamã.
- Quem a frase cita está em cena, e o que a frase diz aparece: cada palavra-chave ganha um evento na tela.
- O único texto na tela é a legenda, a etiqueta de nome, o cartão final ("O LIVRO DE MÓRMON", "<Livro> <capítulo>",
  "A SEGUIR: <o capítulo seguinte>") e, em cena com mundo 3D, um marcador (um número ou uma palavra no cenário).
- Figurino e cenário de época, simples (pedra, madeira, palha): nada de castelo medieval, óculos, roupão.

## Mundo 3D (cena com `"vale3d"` no `usa.json`; o jeito inteiro está no `MANUAL.md`, parte 5)
- O capítulo tem mundo pronto (`node video-flovatar/tools/montar.mjs --lista`)? Use-o como fundo, a partir de
  `video-flovatar/modelo/main-3d.js`. Não tem? Avise o orquestrador: mundo novo é trabalho do motor, não do vídeo.
- Luz dramática e destaque só em 2 ou 3 momentos (gancho, virada, revelação), presos à palavra; o resto fica claro.
- Um marcador por cena, no máximo, acima da legenda e sem repetir etiqueta. Só número ou nome que está no capítulo.
- Voo de câmera de 1 a 2 s, sem atravessar parede, chão ou árvore.

## Peças e personagens
- Personagem novo só desta história: `fichas` no `usa.json`. Cor trocada de uma peça do catálogo: `derivadas` no
  `usa.json`. Não edite `video-flovatar/pecas/derivadas.json` nem as fichas de `personagens/` que já existem: outras
  histórias, feitas ao mesmo tempo, usam os mesmos arquivos.
- Peça nova (objeto, cenário): um arquivo NOVO em `video-flovatar/pecas/<nome>.svg`, no mesmo traço (contorno preto
  de 11 a 13 px com ponta redonda, cor chapada, sombra em opacidade). Nunca altere uma peça que já existe.
- O motor não se mexe por causa de um vídeo: nada em `video-flovatar/lib/`, `tools/` ou `ferramentas/`. Falta algo
  no motor? Avise o orquestrador e resolva dentro do `main.js`.

## A conferência (de dentro de `$M`, com `h` = a pasta da história e `FLOVATAR_CATALOGO` exportado)
1. `node video-flovatar/tools/audit.mjs historias/$h --dur <duração do mp3 + 0,8>` até terminar em `OK:` (zero
   quadros com problema, no passo padrão).
2. `python3 ferramentas/conferir.py $h` até "tudo certo" (cortes entre palavras, cenas emendadas, DUR).
3. Antes do render, as fotos da página com os fiscais ligados:
   `node video-flovatar/tools/folha.mjs historias/$h --cada 1 --fiscais --saida <sua pasta>/fotos.jpg`. Faixa
   vermelha = alguém cortado na borda; faixa laranja = rosto na faixa da legenda. Olhe a folha.
4. `sh video-flovatar/tools/render.sh historias/$h <mp3> <saida>` (ele espera a vez e cria a pasta de entrega).
   Se a série tem a vinheta do fim (`node video-flovatar/tools/vinheta.mjs fecho` diz o arquivo), o render a emenda
   sozinho depois do respiro: o mp4 fica com a duração do mp3 + 0,8 s + a vinheta. A cena, a auditoria e os tempos
   continuam valendo só para o corpo (mp3 + 0,8 s). Não desligue a vinheta (`SEM_VINHETA`) num vídeo da série.
5. `node video-flovatar/tools/med.mjs <mp4> --audio <mp3>` terminando em `OK:` (nenhuma linha `✗`).
6. `node ferramentas/olhar.mjs <mp4> <sua pasta>/olhar` e OLHE (a seção abaixo).

## Proibido afrouxar
`sai: true` em quem não está entrando nem saindo andando (só para calar o fiscal da borda); encolher o personagem
para caber; `palco.conferir` ou fiscal desligado no meio; mexer no `tempos.json`, nos tempos do áudio ou na medida do
corpo (`MED`); tirar da cena quem a frase cita; cortar cena no meio de palavra; plano parado para fugir de um conserto;
rodar a auditoria com passo maior ou só num trecho e chamar de conferida.

## Ver o vídeo com os próprios olhos (obrigatório para construtor e revisor)
Medição não vê o que qualquer pessoa vê. Ninguém pede revisão nem dá veredito sem ter OLHADO as imagens.
- **Preparar:** `node $M/ferramentas/olhar.mjs <mp4> <pasta>` grava as folhas de contato (`folha_NN.jpg`, 1 quadro por
  segundo) e uma tira por plano (`plano_KK_de-ate.jpg`: começo, meio e fim), e lista o que olhar. Olhe TODAS as que
  ele listar.
- **Olhar, no chat do app:** a ferramenta `mcp__imagem__ver_imagem` (`caminhos`: até 6 arquivos por chamada, com o
  caminho do Mac). **No terminal do Mac:** a ferramenta Read no arquivo.
- **Só o que mudou:** `node $M/ferramentas/olhar.mjs <mp4> <pasta> --antes <mp4 anterior | assinatura.bin>` grava só
  as tiras dos planos mexidos e dos vizinhos, e folhas `isolados_NN.jpg` para quadro solto (clarão no corte). A
  assinatura de cada versão revista fica em `$SCRATCH/rev<NNN>/r<K>/assinatura.bin`.
- **Precisa de detalhe?** Corte o quadro com o ffmpeg para a sua pasta e olhe o recorte.
- **Nunca abra imagem no Navegador do app** (`abrir`/`print` em 127.0.0.1) nem suba `http.server` para isso: toma a
  tela da pessoa, que usa o Navegador para outra tarefa.
- **Sem a ferramenta de imagem** (módulo Claude Code antigo na máquina do app; o ajudante não a recebeu): o
  orquestrador olha no lugar do ajudante. Se nem ele tem, diga no relatório, com todas as letras, "não vi imagem", e
  o orquestrador para e avisa a pessoa: vídeo que ninguém viu não é aprovado.

### O que se procura olhando (defeito que quem assiste nota vendo UMA vez, sem pausar)
1. Legenda sobre olhos, nariz ou boca de alguém; legenda que não se lê sobre o fundo.
2. Personagem cortado na borda sem estar entrando ou saindo; rosto nos 150 px da direita ou nos 250 px de baixo
   (botões do Shorts).
3. Um rosto tapando outro; três ou mais em fileira única, minúsculos; gente amontoada.
4. Etiqueta sobre rosto, coroa ou outra etiqueta; etiqueta longe de quem ela nomeia; nome com a grafia errada.
5. Objeto achatado, flutuando sem motivo, cortado pela borda ou que some de um plano para o outro; chapéu torto.
6. Luz ou véu de cor lavando o personagem; estrela por cima de casa, nuvem ou gente; brilho sobre um rosto.
7. Plano parado por mais de 3 s; quadro zero vazio (sem gente em tamanho cheio e sem legenda); clarão ou quadro
   estranho no corte.
8. A cena não mostra o que a frase diz; quem a frase cita não está na tela; expressão que não combina com a fala.
9. Deus, anjo ou visão como personagem; marca de terceiros; algo anacrônico; cartão final errado ou faltando.
10. No mundo 3D: câmera atravessando parede, chão ou folhagem; rosto que não se lê na luz dramática; vídeo escuro do
    começo ao fim; marcador embaixo da legenda ou chamando mais atenção que a peça da frase.

## As rodadas de revisão (o que fecha um vídeo em duas)
- **Antes da rodada 1,** o construtor já olhou o vídeo inteiro e corrigiu tudo da lista acima que notou. O revisor não
  é o primeiro par de olhos.
- **Rodada 1: completa.** O revisor roda as conferências, olha o vídeo inteiro e entrega TODOS os bloqueantes de uma
  vez, cada um com o instante (segundos), o plano, o que se vê na imagem e a correção pedida. Bloqueante descoberto
  só na rodada seguinte, em plano que não mudou, é falha da rodada 1.
- **Rodada 2 em diante: só o que mudou.** O revisor confere se cada bloqueante foi resolvido e olha os trechos mexidos
  e os planos vizinhos (`olhar.mjs --antes`). Não reabre plano que não mudou e que a rodada anterior deu como bom.
- **Da rodada 3 em diante, bloqueante é só:** (a) regra de conteúdo ferida; (b) bloqueante anterior não resolvido, ou
  regressão num plano mexido nesta rodada; (c) defeito da lista acima, que se nota vendo uma vez. Todo o resto
  (gosto, "poderia ler melhor", medida a poucos pontos do limite, detalhe de 1 a 3 quadros que não se nota) vai para
  NÃO BLOQUEANTES, com a sugestão.
- **O construtor corrige tudo de uma vez** (todos os bloqueantes), sem afrouxar, e antes de devolver olha os planos
  mexidos e os vizinhos: conserto que cria defeito novo no plano ao lado é o motivo mais comum de reprovação.
- **O veredito é registrado** pelo revisor, ao fim de cada rodada:
  `node $M/ferramentas/veredito.mjs vNNN <rodada> APROVADO` ou
  `node $M/ferramentas/veredito.mjs vNNN <rodada> REPROVADO --bloqueantes <quantos> --parecer <arquivo.md>`.
  O `pronto.sh commit` só passa com APROVADO registrado para o mp4 que está na pasta de entrega (o mesmo arquivo,
  pelo md5). Renderizou de novo depois do APROVADO? É outra rodada: o revisor olha o que mudou e registra de novo.

## Segurança
- Nunca use `rm` fora das suas pastas. NUNCA use `pkill` ou `killall`: mate só os PIDs que você mesmo iniciou.
- No macOS, limite tempo com `perl -e 'alarm N; exec @ARGV'`.
- Ajudante não faz commit nem push. Nunca escreva direto em `/tmp`: use `$SCRATCH`.
- Nenhum áudio, vídeo ou imagem entra no repositório, nem o catálogo do Flovatar (`referencia/`).
- Outros renders e testes na máquina são de outros vídeos (desta série e da bíblica): não mexa neles nem na pasta de
  outra história. Pode LER uma história aprovada para copiar a estrutura, nunca editar.
