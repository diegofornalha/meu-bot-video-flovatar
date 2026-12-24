// O andamento da série de vídeos, lido só do disco (ler a série não escreve nada). A pasta da série (opção SERIE_DIR, padrão
// ~/Desktop/vídeos/flovatar) tem o motor (este repositório git, em motor/) e as entregas em entregas/: 1-textos (os roteiros virais),
// 2-audios (as narrações, NNN_slug.mp3 com os tempos ao lado) e 3-videos/<livro>/cap-CC/*.mp4 (o slug
// "mosias-08-as-placas-de-ouro" vai para entregas/3-videos/mosias/cap-08). Série ainda no arranjo de antes (roteiros-virais/ e LDM/ soltos
// na pasta da série, narrações em motor/audio) continua valendo enquanto ela não tiver a pasta entregas/. A narração NNN
// vira o vídeo vNNN (o mesmo número, com três algarismos). Um vídeo está "pronto" quando o motor tem um commit cuja mensagem
// começa com "vNNN:". Está "em andamento" quando alguma história do motor tem um ESTADO-HANDOFF.md que cita o vNNN. O
// ESTADO-FILA.md da série vem junto, como texto.
// A série é feita em RODADAS (um lote de narrações): o andamento mostra só a rodada atual (serie/rodada.json no motor) e as
// fechadas ficam em serie/rodadas/NN.json. Só "rodada nova" escreve (veja novaRodada).
// (O mesmo desenho do serie.mjs da série das Histórias da Bíblia; o que muda é a pasta, o número do vídeo e onde fica o mp4.)
// O PERFIL (perfil.mjs) diz de que série se trata: a dos vídeos curtos (a base: tema → texto → áudio → vídeo → Short) ou a dos
// longos, em que o capítulo é dividido em blocos de versículos, cada bloco vira uma PARTE (com texto, áudio e vídeo, como um
// vídeo curto) e, no fim, as partes do capítulo são juntadas num vídeo só (entregas/4-completos), que é o que vai para o YouTube.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lerPerfil, POR_CAPITULO } from './perfil.mjs';

const casa = p => String(p).replace(/^~(?=$|\/)/, os.homedir());
const ler = (f, max = 20000) => { try { return fs.readFileSync(f, 'utf8').slice(0, max); } catch { return null; } };
const lista = d => { try { return fs.readdirSync(d); } catch { return []; } };

/** A pasta padrão da série neste computador: a do perfil (a dos vídeos curtos é ~/Desktop/vídeos/flovatar). */
export const SERIE_PADRAO = lerPerfil().serie;
/** O vídeo da narração n: "v009". Aceita também "v9" e devolve na forma de três algarismos. */
export const vDe = n => `v${String(Number(String(n).replace(/^v/, ''))).padStart(3, '0')}`;
/** As pastas das entregas dentro da pasta da série, na ordem das etapas (e, ao lado, o lugar de antes). São as que os botões "Abrir a pasta" mostram. */
export const PASTAS = { textos: ['entregas/1-textos', 'roteiros-virais'], audios: ['entregas/2-audios', 'motor/audio'], videos: ['entregas/3-videos', 'LDM'], completos: ['entregas/4-completos', 'entregas/4-completos'] };
/** Onde ficam os textos, os áudios ou os vídeos desta série: em entregas/. O lugar de antes só vale na série que ainda não tem a pasta entregas/. */
export function pastaDe(dir, qual) { const [nova, antiga] = PASTAS[qual]; return path.join(dir, !fs.existsSync(path.join(dir, 'entregas')) && fs.existsSync(path.join(dir, antiga)) ? antiga : nova); }
/**
 * As narrações vistas de um clone do motor (para as ferramentas que rodam dentro dele): as da série, se este clone é o motor
 * dela; senão (clone solto, worktree, teste), audio/ do próprio clone. A mesma regra do ferramentas/pastas.py.
 */
export function audiosDoMotor(repo, env = process.env) {
  const e = env.SERIE_DIR || env.VIDEOS_DIR, serie = casa(e || (path.basename(repo) === 'motor' ? path.dirname(repo) : SERIE_PADRAO));
  const real = p => { try { return fs.realpathSync(p); } catch { return null; } }, daSerie = path.join(serie, PASTAS.audios[0]);
  return fs.existsSync(daSerie) && real(path.join(serie, 'motor')) !== null && real(path.join(serie, 'motor')) === real(repo) ? daSerie : path.join(repo, 'audio');
}
/** A parte de um capítulo, pelo slug: "mosias-01-p2-o-rei-chama" → { capitulo: "mosias-01", livro: "mosias", cap: "01", parte: 2 }; slug que não é de parte: null. */
export function parteDe(slug) {
  const m = /^(.+?)-(\d{2})-p(\d{1,2})(?:-|$)/.exec(String(slug || ''));
  return m ? { capitulo: `${m[1]}-${m[2]}`, livro: m[1], cap: m[2], parte: Number(m[3]) } : null;
}
/**
 * A pasta de entrega de um vídeo, pelo slug da narração: "mosias-08-as-placas" → entregas/3-videos/mosias/cap-08; sem capítulo no
 * slug, entregas/3-videos/<slug>. A parte de um vídeo longo tem a pasta dela dentro do capítulo: "mosias-01-p2-..." → .../mosias/cap-01/parte-2.
 */
export function pastaDoVideo(dir, slug) {
  const p = parteDe(slug), m = /^(.+?)-(\d{2}(?:-\d{2})?)(?:-|$)/.exec(String(slug || '')), raiz = pastaDe(dir, 'videos');
  if (p) return path.join(raiz, p.livro, `cap-${p.cap}`, `parte-${p.parte}`);
  return m ? path.join(raiz, m[1], `cap-${m[2]}`) : path.join(raiz, String(slug || 'sem-nome'));
}
/** A pasta do vídeo completo de um capítulo (as partes juntadas): "mosias-01" → entregas/4-completos/mosias/cap-01. */
export function pastaDoCompleto(dir, capitulo) {
  const m = /^(.+)-(\d{2})$/.exec(String(capitulo || '')); if (!m) throw new Error(`capítulo inválido: ${String(capitulo).slice(0, 40)} (use livro-CC, como mosias-01)`);
  return path.join(pastaDe(dir, 'completos'), m[1], `cap-${m[2]}`);
}

/** Os commits "vN: título" do motor: Map vN → título (o mais recente de cada vN). */
export function prontosDoGit(motor) {
  const r = spawnSync('git', ['-C', motor, 'log', '--format=%s', '-n', '5000'], { encoding: 'utf8', timeout: 8000 });
  const m = new Map(); if (r.status !== 0) return m;
  for (const l of r.stdout.split('\n')) { const x = /^v(\d+):\s*(.*)$/.exec(l); if (x && !m.has(vDe(x[1]))) m.set(vDe(x[1]), x[2]); }
  return m;
}

/** As datas do motor: { inicio (1º commit), datas: Map vN → data do commit "vN:" mais recente }, em ISO. */
export function historicoDoGit(motor) {
  const r = spawnSync('git', ['-C', motor, 'log', '--format=%cI%x09%s', '-n', '5000'], { encoding: 'utf8', timeout: 8000 });
  const datas = new Map(); let inicio = null; if (r.status !== 0) return { inicio, datas };
  for (const l of r.stdout.split('\n')) { const [d, sub = ''] = l.split('\t'); if (!d) continue; inicio = d; const x = /^v(\d+):/.exec(sub); if (x && !datas.has(vDe(x[1]))) datas.set(vDe(x[1]), d); }
  return { inicio, datas };
}

/** O ritmo: prontos nos últimos 7 dias, por dia, e a previsão para o que falta (em dias), a partir de "agora". */
export function ritmo(datas, faltam, agora = new Date()) {
  const semana = [...datas.values()].filter(d => agora - new Date(d) <= 7 * 864e5 && new Date(d) <= agora).length;
  const porDia = Math.round((semana / 7) * 10) / 10;
  return { ultimos7: semana, porDia, diasParaAcabar: porDia > 0 ? Math.ceil(faltam / porDia) : null };
}

/** As histórias com ESTADO-HANDOFF.md: Map vN → { historia, texto }. O vN é o primeiro "vNNN" do arquivo. */
export function andamentos(motor) {
  const m = new Map(), hs = path.join(motor, 'historias');
  for (const h of lista(hs).sort()) {
    const t = ler(path.join(hs, h, 'ESTADO-HANDOFF.md'), 6000); if (!t) continue;
    const v = /\bv(\d{2,4})\b/.exec(t); if (v && !m.has(vDe(v[1]))) m.set(vDe(v[1]), { historia: h, texto: t });
  }
  return m;
}

// ——— o que já foi para o YouTube: serie/postados.json no motor ———
//   { "vN": { "quando": ISO, "estado": "programado"|"publicado"|"removido", "historico": [{ "quando", "estado", "ate" }] } }
// Quem posta (o chat da agenda) marca pelo terminal (veja o fim deste arquivo). Um vídeo removido do canal fica "removido"
// até ser programado de novo; a postagem anterior vai para o histórico. Sem link do vídeo: o repositório é público e o
// programado ainda é privado no canal.
export const ESTADOS_YT = ['programado', 'publicado', 'removido'];
export const HORARIOS = ['12:00', '19:00'];
const arqPostados = motor => path.join(motor, 'serie', 'postados.json');
const valido = x => x && !Number.isNaN(Date.parse(x.quando)) && ESTADOS_YT.includes(x.estado);
/** O que ganha data no YouTube: um vídeo (vNNN) ou o vídeo completo de um capítulo (livro-CC, como mosias-01). */
const CAPITULO_RE = /^[a-z0-9]+(?:-[a-z]+)*-\d{2}$/, comData = v => /^v\d+$/.test(v) || CAPITULO_RE.test(v);
export function lerPostados(motor) {
  try { const j = JSON.parse(fs.readFileSync(arqPostados(motor), 'utf8')); return new Map(Object.entries(j).filter(([v, x]) => comData(v) && valido(x)).map(([v, x]) => [v, { ...x, historico: Array.isArray(x.historico) ? x.historico : [] }])); } catch { return new Map(); }
}
/** "AAAA-MM-DD HH:MM" (hora local desta máquina) ou ISO → ISO; null se não for data. */
export function dataPostagem(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/.exec(String(t ?? '').trim());
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(String(t ?? ''));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
/**
 * Marca um vídeo no postados.json. estado: programado | publicado (com a data) | removido (a data é quando saiu do canal;
 * sem data, agora) | desmarcar (apaga o registro, para engano). Trocar a data ou o estado guarda o anterior no histórico.
 */
export function marcarPostado(motor, v, quando, estado = 'programado', agora = new Date()) {
  if (!comData(v || '')) throw new Error(`vídeo inválido: ${v} (use vNNN; no vídeo longo, o capítulo: livro-CC)`);
  if (/^v\d+$/.test(v)) v = vDe(v);
  const todos = Object.fromEntries(lerPostados(motor));
  if (estado === 'desmarcar') delete todos[v];
  else {
    if (!ESTADOS_YT.includes(estado)) throw new Error(`estado inválido: ${estado} (programado, publicado, removido ou desmarcar)`);
    const iso = quando ? dataPostagem(quando) : estado === 'removido' ? agora.toISOString() : null;
    if (!iso) throw new Error(`data inválida: ${quando} (use "AAAA-MM-DD HH:MM")`);
    const ant = todos[v], historico = ant ? [...ant.historico] : [];
    if (ant && (ant.quando !== iso || ant.estado !== estado)) historico.push({ quando: ant.quando, estado: ant.estado, ate: agora.toISOString() });
    todos[v] = { quando: iso, estado, ...(historico.length ? { historico } : {}) };
  }
  const num = k => (/^v\d+$/.test(k) ? Number(k.slice(1)) : Infinity);
  const ord = Object.fromEntries(Object.entries(todos).sort((a, b) => num(a[0]) - num(b[0]) || a[0].localeCompare(b[0])).map(([k, x]) => [k, x.historico?.length ? x : { quando: x.quando, estado: x.estado }]));
  fs.mkdirSync(path.dirname(arqPostados(motor)), { recursive: true }); fs.writeFileSync(arqPostados(motor), JSON.stringify(ord, null, 1) + '\n');
  return todos[v] ?? null;
}
/** Os próximos n horários livres (12:00 e 19:00, hora local), depois de agora e sem repetir um horário já usado. */
export function horariosLivres(postados, n = 1, agora = new Date()) {
  const usados = new Set([...postados.values()].filter(x => x.estado !== 'removido').map(x => new Date(x.quando).getTime()));
  const fora = []; const d = new Date(agora); d.setHours(0, 0, 0, 0);
  for (let i = 0; fora.length < n && i < 3650; i++) {
    for (const h of HORARIOS) { const [hh, mm] = h.split(':').map(Number), t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, hh, mm); if (t > agora && !usados.has(t.getTime()) && fora.length < n) fora.push(t.toISOString()); }
  }
  return fora;
}

