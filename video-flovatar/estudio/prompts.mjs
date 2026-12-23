// O que cada agente do Estúdio recebe e pode fazer, e a conferência do que ele devolve (puro: testado sem o Claude).
//   planos     → um agente lê o JSON de tempos e propõe a lista de planos presa às palavras (só leitura)
//   construção → um agente escreve o main.js e o usa.json na pasta da cena, a partir do modelo/, e roda a auditoria até zero erros
//   revisão    → um revisor SÓ DE LEITURA olha as folhas de quadros com as REGRAS-CURTAS e devolve veredito e problemas
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { linhaDoTempo, norm } from '../lib/tempos.js';

export const MINUTOS = { planos: 15, construir: 50, corrigir: 30, revisao: 15 };
export const TENTATIVAS = 3;            // a auditoria reprovou: o agente corrige até 2 vezes por rodada
export const REVISOES_PADRAO = 3;       // rodadas do revisor (opção REVISOES_MAX)
export const PLANOS = { min: 1, max: 40, duracaoMin: 0.8 };

// Quem pode o quê. Write/Edit SÓ nos dois arquivos da cena, main.js e usa.json (a pasta da cena é o cwd); lib/, pecas/ e
// personagens/ são links para o motor: proibidos. Bash só para as duas ferramentas da pasta (audit.mjs e folha.mjs).
// Quem planeja e quem revisa não escreve nem roda nada.
export const ARQUIVOS_DA_CENA = ['main.js', 'usa.json'];
export const ENQUADRES = ['livre', 'solo', 'dupla', 'trio', 'umEtres', 'aberto'];
export const FERRAMENTAS = {
  planos: 'Read,Glob,Grep',
  construir: ['Read', 'Glob', 'Grep', ...ARQUIVOS_DA_CENA.flatMap(f => [`Write(${f})`, `Edit(${f})`, `Write(./${f})`, `Edit(./${f})`]), 'Bash(node audit.mjs:*)', 'Bash(node folha.mjs:*)'].join(','),
  revisao: 'Read,Glob,Grep',
};
const SO_LEITURA = 'Bash,Write,Edit,NotebookEdit,WebSearch,WebFetch';
export const PROIBIDAS = {
  planos: SO_LEITURA,
  construir: ['NotebookEdit', 'WebSearch', 'WebFetch', ...['lib', 'pecas', 'personagens', '..'].flatMap(d => [`Write(${d}/**)`, `Edit(${d}/**)`])].join(','),
  revisao: SO_LEITURA,
};

const txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** O pedido de um vídeo novo: título e uma nota opcional (o capítulo, o tom, o que não pode faltar). */
export function validaPedido({ titulo, nota } = {}) {
  const t = txt(titulo, 90);
  if (t.length < 3) throw new Error('dê um título ao vídeo (ex.: "Mosias 8 — o rei Lími e as placas")');
  return { titulo: t, nota: txt(nota, 2000) };
}

/** O JSON de tempos enviado: { timestamps: [{ word, start, end }] } com pelo menos 5 palavras em ordem. */
export function validaTempos(j) {
  const TL = linhaDoTempo(j);   // lança com a frase do problema
  if (TL.palavras.length < 5) throw new Error('o JSON de tempos tem menos de 5 palavras');
  return TL;
}

