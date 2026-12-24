# Vídeo Flovatar: o que mudou

Uma seção por versão, a mais nova em cima, em linguagem de quem usa. A versão de cima é a `versao` do módulo no
`modulos.json` (o `ferramentas/checar.sh` confere).

## 0.30.0

- **Abrir temas.** O cartão "Tema" do painel ganhou o botão **Abrir temas**: ele abre uma tela só dos temas, história
  por história, com o tema escolhido, o capítulo de onde ele vem, a forma, o gancho e o fecho (as linhas da nota do
  tema), o link do texto completo e o botão de criar ou de trocar. As histórias que ainda esperam o tema vêm com a
  borda dourada.
- **No app, a tela abre numa aba nova**, ao lado do painel ("Temas · Estúdio Flovatar"), e clicar nessa aba copia o
  ID dela. Em app mais antigo (ou no navegador) a tela abre na mesma aba, com um "Voltar ao painel" no topo.
- As linhas da nota (capítulo, forma, gancho e fecho) passam a ir na cópia do andamento: numa máquina que só vê a
  cópia, elas aparecem depois que o computador da série atualizar o motor e publicar o andamento de novo; até lá a
  tela mostra o título de cada tema.

## 0.29.1

- **A aprovação aparece segundos depois de a conversa concluir.** Na página que só vê a cópia do andamento (o app), a
  linha ficava em "aprovação pedida no chat" por até cinco minutos depois de o pedido ser concluído: o GitHub guarda
  o arquivo pelo caminho, e a página recebia a cópia velha. Agora a página pergunta ao repositório qual é o commit
  de agora e lê a cópia daquele commit, que nunca é velha: a linha fica verde em uns cinco segundos (a página confere
  a cada 5 s enquanto espera, antes eram 10). Se o repositório não responder, vale a leitura de antes, e a página
  nunca volta a mostrar uma cópia mais velha que a que já tem.
- **O contador "desde o início" voltou a andar** de segundo em segundo: tinha parado na 0.29.0 e só mudava quando a
  página buscava os dados.

## 0.29.0

- **O Aprovado responde na hora.** Na página que só vê a cópia do andamento (o app), o Aprovado leva o pedido ao chat
  e quem marca é a conversa: a linha continuava com os botões por um ou dois minutos, como se nada tivesse acontecido.
  Agora ela troca na hora para "aprovação pedida no chat", com um "pedir de novo" ao lado, e fica verde sozinha quando
  a cópia confirma (a página confere a cada 10 s enquanto espera). Vale para o mp3 e para o vídeo completo, e também
  quando o Aprovado é o da caixa de áudio do app (o app avisa a página do clique).

## 0.28.0

- **Ouvir abre uma caixa.** O botão Ouvir do mp3 que espera você abre uma caixa por cima da página, com o tocador, o
  nome do arquivo e dois botões: **Aprovado** e **Fechar**. Dá para aprovar ali mesmo, depois de ouvir, ou fechar e
  aprovar pelo Aprovado da linha, que continua lá.
- **No app, o áudio toca no próprio app.** A página que só vê a cópia do andamento não alcança o mp3; agora ela pede ao
  app para tocar (ação `audio`), e a caixa é do app. O Aprovado dela põe o pedido na caixa do chat. Num app que ainda
  não tem essa função, o recado mostra o botão que abre a pasta dos áudios e o nome do mp3.

## 0.27.0

- **Ouvir e Aprovado, lado a lado.** O mp3 que espera você deixou de ser a frase "espera você ouvir e aprovar": na
  tabela e na finalização do capítulo ele tem dois botões, o **Ouvir** e o **Aprovado**. No computador da série o
  Ouvir toca a narração na própria página (o botão vira Parar); no app, que só vê a cópia do andamento, ele abre a
  pasta dos áudios no Finder e mostra o nome do mp3.
- **O recado dos botões fica sempre à vista.** Ele saiu de dentro da dobra da tabela: com a tabela fechada, o clique
  num botão da finalização respondia onde ninguém via. Agora a página rola até o recado.

## 0.26.0

