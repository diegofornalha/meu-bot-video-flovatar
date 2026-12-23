#!/usr/bin/env node
// Monta uma vinheta da série (o vídeo pronto que entra em todo vídeo dela) a partir de uma animação e, se houver, de uma fala:
//
//   node ferramentas/vinheta.mjs fecho <animação.mp4> --voz <fala.mp3> [--entra 0.6]
//   node ferramentas/vinheta.mjs abertura <animação.mp4> [--som <efeitos.wav>]
//   node ferramentas/vinheta.mjs fecho            sem a animação: só diz o que a série tem hoje
//
// fecho = o fim de cada vídeo (tools/render.sh emenda); abertura = o começo do vídeo juntado (o juntar dos vídeos longos).
// O resultado vai para a pasta da série, no lugar que o perfil diz (vinhetas/fecho.mp4), já como o vídeo da série: a tela do
// formato, 30 quadros por segundo, yuv420p bt709, som mono a 44,1 kHz. A fala entra aos `--entra` segundos, com o volume
// acertado perto de −14 LUFS (o mesmo dos vídeos); sem fala, a faixa de som é silêncio. Com --som, a faixa é uma trilha
// pronta (os efeitos do ferramentas/efeitos.py, no tempo da animação): entra do começo, só com o pico levado a −5 dBFS,
// porque efeito solto não se mede como fala. A animação tem de vir no tamanho
// da tela: aqui nada é esticado nem cortado. A vinheta que já existia fica ao lado, como <nome>.antes.mp4.
// Os vídeos já renderizados não mudam: a vinheta nova entra no próximo render de cada um.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerPerfil, VINHETAS } from '../video-flovatar/perfil.mjs';
import { formatoPorNome, argumentos } from '../video-flovatar/tools/comum.mjs';
import { problemasDaVinheta, serieDaqui, sondar } from '../video-flovatar/tools/vinheta.mjs';

export const ALVO_LUFS = -14, PICO = -1.5, ENTRA = 0.6, FOLGA = 0.3, PICO_DO_SOM = -5;
const roda = (c, a) => spawnSync(c, a, { encoding: 'utf8', maxBuffer: 64e6 });
const til = p => String(p).replace(os.homedir(), '~');

/** O filtro do som da vinheta (puro): a fala com o volume medido, atrasada e completada com silêncio até o fim; sem fala, silêncio. */
export function filtroDoSom({ voz, medida, entra = ENTRA, duracao, som = null, ganho = 0 }) {
  // asetpts=N/SR/TB: depois do loudnorm o tempo das amostras vem torto, e o atrim cortava pelo tempo (comia o atraso da fala)
  const fim = `asetpts=N/SR/TB,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono,apad=whole_dur=${duracao.toFixed(3)},atrim=duration=${duracao.toFixed(3)},asetpts=N/SR/TB[a]`;
  if (som) return `[1:a]aresample=44100,volume=${ganho.toFixed(1)}dB,${fim}`;   // a trilha pronta: do começo, com um ganho só
  if (!voz) return `anullsrc=r=44100:cl=mono,${fim}`;
  const m = medida ? `:measured_I=${medida.input_i}:measured_TP=${medida.input_tp}:measured_LRA=${medida.input_lra}:measured_thresh=${medida.input_thresh}:offset=${medida.target_offset}` : '';
  return `[1:a]loudnorm=I=${ALVO_LUFS}:TP=${PICO}:LRA=11${m},aresample=44100,adelay=${Math.round(entra * 1000)}:all=1,${fim}`;
}
/** O filtro da imagem (puro): 30 qps, e a cor passada para bt709 quando a animação não diz que já é (quadros PNG juntados pelo ffmpeg saem em bt601). */
export const filtroDaImagem = cor => `[0:v]fps=30,${cor === 'bt709' ? '' : 'scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=tv:out_range=tv,'}format=yuv420p,setsar=1[v]`;
/** Por que a fala não cabe na animação (puro): null se cabe. */
export function falaNaoCabe({ fala, entra, duracao }) {
  const sobra = duracao - (entra + fala);
  return sobra >= FOLGA ? null : `a fala (${fala.toFixed(2)} s) entrando aos ${entra.toFixed(2)} s termina a ${Math.max(0, sobra).toFixed(2)} s do fim da animação (${duracao.toFixed(2)} s): precisa de ${FOLGA} s de folga. Entre mais cedo (--entra) ou use uma animação mais longa.`;
}