// ——— a etapa de cada vídeo em produção: serie/etapas.json no motor, { "vN": { "etapa", "nota", "em" } } ———
// Quem produz marca com: node video-flovatar/serie.mjs etapa vNNN <etapa> ["nota"]. Sem marcação, a etapa sai dos arquivos.
export const ETAPAS = { planos: 10, construindo: 25, auditoria: 40, render: 55, conferencias: 65, correcao: 70, revisao: 80, aprovado: 95 };
const arqEtapas = motor => path.join(motor, 'serie', 'etapas.json');
/** Só os nomes de ETAPAS ("constructor" e os outros nomes que todo objeto herda não são etapa). */
const ehEtapa = e => typeof e === 'string' && Object.hasOwn(ETAPAS, e);
export function lerEtapas(motor) {
  try { return new Map(Object.entries(JSON.parse(fs.readFileSync(arqEtapas(motor), 'utf8'))).filter(([v, x]) => /^v\d+$/.test(v) && x && ehEtapa(x.etapa))); } catch { return new Map(); }
}
/** Marca a etapa (ou "limpar" para tirar). A nota é curta (rodada, o que falta) e vai para um repositório público. */
export function marcarEtapa(motor, v, etapa, nota = '', agora = new Date()) {
  if (!/^v\d+$/.test(v || '')) throw new Error(`vídeo inválido: ${v} (use vNNN)`);
  v = vDe(v);
  if (etapa !== 'limpar' && !ehEtapa(etapa)) throw new Error(`etapa inválida: ${etapa} (${Object.keys(ETAPAS).join(', ')} ou limpar)`);
  const todos = Object.fromEntries(lerEtapas(motor)), antes = todos[v] ?? null;
  if (etapa === 'limpar') delete todos[v]; else todos[v] = { etapa, nota: limpar(String(nota || '')).slice(0, 160), em: agora.toISOString() };
  const ord = Object.fromEntries(Object.entries(todos).sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1))));
  fs.mkdirSync(path.dirname(arqEtapas(motor)), { recursive: true }); fs.writeFileSync(arqEtapas(motor), JSON.stringify(ord, null, 1) + '\n');
  anotarHistorico(motor, v, etapa === 'limpar' ? 'fim' : etapa, antes, agora);
  if (etapa !== 'limpar') marcarProducao(motor, v, agora);
  return todos[v] ?? null;
}

// ——— o tempo de cada etapa: serie/etapas-historico.jsonl no motor, uma linha por mudança de etapa ———
//   {"v":"v009","etapa":"construindo","em":"2026-12-23T01:02:03.000Z"}   …   {"v":"v009","etapa":"fim","em":"…"}
// O etapas.json só guarda a etapa de agora, e a entrada some quando o vídeo fecha; aqui fica o caminho inteiro. marcarEtapa
// acrescenta a linha no fim do arquivo (nunca o reescreve: duas conversas marcando ao mesmo tempo não perdem a linha uma da
// outra). Marcar de novo a mesma etapa não entra (o tempo dela segue contando da primeira marcação) e "limpar" fecha a
// passagem com "fim". A rodada nova fecha as passagens abertas e NÃO esvazia o arquivo: é dele que sai a medida de cada
// rodada, para comparar com a seguinte. Só o nome do vídeo, a etapa e a hora (a nota não entra): o repositório é público.
const arqHistorico = motor => path.join(motor, 'serie', 'etapas-historico.jsonl');
/** O histórico das etapas: Map vN → [{ etapa, em }], na ordem em que foram marcadas (linha estragada fica de fora). */
export function lerHistorico(motor) {
  const m = new Map(); let txt; try { txt = fs.readFileSync(arqHistorico(motor), 'utf8'); } catch { return m; }
  for (const l of txt.split('\n')) {
    let x; try { x = JSON.parse(l); } catch { continue; }
    if (!x || typeof x.v !== 'string' || !/^v\d+$/.test(x.v) || !(x.etapa === 'fim' || ehEtapa(x.etapa)) || typeof x.em !== 'string' || Number.isNaN(Date.parse(x.em))) continue;
    const v = vDe(x.v); if (!m.has(v)) m.set(v, []); m.get(v).push({ etapa: x.etapa, em: new Date(x.em).toISOString() });
  }
  return m;
}
/**
 * Acrescenta ao histórico a mudança de etapa de um vídeo ("fim" fecha a passagem). `antes` é a marcação que estava no
 * etapas.json. Nunca derruba quem marca: se o arquivo não puder ser escrito, avisa e a etapa fica marcada do mesmo jeito.
 */
function anotarHistorico(motor, v, etapa, antes, agora) {
  try { escreverHistorico(motor, v, etapa, antes, agora); return true; }
  catch (e) { console.error(`aviso: a etapa de ${v} ficou marcada, mas a hora dela não entrou no histórico (o tempo por etapa fica sem este trecho): ${e.message}`); return false; }
}
function escreverHistorico(motor, v, etapa, antes, agora) {
  const h = lerHistorico(motor).get(v) || [], ultima = h[h.length - 1] ?? null, emAntes = antes ? Date.parse(antes.em) : NaN, linhas = [];
  let aberta = ultima && ultima.etapa !== 'fim' ? ultima.etapa : null;
  const poe = (e, em) => { linhas.push(JSON.stringify({ v, etapa: e, em }) + '\n'); aberta = e === 'fim' ? null : e; };
  // passagem aberta de um vídeo que já não tinha marcação (o etapas.json foi esvaziado por fora): fecha onde parou, sem
  // contar o tempo em que ninguém estava nele
  if (aberta && !antes) poe('fim', ultima.em);
  // a marcação do etapas.json que não está no histórico (feita antes de ele existir, ou por um motor antigo) entra com a hora dela
  if (antes && antes.etapa !== aberta && emAntes <= agora.getTime() && (!ultima || emAntes >= Date.parse(ultima.em))) poe(antes.etapa, new Date(emAntes).toISOString());
  if (etapa === 'fim' ? aberta !== null : aberta !== etapa) poe(etapa, agora.toISOString());
  if (linhas.length) { fs.mkdirSync(path.dirname(arqHistorico(motor)), { recursive: true }); fs.appendFileSync(arqHistorico(motor), linhas.join('')); }
}
/**
 * As passagens de um vídeo pela produção, a partir das linhas dele no histórico: cada uma vai da primeira etapa marcada ao
 * "fim" (ou segue aberta, e a etapa de agora conta até `agora`). Devolve [{ inicio, fim, aberta, aprovado, ms, revisoes,
 * etapas: { <etapa>: { ms, vezes } }, trechos: [{ etapa, de, ate, ms }] }]. `revisoes` é quantas vezes o vídeo foi para a
 * revisão; `aprovado`, se chegou à etapa "aprovado" (passagem fechada sem ela foi interrompida).
 */
export function passagens(linhas, agora = new Date()) {
  const fora = []; let p = null;
  const fecha = ate => { const u = p.trechos[p.trechos.length - 1]; if (u) u.ate = ate; };
  for (const l of linhas || []) {
    if (l.etapa === 'fim') { if (p) { fecha(l.em); p.fim = l.em; fora.push(p); p = null; } continue; }
    if (!p) p = { inicio: l.em, fim: null, trechos: [] };
    if (p.trechos[p.trechos.length - 1]?.etapa === l.etapa) continue;   // a mesma etapa de novo: segue contando da primeira
    fecha(l.em); p.trechos.push({ etapa: l.etapa, de: l.em, ate: null });
  }
  if (p) fora.push(p);
  return fora.map(p => {
    const etapas = {};
    for (const x of p.trechos) {
      x.ms = Math.max(0, (x.ate === null ? agora.getTime() : Date.parse(x.ate)) - Date.parse(x.de));
      const e = etapas[x.etapa] ||= { ms: 0, vezes: 0 }; e.ms += x.ms; e.vezes++;
    }
    return { inicio: p.inicio, fim: p.fim, aberta: p.fim === null, aprovado: Object.hasOwn(etapas, 'aprovado'), ms: p.trechos.reduce((s, x) => s + x.ms, 0), revisoes: etapas.revisao?.vezes ?? 0, etapas, trechos: p.trechos };
  });
}
const medianaDe = xs => { const o = [...xs].sort((a, b) => a - b), n = o.length; return n === 0 ? null : n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };
/**
 * A medida do tempo por etapa. De cada vídeo entra a última passagem FECHADA e APROVADA (as abertas e as interrompidas ficam
 * de fora); `desde` e `ate` (ISO ou ms) restringem ao período em que a passagem fechou. Devolve
 * { videos, ms: { mediana, media, soma }, revisoes (média de idas à revisão por vídeo), porMinuto, etapas, lista }:
 *   etapas[<etapa>] = { mediana (entre os vídeos que passaram por ela), soma, parte (% do tempo de todos), videos (quantos passaram) }
 *   porMinuto = minutos de produção por minuto de narração (mediana), com `duracoes` = Map vN → segundos; sem ela, null
 *   lista = [{ v, inicio, fim, ms, revisoes, etapas: { <etapa>: ms } }], na ordem em que fecharam
 */
export function resumoTempos(historico, { desde = null, ate = null, duracoes = new Map(), agora = new Date() } = {}) {
  const emMs = x => x === null || x === undefined ? null : typeof x === 'number' ? x : Date.parse(x), de = emMs(desde), a = emMs(ate), feitos = [];
  for (const [v, linhas] of historico) {
    const ps = passagens(linhas, agora).filter(p => !p.aberta && p.aprovado && (de === null || Date.parse(p.fim) >= de) && (a === null || Date.parse(p.fim) <= a));
    if (ps.length) { const p = ps[ps.length - 1]; feitos.push({ v, inicio: p.inicio, fim: p.fim, ms: p.ms, revisoes: p.revisoes, etapas: Object.fromEntries(Object.entries(p.etapas).map(([e, x]) => [e, x.ms])) }); }
  }
  feitos.sort((x, y) => x.fim.localeCompare(y.fim) || x.v.localeCompare(y.v));
  const soma = feitos.reduce((s, x) => s + x.ms, 0), etapas = {};
  for (const e of Object.keys(ETAPAS)) {
    const com = feitos.filter(x => Object.hasOwn(x.etapas, e)).map(x => x.etapas[e]); if (!com.length) continue;
    const s = com.reduce((p, q) => p + q, 0);
    etapas[e] = { mediana: medianaDe(com), soma: s, parte: soma ? Math.round((s / soma) * 1000) / 10 : 0, videos: com.length };
  }
  const porMin = feitos.map(x => duracoes.get(x.v) > 0 ? x.ms / (duracoes.get(x.v) * 1000) : null).filter(x => x !== null);
  return { videos: feitos.length, ms: { mediana: medianaDe(feitos.map(x => x.ms)), media: feitos.length ? soma / feitos.length : null, soma },
    revisoes: feitos.length ? feitos.reduce((s, x) => s + x.revisoes, 0) / feitos.length : null, porMinuto: medianaDe(porMin), etapas, lista: feitos };
}
/** Os segundos de cada narração, pelos tempos que ficam ao lado do mp3: Map vN → segundos (o fim do último trecho; sem ele, o da última palavra). `so` (Set) lê só esses vídeos. */
export function duracoesDasNarracoes(audios, so = null) {
  const m = new Map();
  for (const f of lista(audios).sort()) {   // "_timestamps" vem antes de "_trechos": fica valendo o trecho, que inclui a pausa do fim
    const x = /^(\d{1,4})_.+_(?:trechos|timestamps)\.json$/.exec(f); if (!x) continue;
    const v = vDe(x[1]); if (so && !so.has(v)) continue;
    try { const j = JSON.parse(fs.readFileSync(path.join(audios, f), 'utf8')), a = Array.isArray(j) ? j : j?.timestamps, fim = Array.isArray(a) && a.length ? Number(a[a.length - 1]?.end) : NaN; if (fim > 0) m.set(v, fim); } catch {}
  }
  return m;
}
/** Uma duração para ler: "45 s", "12 min", "1 h 05 min", "2 d 03 h". */
export function duracaoTxt(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return 'sem dado';
  const s = Math.round(Math.max(0, ms) / 1000); if (s < 60) return `${s} s`;
  const m = Math.round(s / 60); if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  const h = Math.round(m / 60); return `${Math.floor(h / 24)} d ${String(h % 24).padStart(2, '0')} h`;
}
/** Sem marcação: a etapa pelos arquivos (o texto da passagem, o main.js e o mp4). */
export function etapaDosArquivos({ handoff = '', temMain = false, mainMs = 0, mp4Ms = 0 }) {
  if (/\bAPROVADO\b/.test(handoff) && !/REPROVADO/.test(handoff)) return 'aprovado';
  if (/REPROVADO/i.test(handoff)) return 'correcao';
  if (mp4Ms && mainMs && mp4Ms >= mainMs) return 'render';
  if (temMain) return 'construindo';
  return 'planos';
}