- **Finalização do vídeo longo.** Debaixo da tabela, cada capítulo ganhou o bloco da finalização: a ordem em que os
  pedaços entram no vídeo completo (recapitulação, abertura e partes), o que falta em cada um, a duração prevista e o
  botão Juntar quando todas as partes estão prontas. Depois de juntado, o bloco mostra a duração do vídeo, a lista de
  tempos para a descrição do YouTube e o botão que abre a pasta.
- **O vídeo completo espera você assistir.** Juntado não é mais "pronto": o capítulo fica em "espera você assistir e
  aprovar" até o clique em **Aprovado** (na página, ou `node video-flovatar/serie.mjs completo <capítulo> aprovado`).
  Só o vídeo aprovado pode ganhar data no YouTube. Se as partes forem juntadas de novo, a aprovação é pedida outra vez.
- Os botões do juntar saíram da linha do capítulo, que agora mostra só a situação; eles ficam no bloco da finalização.

## 0.25.0

- **Botão "Aprovado" no áudio.** Na tabela, o mp3 que espera você ouvir ganhou o botão **Aprovado**, debaixo de
  "espera você ouvir e aprovar": ouça o mp3 (o botão "Abrir áudios" leva à pasta) e clique. No computador da série a
  página marca na hora; no app (a cópia), o clique leva o pedido ao chat e a conversa marca no computador da série. A
  narração aprovada pode virar vídeo; se ela for refeita, volta a pedir a aprovação. Vale para os vídeos curtos e
  para as partes dos longos.
- Na tabela do vídeo longo, a recapitulação aparece em cima das partes do capítulo, na ordem em que entra no vídeo.

## 0.24.0

- **Recapitulação no vídeo longo.** A divisão de um capítulo pode ter uma `recapitulacao` (a parte 0): um trecho curto
  que resume o capítulo de onde a história vem e abre o vídeo, antes da abertura. Ela tem texto, áudio e vídeo como as
  outras partes, aparece na tabela como "Recapitulação" e entra na aprovação da divisão. Divisão sem ela continua
  como estava, com a aprovação que já tinha.
- **Som na vinheta.** `node ferramentas/vinheta.mjs abertura <animação.mp4> --som <efeitos.wav>` põe uma trilha pronta
  na vinheta (do começo, com o pico em −5 dBFS). A trilha de efeitos (pop, tique, baque, sopro, brilho) sai de
  `python3 ferramentas/efeitos.py <deixas.json> <segundos> <saida.wav>`, a partir de uma lista de deixas com o segundo
  de cada efeito.
- Série nova: a página não diz mais "a partir do número 000 (vídeo v000)" nem "0 de 0 partes feitas".
- O vigia do andamento passa a publicar também quando muda algo do capítulo (a divisão aprovada, o vídeo juntado).

## 0.23.0

- **Vinheta da série: o mesmo fim em todo vídeo.** A série pode ter um vídeo pronto que entra no fim de cada vídeo
  (nos curtos, o Livro de Mórmon se abrindo, com a chamada para curtir e se inscrever). O perfil diz qual
  (`"vinhetas": { "fecho": "vinhetas/fecho.mp4" }`, caminho dentro da pasta da série) e o `tools/render.sh` emenda a
  vinheta depois do respiro de 0,8 s, no mesmo passo do render. O `tools/med.mjs` passa a esperar áudio + 0,8 s + a
  vinheta: vídeo da série que sair sem ela é reprovado na conferência.
- **Montar a vinheta:** `node ferramentas/vinheta.mjs fecho <animação.mp4> --voz <fala.mp3>` põe a fala sobre a
  animação com o volume dos vídeos (perto de −14 LUFS) e grava na pasta da série. A animação tem de vir no tamanho da
  tela; nada é esticado nem cortado. A vinheta nunca entra no repositório (áudio e vídeo ficam fora dele).
- **Abertura** é a outra vinheta que o perfil aceita: entra no começo do vídeo juntado dos vídeos longos (quem emenda
  é o juntar deles). As vinhetas são de cada série: a dos curtos não passa para outra.
