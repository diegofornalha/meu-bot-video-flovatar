#!/usr/bin/env node
// Prepara o que se olha num vídeo da série, para quem enxerga pela ferramenta de imagem (mcp__imagem__ver_imagem no
// chat do app; Read no terminal). Não decide nada: só corta o vídeo em imagens e diz quais olhar.
//
//   node ferramentas/olhar.mjs <mp4> <pasta de saída>
//       o vídeo inteiro: folhas de contato (1 quadro por segundo, 20 por folha) e uma tira por plano
//       (2 a 4 quadros lado a lado: começo, meio e fim do plano).
//   node ferramentas/olhar.mjs <mp4> <pasta de saída> --antes <mp4 anterior | assinatura.bin>
//       só o que mudou desde a versão anterior: a tira de cada plano mexido (com os quadros do trecho que mudou), a
//       dos planos vizinhos e, para quadro isolado (até 3 quadros, como um clarão no corte), folhas com o quadro de
//       antes, o que mudou e o de depois.
//   node ferramentas/olhar.mjs <mp4> --assinatura <arquivo.bin>
//       só grava a assinatura do vídeo (o veredito.mjs guarda uma por rodada: é o "antes" da rodada seguinte).
//
// Precisa do ffmpeg e do ffprobe. Roda com prioridade baixa (nice), porque a máquina costuma estar renderizando.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ALT, LARG, QPS, cortes, instantes, instantesDoIsolado, instantesDoMexido, isolado, mexidos, oQueOlhar, planos, quadros, seg, seg2 } from './olhar-core.mjs';

const ff = (args, opt = {}) => spawnSync('nice', ['-n', '10', 'ffmpeg', '-v', 'error', '-nostdin', ...args], { maxBuffer: 256 * 1024 * 1024, ...opt });

/** A duração do vídeo, em segundos. */
export function duracaoDe(mp4) {
  const s = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], { encoding: 'utf8' });
  const d = Number(s.trim());
  if (!Number.isFinite(d) || d <= 0) throw new Error(`não li a duração de ${mp4}`);
  return d;
}

/** A assinatura de um mp4 (ou a que já está num .bin). */
export function assinaturaDe(arquivo) {
  if (/\.bin$/i.test(arquivo)) return fs.readFileSync(arquivo);
  const r = ff(['-i', arquivo, '-an', '-vf', `fps=${QPS},scale=${LARG}:${ALT}:flags=area,format=gray`, '-f', 'rawvideo', '-']);
  if (r.status !== 0 || !r.stdout || quadros(r.stdout) === 0) throw new Error(`não consegui ler ${arquivo}: ${String(r.stderr || '').trim().split('\n').pop() || 'ffmpeg falhou'}`);
  return r.stdout;
}

/** Uma tira: os quadros de `ts` (s) lado a lado, 320×568 cada. */
function tira(mp4, ts, saida) {
  const entradas = ts.flatMap((t) => ['-ss', String(t), '-i', mp4]);
  const filtro = `${ts.map((_, i) => `[${i}:v]scale=320:568[q${i}]`).join(';')};${ts.map((_, i) => `[q${i}]`).join('')}hstack=inputs=${ts.length}`;
  const r = ff(['-y', ...entradas, '-filter_complex', filtro, '-frames:v', '1', '-q:v', '4', saida]);
  if (r.status !== 0) throw new Error(`não gerei ${saida}: ${String(r.stderr || '').trim().split('\n').pop()}`);
}