// ——— as rodadas da série: serie/rodada.json (a atual) e serie/rodadas/NN.json (o retrato de cada rodada fechada) ———
//   rodada.json: { "numero": 2, "inicio": ISO, "deAudio": 9, "producaoDesde": ISO }   (sem o arquivo: rodada 1, desde o áudio 0)
// "inicio" é quando a rodada foi aberta; "producaoDesde", quando o primeiro vídeo dela entrou em produção (só então o tempo conta).
// Fechar a rodada guarda o retrato dela e o andamento volta ao zero. A numeração NÃO volta: a rodada nova começa no áudio
// seguinte ao último, porque "vN" é único para sempre (commits "vN:", pastas de história, registro do YouTube, maestro).
const arqRodada = motor => path.join(motor, 'serie', 'rodada.json');
const pastaRodadas = motor => path.join(motor, 'serie', 'rodadas');
const dois = n => String(n).padStart(2, '0');
export function lerRodada(motor) {
  try {
    const j = JSON.parse(fs.readFileSync(arqRodada(motor), 'utf8'));
    const data = x => Number.isNaN(Date.parse(x)) ? null : new Date(x).toISOString();
    if (Number.isInteger(j.numero) && j.numero >= 1 && Number.isInteger(j.deAudio) && j.deAudio >= 0) return { numero: j.numero, inicio: data(j.inicio), deAudio: j.deAudio, producaoDesde: data(j.producaoDesde) };
  } catch {}
  return { numero: 1, inicio: null, deAudio: 0, producaoDesde: null };
}
/**
 * O primeiro vídeo da rodada entrou em produção: grava a hora em serie/rodada.json, uma vez só (é dela que o painel conta
 * o tempo da rodada). Sem o arquivo é a rodada 1, que conta do 1º commit ou do 1º mp4; vídeo de rodada anterior não conta.
 */
function marcarProducao(motor, v, agora) {
  let j; try { j = JSON.parse(fs.readFileSync(arqRodada(motor), 'utf8')); } catch { return; }
  if (!Number.isInteger(j.deAudio) || Number(String(v).slice(1)) < j.deAudio || !Number.isNaN(Date.parse(j.producaoDesde))) return;
  fs.writeFileSync(arqRodada(motor), JSON.stringify({ ...j, producaoDesde: agora.toISOString() }, null, 1) + '\n');
}
/** Os retratos das rodadas fechadas, da mais antiga para a mais nova (arquivo estragado fica de fora). */
export function lerRodadasFechadas(motor) {
  const fora = [];
  for (const f of lista(pastaRodadas(motor)).filter(f => /^\d+\.json$/.test(f))) {
    try { const j = JSON.parse(fs.readFileSync(path.join(pastaRodadas(motor), f), 'utf8')); if (Number.isInteger(j.numero) && Array.isArray(j.itens)) fora.push(j); } catch {}
  }
  return fora.sort((a, b) => a.numero - b.numero);
}
/** O estado de um vídeo no YouTube agora: o programado cuja hora já passou conta como publicado. */
const noYoutube = (p, agora) => p ? { quando: p.quando, estado: p.estado === 'programado' && new Date(p.quando) <= agora ? 'publicado' : p.estado, vezes: p.historico.filter(h => h.estado !== 'removido').length + 1, historico: p.historico } : null;
/** Uma rodada fechada para o painel: o retrato guardado, com o YouTube de agora (a agenda dela continua saindo). */
function rodadaFechada(j, postados, agora) {
  const itens = j.itens.filter(i => i && /^v\d+$/.test(i.video)).map(i => { const y = noYoutube(postados.get(i.video), agora); return { audio: i.audio, video: i.video, slug: String(i.slug ?? ''), titulo: i.titulo ?? null, estado: i.estado, youtube: y ? { quando: y.quando, estado: y.estado } : null }; });
  const no = e => itens.filter(i => i.youtube?.estado === e), prog = no('programado').sort((a, b) => a.youtube.quando.localeCompare(b.youtube.quando)), vivos = itens.filter(i => i.youtube && i.youtube.estado !== 'removido');
  return { numero: j.numero, inicio: j.inicio ?? null, fim: j.fim ?? null, total: itens.length, feitos: itens.filter(i => i.estado === 'pronto' || i.estado === 'com-video').length, itens,
    youtube: { publicados: no('publicado').length, programados: prog.length, removidos: no('removido').map(i => i.video), proximo: prog.length ? { video: prog[0].video, quando: prog[0].youtube.quando } : null, ate: vivos.length ? vivos.map(i => i.youtube.quando).sort().pop() : null } };
}

/**
 * Lê a série (a rodada atual). Devolve { ok, dir, itens, resumo, fila, rodada, anteriores } — ou { ok: false, dir, erro } se a pasta não existe.
 * O tempo por etapa vem em `resumo.tempos` (a medida dos que fecharam desde que a rodada abriu: resumoTempos) e, em cada vídeo em
 * produção com etapa marcada, em `producao.tempos` ({ inicio, revisoes, trechos: [{ etapa, de, ate }] }; o trecho de agora tem `ate` null).
 * @param {string} dir a pasta da série
 * @param {{ prontos?: Map, andam?: Map }} [deps] para os testes
 */
export function lerSerie(dir, deps = {}) {
  const perfil = deps.perfil || lerPerfil(), D = casa(dir || perfil.serie), motor = path.join(D, 'motor'), audios = pastaDe(D, 'audios');
  // série com entregas/ e ainda sem a pasta dos áudios: é uma série sem narrações, não uma máquina sem a série
  if (!fs.existsSync(audios) && !fs.existsSync(path.join(D, 'entregas'))) return { ok: false, dir: D, erro: `não achei ${audios} neste computador` };
  const etapas = deps.etapas || lerEtapas(motor);
  const postados = deps.postados || lerPostados(motor), agoraYt = deps.agora || new Date();
  const prontos = deps.prontos || prontosDoGit(motor), andam = deps.andam || andamentos(motor), hist = deps.historico || historicoDoGit(motor);
  const rodada = deps.rodada || lerRodada(motor), caminhos = deps.historicoEtapas || lerHistorico(motor);
  const itens = []; let maisVelho = null, maiorAudio = rodada.deAudio - 1;
  for (const f of lista(audios).sort()) {
    const x = /^(\d{1,4})_(.+)\.mp3$/.exec(f); if (!x) continue;
    const n = Number(x[1]), v = vDe(n), pasta = pastaDoVideo(D, x[2]);
    maiorAudio = Math.max(maiorAudio, n); if (n < rodada.deAudio) continue;   // de uma rodada anterior
    const mp4s = lista(pasta).filter(a => a.endsWith('.mp4')), mp4 = mp4s.length > 0;
    for (const a of mp4s) { try { const t = fs.statSync(path.join(pasta, a)).mtimeMs; if (maisVelho === null || t < maisVelho) maisVelho = t; } catch {} }
    const a = andam.get(v), titulo = prontos.get(v);
    // Postado é feito: depois de ir para o YouTube a pasta do mp4 pode ser movida ou apagada sem o vídeo voltar para a fila.
    const p = postados.get(v);
    const estado = titulo !== undefined ? 'pronto' : a ? 'andamento' : mp4 || p ? 'com-video' : 'fila';
    const youtube = noYoutube(p, agoraYt);
    let producao = null;
    if (titulo === undefined && (a || etapas.has(v))) {
      const e = etapas.get(v), mt = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
      const mainMs = a ? mt(path.join(motor, 'historias', a.historia, 'main.js')) : 0, mp4Ms = Math.max(0, ...mp4s.map(f => mt(path.join(pasta, f))));
      const etapa = e ? e.etapa : etapaDosArquivos({ handoff: a?.texto || '', temMain: mainMs > 0, mainMs, mp4Ms });
      // o caminho até aqui (só de quem tem etapa marcada: é a marcação que escreve o histórico); a página soma os trechos por etapa
      const ab = e ? passagens(caminhos.get(v), agoraYt).pop() : null;
      producao = { etapa, porcento: ETAPAS[etapa], nota: e?.nota || '', em: e?.em || new Date(Math.max(mainMs, mp4Ms) || Date.now()).toISOString(), marcada: !!e,
        tempos: ab?.aberta ? { inicio: ab.inicio, revisoes: ab.revisoes, trechos: ab.trechos.map(x => ({ etapa: x.etapa, de: x.de, ate: x.ate })) } : null };
    }
    itens.push({ audio: n, video: v, slug: x[2], mp4, estado: producao && estado !== 'andamento' ? 'andamento' : estado, producao, titulo: titulo ?? null, historia: a?.historia ?? null, handoff: a ? a.texto.slice(0, 1500) : null, youtube });
  }
  // o maior pronto e os buracos abaixo dele (sem commit, sem mp4 e não postado, ou em andamento); "com-video" são os feitos antes do registro por commit
  const ps = itens.filter(i => i.estado === 'pronto'), topo = ps.length ? itens.indexOf(ps[ps.length - 1]) : -1;
  const buracos = itens.slice(itens.indexOf(ps[0] ?? itens[0]), topo + 1).filter(i => i.estado === 'andamento' || i.estado === 'fila').map(i => i.video);
  const conta = e => itens.filter(i => i.estado === e).length;
  const resumo = { total: itens.length, prontos: conta('pronto'), andamento: conta('andamento'), comVideo: conta('com-video'), fila: conta('fila'),
    ultimoPronto: ps.length ? ps[ps.length - 1].video : null, buracos };
  // feitos = prontos + feitos antes do registro; o início é o mais antigo entre o 1º commit do motor e o 1º mp4 da série
  resumo.feitos = resumo.prontos + resumo.comVideo; resumo.porcento = resumo.total ? Math.round((resumo.feitos / resumo.total) * 1000) / 10 : 0;
  const ini = [hist.inicio ? Date.parse(hist.inicio) : null, maisVelho].filter(x => x !== null && !Number.isNaN(x));
  resumo.inicio = ini.length ? new Date(Math.min(...ini)).toISOString() : null;
  // Da 2ª rodada em diante o tempo conta de quando o primeiro vídeo entrou em produção (a primeira etapa marcada, gravada em
  // rodada.json). Sem ela, o sinal mais antigo dos vídeos da rodada: etapa, commit "vNNN:" ou mp4. Nenhum: null, e o contador fica parado.
  if (rodada.inicio) {
    const sinais = [...itens.map(i => i.producao?.marcada ? i.producao.em : null), ...itens.map(i => hist.datas.get(i.video) ?? null)].map(x => x ? Date.parse(x) : NaN).concat(maisVelho ?? NaN).filter(x => !Number.isNaN(x));
    resumo.inicio = rodada.producaoDesde || (sinais.length ? new Date(Math.min(...sinais)).toISOString() : null);
  }
  // o YouTube: quantos já saíram, quantos esperam a data, o próximo a sair e o último dia já marcado
  // (os removidos esperam data nova: entram antes dos vídeos novos, nos próximos horários livres)
  const yt = itens.filter(i => i.youtube), no = e => yt.filter(i => i.youtube.estado === e), prog = no('programado').sort((a, b) => a.youtube.quando.localeCompare(b.youtube.quando));
  const rem = no('removido').map(i => i.video), vivos = yt.filter(i => i.youtube.estado !== 'removido');
  // o que ainda falta ir para o YouTube: os sem registro e os removidos; "aProgramar" são os já feitos (dá para programar hoje),
  // o resto de "faltam" ainda está em produção ou na fila
  const semData = itens.filter(i => !i.youtube || i.youtube.estado === 'removido'), aProgramar = semData.filter(i => i.estado === 'pronto' || i.estado === 'com-video').map(i => i.video);
  resumo.youtube = { total: no('publicado').length + prog.length, publicados: no('publicado').length, programados: prog.length, removidos: rem, proximo: prog.length ? { video: prog[0].video, quando: prog[0].youtube.quando } : null,
    ate: vivos.length ? vivos.map(i => i.youtube.quando).sort().pop() : null, livres: horariosLivres(postados, Math.max(2, rem.length), agoraYt), faltam: semData.length, aProgramar };
  const daRodada = new Set(itens.map(i => i.video));   // o ritmo é o desta rodada: os prontos das anteriores não entram
  resumo.ritmo = ritmo(new Map([...hist.datas].filter(([v]) => daRodada.has(v))), resumo.andamento + resumo.fila, deps.agora || new Date());
  // o tempo por etapa dos vídeos que fecharam desde que a rodada abriu (na rodada 1, de todos os registrados): veja resumoTempos
  const comFim = new Set([...caminhos].filter(([, ls]) => ls.some(l => l.etapa === 'fim')).map(([v]) => v));
  resumo.tempos = resumoTempos(caminhos, { desde: rodada.inicio, agora: agoraYt, duracoes: deps.duracoes || duracoesDasNarracoes(audios, comFim) });
  // o que falta para a rodada poder fechar (vazio = completa: tudo feito e com data no YouTube)
  const pendencias = resumo.total === 0 ? ['ainda não tem narrações'] : [resumo.andamento ? `${resumo.andamento} em andamento` : '', resumo.fila ? `${resumo.fila} na fila` : '', resumo.youtube.faltam ? `${resumo.youtube.faltam} sem data no YouTube` : ''].filter(Boolean);
  const conteudo = lerConteudo(D, motor, rodada, itens, { perfil, postados, agora: agoraYt });
  // série de vídeos longos: quem ganha data no YouTube é o vídeo completo do capítulo, não cada parte; e a rodada só fecha com tudo juntado
  if (perfil.youtube === 'capitulo') {
    const caps = conteudo.capitulos || [], e = k => caps.filter(c => c.etapas.publicar === k), prog = e('programado').sort((a, b) => a.youtube.quando.localeCompare(b.youtube.quando));
    const comData = [...e('publicado'), ...prog], semJuntar = caps.filter(c => !['pronto', 'aprovar'].includes(c.etapas.juntar)).length, semAprovar = caps.filter(c => c.etapas.juntar === 'aprovar').length, semDividir = caps.filter(c => c.etapas.versiculos !== 'definido').length;
    resumo.youtube = { por: 'capitulo', de: caps.length, feitos: caps.filter(c => c.etapas.juntar === 'pronto').length, total: comData.length, publicados: e('publicado').length, programados: prog.length, removidos: [],
      proximo: prog.length ? { video: prog[0].id, quando: prog[0].youtube.quando } : null, ate: comData.length ? comData.map(c => c.youtube.quando).sort().pop() : null, livres: [],
      faltam: caps.length - comData.length, aProgramar: e('agendar').map(c => c.id) };
    pendencias.splice(0, pendencias.length, ...(resumo.total === 0 && !caps.length ? ['ainda não tem narrações'] : [semDividir ? `${semDividir} ${semDividir === 1 ? 'capítulo' : 'capítulos'} sem a divisão aprovada` : '', resumo.andamento ? `${resumo.andamento} em andamento` : '', resumo.fila ? `${resumo.fila} na fila` : '',
      semJuntar ? `${semJuntar} sem juntar` : '', semAprovar ? `${semAprovar} ${semAprovar === 1 ? 'vídeo completo' : 'vídeos completos'} para você assistir e aprovar` : '', resumo.youtube.faltam ? `${resumo.youtube.faltam} sem data no YouTube` : ''].filter(Boolean)));
  }
  return { ok: true, dir: D, tipo: perfil.id, itens, resumo, conteudo, fila: ler(path.join(D, 'ESTADO-FILA.md')),
    rodada: { numero: rodada.numero, inicio: rodada.inicio || resumo.inicio, deAudio: rodada.deAudio, proximoAudio: maiorAudio + 1, pendencias },
    anteriores: (deps.fechadas || lerRodadasFechadas(motor)).map(j => rodadaFechada(j, postados, agoraYt)) };
}