- Num computador sem a pasta da série (o módulo instalado no app, o CI) nada muda. Onde a série existe e a vinheta
  devia estar e não está, o render recusa antes de começar; `SEM_VINHETA=1` renderiza uma cena de teste sem ela.
- Os vídeos já renderizados não mudam: a vinheta entra no próximo render de cada um.

## 0.22.2

- **Os rascunhos e os vereditos são de cada série.** A pasta deles (`~/.cache/videos-flovatar-chat` nos vídeos curtos)
  passou a vir do perfil (`"cache"`). Os números vNNN se repetem de uma série para outra: sem isso, o veredito do v001
  dos vídeos longos se misturaria com o do v001 dos curtos. Outra série tem de dizer a pasta e o cache dela; o perfil
  que herda os da base é recusado. `SERIE_CACHE` continua valendo por cima.

## 0.22.1

- Os scripts do módulo (ligar, desligar, testar) aceitam o nome e a porta de outro módulo que use este motor
  (`MODULO_ID`, `MODULO_PORTA`): é assim que o módulo dos vídeos longos liga a página dele sem copiar nada daqui.
- O teste do módulo diz o nome da página pelo perfil.

## 0.22.0

- **O Estúdio por perfil**: as etapas da página (os cartões, as colunas da tabela, os rótulos dos botões e os pedidos que
  eles levam ao chat) saíram do código e viraram o `perfil.json`. Para os vídeos curtos nada muda na tela: as cinco
  etapas, os botões e os pedidos são os mesmos.
- **Pronto para os vídeos longos**: um repositório que usa este motor traz o perfil dele (só o que é diferente) e ganha a
  mesma página. O motor já sabe ler a série dos longos: o capítulo dividido em **blocos de versículos** (todo versículo
  em exatamente um bloco, em ordem; a divisão espera a sua aprovação), cada bloco como uma **parte** com texto, áudio e
  vídeo, e duas etapas que são do capítulo: **juntar** as partes num vídeo só (`entregas/4-completos`) e **publicar** o
  vídeo completo (a data no YouTube é dele, não de cada parte).
- Pelo terminal: `serie.mjs blocos` mostra as divisões e o que está errado nelas; `serie.mjs blocos <capítulo> aprovado`
  registra a sua aprovação; `serie.mjs postado <capítulo> "AAAA-MM-DD HH:MM"` marca a data do vídeo completo.

## 0.21.0

- **O motor faz dois formatos de tela**: o vertical de sempre (1080 × 1920, o dos vídeos curtos) e o **horizontal**
  (1920 × 1080, o dos vídeos longos). A cena pede o horizontal no `usa.json` (`"formato": "horizontal"`); sem pedir,
  nada muda. Tela, lugar e tamanho da legenda, faixa que o rosto não pode invadir e planos prontos (2D e 3D) de cada
  formato estão numa tabela só, o `lib/formato.js`.
- Montar, auditoria, folha de fotos, render e a conferência do MP4 leem o formato da cena. Os vídeos verticais saem
  iguais aos de antes (as fotos de duas histórias, antes e depois, são idênticas).
- O módulo passa a se chamar **Vídeo Flovatar · Curtos** e a página, **Estúdio Flovatar · Curtos (vertical)**: os vídeos
  longos, horizontais, terão o módulo deles, com este mesmo motor.

## 0.20.0

- **O Tema virou etapa de verdade**: o tema de cada história sai do texto completo do capítulo. A tabela ganhou a coluna
  "tema", com o título escolhido, e cada linha tem o link "texto completo", que abre o capítulo no site oficial.
- Botão **Criar** (ou **trocar**) no tema: leva ao chat o pedido para a conversa ler o capítulo inteiro, propor três
  temas e esperar você escolher. O tema escolhido fica na nota do capítulo, no motor dos Roteiros virais.
- **O texto parte do tema e do capítulo**: o pedido do Gerar do texto leva junto o tema escolhido e o link do capítulo.
- O cartão 1 conta os temas definidos. O link de cada livro fica no `serie.json` dos roteiros (`"fontes"`).

