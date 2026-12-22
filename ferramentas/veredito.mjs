#!/usr/bin/env node
// O veredito de uma rodada de revisão, em formato fixo. Quem roda é o REVISOR, ao terminar a rodada:
//
//   node ferramentas/veredito.mjs vNNN <rodada> APROVADO
//   node ferramentas/veredito.mjs vNNN <rodada> REPROVADO --bloqueantes <quantos> [--parecer <arquivo.md>]
//
// Grava em ~/.cache/videos-flovatar-chat/rev<NNN>/r<rodada>/:
//   VEREDITO.json   { video, rodada, veredito, md5 (do mp4 que foi revisto), mp4, bloqueantes, parecer, em }
//   assinatura.bin  a assinatura do mp4 revisto: é o "antes" do `olhar.mjs --antes` na rodada seguinte
// e uma linha em ~/.cache/videos-flovatar-chat/rodadas.csv (a medida de rodadas por vídeo sai dali: medida.mjs).
//
//   node ferramentas/veredito.mjs --confere vNNN
//       usado pelo pronto.sh commit: sai com 0 e escreve a rodada se há APROVADO para o mp4 que está na pasta agora
//       (mesmo md5); senão sai com 1 e diz o que falta. Vídeo aprovado é o vídeo do commit, não um parecido.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cacheDaqui, idDe, ondeFica } from './onde.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const CACHE = cacheDaqui();
export const CABECALHO = 'em,video,rodada,veredito,bloqueantes,md5';

/** A pasta da rodada: rev<NNN>/r<K> (o número do vídeo sem o "v"). */
export const pastaDaRodada = (cache, v, rodada) => path.join(cache, `rev${v.slice(1)}`, `r${rodada}`);

/** Confere o pedido. Devolve { ok, v, rodada, veredito, bloqueantes } ou { ok: false, erro }. */
export function lerPedido({ v, rodada, veredito, bloqueantes }) {
  const id = idDe(v);
  if (!id) return { ok: false, erro: 'o vídeo é vNNN (ex.: v009)' };
  const k = Number(rodada);
  if (!Number.isInteger(k) || k < 1 || k > 30) return { ok: false, erro: 'a rodada é um número a partir de 1' };
  const ver = String(veredito || '').toUpperCase();
  if (ver !== 'APROVADO' && ver !== 'REPROVADO') return { ok: false, erro: 'o veredito é APROVADO ou REPROVADO' };
  const n = bloqueantes === undefined ? (ver === 'APROVADO' ? 0 : NaN) : Number(bloqueantes);
  if (!Number.isInteger(n) || n < 0) return { ok: false, erro: 'REPROVADO pede --bloqueantes <quantos> (um número)' };
  if (ver === 'APROVADO' && n !== 0) return { ok: false, erro: 'APROVADO com bloqueante aberto não existe: ou é REPROVADO, ou o item vai para os não bloqueantes' };
  if (ver === 'REPROVADO' && n === 0) return { ok: false, erro: 'REPROVADO sem bloqueante não existe: diga quantos são (--bloqueantes N), cada um com instante e o que se vê' };
  return { ok: true, v: id, rodada: k, veredito: ver, bloqueantes: n };
}

/** A linha do rodadas.csv. */
export const linhaCsv = (x) => [x.em, x.video, x.rodada, x.veredito, x.bloqueantes, x.md5].join(',');

/**
 * Há APROVADO para este md5? `vereditos` = os VEREDITO.json do vídeo. Devolve { ok, rodada } ou { ok: false, motivo }.
 * Vale a rodada mais alta: um REPROVADO depois de um APROVADO do mesmo arquivo derruba a aprovação.
 */
export function aprovadoPara(md5, vereditos) {
  const lista = [...vereditos].filter((x) => x && Number.isInteger(x.rodada)).sort((a, b) => b.rodada - a.rodada);
  if (lista.length === 0) return { ok: false, motivo: 'nenhum veredito registrado para este vídeo: o REVISOR registra com `node ferramentas/veredito.mjs vNNN <rodada> APROVADO` ao aprovar' };
  const u = lista[0];
  if (u.veredito !== 'APROVADO') return { ok: false, motivo: `a última rodada registrada (${u.rodada}) é ${u.veredito}: falta a rodada seguinte` };
  if (u.md5 !== md5) return { ok: false, motivo: `o mp4 da pasta mudou depois do APROVADO da rodada ${u.rodada} (aprovado ${String(u.md5).slice(0, 8)}, agora ${md5.slice(0, 8)}): o revisor confere a versão nova (olhar.mjs --antes mostra só o que mudou) e registra de novo` };
  return { ok: true, rodada: u.rodada };
}