// ——— a produção de conteúdo: tema → texto viral → áudio → vídeo ———
// Cada história da rodada passa por quatro etapas, cada uma com o seu motor, UMA POR VEZ: a pessoa escolhe o tema; o motor dos
// roteiros virais escreve o título e o texto (o rascunho fica em <série>/roteiros-virais, a pasta de trabalho dele) e o Gerar põe o
// texto em <série>/entregas/1-textos, que só tem os textos gerados; a skill pictory-mp3 narra esse texto (o mp3 vai para
// entregas/2-audios); a pessoa OUVE e só então aprova (o texto e o áudio juntos, na página dos Roteiros virais); o Flovatar anima
// o áudio aprovado (entregas/3-videos). O painel conta o que está nas pastas: sem arquivo, não conta.
// Aqui só se lê em que ponto cada história está. O que se grava: a aprovação do áudio (marcarAudio pela linha de comando, aprovarAudio pelo botão Aprovado da página), a do vídeo completo (marcarCompleto, aprovarCompleto) e o Gerar (gerarTexto).
const textoLimpo = t => String(t ?? '').replace(/^\uFEFF/, '').replace(/\s+/g, ' ').trim();
const md5 = x => crypto.createHash('md5').update(x).digest('hex');
const lerJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) || {}; } catch { return {}; } };
const arqAudios = motor => path.join(motor, 'serie', 'audios-aprovados.json');
/** O mp3 da narração n. `motor` é <série>/motor (as narrações ficam na série) ou um clone solto (audio/ dele). */
const audiosDe = motor => (path.basename(motor) === 'motor' ? pastaDe(path.dirname(motor), 'audios') : audiosDoMotor(motor));
const audioDe = (motor, n) => { const d = audiosDe(motor), f = lista(d).find(a => new RegExp(`^0*${n}_.+\\.mp3$`).test(a)); return f ? path.join(d, f) : null; };
/** Marca (ou desmarca) a aprovação da pessoa para a narração de um vídeo. Vale para aquele mp3: narração refeita volta a pedir aprovação. */
export function marcarAudio(motor, v, sim = true, agora = new Date()) {
  const n = Number(String(v).replace(/^v/, '')); if (!Number.isInteger(n) || n < 1) throw new Error('diga o vídeo, por exemplo v009');
  const o = lerJson(arqAudios(motor)), mp3 = audioDe(motor, n);
  if (sim) { if (!mp3) throw new Error(`não achei a narração do ${vDe(n)} em ${audiosDe(motor)}`); o[vDe(n)] = { em: agora.toISOString(), md5: md5(fs.readFileSync(mp3)) }; } else delete o[vDe(n)];
  fs.mkdirSync(path.dirname(arqAudios(motor)), { recursive: true }); fs.writeFileSync(`${arqAudios(motor)}.tmp`, JSON.stringify(o, null, 1) + '\n'); fs.renameSync(`${arqAudios(motor)}.tmp`, arqAudios(motor));
  return { video: vDe(n), aprovado: sim };
}
/** O "Aprovado" da página: a pessoa ouviu a narração e aprovou. `dir` é a pasta da série (o motor dela é <série>/motor). */
export function aprovarAudio(dir, v) {
  const D = casa(dir || lerPerfil().serie), n = Number(String(v).replace(/^v/, ''));
  if (!fs.existsSync(path.join(D, 'entregas')) && !fs.existsSync(pastaDe(D, 'audios'))) throw new Error('esta máquina só vê a cópia do andamento: o áudio se aprova no computador da série (serie.mjs audio vN aprovado)');
  return marcarAudio(path.join(D, 'motor'), Number.isInteger(n) ? vDe(n) : v, true);
}
/** O mp3 que o "Ouvir" da página toca: a narração do vídeo, neste computador. `dir` é a pasta da série. */
export function audioParaOuvir(dir, v) {
  const D = casa(dir || lerPerfil().serie), n = Number(String(v ?? '').replace(/^v/, ''));
  if (!Number.isInteger(n) || n < 1) throw new Error('diga o vídeo, por exemplo v009');
  const mp3 = audioDe(path.join(D, 'motor'), n);
  if (!mp3) throw Object.assign(new Error(`a narração do ${vDe(n)} não está neste computador: ela se ouve no computador da série`), { status: 404 });
  return mp3;
}
// O vídeo completo de um capítulo (as partes juntadas) também espera a pessoa: ela assiste e aprova, e só então ele ganha data
// no YouTube. A marca vale para aquele arquivo (tamanho e data): juntar de novo volta a pedir a aprovação.
const arqCompletos = motor => path.join(motor, 'serie', 'completos-aprovados.json');
const completoDe = (dir, id) => { const d = pastaDoCompleto(dir, id); return lista(d).filter(a => a.endsWith('.mp4')).map(a => { const f = path.join(d, a); try { const s = fs.statSync(f); return { f, quando: s.mtimeMs, marca: `${s.size}-${Math.round(s.mtimeMs)}` }; } catch { return null; } }).filter(Boolean).sort((a, b) => b.quando - a.quando)[0] || null; };
/** Marca (ou desmarca) a aprovação da pessoa para o vídeo completo de um capítulo. `dir` é a pasta da série. */
export function marcarCompleto(motor, dir, id, sim = true, agora = new Date()) {
  if (!CAPITULO_RE.test(String(id || ''))) throw new Error('diga o capítulo: livro-CC, como mosias-01');
  const D = casa(dir || lerPerfil().serie), o = lerJson(arqCompletos(motor)), c = completoDe(D, id);
  if (sim) { if (!c) throw new Error(`não achei o vídeo completo de ${id} em ${path.relative(D, pastaDoCompleto(D, id))}: junte as partes antes`); o[id] = { em: agora.toISOString(), marca: c.marca }; } else delete o[id];
  fs.mkdirSync(path.dirname(arqCompletos(motor)), { recursive: true }); fs.writeFileSync(`${arqCompletos(motor)}.tmp`, JSON.stringify(o, null, 1) + '\n'); fs.renameSync(`${arqCompletos(motor)}.tmp`, arqCompletos(motor));
  return { capitulo: id, aprovado: sim };
}
/** O "Aprovado" do vídeo completo na página: a pessoa assistiu. `dir` é a pasta da série (o motor dela é <série>/motor). */
export function aprovarCompleto(dir, id) {
  const D = casa(dir || lerPerfil().serie);
  if (!fs.existsSync(path.join(D, 'entregas'))) throw new Error('esta máquina só vê a cópia do andamento: o vídeo completo se aprova no computador da série (serie.mjs completo <capítulo> aprovado)');
  return marcarCompleto(path.join(D, 'motor'), D, id, true);
}
/** A finalização de um capítulo, para a página: a abertura (a vinheta da série), a duração de cada narração e o vídeo completo, se já foi juntado. Sem caminhos da máquina. */
const duracaoFalada = mp3 => { const j = lerJson(mp3.replace(/\.mp3$/, '_timestamps.json')), ws = Array.isArray(j) ? j : j.timestamps, fim = Array.isArray(ws) && ws.length ? Number(ws[ws.length - 1]?.end) : NaN; return Number.isFinite(fim) && fim > 0 ? Math.round(fim * 10) / 10 : null; };
function finalDe(dir, motor, id, bs, perfil, juntar, aprovado) {
  const rel = perfil.vinhetas?.abertura, arq = rel ? path.join(dir, rel) : null;
  const abertura = !rel ? null : fs.existsSync(arq) ? { segundos: Number(lerJson(arq.replace(/\.mp4$/, '.json')).duracao) || null } : { falta: true };
  const segundos = Object.fromEntries(bs.map(b => { const mp3 = audioDe(motor, b.audio); return [vDe(b.audio), mp3 ? duracaoFalada(mp3) : null]; }).filter(([, s]) => s !== null));
  let completo = null;
  if (['aprovar', 'pronto', 'antigo'].includes(juntar)) {
    const pasta = pastaDoCompleto(dir, id), r = lerJson(path.join(pasta, `${id}.json`)), t = ler(path.join(pasta, `${id}-tempos.txt`), 6000) || '';
    completo = { segundos: Number(r.duracao) > 0 ? Math.round(Number(r.duracao) * 10) / 10 : null, feito: typeof r.feito === 'string' && !Number.isNaN(Date.parse(r.feito)) ? r.feito : null,
      tempos: t.split('\n').map(l => limpar(l).trim().slice(0, 160)).filter(l => /^\d+:\d{2}/.test(l)).slice(0, 60), ...(aprovado ? { aprovado } : {}) };
  }
  return { abertura, segundos, completo };
}
/** A pasta de trabalho do motor dos roteiros virais dentro da série: os rascunhos (<coleção>/NNN_….txt), as notas, os pareceres e a aprovação. */
const PASTA_DE_TRABALHO = 'roteiros-virais';
const colecoesDe = d => lista(d).filter(p => !p.startsWith('.') && !['notas', 'piloto', 'revisoes'].includes(p)).map(p => path.join(d, p));
/**
 * Gera o texto de um vídeo: o rascunho do motor dos roteiros virais (aprovado pelo revisor de fidelidade) vai para entregas/1-textos,
 * que só tem os textos gerados. Um por vez; o que já está lá não é trocado. É o mesmo Gerar da página dos Roteiros virais.
 */