## 0.19.0

- **"História por história" mais bonita e padronizada**: cada linha tem o número do vídeo, o nome da história por extenso
  ("Mosias 01: O rei passa o reino") e, em cada etapa, um quadradinho da cor da situação (gerado, ouvido e aprovado, em
  produção), um traço quando ela ainda não chegou, ou o botão **Gerar**.
- O recado do Gerar virou uma caixa com a frase principal em destaque; o pedido para o chat fica dobrado em "Ou envie o
  pedido no chat". O caminho da pasta aparece numa etiqueta.
- **Botão Gerar também no áudio**: onde aparecia "falta o mp3" agora há um botão **Gerar** (ou **Gerar de novo**, quando o
  mp3 é de um texto antigo). Ele leva ao chat o pedido de narração já com as instruções: a skill da narração, o texto de
  `entregas/1-textos`, a voz, o aviso dos créditos do Pictory e onde o mp3 tem de ficar.
- **Etapa 5, o Short**: o cartão novo conta os vídeos que já têm data no YouTube, e a tabela ganhou a coluna "short", com
  "publicado", "programado" e a data, ou o botão **Agendar**, que leva ao chat o pedido para a skill `agendar-shorts`.
- O pedido do Gerar do texto agora pede a skill `gerar-roteiros-virais`.

## 0.18.1

- **O painel acompanha as pastas sozinho**: `node ferramentas/vigia.mjs` fica olhando a série e publica o andamento quando
  algo muda (um texto gerado, um mp3 novo, um vídeo entregue, uma aprovação). Pasta vazia, painel vazio.
- **Áudio verde só depois de ouvido**: vídeo em produção não conta mais o áudio como aprovado; ele espera você ouvir e
  aprovar como os outros.

## 0.18.0

- **Um por vez, com o botão Gerar**: em "história por história", o texto que ainda não está na pasta tem o botão **Gerar**. Ele
  põe o roteiro viral (o rascunho do motor, já aprovado pelo revisor) em `entregas/1-textos`, que fica só com os textos gerados.
  No computador da série o arquivo vai na hora; pelo app, o pedido vai para o chat. Pela linha de comando:
  `node video-flovatar/serie.mjs texto vN`.
- **A aprovação vem depois do áudio**: o texto gerado vira mp3, e aí você ouve e aprova (na página dos Roteiros virais, que
  toca o mp3). Só o mp3 ouvido e aprovado conta e fica verde na etapa do áudio, e só ele libera o vídeo. Narração refeita ou
  texto mudado voltam a pedir a aprovação.
- **O painel conta o que está nas pastas**: sem texto em `entregas/1-textos`, sem mp3 em `entregas/2-audios` ou sem vídeo em
  `entregas/3-videos`, a etapa não conta nada. O painel compara o roteiro com as palavras que a narração fala: mp3 do texto de
  antes aparece como "narrar de novo".
- **Tudo em `entregas/`**: os textos em `entregas/1-textos`, as narrações em `entregas/2-audios` e os vídeos em
  `entregas/3-videos/<livro>/cap-CC`. O Estúdio, o `onde.mjs` e as ferramentas da história (`tempos.py`, `cortes.py`,
  `conferir.py`, `retempo.py`, `audio-externo.py`, o `montar`) leem e gravam lá. Série que ainda não tem a pasta `entregas/`
  continua no arranjo de antes (`roteiros-virais/` e `LDM/` soltos, narrações em `motor/audio`).
- A publicação do andamento confere só o que entra na cópia: um nome que sai dela não trava mais a publicação.

## 0.17.0

- **Cartões das etapas mais claros de ler**: cada etapa tem uma barra com um quadrado por história, na cor da situação dela
  (feito, sua vez, andando, esperando), o número grande e a legenda embaixo. A etapa que espera você fica em destaque.

## 0.16.0

