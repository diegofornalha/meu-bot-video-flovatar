// tools/vinheta.mjs — as vinhetas da série: vídeos prontos que entram em todo vídeo dela.
//   fecho      no fim de cada vídeo (quem põe é o tools/render.sh; o tools/med.mjs conta com ele na duração)
//   abertura   no começo do vídeo juntado (quem põe é o juntar dos vídeos longos)
// O perfil da série diz quais ela tem e onde ("vinhetas": { "fecho": "vinhetas/fecho.mp4" }, caminho dentro da pasta da
// série). O arquivo nunca fica no repositório (áudio e vídeo não entram nele): mora na pasta da série, e quem o monta é
// o ferramentas/vinheta.mjs. Num computador sem a pasta da série (o módulo instalado, o CI) não há vinheta e nada muda.
//
//   node tools/vinheta.mjs fecho [--formato vertical|horizontal | --cena <pasta>]
//       escreve o arquivo e sai com 0; sai com 1, sem dizer nada, se a série não tem essa vinheta; sai com 3 e o motivo
//       se ela devia estar lá e não dá para usar (falta o arquivo, tamanho errado, sem som)
//   SEM_VINHETA=1   desliga (uma cena de teste renderizada num computador que tem a série)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerPerfil, VINHETAS } from '../perfil.mjs';
import { RAIZ, argumentos, formatoDe, formatoPorNome } from './comum.mjs';

const casa = p => String(p).replace(/^~(?=$|\/)/, os.homedir());
/** A pasta da série vista das ferramentas: SERIE_DIR (ou VIDEOS_DIR), a pasta de cima se o clone se chama "motor", ou a do perfil. */
export function serieDaqui(env = process.env, perfil = lerPerfil(env)) {
  const repo = path.dirname(RAIZ);
  return casa(env.SERIE_DIR || env.VIDEOS_DIR || (path.basename(repo) === 'motor' ? path.dirname(repo) : perfil.serie));
}
/** A vinheta `qual` desta série: null se ela não tem (o perfil não diz, SEM_VINHETA, ou este computador não tem a pasta da série); senão { arquivo, existe }. */
export function vinhetaDe(qual, { env = process.env, perfil = lerPerfil(env), serie = serieDaqui(env, perfil) } = {}) {
  if (!VINHETAS.includes(qual)) throw new Error(`vinheta: não existe "${String(qual).slice(0, 30)}" (há: ${VINHETAS.join(', ')})`);
  const rel = perfil.vinhetas?.[qual];
  if (!rel || env.SEM_VINHETA || !fs.existsSync(path.join(serie, 'entregas'))) return null;
  const arquivo = path.join(serie, rel);
  return { arquivo, existe: fs.existsSync(arquivo) };
}
/** O que o ffprobe diz de um arquivo: { video, audio, duracao }. */
export function sondar(arquivo) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', arquivo], { encoding: 'utf8' });
  let j = {}; try { j = JSON.parse(r.stdout || '{}'); } catch { /* arquivo que o ffprobe não lê */ }
  const de = t => (j.streams || []).find(s => s.codec_type === t) || null;
  return { video: de('video'), audio: de('audio'), duracao: Number(j.format?.duration) };
}
/** Por que uma vinheta não serve (puro): ela emenda no vídeo sem conversão de tela, então tem de vir no tamanho e no ritmo dele, e com som. */
export function problemasDaVinheta({ video, audio, duracao }, [W, H]) {
  const p = [];
  if (!video) return ['não tem faixa de vídeo'];
  if (video.codec_name !== 'h264' || video.pix_fmt !== 'yuv420p') p.push(`vídeo em ${video.codec_name} ${video.pix_fmt} (esperado h264 yuv420p)`);
  if (video.width !== W || video.height !== H) p.push(`tamanho ${video.width}×${video.height} (esperado ${W}×${H})`);
  if (video.r_frame_rate !== '30/1') p.push(`${video.r_frame_rate} quadros por segundo (esperado 30)`);
  if (!audio) p.push('não tem faixa de áudio (a vinheta sem fala leva uma faixa de silêncio)');
  if (!(duracao >= 1 && duracao <= 30)) p.push(`duração de ${Number.isFinite(duracao) ? duracao.toFixed(1) : '?'} s (esperado de 1 a 30 s)`);
  return p;
}
/** A vinheta pronta para usar num vídeo do formato `fmt`: null se a série não tem; { arquivo, duracao } se serve; erro com o motivo se devia servir e não serve. */
export function vinhetaPronta(qual, fmt, o = {}) {
  const v = vinhetaDe(qual, o); if (!v) return null;
  const til = v.arquivo.replace(os.homedir(), '~');
  if (!v.existe) throw new Error(`falta a vinheta (${qual}) da série: ${til}\n  monte com: node ferramentas/vinheta.mjs ${qual} <animação.mp4>   (SEM_VINHETA=1 segue sem ela)`);
  const s = sondar(v.arquivo), p = problemasDaVinheta(s, [fmt.W, fmt.H]);
  if (p.length) throw new Error(`a vinheta (${qual}) ${til} não serve para um vídeo ${fmt.nome}: ${p.join('; ')}`);
  return { arquivo: v.arquivo, duracao: s.duracao };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { opt, pos } = argumentos(process.argv.slice(2));
  if (!VINHETAS.includes(pos[0])) { console.error(`uso: node tools/vinheta.mjs ${VINHETAS.join('|')} [--formato vertical|horizontal | --cena <pasta>]`); process.exit(2); }
  try {
    const fmt = opt.cena ? formatoDe(opt.cena) : formatoPorNome(opt.formato), v = vinhetaPronta(pos[0], fmt);
    if (!v) process.exit(1);
    console.log(v.arquivo);
  } catch (e) { console.error(e.message); process.exit(3); }
}
