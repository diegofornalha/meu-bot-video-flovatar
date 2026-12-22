#!/usr/bin/env node
// A medida da produção, para comparar uma rodada de vídeos com a anterior:
//
//   node ferramentas/medida.mjs                      tudo o que há registrado
//   node ferramentas/medida.mjs --desde 2026-12-23   só os vídeos fechados a partir desse dia (a rodada nova)
//   node ferramentas/medida.mjs --desde 2026-12-23 --ate 2026-12-25
//
// De onde sai cada número:
//   horas por vídeo    da abertura da conversa (maestro.json, abertaEm) ao primeiro commit "vN:" depois dela
//   rodadas por vídeo  do veredito registrado (rodadas.csv, de ferramentas/veredito.mjs); nos vídeos de antes do
//                      portão, do "rodada K" escrito no assunto do commit
//   vídeos por dia     commits "vN:" por dia (hora deste computador)
//   tempo por etapa    serie/etapas-historico.jsonl (cada marcação de etapa do pronto.sh): a mediana de cada etapa entre os
//                      vídeos que fecharam aprovados no período, e a parte dela no tempo de todos
//   Mac sem folga      metricas.csv do maestro: a parte das medições com menos de 15% do processador ocioso
// Só lê. A linha de base fica congelada aqui para a comparação (veja BASE).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { M, cacheDaqui, idDe } from './onde.mjs';
import { duracaoTxt, duracoesDasNarracoes, lerHistorico, resumoTempos } from '../video-flovatar/serie.mjs';

const CACHE = cacheDaqui();

/**
 * A linha de base. O Flovatar ainda não tem a sua (as histórias 001 a 008 foram feitas à mão, sem registro): até a
 * primeira rodada fechar, a comparação é com a série bíblica de 20 a 22/12/2026, feita com o mesmo método (conversas
 * do app, construtor e revisor) antes das melhorias. Depois da primeira rodada medida, troque pelos números dela.
 */
export const BASE = { horas: 7.9, rodadas: 3.3, melhorDia: 24, quando: 'série bíblica, de 20 a 22/12/2026 (o Flovatar ainda não tem linha de base própria)' };
/** As metas do plano. */
export const META = { horas: 4, rodadas: 2 };