- **Abrir as pastas**: os cartões Texto viral, Áudio e Vídeo animado têm um botão que abre a pasta de cada um no Finder
  (`entregas/1-textos`, `entregas/2-audios` e `entregas/3-videos`, dentro da pasta da série).
  Dentro do app meu-bot, isso pede uma versão do app que saiba abrir pastas; nas outras, o Estúdio mostra o caminho.

## 0.15.0

- **"Em produção" só com o mp3 pronto**: no quadro, um vídeo só recebe esse marcador (ou "mp3 pronto, na fila") quando
  existe a narração do texto que vale agora. Sem ela, ele aparece como **"só roteiro pronto"**, mesmo que uma etapa já tenha
  sido marcada ou que exista o mp3 de um texto antigo.

## 0.14.1

- **Os dados das etapas chegam às outras máquinas**: a trava de privacidade confundia um título ("a passagem secreta") com
  um segredo e segurava a cópia do andamento. O nome da história deixou de ser repetido.

## 0.14.0

- **Do tema ao vídeo**: logo abaixo do título, o Estúdio mostra as quatro etapas da produção e o motor de cada uma: tema
  (você escolhe), texto viral (Roteiros virais), áudio (pictory-mp3) e vídeo animado (Flovatar). Cada etapa diz quantas
  histórias já passaram por ela e o que espera a sua aprovação; "história por história" mostra uma a uma.
- **Aprovação do áudio**: `node video-flovatar/serie.mjs audio vN aprovado` registra que você ouviu e aprovou a narração.
  Se ela for refeita, volta a pedir aprovação.

## 0.13.0

- **Dê um nome à rodada**: o botão **Renomear**, ao lado do título, troca "rodada 2" pelo nome que você quiser. Vale
  nesta máquina e continua valendo quando a rodada vai para "Rodadas anteriores"; deixe vazio para voltar ao número.
- **Só um jeito de excluir uma rodada**: saiu o botão "Excluir da visualização" (e o "Mostrar de novo"). Fica o
  **Excluir por definitivo**. Rodada que estava escondida volta a aparecer.
- **Excluir por definitivo dentro do app**: o recado agora diz que a rodada ainda não foi excluída e mostra o pedido para
  copiar, caso ele não chegue à caixa do chat.

## 0.12.0

- **Excluir uma rodada por definitivo**: ao lado de "Excluir da visualização", o botão apaga o registro da rodada fechada,
  depois de confirmar. No computador da série ele apaga na hora; nas outras máquinas, deixa o pedido pronto na caixa do
  chat. Pelo terminal: `sh ferramentas/rodada.sh apagar N`. Vídeos, narrações e YouTube não são apagados.

## 0.11.0

- **Você escolhe o que ver em "Rodadas anteriores"**: o bloco voltou, e cada rodada tem o botão **Excluir da
  visualização**. Ela some da página, e **Mostrar de novo** a traz de volta. Nenhum vídeo, data do YouTube ou registro é
  apagado.

## 0.10.1

- **A página mostra só a rodada atual**: saiu do Estúdio o bloco "Rodadas anteriores". O registro das rodadas fechadas
  continua no repositório (`serie/rodadas/`) e em `node video-flovatar/serie.mjs rodada`.

## 0.10.0

- **Dois mundos 3D novos, os de Leí (1 Néfi 1 e 2)**: `jerusalem` (a casa por dentro, o largo, o portão, a cidade vista de
  fora e o monte, com a coluna de fogo que a cena acende) e `deserto` (a trilha, a rocha onde Néfi ora, com a luz da
  resposta, e o acampamento no vale do rio).
- **Peças novas no kit**: casa de teto plano, muralha, torre, portão, cama, baú, lamparina, acácia, tenda listrada,
  fogueira, trouxa e água.

## 0.9.0

- **Luz dramática nos momentos fortes**: `dramatico(preset)` faz a versão escura de qualquer ambiente, e a cena mistura
  uma na outra com o tempo (`mundo.ambiente('tarde', DRAMA, k)`).
- **Destaque numa peça**: `mundo.destaque(x, y, z)` põe a luz e o facho em cima do objeto da frase, num controle só
  (`.forca`, de 0 a 1).
