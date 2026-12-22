# Vídeo Flovatar: o que mudou

Uma seção por versão, a mais nova em cima, em linguagem de quem usa. A versão de cima é a `versao` do módulo no
`modulos.json` (o `ferramentas/checar.sh` confere).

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