export const mediana = (xs) => { const a = [...xs].sort((x, y) => x - y); const n = a.length; return n === 0 ? null : n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
export const media = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
/** "rodada 3" no assunto do commit ("aprovado na rodada 3", "(rodada 3)"); null se o assunto não diz. */
export const rodadaDoAssunto = (s) => { const m = /rodada (\d{1,2})/i.exec(String(s || '')); return m ? Number(m[1]) : null; };
/** O dia (AAAA-MM-DD) na hora deste computador. */
export const diaDe = (ms) => { const d = new Date(ms); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
/** As linhas do rodadas.csv como objetos (pula o cabeçalho e linha quebrada). */
export function lerRodadas(txt) {
  const out = [];
  for (const l of String(txt || '').split('\n').slice(1)) {
    const [em, video, rodada, veredito, bloqueantes] = l.split(',');
    const t = Date.parse(em), k = Number(rodada);
    if (!/^v\d+$/.test(video || '') || !Number.isInteger(k) || Number.isNaN(t)) continue;
    out.push({ em: t, video, rodada: k, veredito, bloqueantes: Number(bloqueantes) || 0 });
  }
  return out;
}

/**
 * A medida. `commits` = [{ v, em (ms), assunto }] (todos os "vN:" do repositório), `abertas` = { vN: ms }, `rodadas` = lerRodadas(),
 * `desde`/`ate` = dias AAAA-MM-DD (inclusive) do fechamento. Devolve os números e a lista por vídeo.
 */
export function medir({ commits, abertas = {}, rodadas = [], desde = null, ate = null }) {
  // O fechamento de um vídeo é o primeiro commit "vN:" depois da abertura da conversa (commit anterior é de outra vida do
  // número); sem abertura registrada, o primeiro commit que existe.
  const porVideo = new Map();
  for (const c of [...commits].sort((a, b) => a.em - b.em)) {
    const ab = abertas[c.v];
    if (ab && c.em < ab) continue;
    if (!porVideo.has(c.v)) porVideo.set(c.v, c);
  }
  const videos = [];
  for (const [v, c] of porVideo) {
    const dia = diaDe(c.em);
    if ((desde && dia < desde) || (ate && dia > ate)) continue;
    const ab = abertas[v] || null;
    const rs = rodadas.filter((r) => r.video === v && r.em <= c.em + 60_000);
    const doCsv = rs.length ? Math.max(...rs.map((r) => r.rodada)) : null;
    const r1 = rs.find((r) => r.rodada === 1) || null;
    videos.push({ v, dia, em: c.em, horas: ab ? (c.em - ab) / 3_600_000 : null, rodadas: doCsv ?? rodadaDoAssunto(c.assunto), fonte: doCsv ? 'veredito' : 'assunto', bloqueantesR1: r1 ? r1.bloqueantes : null });
  }
  videos.sort((a, b) => a.em - b.em);
  const horas = videos.map((x) => x.horas).filter((h) => h !== null && h > 0);
  const rds = videos.map((x) => x.rodadas).filter((k) => Number.isInteger(k));
  const porDia = {};
  for (const x of videos) porDia[x.dia] = (porDia[x.dia] || 0) + 1;
  const dias = Object.entries(porDia).sort((a, b) => b[1] - a[1]);
  const b1 = videos.map((x) => x.bloqueantesR1).filter((n) => n !== null);
  return {
    videos, quantos: videos.length,
    horasMediana: mediana(horas), comHoras: horas.length,
    rodadasMedia: media(rds), comRodadas: rds.length,
    ateDuas: rds.filter((k) => k <= 2).length,
    distribuicao: rds.reduce((o, k) => { o[k] = (o[k] || 0) + 1; return o; }, {}),
    porDia, melhorDia: dias[0] ? { dia: dias[0][0], quantos: dias[0][1] } : null,
    bloqueantesR1Media: media(b1), comBloqueantesR1: b1.length,
  };
}

/** A parte das medições do maestro (metricas.csv) com o Mac sem folga, no período. Devolve { medicoes, semFolga, cargaMediana } ou null. */
export function folgaDoMac(txt, { desde = null, ate = null } = {}) {
  const linhas = String(txt || '').trim().split('\n');
  const cab = (linhas.shift() || '').split(',');
  const iO = cab.indexOf('mac_cpu_ocioso'), iC = cab.indexOf('mac_carga'), iT = cab.indexOf('trabalhando');
  if (iO < 0) return null;
  let n = 0, sem = 0; const cargas = [];
  for (const l of linhas) {
    const c = l.split(','); const t = Date.parse(c[0]); const oc = Number(c[iO]);
    if (Number.isNaN(t) || c[iO] === '' || Number.isNaN(oc)) continue;
    if (iT >= 0 && !(Number(c[iT]) > 0)) continue; // só enquanto havia conversa trabalhando
    const dia = diaDe(t);
    if ((desde && dia < desde) || (ate && dia > ate)) continue;
    n++; if (oc < 15) sem++;
    if (iC >= 0 && c[iC] !== '' && !Number.isNaN(Number(c[iC]))) cargas.push(Number(c[iC]));
  }
  return n ? { medicoes: n, semFolga: sem, cargaMediana: mediana(cargas) } : null;
}

/** O período pedido em dias AAAA-MM-DD (hora deste computador) como instantes: { desde, ate } em ms, do primeiro ao último milissegundo; null = sem limite. */
export function limitesDoPeriodo(desde = null, ate = null) {
  const d = (s, somar) => { if (!s) return null; const [a, m, dia] = s.split('-').map(Number); return new Date(a, m - 1, dia + somar).getTime() - somar; };
  return { desde: d(desde, 0), ate: d(ate, 1) };
}
const NOME_ETAPA = { conferencias: 'conferências', correcao: 'correção', revisao: 'revisão' };
/** O caminho de um vídeo pelas etapas ({ etapa: ms }) numa linha. */
export const caminhoDasEtapas = (etapas) => Object.entries(etapas).map(([e, ms]) => `${NOME_ETAPA[e] || e} ${duracaoTxt(ms)}`).join(' · ');
/** As linhas do tempo por etapa, a partir do resumoTempos do serie.mjs; vazio se nenhum vídeo fechou com as etapas registradas. */
export function linhasDasEtapas(t) {
  if (!t || !t.videos) return [];
  const pct = (x) => `${String(Math.round(x)).padStart(2)}%`;
  return [
    `tempo por etapa (${t.videos > 1 ? 'mediana, ' : ''}${t.videos} vídeo(s) com as etapas registradas): ${duracaoTxt(t.ms.mediana)} da primeira etapa ao commit${t.porMinuto !== null ? `, ${Math.round(t.porMinuto)} min de produção por minuto de vídeo` : ''}`,
    ...Object.entries(t.etapas).map(([e, x]) => `  ${(NOME_ETAPA[e] || e).padEnd(13)} ${duracaoTxt(x.mediana).padEnd(11)} ${pct(x.parte)} do tempo   (${x.videos} de ${t.videos} passaram)`),
  ];
}

const num = (x, casas = 1) => (x === null || x === undefined ? 'sem dado' : x.toFixed(casas).replace('.', ','));
const sinal = (novo, base, menorMelhor = true) => (novo === null ? '' : (menorMelhor ? novo < base : novo > base) ? 'melhor' : novo === base ? 'igual' : 'pior');

function principal(argv) {
  const op = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--desde' || argv[i] === '--ate') op[argv[i].slice(2)] = argv[++i]; else if (argv[i] === '--videos') op.videos = true; else { console.error('uso: medida.mjs [--desde AAAA-MM-DD] [--ate AAAA-MM-DD] [--videos]'); process.exit(2); } }
  for (const k of ['desde', 'ate']) if (op[k] && !/^\d{4}-\d{2}-\d{2}$/.test(op[k])) { console.error(`--${k} é um dia AAAA-MM-DD`); process.exit(2); }
  const g = spawnSync('git', ['-C', M, 'log', '--format=%ct%x09%s', '-E', '--grep=^v[0-9]+: '], { encoding: 'utf8', maxBuffer: 1e8 });
  if (g.status !== 0) { console.error(`não li o histórico do motor: ${String(g.stderr).trim()}`); process.exit(1); }
  const commits = g.stdout.split('\n').map((l) => { const [t, s] = l.split('\t'); const m = /^(v\d+): /.exec(s || ''); return m ? { v: idDe(m[1]), em: Number(t) * 1000, assunto: s } : null; }).filter(Boolean);
  const abertas = {};
  try { const st = JSON.parse(fs.readFileSync(path.join(CACHE, 'maestro.json'), 'utf8')); for (const [v, x] of Object.entries(st.videos || {})) if (x && Number(x.abertaEm) > 0 && idDe(v)) abertas[idDe(v)] = Number(x.abertaEm); } catch { /* sem o registro do maestro: sem horas por vídeo */ }
  let rodadas = []; try { rodadas = lerRodadas(fs.readFileSync(path.join(CACHE, 'rodadas.csv'), 'utf8')); } catch { /* ainda sem veredito registrado */ }
  const r = medir({ commits, abertas, rodadas, desde: op.desde || null, ate: op.ate || null });
  const periodo = op.desde || op.ate ? `${op.desde ? `de ${op.desde}` : 'do começo'}${op.ate ? ` até ${op.ate}` : ' até agora'}` : 'tudo o que há registrado';
  console.log(`Produção, ${periodo}: ${r.quantos} vídeo(s) fechado(s)\n`);
  if (r.quantos === 0) { console.log('nenhum commit "vN:" no período.'); return; }
  console.log('                        agora        linha de base   meta');
  console.log(`horas por vídeo (med.)  ${num(r.horasMediana).padEnd(12)} ${num(BASE.horas).padEnd(15)} < ${META.horas}     ${sinal(r.horasMediana, BASE.horas)}   (${r.comHoras} com a abertura registrada)`);
  console.log(`rodadas por vídeo (méd.) ${num(r.rodadasMedia).padEnd(11)} ${num(BASE.rodadas).padEnd(15)} ≤ ${META.rodadas}     ${sinal(r.rodadasMedia, BASE.rodadas)}   (${r.comRodadas} com a rodada registrada; ${r.ateDuas} fecharam em até 2)`);
  console.log(`melhor dia              ${String(r.melhorDia.quantos).padEnd(12)} ${String(BASE.melhorDia).padEnd(15)}         ${sinal(r.melhorDia.quantos, BASE.melhorDia, false)}   (${r.melhorDia.dia})`);
  console.log(`\nrodadas: ${Object.entries(r.distribuicao).map(([k, n]) => `${n} na ${k}`).join(', ') || 'sem dado'}`);
  if (r.comBloqueantesR1) console.log(`bloqueantes na rodada 1: média de ${num(r.bloqueantesR1Media)} (${r.comBloqueantesR1} vídeo(s))`);
  console.log(`por dia: ${Object.entries(r.porDia).sort().map(([d, n]) => `${d.slice(8)}/${d.slice(5, 7)}: ${n}`).join(', ')}`);
  const hist = lerHistorico(M), t = resumoTempos(hist, { ...limitesDoPeriodo(op.desde || null, op.ate || null), duracoes: duracoesDasNarracoes(path.join(M, 'audio'), new Set(hist.keys())) });
  for (const l of linhasDasEtapas(t)) console.log(l);
  let f = null; try { f = folgaDoMac(fs.readFileSync(path.join(CACHE, 'metricas.csv'), 'utf8'), { desde: op.desde || null, ate: op.ate || null }); } catch { /* sem as métricas do maestro */ }
  if (f) console.log(`Mac sem folga (menos de 15% do processador ocioso): ${Math.round((100 * f.semFolga) / f.medicoes)}% de ${f.medicoes} medições com conversa trabalhando; carga mediana ${num(f.cargaMediana)}`);
  const etapasDe = new Map(t.lista.map((x) => [x.v, x.etapas]));
  if (op.videos) { console.log(''); for (const x of r.videos) console.log(`${x.v.padEnd(5)} ${x.dia}  ${num(x.horas).padStart(6)} h  rodada ${x.rodadas ?? '?'} (${x.fonte})${x.bloqueantesR1 !== null ? `  bloqueantes na 1: ${x.bloqueantesR1}` : ''}${etapasDe.has(x.v) ? `  ${caminhoDasEtapas(etapasDe.get(x.v))}` : ''}`); }
  console.log(`\nlinha de base: ${BASE.quando}. A rodada dos vídeos mais antigos sai do assunto do commit; a dos novos, do veredito registrado.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) principal(process.argv.slice(2));
