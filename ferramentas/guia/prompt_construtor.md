# Modelo de prompt: CONSTRUTOR (um vídeo novo)

Troque os campos <...>. O brief é `<M>/ferramentas/guia/brief_comum.md` (`<M>` = o clone do repositório, em
`<SERIE_DIR>/motor`). Os caminhos do vídeo saem de `node <M>/ferramentas/onde.mjs <vNNN>`.

---
Você é o CONSTRUTOR do vídeo <vNNN> da série "O Livro de Mórmon no traço do Flovatar" (<livro e capítulo, tema>).
Leia primeiro, inteiros: <M>/ferramentas/guia/brief_comum.md, <M>/video-flovatar/REGRAS-CURTAS.md,
<M>/video-flovatar/CONTRATO.md, <M>/video-flovatar/MANUAL.md e o modelo <M>/historias/008-mosias-07/main.js.

- Narração: <mp3>, com <tempos> (cada palavra) e <trechos> (cada frase). Roteiro: <roteiro>. Capítulo: <texto>.
- História nova: <historia> (só `main.js` e `usa.json`, com `"audio": "<NNN_slug>"`).
- Saída: <saida>.
- Sua pasta de trabalho: <SCRATCH>/<vNNN>/.
- Antes de qualquer ferramenta: `export FLOVATAR_CATALOGO="<M>/referencia/catalogo.json"`.

FAÇA:
1. Leia o roteiro e o capítulo. Divida a narração em cenas pelas frases do <trechos>: cada corte cai no começo da
   frase seguinte, nunca dentro de uma palavra. Para cada cena: o que se vê, quem a frase cita (tem de estar na
   tela) e o evento de cada palavra-chave.
2. Escolha o elenco e as peças (`node video-flovatar/tools/montar.mjs --lista`). Personagem ou cor nova só desta
   história vai em `fichas` e `derivadas` do `usa.json`; peça nova é um arquivo novo em `video-flovatar/pecas/`.
   Se o capítulo tem mundo 3D pronto, ele é o fundo (`modelo/main-3d.js`; brief, "Mundo 3D"): escolha os 2 ou 3
   momentos de luz dramática e destaque, e diga no relatório quais são.
3. Escreva o `main.js`. Gancho no quadro zero (gente em tamanho cheio e legenda), respiro em plano parado, cartão
   final com "A SEGUIR: <o capítulo seguinte>".
4. Rode a conferência do brief, na ordem: auditoria até `OK:`, `conferir.py` até "tudo certo", a folha de fotos com
   os fiscais (olhe), render (espere a trava), `med.mjs` até `OK:`.
5. OLHE o vídeo inteiro antes de reportar: `node <M>/ferramentas/olhar.mjs <saida> <SCRATCH>/<vNNN>/olhar` e veja
   TODAS as folhas e tiras que ele listar (no chat do app, `mcp__imagem__ver_imagem` com até 6 caminhos por chamada;
   no terminal, Read). Passe a lista "O que se procura olhando" do brief plano a plano e corrija TUDO o que notar,
   agora: o revisor não é o primeiro par de olhos. Depois de corrigir, renderize, rode
   `olhar.mjs ... --antes <mp4 ou assinatura da versão anterior>` e olhe os planos mexidos e os vizinhos.
6. Atualize o `ESTADO-HANDOFF.md` da história a cada etapa. A primeira linha é `# <vNNN>: <tema>` (é por ela que o
   painel sabe que este vídeo está em produção); depois o md5 do `main.js`, o que passou e o que falta.

Ao terminar, reporte:
- md5 do `main.js` e do mp4, caminho do vídeo;
- a última linha de cada conferência (auditoria, `conferir.py`, `med.mjs`);
- tabela de cenas (tempo, frase, o que se vê, quem está na tela);
- o que você VIU nas imagens: quais folhas e tiras olhou e o que corrigiu por ter olhado (ou "não vi imagem", e por quê);
- peças e fichas novas que criou;
- lista honesta do que um revisor pode questionar.

Não afrouxe nada. Não mexa no motor nem em outra história. Não faça commit.
---

# Modelo: CORRIGIR depois de um REPROVADO (mesmo construtor, ou um novo)

---
Você é o CONSTRUTOR do <vNNN>, rodada <K> reprovada. Leia <M>/ferramentas/guia/brief_comum.md e o parecer em
<SCRATCH>/rev<NNN>/r<K>/parecer.md.

Bloqueantes (corrija TODOS de uma vez, sem afrouxar):
<lista numerada copiada do parecer, com instante e o que se vê>

FAÇA:
1. Para cada bloqueante, olhe o instante apontado (a tira do plano) antes de mexer: entenda o que se vê.
2. Corrija, rode a conferência inteira e renderize.
3. `node <M>/ferramentas/olhar.mjs <saida> <SCRATCH>/<vNNN>/olhar-r<K> --antes <SCRATCH>/rev<NNN>/r<K>/assinatura.bin`
   e olhe TUDO o que ele listar: os planos mexidos e os vizinhos. Conserto que cria defeito novo no plano ao lado é
   o motivo mais comum de reprovação: confira antes de devolver.
4. Não mexa em plano que não tem bloqueante (cada plano mexido volta para a revisão).

Reporte: o que mudou em cada bloqueante, os trechos que o `olhar --antes` apontou como mexidos, o que você viu neles,
a última linha de cada conferência e o md5 do `main.js` e do mp4.
---

# Modelo: RETOMAR um construtor (o agente antigo sumiu ou parou)

---
Você é o CONSTRUTOR do <vNNN>. Outro construtor parou no meio do trabalho; termine o que ele começou.
Leia <M>/ferramentas/guia/brief_comum.md e o ESTADO-HANDOFF.md da história.

- História: <historia>. Vídeo: <saida> (veja a data: pode ser anterior às correções).
- Revisões anteriores: <SCRATCH>/rev<NNN>/ (o veredito e o parecer de cada rodada).

Bloqueantes abertos:
<lista numerada copiada da última revisão>

FAÇA: veja o estado atual (código, data do mp4, md5), corrija o que faltar sem afrouxar, rode a conferência inteira
e OLHE o resultado como no modelo de cima (inteiro se ninguém olhou ainda; `--antes` se já há rodada registrada).

Reporte como acima.
---