export function gerarTexto(dir, v) {
  const D = casa(dir || lerPerfil().serie), n = Number(String(v).replace(/^v/, '')); if (!Number.isInteger(n) || n < 1) throw new Error('diga o vídeo, por exemplo v009');
  const nnn = String(n).padStart(3, '0'), textos = path.join(D, PASTAS.textos[0]), trabalho = path.join(D, PASTA_DE_TRABALHO), eDele = f => new RegExp(`^${nnn}_.+\\.txt$`).test(f);
  if (!fs.existsSync(trabalho)) throw new Error(`não achei a pasta de trabalho dos roteiros (${PASTA_DE_TRABALHO}) na série`);
  if ([textos, ...colecoesDe(textos)].some(d => lista(d).some(eDele))) throw new Error(`o texto do ${vDe(n)} já está em ${PASTAS.textos[0]}`);
  const rascunho = colecoesDe(trabalho).flatMap(d => lista(d).filter(eDele).map(f => path.join(d, f)))[0];
  if (!rascunho) throw new Error(`o roteiro do ${vDe(n)} ainda não foi escrito: peça ao motor dos Roteiros virais (roteirista e revisor) e gere depois`);
  if (!/^\s*VEREDITO:\s*APROVADO\b/im.test(ler(path.join(trabalho, 'revisoes', `${nnn}.md`)) || '')) throw new Error(`o roteiro do ${vDe(n)} ainda não tem o parecer APROVADO do revisor de fidelidade (roteiros-virais/revisoes/${nnn}.md)`);
  const destino = path.join(textos, path.basename(rascunho)), st = fs.statSync(rascunho);
  fs.mkdirSync(textos, { recursive: true }); fs.copyFileSync(rascunho, destino); fs.utimesSync(destino, st.atime, st.mtime);   // a data do rascunho: o parecer do revisor continua valendo
  return { video: vDe(n), arquivo: path.join(PASTAS.textos[0], path.basename(destino)) };
}
/** As palavras de um texto, sem acento nem pontuação (para comparar o roteiro com o que a narração fala). */
const palavras = t => String(t ?? '').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().match(/[a-z0-9]+/g) || [];
/**
 * A narração é a deste texto? Compara as palavras do roteiro com as que a voz falou (o _timestamps.json ao lado do mp3),
 * com folga para o que a narração troca (um número por extenso, um nome ajustado). Texto reescrito não passa.
 */
export function narra(texto, faladas) {
  const a = palavras(texto), b = Array.isArray(faladas) ? faladas.flatMap(palavras) : palavras(faladas); if (!a.length || !b.length) return false;
  const resto = new Map(); for (const w of b) resto.set(w, (resto.get(w) || 0) + 1);
  let iguais = 0; for (const w of a) { const n = resto.get(w) || 0; if (n) { iguais++; resto.set(w, n - 1); } }
  return iguais / Math.max(a.length, b.length) >= 0.85;
}
/** As palavras que a narração fala (NNN_slug_timestamps.json, ao lado do mp3), ou null se o arquivo não existe. */
const faladasDe = mp3 => { const j = lerJson(mp3.replace(/\.mp3$/, '_timestamps.json')), ws = Array.isArray(j) ? j : j.timestamps; return Array.isArray(ws) && ws.length ? ws.map(w => w?.word ?? '') : null; };
// ——— os blocos de versículos (só na série dos vídeos longos) ———
// O capítulo é dividido em blocos de versículos seguidos, e cada bloco vira uma parte do vídeo (com a narração dela). A divisão de
// cada capítulo é um arquivo da pasta de trabalho dos roteiros, <série>/roteiros-virais/blocos/<livro>-<CC>.json:
//   { "versiculos": 18, "blocos": [{ "parte": 1, "audio": 1, "de": 1, "ate": 8, "slug": "mosias-01-p1-o-rei-ensina-os-filhos", "titulo": "O rei ensina os filhos" }, ...] }
// A pessoa aprova a divisão (serie.mjs blocos <capítulo> aprovado): a aprovação vale para aquela divisão; mudou um bloco, pede de novo.
const pastaDosBlocos = dir => path.join(dir, PASTA_DE_TRABALHO, 'blocos');
const marcaDosBlocos = j => md5(JSON.stringify([j.versiculos, (j.blocos || []).map(b => [b.parte, b.audio, b.de, b.ate, b.slug]), ...(j.recapitulacao ? [[j.recapitulacao.audio, j.recapitulacao.slug, j.recapitulacao.fonte]] : [])]));
/** O que está errado numa divisão (lista vazia = certa): todo versículo do capítulo em exatamente um bloco, em ordem, e cada parte com a sua narração e o seu nome. */
export function conferirBlocos(id, j) {
  const erros = [], n = j?.versiculos, bs = Array.isArray(j?.blocos) ? j.blocos : [];
  if (!CAPITULO_RE.test(String(id))) erros.push('o nome do arquivo tem de ser o capítulo: livro-CC.json, como mosias-01.json');
  if (!Number.isInteger(n) || n < 1 || n > 200) erros.push('falta "versiculos": quantos versículos o capítulo tem');
  if (!bs.length) erros.push('falta a lista "blocos"');
  let proximo = 1; const audios = new Set();
  bs.forEach((b, i) => {
    const p = `parte ${i + 1}`;
    if (b?.parte !== i + 1) erros.push(`${p}: "parte" tem de ser ${i + 1} (as partes vão em ordem)`);
    if (!Number.isInteger(b?.de) || !Number.isInteger(b?.ate) || b.de > b.ate) erros.push(`${p}: "de" e "ate" têm de ser versículos, com de menor ou igual a ate`);
    else {
      if (b.de > proximo) erros.push(`${p}: pula ${b.de - proximo === 1 ? `o versículo ${proximo}` : `os versículos ${proximo} a ${b.de - 1}`}`);
      if (b.de < proximo) erros.push(`${p}: repete versículo (começa no ${b.de}, e a parte anterior foi até o ${proximo - 1})`);
      proximo = b.ate + 1;
    }
    if (!Number.isInteger(b?.audio) || b.audio < 1 || audios.has(b.audio)) erros.push(`${p}: "audio" tem de ser o número da narração da parte, sem repetir`); else audios.add(b.audio);
    const pd = typeof b?.slug === 'string' && /^[a-z0-9-]{1,80}$/.test(b.slug) ? parteDe(b.slug) : null;
    if (!pd || pd.capitulo !== id || pd.parte !== i + 1) erros.push(`${p}: "slug" tem de começar com ${id}-p${i + 1}`);
  });
  if (!erros.length && proximo - 1 < n) erros.push(proximo === n ? `falta o versículo ${n}` : `faltam os versículos ${proximo} a ${n}`);
  if (!erros.length && proximo - 1 > n) erros.push(`os blocos vão até o versículo ${proximo - 1}, mas o capítulo tem ${n}`);
  // a recapitulação (opcional): a parte 0, que resume o capítulo de onde a história vem ("fonte") e abre o vídeo, antes da abertura
  const r = j?.recapitulacao;
  if (r !== undefined) {
    const pd = typeof r?.slug === 'string' && /^[a-z0-9-]{1,80}$/.test(r.slug) ? parteDe(r.slug) : null;
    if (!r || typeof r !== 'object' || Array.isArray(r)) erros.push('recapitulação: tem de ser um objeto (audio, slug, titulo, fonte)');
    else {
      if (!Number.isInteger(r.audio) || r.audio < 1 || audios.has(r.audio)) erros.push('recapitulação: "audio" tem de ser o número da narração dela, sem repetir o de nenhuma parte');
      if (!pd || pd.capitulo !== id || pd.parte !== 0) erros.push(`recapitulação: "slug" tem de começar com ${id}-p0`);
      if (typeof r.titulo !== 'string' || !r.titulo.trim() || r.titulo.length > 70) erros.push('recapitulação: falta o "titulo" (até 70 caracteres)');
      if (!CAPITULO_RE.test(String(r.fonte)) || r.fonte === id) erros.push('recapitulação: "fonte" é o capítulo resumido (livro-CC, outro que não este)');
    }
  }
  return erros;
}
/** As divisões da série: Map capítulo → { id, versiculos, aprovado (a data, ou null), blocos, erros }. Divisão errada vem sem blocos, com os erros. */
export function lerBlocos(dir) {
  const d = pastaDosBlocos(dir), m = new Map();
  for (const f of lista(d).sort()) {
    const x = /^([a-z0-9-]+)\.json$/.exec(f); if (!x) continue;
    const j = lerJson(path.join(d, f)), erros = conferirBlocos(x[1], j);
    m.set(x[1], { id: x[1], versiculos: Number.isInteger(j.versiculos) ? j.versiculos : null, aprovado: !erros.length && typeof j.aprovado === 'string' && j.md5 === marcaDosBlocos(j) ? j.aprovado : null, erros: erros.map(limpar),
      // a recapitulação vem na frente, como a parte 0: tem texto, áudio e vídeo como as outras, e nenhum versículo (de e ate nulos)
      blocos: erros.length ? [] : [...(j.recapitulacao ? [{ parte: 0, audio: j.recapitulacao.audio, de: null, ate: null, slug: j.recapitulacao.slug, titulo: limpar(j.recapitulacao.titulo).trim().slice(0, 120), recap: true, fonte: j.recapitulacao.fonte }] : []),
        ...j.blocos.map(b => ({ parte: b.parte, audio: b.audio, de: b.de, ate: b.ate, slug: b.slug, titulo: typeof b.titulo === 'string' ? limpar(b.titulo).trim().slice(0, 120) : '' }))] });
  }
  return m;
}
/** Aprova (ou desmarca) a divisão de um capítulo. Só a divisão certa pode ser aprovada. */
export function aprovarBlocos(dir, id, sim = true, agora = new Date()) {
  const D = casa(dir || lerPerfil().serie), f = path.join(pastaDosBlocos(D), `${id}.json`);
  if (!CAPITULO_RE.test(String(id)) || !fs.existsSync(f)) throw new Error(`não achei a divisão do capítulo ${String(id).slice(0, 40)} em ${PASTA_DE_TRABALHO}/blocos`);
  const j = lerJson(f), erros = conferirBlocos(id, j); if (sim && erros.length) throw new Error(`a divisão do ${id} não está certa: ${erros.join('; ')}`);
  if (sim) { j.aprovado = agora.toISOString(); j.md5 = marcaDosBlocos(j); } else { delete j.aprovado; delete j.md5; }
  fs.writeFileSync(`${f}.tmp`, JSON.stringify(j, null, 1) + '\n'); fs.renameSync(`${f}.tmp`, f);
  return { capitulo: id, aprovado: sim, partes: Array.isArray(j.blocos) ? j.blocos.length : 0 };
}

/**
 * As etapas de cada história da rodada:
 *   texto  gerado (o texto está em entregas/1-textos) · gerar (ainda não está: é o botão Gerar)
 *   audio  aprovado (a pessoa ouviu e aprovou este mp3, ou o vídeo dele já está feito) · aprovar (narrado, espera a pessoa ouvir) ·
 *          narrar (o texto foi gerado e ainda não há mp3) · antigo (o mp3 que existe narra o texto de antes: narrar de novo) · falta (sem texto gerado)
 *   video  pronto · andamento · falta (na fila) · espera (o áudio ainda não foi aprovado)
 * A aprovação é uma só e vem depois do áudio: a página dos Roteiros virais grava no estado.json o md5 do texto e o do mp3 ouvido
 * ({ aprovado, md5, audio }). Aprovação antiga, só do texto (sem `audio`), não conta: falta ouvir. O `serie.mjs audio vN aprovado` também vale.
 * Só entram as etapas do perfil, na ordem dele. Na série dos vídeos longos cada história é uma PARTE de um capítulo:
 *   versiculos  definido (o bloco dela está numa divisão aprovada) · aprovar (a divisão espera a pessoa) · falta (parte fora de qualquer divisão)
 *   texto       espera (a divisão ainda não foi aprovada), além de gerado e gerar
 * e os capítulos vêm em `capitulos`, cada um com as etapas dele:
 *   versiculos  dividir (ainda sem divisão) · conferir (a divisão está errada: `erro` diz o quê) · aprovar · definido
 *   juntar      espera (falta parte) · juntar (todas as partes prontas) · antigo (uma parte mudou depois de juntar) · aprovar (o vídeo completo está em
 *               entregas/4-completos e espera a pessoa assistir) · pronto (ela assistiu e aprovou: `serie.mjs completo <capítulo> aprovado`, ou o botão da página)
 *   publicar    espera · agendar (o vídeo completo aprovado espera a data) · programado · publicado
 * Cada capítulo traz também `final`, a finalização dele para a página: { abertura: null (a série não tem) | { falta } | { segundos }, segundos: { vNNN: a
 * duração da narração }, completo: null | { segundos, feito, tempos: as linhas da lista de tempos, aprovado } }.
 */