- **Número ou palavra no próprio cenário**: `mundo.marcador('24', x, y, z)`, gravado na pedra ou pintado na parede.
- **Voo de câmera**: `trilha([...])` leva a câmera por vários pontos do mundo, sem quina.
- O guia do construtor e do revisor passa a falar do mundo 3D. Cena que não usa as novidades sai igual à da 0.8.0.

## 0.8.0

- **Mundo 3D de verdade atrás e em volta dos personagens.** A cena pode ter um mundo 3D como fundo (`await mundo3d(nome)`
  no `main.js` e `"vale3d": "<nome>"` no `usa.json`) e os personagens passam a pisar **dentro** dele: a pose recebe
  `...c.pe(x, z)`, em metros, e o tamanho de cada um sai da distância até a câmera. Cada personagem lança no chão a
  sombra com o próprio desenho, quem está mais longe é desenhado atrás, e o que o mundo tem mais perto da câmera
  (coluna, mureta, capim) passa na frente dele. Antes do `window.READY = true` a história chama `await palco.pronto()`.
- **Enquadramentos prontos da câmera do mundo**: `mundo.plano(x, z, { plano: 'dupla', giro })` devolve a câmera para quem
  pisa em (x, z), com o queixo acima da legenda (rosto, solo, dupla, grupo, aberto, geral); `mundo.cameraMove` anda de um
  enquadramento ao outro.
- **A luz do lugar.** Cada mundo traz os seus ambientes (manhã, dia, tarde, noite, salão, tochas…) e a cena mistura um
  no outro com o tempo (`mundo.ambiente('salao', 'tochas', k)`). Novos: noite estrelada, tocha de parede e braseiro com
  chama animada (`mundo.tocha`, `mundo.braseiro`), holofote com sombra (`mundo.holofote`) e facho de luz no ar
  (`mundo.facho3d`).
- **Três mundos prontos**: `zaraenla` (a praça, o templo e a torre), `palacio` (o salão de adobe, madeira e palha do rei
  Lími, com o trono, e o pátio murado) e `ruinas` (a terra desolada de Mosias 8, com as colunas caídas e as 24 placas de
  ouro). O alto do arquivo de cada um diz onde fica cada coisa, os ambientes e as câmeras sugeridas.
- **Kit de peças para montar mundos novos** (`lib/pecas3d.js`): chão, paredes e muros de adobe e de pedra, colunas,
  telhado de palha, degraus, estrado, trono, esteira, banco, potes, cestos, panos, tendas, árvores, palmeiras, capim e
  flores. O `montar` leva o kit para a pasta da cena quando o mundo pedido usa.
- **A auditoria confere o mundo 3D**: reprova a cena com mundo que não chama `palco.pintar()` em todo quadro, a história
  que não chama `await palco.pronto()` e o personagem que está numa cena com mundo sem pisar nele (quem fica preso à
  tela de propósito leva `solto: true`).
- Modelo novo para começar uma história com mundo: `modelo/main-3d.js` e `modelo/usa-3d.json`. As histórias com fundo
  desenhado (2D) continuam funcionando como antes: nada muda para elas.

## 0.7.2

- **Tempo por etapa.** Cada mudança de etapa de um vídeo (planos, construindo, auditoria, render, conferências, revisão,
  correção, aprovado) passa a ficar guardada com a hora. No painel, cada vídeo em produção mostra quanto tempo passou em
  cada etapa até agora, e o quadro novo **Tempo por etapa** mostra, dos vídeos que já fecharam na rodada: o tempo de um
  vídeo do começo ao commit, a mediana de cada etapa, a parte dela no tempo de todos, quantas vezes o vídeo foi para a
  revisão e os minutos de produção por minuto de vídeo (para comparar narração curta com longa).
- Pelo terminal: `node video-flovatar/serie.mjs tempos` (a medida da rodada, cada vídeo fechado e quem está em produção)
  e `node video-flovatar/serie.mjs tempos v009` (o caminho de um vídeo, com a hora de cada mudança). O
  `node ferramentas/medida.mjs` ganha as mesmas linhas, no período pedido.