function principal(argv) {
  const pos = []; const op = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--antes' || argv[i] === '--assinatura') op[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
  const [mp4, pasta] = pos;
  if (!mp4 || (!pasta && !op.assinatura) || (op.antes === undefined && argv.includes('--antes'))) {
    console.error('uso: olhar.mjs <mp4> <pasta de saída> [--antes <mp4 anterior | assinatura.bin>]\n     olhar.mjs <mp4> --assinatura <arquivo.bin>'); process.exit(2);
  }
  if (!fs.existsSync(mp4)) { console.error(`não achei ${mp4}`); process.exit(2); }
  const agora = assinaturaDe(mp4);
  if (op.assinatura) { fs.mkdirSync(path.dirname(path.resolve(op.assinatura)), { recursive: true }); fs.writeFileSync(op.assinatura, agora); if (!pasta) { console.log(`assinatura: ${op.assinatura}`); return; } }
  const dur = duracaoDe(mp4);
  const ps = planos(cortes(agora), dur);
  fs.mkdirSync(pasta, { recursive: true });
  const nome = (p) => path.join(pasta, `plano_${String(p.n).padStart(2, '0')}_${p.de.toFixed(1)}-${p.ate.toFixed(1)}.jpg`);
  const quais = (p) => instantes(p).map((t) => seg(t)).join(' · ');

  if (op.antes) {
    if (!fs.existsSync(op.antes)) { console.error(`não achei a versão anterior (${op.antes}): olhe o vídeo inteiro, sem --antes`); process.exit(2); }
    const todos = mexidos(assinaturaDe(op.antes), agora);
    console.log(`${path.basename(mp4)}: ${seg(dur)} s, ${ps.length} planos`);
    if (todos.length === 0) { console.log('nada mudou em relação à versão anterior: os dois vídeos mostram o mesmo.'); return; }
    for (const f of fs.readdirSync(pasta)) if (/^(isolados_\d+|plano_\d+_[\d.]+-[\d.]+)\.jpg$/.test(f)) fs.unlinkSync(path.join(pasta, f));
    const soltos = todos.filter(isolado), trechos = todos.filter((x) => !isolado(x));
    const olhar = oQueOlhar(ps, trechos);
    if (trechos.length) {
      console.log(`mudou em ${trechos.length} trecho(s): ${trechos.map((x) => `${seg(x.de)}–${seg(x.ate)} s`).join('; ')}`);
      console.log(`\nolhe estas ${olhar.length} tiras (os quadros lado a lado, nos instantes indicados):`);
      for (const p of olhar) {
        const ts = p.motivo === 'mudou' ? instantesDoMexido(p) : instantes(p);
        tira(mp4, ts, nome(p));
        const porque = p.motivo === 'mudou' ? `MUDOU em ${p.trechos.map((x) => `${seg(x.de)}–${seg(x.ate)}`).join(', ')} s` : 'vizinho de plano mexido (não mudou: confira a passagem de um para o outro)';
        console.log(`  ${nome(p)}   plano ${p.n}, ${seg(p.de)}–${seg(p.ate)} s; quadros em ${ts.map(seg).join(' · ')} s; ${porque}`);
      }
    }
    if (soltos.length) {
      // Quadro isolado: uma linha por quadro (antes | o que mudou | depois), quatro linhas por folha.
      console.log(`\n${soltos.length} quadro(s) isolado(s) mudaram (até 3 quadros cada, em geral o primeiro quadro de um plano): ${soltos.map((x) => seg2(x.de)).join(' · ')} s`);
      console.log('olhe as folhas (cada linha: o quadro de antes, o que mudou, o de depois; de cima para baixo na ordem acima):');
      for (let i = 0; i < soltos.length; i += 4) {
        const grupo = soltos.slice(i, i + 4); const linhas = [];
        grupo.forEach((x, k) => { const f = path.join(pasta, `.linha_${k}.jpg`); tira(mp4, instantesDoIsolado(x), f); linhas.push(f); });
        const saida = path.join(pasta, `isolados_${String(i / 4 + 1).padStart(2, '0')}.jpg`);
        if (linhas.length === 1) fs.renameSync(linhas[0], saida);
        else { const r = ff(['-y', ...linhas.flatMap((f) => ['-i', f]), '-filter_complex', `vstack=inputs=${linhas.length}`, '-frames:v', '1', '-q:v', '4', saida]); if (r.status !== 0) throw new Error(`não gerei ${saida}`); for (const f of linhas) fs.unlinkSync(f); }
        console.log(`  ${saida}   ${grupo.map((x) => seg2(x.de)).join(' · ')} s`);
      }
    }
    const iguais = ps.length - olhar.length;
    console.log(`\n${trechos.length ? `os outros ${iguais} planos` : 'fora desses quadros, todos os planos'} são iguais aos da versão anterior, quadro a quadro: não precisam de outro olhar.`);
    return;
  }

  // O vídeo inteiro: folhas de 1 quadro por segundo (5 colunas × 4 linhas, 270×480 cada) e uma tira por plano.
  for (const f of fs.readdirSync(pasta)) if (/^(folha_\d+|plano_\d+_[\d.]+-[\d.]+)\.jpg$/.test(f)) fs.unlinkSync(path.join(pasta, f));
  const r = ff(['-y', '-i', mp4, '-an', '-vf', 'fps=1,scale=270:480,tile=5x4', '-q:v', '4', path.join(pasta, 'folha_%02d.jpg')]);
  if (r.status !== 0) throw new Error(`não gerei as folhas: ${String(r.stderr || '').trim().split('\n').pop()}`);
  const folhas = fs.readdirSync(pasta).filter((f) => /^folha_\d+\.jpg$/.test(f)).sort();
  console.log(`${path.basename(mp4)}: ${seg(dur)} s, ${ps.length} planos`);
  console.log(`\nfolhas (1 quadro por segundo, da esquerda para a direita e de cima para baixo; peça com lado_max 2000):`);
  folhas.forEach((f, i) => console.log(`  ${path.join(pasta, f)}   ${i * 20}–${Math.min(Math.ceil(dur), i * 20 + 20)} s`));
  console.log(`\ntiras (uma por plano: os quadros lado a lado, nos instantes indicados):`);
  for (const p of ps) { tira(mp4, instantes(p), nome(p)); console.log(`  ${nome(p)}   plano ${p.n}, ${seg(p.de)}–${seg(p.ate)} s; quadros em ${quais(p)} s`); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  try { principal(process.argv.slice(2)); } catch (e) { console.error(`olhar: ${e.message}`); process.exit(1); }
}