export function lerConteudo(dir, motor, rodada, itens, { perfil = lerPerfil(), postados = new Map(), agora = new Date() } = {}) {
  const ks = perfil.etapas.map(e => e.k), daParte = ks.filter(k => !POR_CAPITULO.includes(k)), doCapitulo = ks.filter(k => POR_CAPITULO.includes(k)), longo = ks.includes('versiculos');
  const blocos = longo ? lerBlocos(dir) : new Map(), porParte = new Map();
  for (const cap of blocos.values()) for (const b of cap.blocos) if (b.audio >= rodada.deAudio) porParte.set(b.audio, { cap, b });
  // os textos gerados (soltos em entregas/1-textos, ou numa subpasta por livro) e os rascunhos do motor (<série>/roteiros-virais/<coleção>).
  // No arranjo de antes a pasta é uma só (roteiros-virais): o roteiro da coleção já é o que vale.
  const textos = pastaDe(dir, 'textos'), trabalho = path.join(dir, PASTA_DE_TRABALHO), audios = lerJson(arqAudios(motor));
  const estado = lerJson(path.join(fs.existsSync(path.join(trabalho, 'estado.json')) ? trabalho : textos, 'estado.json'));
  const roteiros = d => lista(d).map(f => [/^(\d{3})_(.+)\.txt$/.exec(f), path.join(d, f)]).filter(([m]) => m && Number(m[1]) >= rodada.deAudio).map(([m, f]) => [Number(m[1]), { slug: m[2], texto: textoLimpo(ler(f)) }]);
  const novos = new Map([textos, ...colecoesDe(textos)].flatMap(roteiros)), rascunhos = textos === trabalho ? new Map() : new Map(colecoesDe(trabalho).flatMap(roteiros));
  const emUso = new Map(roteiros(path.join(motor, 'roteiros'))), porAudio = new Map(itens.map(i => [i.audio, i]));
  // o tema (a primeira etapa) é a nota do capítulo no motor dos roteiros: o título dela, sem o rótulo do fim. Ele nasce do texto
  // completo do capítulo, e o link desse texto sai do serie.json dos roteiros ("fontes": por livro, o endereço https com {cap})
  const serieJson = lerJson(path.join(trabalho, 'serie.json')), fontes = serieJson.fontes || {};
  const temaDe = n => { const m = /^\s*t[ií]tulo\s*:\s*(.+)$/im.exec(ler(path.join(trabalho, 'notas', `${String(n).padStart(3, '0')}.md`), 2000) || ''), t = m ? limpar(m[1].split('|')[0]).trim().slice(0, 140) : ''; return t || null; };
  // as outras linhas da nota (de que capítulo vem, a forma, o gancho e o fecho): a tela dos temas mostra o tema inteiro
  const linhaDaNota = (t, re, max) => { const m = re.exec(t); return m ? limpar(m[1]).trim().slice(0, max) : ''; };
  const notaDe = n => { const t = ler(path.join(trabalho, 'notas', `${String(n).padStart(3, '0')}.md`), 2000) || '';
    const o = Object.entries({ origem: linhaDaNota(t, /^\s*t[ií]tulo\s*:[^|\n]*\|\s*(.+)$/im, 60), forma: linhaDaNota(t, /^\s*forma\s*:\s*(.+)$/im, 200), gancho: linhaDaNota(t, /^\s*gancho\s*:\s*(.+)$/im, 400), fecho: linhaDaNota(t, /^\s*fecho\s*:\s*(.+)$/im, 400) }).filter(([, v]) => v);
    return o.length ? Object.fromEntries(o) : null; };
  const fonteDe = slug => { const m = /^(.+?)-(\d{2})(?:-|$)/.exec(slug || ''), u = m ? fontes[m[1]] : null; return typeof u === 'string' && /^https:\/\/[^\s"'<>\\]+$/.test(u) && u.includes('{cap}') ? u.replace('{cap}', String(Number(m[2]))) : null; };
  const historias = [...new Set([...porAudio.keys(), ...emUso.keys(), ...rascunhos.keys(), ...novos.keys(), ...porParte.keys()])].sort((a, b) => a - b).map(n => {
    const i = porAudio.get(n), novo = novos.get(n), atual = emUso.get(n), e = estado[String(n).padStart(3, '0')], adotado = !!novo && novo.texto === atual?.texto;
    // a parte de um vídeo longo: o bloco de versículos dela, e o texto só depois da divisão aprovada
    const pb = porParte.get(n), versiculos = pb ? (pb.cap.aprovado ? 'definido' : 'aprovar') : 'falta';
    const texto = novo ? 'gerado' : longo && versiculos !== 'definido' ? 'espera' : 'gerar';
    // história que já tem texto gerado ou narração tinha tema, mesmo sem a nota: só espera o tema quem ainda não saiu do zero
    const titulo = ks.includes('tema') ? temaDe(n) : null, nota = titulo ? notaDe(n) : null, tema = titulo || novo || i ? 'definido' : 'criar', fonte = fonteDe(novo?.slug ?? rascunhos.get(n)?.slug ?? atual?.slug ?? i?.slug ?? pb?.b.slug);
    // a narração que existe é a do texto que vale agora? Pelas palavras que ela fala; sem o _timestamps.json, pelo roteiro em uso
    const mp3 = i ? audioDe(motor, n) : null, faladas = mp3 ? faladasDe(mp3) : null;
    const doTexto = !!mp3 && (novo && faladas ? narra(novo.texto, faladas) : !novo || adotado);
    const feito = i?.estado === 'pronto' || i?.estado === 'com-video' ? 'pronto' : i?.estado === 'andamento' && doTexto ? 'andamento' : null;   // sem o mp3 do texto atual, não está em produção
    const marca = audios[vDe(n)], naPagina = novo && e?.aprovado && e.audio && e.md5 === md5(novo.texto) ? e.audio : null;
    const ouvido = doTexto && (marca || naPagina) ? (h => marca?.md5 === h || naPagina === h)(md5(fs.readFileSync(mp3))) : false;
    // verde só o mp3 ouvido e aprovado (ou o de um vídeo já feito): vídeo em produção não aprova o áudio sozinho
    const audio = feito === 'pronto' || ouvido ? 'aprovado' : doTexto ? 'aprovar' : i ? 'antigo' : novo ? 'narrar' : 'falta';
    const video = feito || (audio === 'aprovado' ? 'falta' : 'espera');
    // a quinta etapa, o Short no YouTube: o vídeo pronto espera a data ("agendar"); removido do canal volta a esperar
    const y = i?.youtube && i.youtube.estado !== 'removido' ? i.youtube.estado : null, short = y || (feito === 'pronto' ? 'agendar' : 'espera');
    // o nome só vai aqui quando a história ainda não tem narração: nas outras ele já está em `itens`
    const todas = { tema, versiculos, texto, audio, video, short };
    return { video: vDe(n), ...(i ? {} : { slug: novo?.slug ?? rascunhos.get(n)?.slug ?? atual?.slug ?? pb.b.slug }), ...(titulo ? { tema: titulo } : {}), ...(nota ? { nota } : {}), ...(fonte ? { fonte } : {}), ...(mp3 && audio === 'aprovar' ? { mp3: path.basename(mp3) } : {}),
      ...(pb ? { capitulo: pb.cap.id, parte: pb.b.parte, ...(pb.b.recap ? { recap: true, resume: pb.b.fonte } : { versos: [pb.b.de, pb.b.ate] }), ...(pb.b.titulo ? { titulo: pb.b.titulo } : {}) } : {}), etapas: Object.fromEntries(daParte.map(k => [k, todas[k]])) };
  });
  const conta = (k, de = historias) => de.reduce((o, h) => { o[h.etapas[k]] = (o[h.etapas[k]] || 0) + 1; return o; }, {});
  const partes = { total: historias.length, ...Object.fromEntries(daParte.map(k => [k, conta(k)])), historias };
  if (!longo) return partes;
  // os capítulos: os que já têm divisão e os que a série planeja (serie.json dos roteiros: "capitulos": ["mosias-01", ...])
  const mt = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } }, mp4s = d => lista(d).filter(a => a.endsWith('.mp4')).map(a => mt(path.join(d, a)));
  const planejados = (Array.isArray(serieJson.capitulos) ? serieJson.capitulos : []).filter(id => typeof id === 'string' && CAPITULO_RE.test(id));
  const completosAprovados = doCapitulo.includes('juntar') ? lerJson(arqCompletos(motor)) : {};
  const capitulos = [...new Set([...blocos.keys(), ...planejados])].map(id => {
    const c = blocos.get(id), bs = c ? c.blocos.filter(b => b.audio >= rodada.deAudio) : [], hs = bs.map(b => historias.find(h => h.video === vDe(b.audio)));
    if (c && c.blocos.length && !bs.length) return null;   // capítulo de uma rodada anterior
    const versiculos = !c ? 'dividir' : c.erros.length ? 'conferir' : c.aprovado ? 'definido' : 'aprovar';
    const prontas = hs.length > 0 && hs.every(h => h?.etapas.video === 'pronto'), completo = mp4s(pastaDoCompleto(dir, id)), dasPartes = Math.max(0, ...bs.flatMap(b => mp4s(pastaDoVideo(dir, b.slug))));
    // juntado não é pronto: o vídeo completo espera a pessoa assistir e aprovar (a marca vale para aquele arquivo)
    const marca = completosAprovados[id], visto = marca && marca.marca === completoDe(dir, id)?.marca ? marca.em : null;
    const juntar = !prontas || versiculos !== 'definido' ? 'espera' : !completo.length ? 'juntar' : Math.max(...completo) < dasPartes ? 'antigo' : visto ? 'pronto' : 'aprovar';
    const y = noYoutube(postados.get(id), agora), yt = y && y.estado !== 'removido' ? y : null, publicar = yt ? yt.estado : juntar === 'pronto' ? 'agendar' : 'espera', fonte = fonteDe(id);
    return { id, versiculos: c?.versiculos ?? null, partes: bs.map(b => vDe(b.audio)), primeira: bs.length ? Math.min(...bs.map(b => b.audio)) : Infinity, ...(c?.erros.length ? { erro: c.erros[0] } : {}), ...(fonte ? { fonte } : {}), ...(yt ? { youtube: { quando: yt.quando, estado: yt.estado } } : {}),
      etapas: { versiculos, ...Object.fromEntries(doCapitulo.map(k => [k, { juntar, publicar }[k]])) }, ...(doCapitulo.includes('juntar') && bs.length ? { final: finalDe(dir, motor, id, bs, perfil, juntar, visto) } : {}) };
  }).filter(Boolean).sort((a, b) => a.primeira - b.primeira).map(({ primeira, ...c }) => c);
  return { ...partes, capitulos, ...Object.fromEntries(doCapitulo.map(k => [k, conta(k, capitulos)])) };
}

/**
 * Fecha a rodada atual e começa a seguinte, do zero. Guarda o retrato em serie/rodadas/NN.json, grava serie/rodada.json
 * (a rodada nova começa no áudio seguinte ao último da pasta), esvazia serie/etapas.json e troca o ESTADO-FILA.md da série
 * por um novo (o antigo vira ESTADO-FILA-rodada-NN.md). Não apaga áudio, vídeo, história, o registro do YouTube nem o
 * histórico das etapas (serie/etapas-historico.jsonl: a medida da rodada fechada continua lá).
 * Recusa rodada sem narrações e, sem `forcar`, rodada com pendências. `fecha` (o número que a página viu) evita fechar duas com dois cliques.
 */