const mp4De = (v) => { const o = ondeFica(v); return o.ok ? o.mp4 : null; };
const pastaDe = (v) => { const o = ondeFica(v); return o.ok ? o.pasta : o.erro; };
const md5De = (f) => createHash('md5').update(fs.readFileSync(f)).digest('hex');
function vereditosDe(v) {
  const base = path.join(CACHE, `rev${v.slice(1)}`); const out = [];
  let pastas = []; try { pastas = fs.readdirSync(base); } catch { /* sem revisão */ }
  for (const p of pastas) { if (!/^r\d+$/.test(p)) continue; try { out.push(JSON.parse(fs.readFileSync(path.join(base, p, 'VEREDITO.json'), 'utf8'))); } catch { /* rodada sem veredito */ } }
  return out;
}

function principal(argv) {
  if (argv[0] === '--confere') {
    const v = idDe(argv[1]); const f = v ? mp4De(v) : null;
    if (!f) { console.log(v ? `não achei o mp4 de ${v} em ${pastaDe(v)}` : 'o vídeo é vNNN (ex.: v009)'); process.exit(1); }
    const r = aprovadoPara(md5De(f), vereditosDe(v));
    console.log(r.ok ? String(r.rodada) : r.motivo); process.exit(r.ok ? 0 : 1);
  }
  const op = {}; const pos = [];
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--bloqueantes' || argv[i] === '--parecer') op[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
  const p = lerPedido({ v: pos[0], rodada: pos[1], veredito: pos[2], bloqueantes: op.bloqueantes });
  if (!p.ok) { console.error(`${p.erro}\nuso: veredito.mjs vNNN <rodada> APROVADO | REPROVADO --bloqueantes N [--parecer arquivo.md]`); process.exit(2); }
  const f = mp4De(p.v);
  if (!f) { console.error(`não achei o mp4 de ${p.v} em ${pastaDe(p.v)}`); process.exit(1); }
  const dir = pastaDaRodada(CACHE, p.v, p.rodada);
  fs.mkdirSync(dir, { recursive: true });
  const reg = { video: p.v, rodada: p.rodada, veredito: p.veredito, md5: md5De(f), mp4: path.basename(f), bloqueantes: p.bloqueantes, parecer: op.parecer || null, em: new Date().toISOString() };
  // A assinatura do que foi revisto (o "antes" da rodada seguinte). Sem ela a rodada seguinte olha o vídeo inteiro.
  const a = spawnSync(process.execPath, [path.join(AQUI, 'olhar.mjs'), f, '--assinatura', path.join(dir, 'assinatura.bin')], { encoding: 'utf8' });
  if (a.status !== 0) console.error(`aviso: não gravei a assinatura do vídeo (${String(a.stderr || '').trim().split('\n').pop()})`);
  fs.writeFileSync(path.join(dir, 'VEREDITO.json'), `${JSON.stringify(reg, null, 1)}\n`);
  const csv = path.join(CACHE, 'rodadas.csv');
  if (!fs.existsSync(csv)) fs.writeFileSync(csv, `${CABECALHO}\n`);
  fs.appendFileSync(csv, `${linhaCsv(reg)}\n`);
  console.log(`${p.v} rodada ${p.rodada}: ${p.veredito}${p.bloqueantes ? ` (${p.bloqueantes} bloqueante(s))` : ''}, mp4 ${reg.md5.slice(0, 8)}`);
  console.log(`registrado em ${path.join(dir, 'VEREDITO.json')}`);
  if (p.veredito === 'REPROVADO' && a.status === 0) console.log(`na rodada ${p.rodada + 1}, para ver só o que mudou: node ferramentas/olhar.mjs "${f}" <pasta> --antes "${path.join(dir, 'assinatura.bin')}"`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) principal(process.argv.slice(2));