/** A lista de planos do agente (ou a editada pela pessoa), conferida contra o JSON de tempos. */
export function validaPlanos(j, TL) {
  if (!j || typeof j !== 'object') throw new Error('a lista de planos não veio no formato combinado');
  const lista = Array.isArray(j.planos) ? j.planos : [];
  if (lista.length < PLANOS.min || lista.length > PLANOS.max) throw new Error(`a lista precisa de ${PLANOS.min} a ${PLANOS.max} planos`);
  const planos = lista.map((p, i) => {
    const ultimo = i === lista.length - 1;
    let ate = p?.ate;
    if (Array.isArray(ate)) ate = [String(ate[0]), Math.max(1, Math.round(Number(ate[1]) || 1))];
    else if (typeof ate === 'number') ate = Math.round(ate * 100) / 100;
    else if (typeof ate === 'string' && ate.trim()) ate = ate.trim(); else ate = undefined;
    if (!ultimo && ate === undefined) throw new Error(`o plano ${i + 1} não diz onde termina (ate)`);
    const fim = ate === undefined ? TL.DUR : typeof ate === 'number' ? ate : TL.palavra(ate);   // palavra que não existe lança aqui
    const palavra = p?.palavra ? txt(p.palavra, 40) : '';
    if (palavra) TL.palavra(palavra);
    return { cena: txt(p?.cena, 60) || `${String(i + 1).padStart(2, '0')} plano`, ate, fim, foco: (Array.isArray(p?.foco) ? p.foco : []).map(f => txt(f, 30)).filter(Boolean).slice(0, 8),
      enquadre: ENQUADRES.includes(p?.enquadre) ? p.enquadre : 'livre', palavra, acao: txt(p?.acao, 400), camera: txt(p?.camera, 200), lugar: txt(p?.lugar, 80) };
  });
  planos.forEach((p, i) => { const a = i ? planos[i - 1].fim : 0;
    if (p.fim <= a) throw new Error(`o plano ${i + 1} ("${p.cena}") termina antes do anterior`);
    if (p.fim - a < PLANOS.duracaoMin && i < planos.length - 1) throw new Error(`o plano ${i + 1} ("${p.cena}") dura ${(p.fim - a).toFixed(2)} s (mínimo ${PLANOS.duracaoMin} s)`); });
  const elenco = (Array.isArray(j.elenco) ? j.elenco : []).map(e => ({ nome: txt(e?.nome, 30), quem: txt(e?.quem, 200) })).filter(e => /^[a-z][a-z0-9-]{0,29}$/.test(e.nome)).slice(0, 24);
  const cenarios = (Array.isArray(j.cenarios) ? j.cenarios : []).map(c => txt(c, 300)).filter(Boolean).slice(0, 8);
  return { resumo: txt(j.resumo, 600), elenco, cenarios, chaves: (Array.isArray(j.chaves) ? j.chaves : []).map(c => txt(c, 40)).filter(c => { try { TL.palavra(c); return true; } catch { return false; } }).slice(0, 80), planos };
}

/** O veredito do revisor: { veredito: aprovado|reprovado, problemas: [{ n, t, problema, correcao }], licao }. */
export function validaRevisao(j) {
  if (!j || typeof j !== 'object') throw new Error('a revisão não veio no formato combinado');
  const problemas = (Array.isArray(j.problemas) ? j.problemas : []).map((p, i) => ({ n: i + 1, t: txt(p?.t, 20), problema: txt(p?.problema, 500), correcao: txt(p?.correcao, 500) })).filter(p => p.problema).slice(0, 20);
  const veredito = j.veredito === 'aprovado' && !problemas.length ? 'aprovado' : 'reprovado';
  return { veredito, problemas, licao: txt(j.licao, 400) };
}

/** Os erros da auditoria (a saída do tools/audit.mjs): as linhas com ✗ e o total. */
export function errosDaAuditoria(saida) {
  const linhas = String(saida).split('\n'), erros = linhas.filter(l => l.includes('✗')).map(l => l.trim());
  const total = /TOTAL de quadros com problema: (\d+)/.exec(saida);
  return { ok: !total && /^OK:/m.test(saida), total: total ? Number(total[1]) : 0, erros: erros.slice(0, 30) };
}