export function novaRodada(dir, { forcar = false, fecha = null, ...deps } = {}) {
  const agora = deps.agora || new Date(), s = lerSerie(dir, { ...deps, agora }); if (!s.ok) throw new Error(s.erro);
  const motor = path.join(s.dir, 'motor'), r = s.rodada, arq = path.join(pastaRodadas(motor), `${dois(r.numero)}.json`);
  if (fecha !== null && Number(fecha) !== r.numero) throw new Error(`a rodada atual é a ${r.numero}, não a ${fecha}: atualize a página`);
  if (s.resumo.total === 0) throw new Error(`a rodada ${r.numero} ainda não tem narrações: não há o que fechar`);
  if (r.pendencias.length && !forcar) throw new Error(`a rodada ${r.numero} ainda não acabou (${r.pendencias.join('; ')})`);
  if (fs.existsSync(arq)) throw new Error(`já existe o retrato da rodada ${r.numero} (serie/rodadas/${dois(r.numero)}.json): confira antes de fechar de novo`);
  const primeiro = s.itens[0], ultimo = s.itens[s.itens.length - 1], { total, prontos, andamento, comVideo, fila, feitos } = s.resumo;
  const fechada = { numero: r.numero, inicio: r.inicio, fim: agora.toISOString(), deAudio: primeiro.audio, ateAudio: ultimo.audio, resumo: { total, prontos, comVideo, andamento, fila, feitos },
    itens: s.itens.map(i => ({ audio: i.audio, video: i.video, slug: i.slug, titulo: i.titulo === null ? null : limpar(i.titulo), estado: i.estado })) };
  const nova = { numero: r.numero + 1, inicio: agora.toISOString(), deAudio: r.proximoAudio };
  fs.mkdirSync(pastaRodadas(motor), { recursive: true });
  fs.writeFileSync(arq, JSON.stringify(fechada, null, 1) + '\n');
  fs.writeFileSync(arqRodada(motor), JSON.stringify(nova, null, 1) + '\n');
  for (const [v, x] of lerEtapas(motor)) anotarHistorico(motor, v, 'fim', x, agora);   // quem ficou no meio: a passagem fecha aqui, como interrompida
  fs.writeFileSync(arqEtapas(motor), '{}\n');
  // a passagem de quem continua: a antiga fica guardada ao lado, a nova diz por onde começar
  const passagem = path.join(s.dir, 'ESTADO-FILA.md'), guardada = `ESTADO-FILA-rodada-${dois(r.numero)}.md`;
  if (fs.existsSync(passagem) && !fs.existsSync(path.join(s.dir, guardada))) fs.renameSync(passagem, path.join(s.dir, guardada));
  fs.writeFileSync(passagem, passagemDaRodada(nova, fechada, guardada));
  return { fechada: { numero: fechada.numero, total, de: primeiro.video, ate: ultimo.video, arquivo: `serie/rodadas/${dois(r.numero)}.json` }, rodada: nova };
}
/** Apaga de vez o registro de uma rodada fechada (serie/rodadas/NN.json). A atual não se apaga; áudio, vídeo, história e YouTube ficam. */
export function apagarRodada(dir, numero, deps = {}) {
  const s = lerSerie(dir, deps); if (!s.ok) throw new Error(s.erro);
  const motor = path.join(s.dir, 'motor');
  if (!Number.isInteger(numero) || numero < 1) throw new Error('diga o número da rodada a apagar');
  if (numero === s.rodada.numero) throw new Error(`a rodada ${numero} é a atual: só dá para apagar uma rodada fechada`);
  const arq = path.join(pastaRodadas(motor), `${dois(numero)}.json`);
  if (!fs.existsSync(arq)) throw new Error(`não achei a rodada ${numero} entre as anteriores`);
  fs.unlinkSync(arq);
  return { apagada: numero };
}
/** O ESTADO-FILA.md de uma rodada que acabou de começar. */
export function passagemDaRodada(nova, fechada, guardada) {
  const a = String(nova.deAudio).padStart(3, '0'), dia = iso => new Date(iso).toLocaleDateString('pt-BR');
  return `# Estado da fila: rodada ${nova.numero} da série

Começou em ${dia(nova.inicio)}. A rodada ${fechada.numero} fechou com ${fechada.resumo.total} vídeos (${fechada.itens[0].video} a ${fechada.itens[fechada.itens.length - 1].video}): o retrato dela está em
\`motor/serie/rodadas/${dois(fechada.numero)}.json\` e a passagem antiga em \`${guardada}\`.

## Por onde começar
- As narrações desta rodada entram em \`entregas/2-audios/\` a partir do número ${a}: \`${a}_<livro>-CC-<titulo>.mp3\`, com o \`_timestamps.json\` e o \`_trechos.json\` ao lado.
- A numeração não volta ao 1: a narração NNN vira o vídeo vNNN, então o primeiro vídeo desta rodada é o ${vDe(nova.deAudio)}.
- Os vídeos são feitos pela skill \`gerar-videos-flovatar\` (um construtor, um revisor independente, até o APROVADO).
- Marcar a etapa de um vídeo em produção: \`node video-flovatar/serie.mjs etapa vNNN <etapa> "nota"\`, e publicar com \`sh ferramentas/andamento.sh\`.
- Marcar o que foi para o YouTube: \`node video-flovatar/serie.mjs postado vNNN "AAAA-MM-DD HH:MM"\`.
- As regras do desenho estão no motor: \`video-flovatar/REGRAS-CURTAS.md\`, \`video-flovatar/CONTRATO.md\`, \`video-flovatar/MANUAL.md\` e as lições do \`LEIA-ME.md\`.

## Em andamento
Nada ainda.
`;
}

// ——— a cópia pública (serie/andamento.json no repositório): para ver o andamento numa máquina sem a pasta da série ———
const HOME_RE = new RegExp(`${os.homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=/|$)`, 'g');
/** Tira caminhos e nomes da máquina de um texto (a cópia vai para um repositório público). */
export function limpar(t) {
  return String(t ?? '').replace(/\/(?:private\/)?tmp\/claude-\d+\/\S*/g, '<rascunho>').replace(HOME_RE, '~').replace(/\/Users\/[^/\s]+/g, '~').replace(/\/home\/[^/\s]+/g, '~');
}
/** O retrato da série para publicar: o mesmo de lerSerie, sem caminhos da máquina, com a hora. */
export function exportar(dir, deps = {}) {
  const s = lerSerie(dir, deps); if (!s.ok) return s;
  return { ...s, dir: (deps.perfil || lerPerfil()).serie, fonte: 'copia', geradoEm: (deps.agora || new Date()).toISOString(),
    itens: s.itens.map(i => ({ ...i, handoff: i.handoff === null ? null : limpar(i.handoff) })), fila: s.fila === null ? null : limpar(s.fila) };
}
/** A URL crua do serie/andamento.json no GitHub, a partir do endereço do repositório (o origem.json do módulo). */
export function urlDaCopia(repoUrl) {
  const m = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(String(repoUrl || ''));
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/main/serie/andamento.json` : null;
}
/**
 * A cópia pelo commit. O endereço cru do ramo (…/main/…) é guardado pelo caminho por até 5 minutos: a página via a
 * aprovação minutos depois de a conversa publicar. O endereço com o commit no lugar do ramo nunca muda, então não
 * tem cópia velha; e a lista de ramos do repositório (`refs`) é sempre a de agora. Devolve null se a URL não é a
 * crua do GitHub (ramo de nome simples): aí a leitura é a de antes.
 */
export function copiaNoGit(url) {
  const m = /^https:\/\/raw\.githubusercontent\.com\/([\w.-]+)\/([\w.-]+)\/([\w.-]+)\/([\w./-]+)$/.exec(String(url || ''));
  if (!m || /^[0-9a-f]{40}$/.test(m[3])) return null;
  return { ramo: m[3], refs: `https://github.com/${m[1]}/${m[2]}.git/info/refs?service=git-upload-pack`,
    noCommit: sha => `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${sha}/${m[4]}` };
}
/** O commit do ramo no anúncio de referências do git (a resposta de `refs`); null se o ramo não está lá. */
export function shaDoRamo(anuncio, ramo) {
  for (const l of String(anuncio || '').split('\n')) {
    const m = /([0-9a-f]{40}) ([^\0\s]+)(?:\0.*)?$/.exec(l);
    if (m && m[2] === `refs/heads/${ramo}`) return m[1];
  }
  return null;
}

// pelo terminal:
//   node video-flovatar/serie.mjs exportar <pasta-da-série> <saída.json>
//   node video-flovatar/serie.mjs postado vN "AAAA-MM-DD HH:MM" [programado|publicado]   (no motor desta cópia)
//   node video-flovatar/serie.mjs postado vN removido ["AAAA-MM-DD HH:MM"]            (saiu do canal; espera data nova)
//   node video-flovatar/serie.mjs postado vN desmarcar                                (apaga o registro, para engano)
//   node video-flovatar/serie.mjs etapa vN <planos|construindo|auditoria|render|conferencias|correcao|revisao|aprovado|limpar> ["nota"]
//   node video-flovatar/serie.mjs texto vN                                            (Gerar: o rascunho do roteiro viral vai para entregas/1-textos)
//   node video-flovatar/serie.mjs audio vN <aprovado|desmarcar>                       (a pessoa ouviu e aprovou a narração: ela pode virar vídeo)
//   node video-flovatar/serie.mjs completo <capítulo> <aprovado|desmarcar>             (vídeo longo: a pessoa assistiu ao vídeo completo e aprovou: ele pode ganhar data)
//   node video-flovatar/serie.mjs tempos [vN]                                          (o tempo de cada etapa: a mediana dos fechados na rodada, cada vídeo e quem está em produção; com vN, o caminho dele)
//   node video-flovatar/serie.mjs postados                                            (a lista, os removidos e os próximos horários livres)
//   node video-flovatar/serie.mjs faltam                                              (quantos faltam programar no YouTube e quais já estão prontos)
//   node video-flovatar/serie.mjs rodada                                              (a rodada atual, o que falta para fechar e as anteriores)
//   node video-flovatar/serie.mjs fila [de] [até]                                      (a fila: narração, vídeo, mp4 e pronto; padrão: a rodada atual; "fila 0": todas)
//   node video-flovatar/serie.mjs rodada nova [--forcar]                              (fecha a rodada e começa a seguinte, do zero; não publica: use ferramentas/rodada.sh)
const naLinha = process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1]);
const MOTOR_AQUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const real = p => { try { return fs.realpathSync(p); } catch { return p; } };
/** A pasta da série vista deste motor: SERIE_DIR (ou VIDEOS_DIR), a pasta de cima se o motor mora em <série>/motor, ou a padrão (onde motor/ é um atalho para este clone). */
const serieDaqui = () => { const e = process.env.SERIE_DIR || process.env.VIDEOS_DIR; if (e) return e; const pai = path.dirname(MOTOR_AQUI); return path.basename(MOTOR_AQUI) === 'motor' ? pai : lerPerfil().serie; };
if (naLinha && process.argv[2] === 'postado') {
  try {
    const [, , , v, a3, a4] = process.argv, [quando, estado] = ['removido', 'desmarcar'].includes(a3) ? [a4, a3] : [a3, a4 || 'programado'];
    const r = marcarPostado(MOTOR_AQUI, v, quando, estado);
    console.log(r ? `${v}: ${r.estado} em ${new Date(r.quando).toLocaleString('pt-BR')}${r.historico ? ` (antes: ${r.historico.map(h => `${h.estado} ${new Date(h.quando).toLocaleString('pt-BR')}`).join('; ')})` : ''}` : `${v}: desmarcado`);
  } catch (e) { console.error(e.message); process.exit(2); }
}
if (naLinha && process.argv[2] === 'etapa') {
  try { const [, , , v, etapa, nota] = process.argv, r = marcarEtapa(MOTOR_AQUI, v, etapa, nota); console.log(r ? `${v}: ${r.etapa} (${ETAPAS[r.etapa]}%)${r.nota ? ` · ${r.nota}` : ''}` : `${v}: etapa tirada`); }
  catch (e) { console.error(e.message); process.exit(2); }
}
const NOME_ETAPA = { conferencias: 'conferências', correcao: 'correção', revisao: 'revisão' }, nomeEtapa = e => NOME_ETAPA[e] || e;
/** O caminho de uma passagem numa linha: "planos 4 min · construindo 38 min · revisão 20 min (2×)". Aceita { etapa: ms } e { etapa: { ms, vezes } }. */
const caminhoTxt = (etapas, atual = null) => Object.entries(etapas).map(([e, x]) => `${nomeEtapa(e)} ${duracaoTxt(typeof x === 'number' ? x : x.ms)}${x.vezes > 1 ? ` (${x.vezes}×)` : ''}${e === atual ? ' (agora)' : ''}`).join(' · ');
const idas = n => `${n} ${n === 1 ? 'ida' : 'idas'} à revisão`;
/**
 * O tempo por etapa em linhas de texto (o que `serie.mjs tempos [vNNN]` imprime). Sem vídeo: a medida dos que fecharam desde
 * que a rodada abriu, cada um deles e quem está em produção agora. Com vídeo: o caminho dele, passagem por passagem.
 */
