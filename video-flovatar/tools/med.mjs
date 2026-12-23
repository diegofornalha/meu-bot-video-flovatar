// tools/med.mjs — confere um MP4 já renderizado (o que o revisor conferia à mão, item "Técnica"):
//   node tools/med.mjs video.mp4 [--audio narracao.mp3] [--sem-vinheta]
// decodifica sem erro; h264 yuv420p no tamanho do formato (1080×1920 no vertical, 1920×1080 no horizontal) a 30 fps; tem áudio; volume perto de −14 LUFS (±2) com pico ≤ −1 dBFS;
// com --audio, duração = áudio + 0,8 s (±0,15), mais a vinheta do fim se a série tem uma (tools/vinheta.mjs; --sem-vinheta
// para um vídeo que não leva: a parte de um vídeo longo já leva o perfil dela). Cada problema sai numa linha "✗ …"; sem problema, termina em "OK: …".
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { argumentos, formatoDe, formatoPorNome } from './comum.mjs';
import { vinhetaPronta } from './vinheta.mjs';

/** Os problemas de um vídeo a partir do que o ffprobe/ffmpeg disseram (puro). */
export function problemasDoVideo({ erros = '', video, audio, duracao, lufs, pico, audioFonte, tamanho = [1080, 1920], fecho = 0 }) {
  const p = [];
  if (erros.trim()) p.push(`o vídeo não decodifica limpo: ${erros.trim().split('\n')[0].slice(0, 160)}`);
  if (!video) p.push('o arquivo não tem faixa de vídeo');
  else {
    if (video.codec_name !== 'h264') p.push(`vídeo em ${video.codec_name} (esperado h264)`);
    if (video.width !== tamanho[0] || video.height !== tamanho[1]) p.push(`tamanho ${video.width}×${video.height} (esperado ${tamanho[0]}×${tamanho[1]})`);
    if (video.pix_fmt !== 'yuv420p') p.push(`formato de pixel ${video.pix_fmt} (esperado yuv420p)`);
    if (video.r_frame_rate !== '30/1') p.push(`${video.r_frame_rate} quadros por segundo (esperado 30)`);
  }
  if (!audio) p.push('o arquivo não tem faixa de áudio');
  else {
    if (Number.isFinite(lufs) && Math.abs(lufs + 14) > 2) p.push(`volume ${lufs.toFixed(1)} LUFS (esperado perto de −14)`);
    if (Number.isFinite(pico) && pico > -1) p.push(`pico de ${pico.toFixed(1)} dBFS (esperado até −1)`);
  }
  // com a vinheta do fim (fecho = a duração dela), o vídeo é o corpo de sempre mais ela inteira
  const esperado = audioFonte + 0.8 + fecho, conta = fecho > 0 ? `o áudio + 0,8 s + a vinheta do fim (${fecho.toFixed(2)} s)` : 'o áudio + 0,8 s';
  if (audioFonte > 0 && Math.abs(duracao - esperado) > (fecho > 0 ? 0.2 : 0.15)) p.push(`duração ${duracao.toFixed(2)} s, mas ${conta} = ${esperado.toFixed(2)} s`);
  return p;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { opt, pos } = argumentos(process.argv.slice(2), ['--sem-vinheta']), v = pos[0];
  if (!v || !fs.existsSync(v)) { console.error('uso: node tools/med.mjs video.mp4 [--audio narracao.mp3] [--cena <pasta da cena> | --formato vertical|horizontal] [--sem-vinheta]'); process.exit(2); }
  // o tamanho esperado é o do formato da cena (--cena lê o usa.json dela); sem dizer, vertical
  let fmt; try { fmt = opt.cena ? formatoDe(opt.cena) : formatoPorNome(opt.formato); } catch (e) { console.error(e.message); process.exit(2); }
  // a vinheta do fim só conta na conferência da duração (com --audio); se a série devia ter e ela não serve, é um problema do vídeo
  let fecho = 0, semFecho = null;
  if (opt.audio && !opt['sem-vinheta']) try { fecho = vinhetaPronta('fecho', fmt)?.duracao || 0; } catch (e) { semFecho = e.message.split('\n')[0]; }
  const roda = (c, a) => spawnSync(c, a, { encoding: 'utf8', maxBuffer: 64e6 });
  const sonda = JSON.parse(roda('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', v]).stdout || '{}');
  const dur = f => Number(roda('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout);
  const erros = roda('ffmpeg', ['-v', 'error', '-i', v, '-f', 'null', '-']).stderr || '';
  const som = roda('ffmpeg', ['-hide_banner', '-nostats', '-i', v, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr || '';
  const fim = som.slice(som.lastIndexOf('Summary:')), num = re => { const m = re.exec(fim); return m ? Number(m[1]) : NaN; };
  const dados = { erros, video: (sonda.streams || []).find(s => s.codec_type === 'video'), audio: (sonda.streams || []).find(s => s.codec_type === 'audio'),
    duracao: Number(sonda.format?.duration), lufs: num(/I:\s+(-?[\d.]+) LUFS/), pico: num(/Peak:\s+(-?[\d.]+) dBFS/), audioFonte: opt.audio ? dur(opt.audio) : 0, tamanho: [fmt.W, fmt.H], fecho };
  const p = problemasDoVideo(dados); if (semFecho) p.push(semFecho);
  for (const x of p) console.log(`✗ ${x}`);
  if (!p.length) console.log(`OK: h264 yuv420p ${fmt.W}×${fmt.H} a 30 fps, ${dados.duracao.toFixed(2)} s, ${Number.isFinite(dados.lufs) ? dados.lufs.toFixed(1) : '?'} LUFS, pico ${Number.isFinite(dados.pico) ? dados.pico.toFixed(1) : '?'} dBFS${fecho > 0 ? `, com a vinheta do fim (${fecho.toFixed(2)} s)` : ''}`);
  process.exit(p.length ? 1 : 0);
}