/** A lição de uma revisão vira uma linha nas REGRAS-CURTAS da pasta de dados (nunca no repositório). */
export function anotarLicao(arquivo, licao, { titulo = '', data = new Date() } = {}) {
  const l = txt(licao, 400); if (!l) return false;
  let t = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : '';
  if (!/^## Lições do Estúdio/m.test(t)) t = t.replace(/\s*$/, '\n\n## Lições do Estúdio\nCada revisão reprovada deixa uma linha aqui (as mais novas embaixo).\n');
  t += `- **${data.toISOString().slice(0, 10)}${titulo ? ` · ${txt(titulo, 60)}` : ''}:** ${l}\n`;
  fs.writeFileSync(arquivo, t); return true;
}

/** Os lançadores da pasta da cena: `node audit.mjs` e `node folha.mjs` chamam as ferramentas do motor nesta pasta.
 *  `dur` (o áudio + 0,8 s) entra na auditoria como a duração que o vídeo precisa ter. */
export function lancadores(cena, motor, { dur = 0 } = {}) {
  const lanca = (f, extra = []) => `// Para conferir a cena desta pasta: node ${f} [opções] (veja tools/${f} no motor)\nprocess.argv.splice(2, 0, process.cwd()${extra.map(x => ', ' + JSON.stringify(String(x))).join('')});\nawait import(${JSON.stringify(pathToFileURL(path.join(motor, 'tools', f)).href)});\n`;
  fs.writeFileSync(path.join(cena, 'audit.mjs'), lanca('audit.mjs', dur > 0 ? ['--dur', dur.toFixed(3)] : []));
  fs.writeFileSync(path.join(cena, 'folha.mjs'), lanca('folha.mjs'));
}

const listaPlanos = planos => planos.map((p, i) => `${i + 1}. [${i ? planos[i - 1].fim.toFixed(2) : '0.00'}–${p.fim.toFixed(2)} s] ${p.cena}${p.lugar ? ` · ${p.lugar}` : ''} · foco ${p.foco.join(', ') || '—'} (enquadre ${p.enquadre})${p.palavra ? ` · o verbo em "${p.palavra}"` : ''}\n   ação: ${p.acao}${p.camera ? `\n   câmera: ${p.camera}` : ''}`).join('\n');
const palavrasComTempo = TL => TL.palavras.map(p => `${p.word}@${p.a.toFixed(2)}`).join(' ');

export function promptPlanos(p, TL, { dica = '' } = {}) {
  return `Você é o diretor de um vídeo vertical (1080×1920) no traço do Flovatar: personagens montados com peças do catálogo (corpo de uma peça só, sem braço solto) num palco SVG, com legenda presa a cada palavra da narração e cada evento da tela preso ao segundo da palavra.

Título: ${p.titulo}
${p.nota ? `Nota de quem pediu: ${p.nota}\n` : ''}${dica ? `O que mudar em relação à proposta anterior: ${dica}\n` : ''}
A narração tem ${TL.DUR.toFixed(2)} s (com o respiro final). Cada palavra com o seu início (em segundos):
${palavrasComTempo(TL)}

Leia antes, nesta pasta: CONTRATO.md, MANUAL.md, REGRAS-CURTAS.md (as lições que já reprovaram vídeos) e catalogo.txt (as fichas de personagem, as peças e os fundos que existem). O ponto de partida é modelo/main.js.

Proponha a LISTA DE PLANOS (cada plano vira uma cena do palco): o corte cai no começo da frase seguinte, nunca dentro de uma palavra; um plano tem pelo menos 0,8 s; quem a frase cita fica no foco; cada palavra-chave ganha um evento na tela (pulo, etiqueta, objeto que surge); o quadro zero já tem gente em tamanho cheio (gancho). Deus e visões aparecem só como luz. Não escreva código e não crie arquivos.
Responda SÓ com um bloco \`\`\`json no formato:
{"resumo": "a história em 2 frases", "elenco": [{"nome": "benjamim", "quem": "Rei Benjamim (ficha pronta)"}, {"nome": "guarda", "quem": "ficha nova: corpo 50, túnica vinho, cabelo 322"}], "cenarios": ["fundo-zaraenla", "fundo 834 do catálogo", "vale 3D zaraenla"], "chaves": ["palavras-chave", "do vídeo"],
 "planos": [{"cena": "gancho", "ate": "palavra onde o plano termina (o início dela) ou segundos", "palavra": "a palavra do evento principal", "foco": ["benjamim"], "enquadre": "dupla", "lugar": "fundo-zaraenla", "acao": "o que acontece, preso às palavras", "camera": "fixa/aproxima"}]}
O último plano não tem "ate" (vai até o fim). "enquadre" é um de: ${ENQUADRES.join(', ')} (os planos prontos de PLANOS no flov.js; "livre" = câmera própria). Os nomes do elenco e do foco são nomes de ficha: minúsculas, sem espaço (use as fichas prontas do catalogo.txt sempre que servirem). As palavras em "ate", "palavra" e "chaves" têm de existir na lista acima (para repetidas: ["de", 3] = o 3º "de").`;
}

export function promptConstruir(p, { regras }) {
  return `Construa a cena do vídeo "${p.titulo}" nesta pasta. Você só pode escrever dois arquivos: main.js (as cenas; já existe uma cópia do modelo/main.js para você reescrever) e usa.json (os personagens e as peças que a cena usa).
Nesta pasta: tempos.json (o tempo de cada palavra; não mexa), planos.json (a lista APROVADA de planos: siga-a), CONTRATO.md, MANUAL.md, REGRAS-CURTAS.md, catalogo.txt (fichas, peças e fundos que existem) e os links lib/ (o motor flov.js: leia, nunca escreva), pecas/ e personagens/.
${p.nota ? `Nota de quem pediu: ${p.nota}\n` : ''}
Os planos aprovados:
${listaPlanos(p.planos.planos)}
Elenco: ${p.planos.elenco.map(e => `${e.nome} (${e.quem})`).join('; ') || 'o que os planos pedem'}. Cenários: ${p.planos.cenarios.join('; ') || 'o que os planos pedem'}. Palavras-chave: ${p.planos.chaves.join(', ') || '—'}.

Como trabalhar:
1. Leia CONTRATO.md, MANUAL.md e REGRAS-CURTAS.md inteiros (${regras} linhas de regras), lib/flov.js e o modelo/main.js. Se algum plano acontece num mundo 3D (um cenário "vale 3D …"), o ponto de partida é o modelo/main-3d.js com o modelo/usa-3d.json: os personagens pisam no mundo (...c.pe(x, z) na pose), a câmera vem de mundo.plano(...) e a história chama await palco.pronto() antes do window.READY = true (a parte 5 do MANUAL.md).
2. Escreva o usa.json (fichas prontas pelo nome; personagem novo em "fichas"; cor nova de roupa em "derivadas") e o main.js: uma cena do palco por plano aprovado, com o corte no mesmo segundo do plano, a legenda por cima de tudo e palco.conferir = false.
3. Rode \`node audit.mjs\` (monta a cena e confere quadro a quadro) até terminar em "OK". Para olhar: \`node folha.mjs --cada 1 --fiscais --saida fotos/folha.jpg\` e leia a imagem; \`node folha.mjs --tira 4.2 --fps 15 --q 8 --colunas 8 --saida fotos/tira.jpg\` para uma ação.
4. Termine com uma linha de resumo do que fez e do que ficou faltando (se ficou).`;
}

export const promptCorrecaoAuditoria = a => `A auditoria reprovou a cena (${a.total} quadros com problema). Corrija o main.js (ou o usa.json) e rode \`node audit.mjs\` de novo até "OK":\n${a.erros.join('\n')}`;

export const promptCorrecaoRevisao = (r, rodada) => `O revisor (rodada ${rodada}) reprovou o vídeo. Corrija cada ponto no main.js, confira com \`node folha.mjs\` e rode \`node audit.mjs\` até "OK".\n${r.problemas.map(p => `${p.n}. ${p.t ? `[${p.t} s] ` : ''}${p.problema}${p.correcao ? ` → ${p.correcao}` : ''}`).join('\n')}`;

export const promptAjuste = pedido => `Quem pediu o vídeo olhou a folha de teste e pede este ajuste: ${pedido}\nMude o main.js (ou o usa.json), confira com \`node folha.mjs\` e rode \`node audit.mjs\` até "OK".`;

export function promptRevisao(p, { regras, folhas }) {
  return `Você é o REVISOR independente de um vídeo vertical no traço do Flovatar ("${p.titulo}"). Quem fez o vídeo não é você: seu papel é achar defeito. Não confie na auditoria automática: olhe as imagens.
Leia as REGRAS-CURTAS abaixo (cada linha já reprovou um vídeo) e depois cada folha de quadros (use a ferramenta Read nos arquivos):
${folhas.map(f => `- ${f.arquivo}: ${f.oQue}`).join('\n')}

Os planos aprovados:
${listaPlanos(p.planos.planos)}

Confira: a legenda (faixa de y≈1425 a 1535 px) sobre olhos, nariz ou boca de alguém, ou ilegível sobre o fundo; personagem cortado na borda sem estar entrando ou saindo; nada importante nos 150 px da direita nem nos 250 px de baixo; etiqueta ou símbolo cobrindo rosto, coroa ou outra etiqueta; a cena mostra o que a frase diz e quem ela cita está na tela; expressão que combina com a fala; objeto achatado, flutuando sem motivo ou sumindo de uma cena para outra; plano parado por mais de 3 s; quadro zero já com personagem e legenda; Deus, anjos e visões só como luz; sem marca de terceiros e nada anacrônico; nenhum salto de pose ou de objeto entre quadros seguidos (tiras a 15/30 fps).

## REGRAS-CURTAS
${regras}

Responda SÓ com um bloco \`\`\`json:
{"veredito": "aprovado" | "reprovado", "problemas": [{"t": "segundos", "problema": "o que se vê de errado", "correcao": "o que mudar"}], "licao": "a regra geral que este erro ensina (uma frase; vazio se aprovado)"}
Aprovado só se não houver nenhum problema que um espectador notaria.`;
}

/** Os argumentos do `claude -p` de um agente. `--permission-mode dontAsk`: o que não está em --allowedTools é negado sem
 *  perguntar, mesmo numa máquina cujas configurações abrem o Claude Code em bypassPermissions (lá o --allowedTools sozinho
 *  não restringe nada: o construtor rodaria qualquer comando). */
export function argsDoAgente({ ferramentas, proibidas = '', leitura = [], sessao = null, retomar = false }) {
  return ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'dontAsk', '--allowedTools', ferramentas,
    ...(proibidas ? ['--disallowedTools', proibidas] : []), ...leitura.flatMap(d => ['--add-dir', d]), ...(sessao ? (retomar ? ['--resume', sessao] : ['--session-id', sessao]) : [])];
}

export const extrairJSON = t => { const m = String(t).match(/```(?:json)?\s*([\s\S]*?)```/); return JSON.parse(m ? m[1] : t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); };
export const normaliza = norm;