- O registro começa na primeira etapa marcada depois desta versão (vídeo que já estava em produção entra com a hora da
  marcação que tinha). Os vídeos de antes não têm o caminho guardado. A rodada nova não apaga o registro: é dele que sai
  a comparação de uma rodada com a seguinte.
- Só valem como etapa os oito nomes da lista (antes, um nome como `constructor` passava pela conferência).

## 0.7.1

- O tempo da rodada ("X dias desde o início") não corre mais enquanto a rodada nova está vazia: fica parado no zero e só
  começa a contar quando o primeiro vídeo entra em produção (a primeira etapa marcada). A data em que a rodada foi aberta
  aparece ao lado.

## 0.7.0

A numeração pula para a 0.7.0 para andar junto com o Vídeo bíblico, de onde vêm estas mudanças.

- A página do Estúdio passa a mostrar só o **Andamento da série**, igual ao Estúdio bíblico: a barra do que já está
  feito na rodada, um quadradinho por vídeo, cada vídeo em produção com a etapa e a porcentagem, e os números do YouTube
  (postados, prontos para programar e o que falta programar). O botão **Atualizar** busca os dados na hora.
- Sai da página o formulário **Vídeo novo** e a lista de vídeos avulsos. A série é feita pela skill
  `gerar-videos-flovatar`, e os dois caminhos podiam repetir o mesmo capítulo. Nada foi apagado: os vídeos avulsos que
  já existiam continuam guardados.
- A série é feita em **rodadas**. A rodada 1 são as oito primeiras histórias, feitas à mão (1 Néfi 1–2 e Mosias 1 a 7);
  a rodada 2 começa em Mosias 8 (narração 009). Com a rodada completa (tudo feito e com data no YouTube), aparece o
  botão **Começar nova rodada**: a atual fica guardada em "Rodadas anteriores" e o painel volta ao zero.
- Numa máquina sem a pasta da série, a página mostra a cópia publicada no repositório (`serie/andamento.json`), que o
  computador da série atualiza.
- A página usa as cores do app nos dois temas (claro e escuro).
- O teste do módulo não acusa mais erro quando falta o catálogo de peças: ele só é preciso para construir cenas nesta
  máquina, e a página não depende dele. O teste diz onde colocar.
- Pelo terminal, no repositório da série: `sh ferramentas/fila.sh` (a fila da rodada), `sh ferramentas/rodada.sh` (a
  rodada; `nova` começa a próxima), `sh ferramentas/andamento.sh` (publica a cópia) e
  `node video-flovatar/serie.mjs etapa | postado | postados | faltam`.

## 0.2.0

- Cenário 3D atrás dos personagens: uma cena pode ter um vale 3D de fundo no lugar do cenário desenhado. Os personagens,
  os letreiros e a legenda continuam por cima, como antes, e a câmera pode andar pelo vale (aproximar, subir, virar). O
  primeiro vale é Zaraenla, para a Mosias 2: o templo, a torre do rei Benjamim e as tendas viradas para o templo. Tudo é
  feito por código, sem imagem de fora.
- A luz do vale (manhã, dia, tarde, pôr do sol, noite) também pinta os personagens.
- As cenas que já existem saem exatamente iguais.

## 0.1.0

- Primeira versão do Estúdio: você envia a narração (e, se tiver, o JSON com o tempo de cada palavra); o agente propõe
  os planos presos às palavras e você aprova; ele escreve a cena (`main.js` e `usa.json`) e confere quadro a quadro; um
  revisor só de leitura olha as folhas de quadros e aponta problemas (até 3 rodadas); você aprova a folha de teste; o
  Estúdio renderiza, confere o MP4 e entrega.
- O motor que já fazia a série à mão (`flov.js`, peças, fichas de personagem) agora mora na pasta do módulo, com
  auditoria automática (`tools/audit.mjs`), folhas de quadros (`tools/folha.mjs`) e o contrato da cena (`CONTRATO.md`).
- O catálogo de peças do Flovatar não vem junto: fica nos dados deste computador (`tools/catalogo.mjs`).