export function relatorioDosTempos(motor, { video = null, agora = new Date(), rodada = lerRodada(motor), historico = lerHistorico(motor), duracoes = null } = {}) {
  const hm = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  if (video !== null) {
    if (!/^v\d+$/.test(video || '')) throw new Error(`vídeo inválido: ${video} (use vNNN)`);
    const v = vDe(video), ps = passagens(historico.get(v), agora);
    if (!ps.length) return [`${v}: nenhuma etapa registrada`];
    return ps.flatMap((p, i) => [`${v}, passagem ${i + 1} de ${ps.length}: ${p.aberta ? 'em produção' : p.aprovado ? 'fechada' : 'interrompida'}, ${duracaoTxt(p.ms)}${p.revisoes ? `, ${idas(p.revisoes)}` : ''}`,
      ...p.trechos.map(x => `  ${hm(x.de)}  ${nomeEtapa(x.etapa).padEnd(14)}${duracaoTxt(x.ms)}${x.ate === null ? ' (agora)' : ''}`), ...(p.fim ? [`  ${hm(p.fim)}  fim`] : [])]);
  }
  const r = resumoTempos(historico, { desde: rodada.inicio, agora, duracoes: duracoes || duracoesDasNarracoes(audiosDe(motor), new Set(historico.keys())) });
  const abertas = [...historico].map(([v, ls]) => ({ v, p: passagens(ls, agora).pop() })).filter(x => x.p?.aberta), virgula = (x, casas = 1) => x.toFixed(casas).replace('.', ',');
  if (!r.videos && !abertas.length) return [`nenhuma etapa registrada${rodada.inicio ? ` desde que a rodada ${rodada.numero} abriu` : ''}: o registro começa na próxima marcação (pronto.sh etapa vNNN <etapa>)`];
  const L = [`Tempo por etapa, rodada ${rodada.numero}${rodada.inicio ? ` (aberta em ${hm(rodada.inicio)})` : ''}: ${r.videos} ${r.videos === 1 ? 'vídeo fechado' : 'vídeos fechados'}`];
  if (r.videos) {
    L.push(`${'etapa'.padEnd(14)}${'mediana'.padEnd(14)}${'parte'.padEnd(9)}passaram`);
    for (const [e, x] of Object.entries(r.etapas)) L.push(`${nomeEtapa(e).padEnd(14)}${duracaoTxt(x.mediana).padEnd(14)}${`${virgula(x.parte)}%`.padEnd(9)}${x.videos} de ${r.videos}`);
    L.push(`${'total'.padEnd(14)}${duracaoTxt(r.ms.mediana).padEnd(14)}${''.padEnd(9)}idas à revisão por vídeo: ${virgula(r.revisoes)}${r.porMinuto !== null ? ` · ${Math.round(r.porMinuto)} min de produção por minuto de vídeo` : ''}`);
    L.push('', 'fechados:');
    for (const x of r.lista) L.push(`  ${x.v}  ${duracaoTxt(x.ms).padEnd(13)}${caminhoTxt(x.etapas)}${x.revisoes > 1 ? ` · ${idas(x.revisoes)}` : ''}`);
  }
  if (abertas.length) {
    L.push('', 'em produção:');
    for (const { v, p } of abertas) L.push(`  ${v}  ${duracaoTxt(p.ms).padEnd(13)}${caminhoTxt(p.etapas, p.trechos[p.trechos.length - 1].etapa)}`);
  }
  return L;
}
if (naLinha && process.argv[2] === 'tempos') {
  try { console.log(relatorioDosTempos(MOTOR_AQUI, { video: process.argv[3] ?? null }).join('\n')); }
  catch (e) { console.error(e.message); process.exit(2); }
}
/** A linha do que falta ir para o YouTube (a mesma conta do painel), ou null se a pasta da série não está nesta máquina. */
export function linhaDoQueFalta(dir, deps = {}) {
  const s = lerSerie(dir, deps); if (!s.ok) return null;
  const y = s.resumo.youtube, resto = y.faltam - y.aProgramar.length;
  return `faltam programar: ${y.faltam} de ${s.resumo.total} (no YouTube: ${y.total}) · prontos para programar (${y.aProgramar.length}): ${y.aProgramar.join(', ') || 'nenhum'} · ainda em produção ou na fila: ${resto}`;
}
if (naLinha && process.argv[2] === 'faltam') {
  const l = linhaDoQueFalta(serieDaqui()); if (l === null) { console.error('não achei a pasta da série nesta máquina'); process.exit(1); }
  console.log(l);
}
if (naLinha && process.argv[2] === 'postados') {
  const ps = lerPostados(MOTOR_AQUI), rem = [...ps].filter(([, x]) => x.estado === 'removido').map(([v]) => v);
  for (const [v, x] of ps) console.log(`${v}\t${x.estado}\t${new Date(x.quando).toLocaleString('pt-BR')}${x.historico.length ? `\t(${x.historico.length} antes)` : ''}`);
  console.log(`removidos esperando data nova: ${rem.join(', ') || 'nenhum'}`);
  console.log(`próximos horários livres: ${horariosLivres(ps, Math.max(4, rem.length)).map(t => new Date(t).toLocaleString('pt-BR')).join(' · ')}`);
  const falta = linhaDoQueFalta(serieDaqui()); if (falta !== null) console.log(falta);
}
if (naLinha && process.argv[2] === 'texto') {
  try { const r = gerarTexto(serieDaqui(), process.argv[3]); console.log(`${r.video}: texto gerado em ${r.arquivo}`); } catch (e) { console.error(e.message); process.exit(2); }
}
if (naLinha && process.argv[2] === 'audio') {
  try {
    const [v, oque] = process.argv.slice(3); if (!v || !['aprovado', 'desmarcar'].includes(oque)) throw new Error('uso: serie.mjs audio vN <aprovado|desmarcar>');
    const r = marcarAudio(MOTOR_AQUI, v, oque === 'aprovado'); console.log(`${r.video}: áudio ${r.aprovado ? 'aprovado, pode virar vídeo' : 'sem aprovação'}`);
  } catch (e) { console.error(e.message); process.exit(2); }
}
if (naLinha && process.argv[2] === 'completo') {
  try {
    const [id, oque] = process.argv.slice(3); if (!id || !['aprovado', 'desmarcar'].includes(oque)) throw new Error('uso: serie.mjs completo <capítulo> <aprovado|desmarcar>   (capítulo: livro-CC, como mosias-01)');
    const r = marcarCompleto(MOTOR_AQUI, casa(serieDaqui()), id, oque === 'aprovado'); console.log(`${r.capitulo}: vídeo completo ${r.aprovado ? 'aprovado, pode ganhar data no YouTube' : 'sem aprovação'}`);
  } catch (e) { console.error(e.message); process.exit(2); }
}
if (naLinha && process.argv[2] === 'pasta') console.log(casa(serieDaqui()));   // a pasta da série vista deste motor (o andamento.sh pergunta aqui)
if (naLinha && process.argv[2] === 'blocos') {
  // blocos                               as divisões da série dos vídeos longos (capítulo, versículos, partes, situação)
  // blocos <capítulo>                    os blocos do capítulo e o que está errado, se estiver
  // blocos <capítulo> aprovado|desmarcar a pessoa aprovou a divisão (ou voltou atrás)
  try {
    const dir = casa(serieDaqui()), [id, oque] = process.argv.slice(3), todos = lerBlocos(dir);
    if (oque !== undefined) { if (!['aprovado', 'desmarcar'].includes(oque)) throw new Error('uso: serie.mjs blocos [capítulo [aprovado|desmarcar]]'); const r = aprovarBlocos(dir, id, oque === 'aprovado'); console.log(`${r.capitulo}: divisão ${r.aprovado ? `aprovada (${r.partes} partes): os textos podem ser gerados` : 'sem aprovação'}`); }
    else {
      const ver = id ? [todos.get(id)].filter(Boolean) : [...todos.values()]; if (id && !ver.length) throw new Error(`não achei a divisão do capítulo ${id}`);
      if (!ver.length) console.log('nenhum capítulo dividido ainda (roteiros-virais/blocos)');
      for (const c of ver) {
        console.log(`${c.id}: ${c.versiculos ?? '?'} versículos · ${c.erros.length ? 'ERRADA' : `${c.blocos.length} partes · ${c.aprovado ? 'aprovada' : 'espera a aprovação'}`}`);
        for (const e of c.erros) console.log(`  ✗ ${e}`);
        for (const b of c.blocos) console.log(b.recap ? `  recapitulação  ${vDe(b.audio)}  resume ${b.fonte}  ${b.titulo || b.slug}` : `  parte ${b.parte}  ${vDe(b.audio)}  versículos ${b.de}${b.ate > b.de ? ` a ${b.ate}` : ''}  ${b.titulo || b.slug}`);
      }
      if (ver.some(c => c.erros.length)) process.exit(1);
    }
  } catch (e) { console.error(e.message); process.exit(2); }
}
if (naLinha && process.argv[2] === 'exportar') {
  const r = exportar(process.argv[3]); if (!r.ok) { console.error(r.erro); process.exit(1); }
  fs.mkdirSync(path.dirname(process.argv[4]), { recursive: true }); fs.writeFileSync(process.argv[4], JSON.stringify(r, null, 1) + '\n');
  console.log(`${process.argv[4]}: ${r.resumo.prontos} prontos, ${r.resumo.andamento} em andamento, último ${r.resumo.ultimoPronto}`);
}
if (naLinha && process.argv[2] === 'rodada') {
  const dir = serieDaqui();
  try {
    if (process.argv[3] === 'nova') {
      // só o motor da própria pasta da série fecha a rodada (uma cópia de trabalho ao lado mexeria na série de verdade sem querer)
      if (real(path.join(casa(dir), 'motor')) !== real(MOTOR_AQUI)) throw new Error(`este não é o motor da pasta da série (${path.join(dir, 'motor')}): rode de dentro dele`);
      const r = novaRodada(dir, { forcar: process.argv.includes('--forcar') });
      console.log(`rodada ${r.fechada.numero} fechada: ${r.fechada.total} vídeos (${r.fechada.de} a ${r.fechada.ate}), retrato em ${r.fechada.arquivo}`);
      console.log(`rodada ${r.rodada.numero} começou: as narrações entram a partir do áudio ${String(r.rodada.deAudio).padStart(3, '0')} (vídeo ${vDe(r.rodada.deAudio)})`);
    } else if (process.argv[3] === 'apagar') {
      if (real(path.join(casa(dir), 'motor')) !== real(MOTOR_AQUI)) throw new Error(`este não é o motor da pasta da série (${path.join(dir, 'motor')}): rode de dentro dele`);
      console.log(`rodada ${apagarRodada(dir, Number(process.argv[4])).apagada} apagada: saiu o registro dela; vídeos, narrações e YouTube continuam`);
    } else if (process.argv[3] === undefined) {
      const s = lerSerie(dir); if (!s.ok) throw new Error(s.erro);
      const r = s.rodada, m = s.resumo;
      console.log(`rodada ${r.numero}: ${m.feitos} de ${m.total} vídeos feitos${r.inicio ? `, desde ${new Date(r.inicio).toLocaleDateString('pt-BR')}` : ''} · ${r.pendencias.length ? `falta para fechar: ${r.pendencias.join('; ')}` : 'completa: pode começar a próxima (rodada nova)'}`);
      console.log(`próxima narração: áudio ${String(r.proximoAudio).padStart(3, '0')} (vídeo ${vDe(r.proximoAudio)})`);
      for (const a of s.anteriores) console.log(`rodada ${a.numero}: ${a.total} vídeos${a.fim ? `, fechada em ${new Date(a.fim).toLocaleDateString('pt-BR')}` : ''} · no YouTube: ${a.youtube.publicados} publicados, ${a.youtube.programados} programados${a.youtube.ate ? `, agenda até ${new Date(a.youtube.ate).toLocaleDateString('pt-BR')}` : ''}`);
    } else throw new Error('uso: serie.mjs rodada [nova [--forcar] | apagar N]');
  } catch (e) { console.error(e.message); process.exit(2); }
}
if (naLinha && process.argv[2] === 'fila') {
  const dir = serieDaqui(), motor = path.join(casa(dir), 'motor'), [de, ate] = [process.argv[3], process.argv[4]].map(x => (x === undefined ? null : Number(x)));
  if ([de, ate].some(x => x !== null && !Number.isInteger(x))) { console.error('uso: serie.mjs fila [de] [até]   (números da narração)'); process.exit(2); }
  // com "de", lê todas as rodadas (deAudio 0) e corta pelo número; sem, só a rodada atual
  const s = lerSerie(dir, de === null ? {} : { rodada: { ...lerRodada(motor), deAudio: 0 } }); if (!s.ok) { console.error(s.erro); process.exit(1); }
  const col = (t, n) => String(t).padEnd(n);
  console.log(`${col('AUDIO', 6)}${col('VIDEO', 7)}${col('MP4', 5)}${col('PRONTO', 8)}TITULO`);
  for (const i of s.itens) { if ((de !== null && i.audio < de) || (ate !== null && i.audio > ate)) continue; console.log(`${col(String(i.audio).padStart(3, '0'), 6)}${col(i.video, 7)}${col(i.mp4 ? 'sim' : '-', 5)}${col(i.estado === 'pronto' ? 'SIM' : i.estado === 'andamento' ? 'fazendo' : '-', 8)}${i.titulo ?? i.slug}`); }
}
