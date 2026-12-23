#!/usr/bin/env node
// Onde fica cada coisa de um vídeo da série, vista deste clone (o motor). As outras ferramentas de produção leem daqui.
//
//   node ferramentas/onde.mjs v009            tudo: narração, tempos, roteiro, história, pasta de entrega, mp4
//   node ferramentas/onde.mjs v009 mp4        só um campo (v, audio, slug, mp3, tempos, trechos, roteiro, texto,
//                                             historia, pasta, saida, mp4); sai com 1 se o campo está vazio
//
// A série: SERIE_DIR (ou VIDEOS_DIR); sem elas, a pasta de cima se este clone se chama "motor", ou ~/Desktop/vídeos/flovatar
// (onde motor/ é um atalho para o clone). Narração em <série>/motor/audio/NNN_slug.mp3, vídeo vNNN (o mesmo número),
// entrega em <série>/entregas/3-videos/<livro>/cap-CC/<slug>.mp4 (série no arranjo de antes: <série>/LDM/…).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SERIE_PADRAO, pastaDoVideo, pastaDe, vDe } from '../video-flovatar/serie.mjs';
import { lerPerfil } from '../video-flovatar/perfil.mjs';

const casa = (p) => String(p).replace(/^~/, os.homedir());
/** Este clone (a raiz do repositório): é onde se faz commit. */
export const M = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** A pasta da série. */
export const serieDaqui = () => casa(process.env.SERIE_DIR || process.env.VIDEOS_DIR || (path.basename(M) === 'motor' ? path.dirname(M) : SERIE_PADRAO));
/** Os rascunhos, os vereditos e as medidas da produção (fora do repositório): SERIE_CACHE, ou a pasta que o perfil da série diz ("cache"). */
export const cacheDaqui = () => casa(process.env.SERIE_CACHE || lerPerfil().cache);
/** "v9" ou "v009" → "v009"; null se não é um vídeo (o "v" é obrigatório: 9 sozinho pode ser rodada ou narração). */
export const idDe = (v) => (/^v\d{1,4}$/.test(String(v || '')) ? vDe(v) : null);

/** Onde fica tudo do vídeo `v`. Devolve { ok, v, audio, slug, mp3, tempos, trechos, roteiro, texto, historia, pasta, saida, mp4 } ou { ok: false, erro }. */
export function ondeFica(v, serie = serieDaqui()) {
  const id = idDe(v);
  if (!id) return { ok: false, erro: 'o vídeo é vNNN (ex.: v009)' };
  const n = Number(id.slice(1)), motor = path.join(serie, 'motor'), audios = pastaDe(serie, 'audios');
  const lista = (d) => { try { return fs.readdirSync(d).sort(); } catch { return []; } };
  const mp3 = lista(audios).find((f) => { const x = /^(\d{1,4})_(.+)\.mp3$/.exec(f); return x && Number(x[1]) === n; });
  if (!mp3) return { ok: false, v: id, erro: `não achei a narração ${String(n).padStart(3, '0')}_*.mp3 em ${audios}` };
  const base = mp3.replace(/\.mp3$/, ''), slug = base.replace(/^\d+_/, ''), pasta = pastaDoVideo(serie, slug);
  const feito = lista(pasta).filter((f) => f.endsWith('.mp4'))[0];
  const cap = /^(.+?)-(\d{2})(?:-|$)/.exec(slug), nnn = String(n).padStart(3, '0');
  const h = lista(path.join(motor, 'historias')).find((d) => d.startsWith(`${nnn}-`));
  const se = (f) => (fs.existsSync(f) ? f : null);
  return {
    ok: true, v: id, audio: n, slug,
    mp3: path.join(audios, mp3), tempos: se(path.join(audios, `${base}_timestamps.json`)), trechos: se(path.join(audios, `${base}_trechos.json`)),
    roteiro: se(path.join(motor, 'roteiros', `${base}.txt`)),
    texto: cap ? se(path.join(motor, 'referencia', 'texto', `${cap[1].replace(/-/g, '')}${Number(cap[2])}.txt`)) : null,
    historia: path.join(motor, 'historias', h || (cap ? `${nnn}-${cap[1]}-${cap[2]}` : `${nnn}-${slug}`)), historiaExiste: !!h,
    pasta, saida: path.join(pasta, `${slug}.mp4`), mp4: feito ? path.join(pasta, feito) : null,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [v, campo] = process.argv.slice(2), o = ondeFica(v);
  if (!o.ok) { console.error(`${o.erro}\nuso: onde.mjs vNNN [campo]`); process.exit(2); }
  if (campo) { if (!(campo in o) || o[campo] === null || o[campo] === false) process.exit(1); console.log(String(o[campo])); } else {
    const til = (p) => (typeof p === 'string' ? p.replace(os.homedir(), '~') : p);
    for (const k of ['v', 'mp3', 'tempos', 'trechos', 'roteiro', 'texto', 'historia', 'pasta', 'saida', 'mp4']) console.log(`${k.padEnd(9)}${o[k] === null ? '(não há)' : til(o[k])}${k === 'historia' && !o.historiaExiste ? '   (ainda não existe: crie com este nome)' : ''}`);
  }
}