/** Monta a vinheta. Devolve { arquivo, duracao, lufs, pico, anterior }; o que impede vira erro. */
export function montarVinheta(qual, animacao, { voz = null, som = null, entra = ENTRA, env = process.env, perfil = lerPerfil(env), serie = serieDaqui(env, perfil) } = {}) {
  if (!VINHETAS.includes(qual)) throw new Error(`não existe a vinheta "${String(qual).slice(0, 30)}" (há: ${VINHETAS.join(', ')})`);
  const rel = perfil.vinhetas?.[qual]; if (!rel) throw new Error(`a série ${perfil.id} não tem a vinheta "${qual}" no perfil ("vinhetas")`);
  if (!fs.existsSync(serie)) throw new Error(`não achei a pasta da série: ${til(serie)}`);
  if (voz && som) throw new Error('use --voz (uma fala) ou --som (uma trilha pronta), não os dois');
  for (const f of [animacao, voz, som]) if (f && !fs.existsSync(f)) throw new Error(`não achei ${til(f)}`);
  if (!(entra >= 0 && entra <= 10)) throw new Error('--entra é em segundos, de 0 a 10');
  const fmt = formatoPorNome(perfil.formato), a = sondar(animacao);
  if (!a.video) throw new Error(`${til(animacao)} não tem faixa de vídeo`);
  if (a.video.width !== fmt.W || a.video.height !== fmt.H) throw new Error(`a animação tem ${a.video.width}×${a.video.height}, e os vídeos ${perfil.id} são ${fmt.W}×${fmt.H} (${fmt.nome}): renderize a animação nesse tamanho (aqui nada é esticado nem cortado)`);
  if (!(a.duracao >= 1 && a.duracao <= 30)) throw new Error(`a animação tem ${a.duracao} s (esperado de 1 a 30 s)`);
  let medida = null;
  if (voz) {
    const fala = sondar(voz); if (!fala.audio) throw new Error(`${til(voz)} não tem som`);
    const nao = falaNaoCabe({ fala: fala.duracao, entra, duracao: a.duracao }); if (nao) throw new Error(nao);
    const r = roda('ffmpeg', ['-hide_banner', '-nostats', '-i', voz, '-af', `loudnorm=I=${ALVO_LUFS}:TP=${PICO}:LRA=11:print_format=json`, '-f', 'null', '-']).stderr || '';
    try { medida = JSON.parse(r.slice(r.lastIndexOf('{'), r.lastIndexOf('}') + 1)); } catch { throw new Error('não consegui medir o volume da fala (ffmpeg loudnorm)'); }
  }
  let ganho = 0;
  if (som) {
    const t = sondar(som); if (!t.audio) throw new Error(`${til(som)} não tem som`);
    if (t.duracao > a.duracao + 0.05) throw new Error(`a trilha tem ${t.duracao.toFixed(2)} s e a animação ${a.duracao.toFixed(2)} s: a trilha não pode ser mais longa`);
    const m = /max_volume: (-?[\d.]+) dB/.exec(roda('ffmpeg', ['-hide_banner', '-nostats', '-i', som, '-af', 'volumedetect', '-f', 'null', '-']).stderr || '');
    if (!m || Number(m[1]) < -60) throw new Error(`a trilha ${til(som)} está muda`);
    ganho = PICO_DO_SOM - Number(m[1]);
  }
  const destino = path.join(serie, rel), novo = destino.replace(/\.mp4$/, '.novo.mp4');
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const args = ['-v', 'error', '-y', '-i', animacao, ...(voz || som ? ['-i', voz || som] : []), '-filter_complex', `${filtroDaImagem(a.video.color_space)};${filtroDoSom({ voz, medida, entra, duracao: a.duracao, som, ganho })}`, '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709',
    '-c:a', 'aac', '-b:a', '192k', '-t', a.duracao.toFixed(3), '-movflags', '+faststart', '-f', 'mp4', novo];
  const r = roda('ffmpeg', args);
  if (r.status !== 0 || !fs.existsSync(novo)) { fs.rmSync(novo, { force: true }); throw new Error(`o ffmpeg não montou a vinheta: ${(r.stderr || '').trim().split('\n').slice(-2).join(' · ').slice(0, 300)}`); }
  // a conferência do que saiu: serve de vinheta, tem a duração da animação e, com fala, o volume dos vídeos
  const s = sondar(novo), p = problemasDaVinheta(s, [fmt.W, fmt.H]);
  if (Math.abs(s.duracao - a.duracao) > 0.1) p.push(`saiu com ${s.duracao.toFixed(2)} s, e a animação tem ${a.duracao.toFixed(2)} s`);
  const medido = roda('ffmpeg', ['-hide_banner', '-nostats', '-i', novo, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr || '';
  const fim = medido.slice(medido.lastIndexOf('Summary:')), num = re => { const m = re.exec(fim); return m ? Number(m[1]) : NaN; };
  const lufs = voz ? num(/I:\s+(-?[\d.]+) LUFS/) : null, pico = voz || som ? num(/Peak:\s+(-?[\d.]+) dBFS/) : null;
  if (som && !(pico <= -1 && pico >= PICO_DO_SOM - 3)) p.push(`a trilha ficou com pico de ${pico} dBFS (esperado perto de ${PICO_DO_SOM})`);
  if (voz && !(Math.abs(lufs - ALVO_LUFS) <= 2)) p.push(`a fala ficou em ${lufs} LUFS (esperado perto de ${ALVO_LUFS})`);
  if (voz && !(pico <= -1)) p.push(`pico de ${pico} dBFS (esperado até −1)`);
  if (p.length) { fs.rmSync(novo, { force: true }); throw new Error(`a vinheta montada não serve: ${p.join('; ')}`); }
  let anterior = null;
  if (fs.existsSync(destino)) { anterior = destino.replace(/\.mp4$/, '.antes.mp4'); fs.renameSync(destino, anterior); }
  fs.renameSync(novo, destino);
  fs.writeFileSync(destino.replace(/\.mp4$/, '.json'), JSON.stringify({ vinheta: qual, formato: fmt.nome, duracao: Number(s.duracao.toFixed(3)), animacao: path.basename(animacao), voz: voz ? path.basename(voz) : null, som: som ? path.basename(som) : null, entra: voz ? entra : null, lufs, pico }, null, 2) + '\n');
  return { arquivo: destino, duracao: s.duracao, lufs, pico, anterior };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { opt, pos } = argumentos(process.argv.slice(2)), [qual, animacao] = pos;
  const uso = () => { console.error(`uso: node ferramentas/vinheta.mjs ${VINHETAS.join('|')} [<animação.mp4> [--voz <fala.mp3> [--entra ${ENTRA}] | --som <efeitos.wav>]] [--serie <pasta>]`); process.exit(2); };
  if (!VINHETAS.includes(qual)) uso();
  try {
    const env = opt.serie ? { ...process.env, SERIE_DIR: opt.serie } : process.env, perfil = lerPerfil(env), serie = serieDaqui(env, perfil);
    if (!animacao) {
      const rel = perfil.vinhetas?.[qual]; if (!rel) { console.log(`a série ${perfil.id} não tem a vinheta "${qual}"`); process.exit(1); }
      const f = path.join(serie, rel); if (!fs.existsSync(f)) { console.log(`falta montar: ${til(f)}`); process.exit(1); }
      const s = sondar(f), p = problemasDaVinheta(s, (x => [x.W, x.H])(formatoPorNome(perfil.formato)));
      console.log(`${til(f)}: ${s.duracao.toFixed(2)} s${p.length ? `\n✗ ${p.join('\n✗ ')}` : ', serve'}`); process.exit(p.length ? 1 : 0);
    }
    const v = montarVinheta(qual, animacao, { voz: opt.voz || null, som: opt.som || null, entra: opt.entra === undefined ? ENTRA : Number(opt.entra), env, perfil, serie });
    console.log(`${qual}: ${til(v.arquivo)} (${v.duracao.toFixed(2)} s${v.lufs !== null ? `, fala em ${v.lufs} LUFS, pico ${v.pico} dBFS` : v.pico !== null ? `, com a trilha de efeitos, pico ${v.pico} dBFS` : ', sem som'})`);
    if (v.anterior) console.log(`a de antes ficou em ${til(v.anterior)}`);
    console.log(qual === 'fecho' ? 'Os vídeos já renderizados não mudam: a vinheta entra no próximo render de cada um.' : 'Os vídeos já juntados não mudam: a abertura entra na próxima vez que o capítulo for juntado.');
  } catch (e) { console.error(e.message); process.exit(1); }
}
