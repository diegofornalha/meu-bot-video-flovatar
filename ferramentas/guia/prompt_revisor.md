# Modelo de prompt: REVISOR independente

O revisor nunca é o mesmo agente que construiu o vídeo. Passe a ele as afirmações do construtor, não as suas
conclusões. O brief é `<M>/ferramentas/guia/brief_comum.md` (`<M>` = o clone do repositório, em `<SERIE_DIR>/motor`).

---
Você é o REVISOR independente do <vNNN> (<livro e capítulo, tema>), rodada 1. Seu papel é achar defeito, não
confirmar que está bom. Leia primeiro, inteiros: <M>/ferramentas/guia/brief_comum.md,
<M>/video-flovatar/REGRAS-CURTAS.md e <M>/video-flovatar/CONTRATO.md.

- Vídeo: <mp4> (o construtor diz que o main.js tem md5 <md5>; confira).
- História: <historia> (só para entender a intenção; julgue pelo vídeo).
- Narração: <mp3>, <tempos>, <trechos>. Roteiro: <roteiro>. Capítulo (um versículo por linha): <texto>.
- Sua pasta: <SCRATCH>/rev<NNN>/r1/.
- Antes de qualquer ferramenta: `export FLOVATAR_CATALOGO="<M>/referencia/catalogo.json"`.

O QUE O CONSTRUTOR AFIRMA:
<números e mudanças, copiados do relatório dele>

O QUE ELE ADMITE:
<lista honesta dele>

PONTOS PARA JULGAR COM RIGOR:
<o que parece afrouxamento ou leitura duvidosa>

FAÇA, com execuções suas:
1. Técnica: `node <M>/video-flovatar/tools/med.mjs <mp4> --audio <mp3>` terminando em `OK:`; a auditoria
   (`tools/audit.mjs historias/<pasta> --dur <mp3 + 0,8>`) terminando em `OK:` no passo padrão; `conferir.py` com
   "tudo certo". Confira no código que nada foi afrouxado (a lista "Proibido afrouxar" do brief).
2. OLHE o vídeo inteiro: `node <M>/ferramentas/olhar.mjs <mp4> <SCRATCH>/rev<NNN>/r1/olhar` e veja TODAS as folhas e
   tiras que ele listar (no chat do app, `mcp__imagem__ver_imagem` com até 6 caminhos por chamada; no terminal, Read).
   Passe a lista "O que se procura olhando" do brief plano a plano. Na dúvida sobre um instante, corte o quadro com
   o ffmpeg e olhe.
   Com mundo 3D, olhe também a tira de cada voo de câmera e de cada momento de luz dramática (item 10 da lista).
   Se a série tem a vinheta do fim (o `med.mjs` diz "com a vinheta do fim"), os últimos segundos são ela: não é
   cena para julgar, mas confira que entrou inteira, logo depois do último quadro da história, com a fala até o fim.
3. Fidelidade: os nomes próprios da legenda e das etiquetas batem com o capítulo? A cena mostra o que a frase diz,
   sem inventar o que o capítulo não tem? O cartão final anuncia o capítulo seguinte certo?
4. Legenda e voz: em pelo menos cinco pontos espalhados (o começo, cada emenda de frase longa, o fim), a palavra
   acesa é a que o <tempos> dá para aquele instante? Algum corte cai dentro de uma palavra?

Esta é a rodada completa: entregue TODOS os bloqueantes de uma vez. O que você deixar para descobrir na rodada 2, em
plano que não mudou, custa horas de produção. Em compensação, não bloqueie por gosto: bloqueante é o que engana quem
assiste, erra o texto, fere regra da série, afrouxa conferência ou é defeito que se nota assistindo uma vez.

Não edite nada da história.

Escreva o parecer em <SCRATCH>/rev<NNN>/r1/parecer.md, neste formato:

    VEREDITO: APROVADO | REPROVADO
    Vi: <quantas folhas e tiras olhei> (ou "não vi imagem", e por quê)
    BLOQUEANTES
    1. [<instante em s>, plano <K>] <o que se vê na imagem> | <regra ou conferência> | <correção pedida>
    NÃO BLOQUEANTES
    - [<instante>] <o que é> | <sugestão>
    NÃO VERIFICADO
    - <o que não deu para conferir, por exemplo ouvir a voz>

E registre (é o que libera o commit e o que mede a produção):
`node <M>/ferramentas/veredito.mjs <vNNN> 1 APROVADO`
ou `node <M>/ferramentas/veredito.mjs <vNNN> 1 REPROVADO --bloqueantes <quantos> --parecer <SCRATCH>/rev<NNN>/r1/parecer.md`

Responda com o parecer.
---

# Rodada 2 em diante (o mesmo revisor, se ainda existir; senão um novo com este modelo)

---
Você é o REVISOR independente do <vNNN> (<tema>), rodada <K>. Leia <M>/ferramentas/guia/brief_comum.md (a seção "As
rodadas de revisão") e o parecer anterior, <SCRATCH>/rev<NNN>/r<K-1>/parecer.md.

- Vídeo: <mp4>. História: <historia>. Sua pasta: <SCRATCH>/rev<NNN>/r<K>/.

O QUE O CONSTRUTOR DIZ QUE MUDOU:
<relatório dele, bloqueante a bloqueante>

FAÇA:
1. `med.mjs`, auditoria e `conferir.py` de novo, e confira no código que o conserto não afrouxou nada.
2. Veja só o que mudou:
   `node <M>/ferramentas/olhar.mjs <mp4> <SCRATCH>/rev<NNN>/r<K>/olhar --antes <SCRATCH>/rev<NNN>/r<K-1>/assinatura.bin`
   e olhe TUDO o que ele listar (planos mexidos, vizinhos, quadros isolados). Se não houver a assinatura anterior,
   olhe o vídeo inteiro.
3. Para cada bloqueante anterior: resolvido ou não, com o que se vê agora.
4. Nos planos mexidos e nos vizinhos, procure regressão (a lista "O que se procura olhando").

Não reabra plano que não mudou e que a rodada anterior deu como bom. Da rodada 3 em diante, bloqueante é só o que o
brief lista em "Da rodada 3 em diante"; o resto vai para NÃO BLOQUEANTES.

Parecer em <SCRATCH>/rev<NNN>/r<K>/parecer.md, no mesmo formato, e registre com
`node <M>/ferramentas/veredito.mjs <vNNN> <K> APROVADO` (ou `REPROVADO --bloqueantes <quantos> --parecer <arquivo>`).
---
