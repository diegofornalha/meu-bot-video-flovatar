// tools/folha.mjs — folhas de quadros da cena, sem renderizar o vídeo: cada quadro é uma foto da página em window.render(t)
// e vai, reduzido e com o tempo e a cena escritos embaixo, para uma grade numa imagem JPG.
//   node tools/folha.mjs <cena> --cada 1 --saida folha-1s.jpg          um quadro a cada 1 s (no meio de cada segundo)
//   node tools/folha.mjs <cena> --n 12 --saida teste.jpg               12 quadros espalhados pelo vídeo (a folha de teste)
//   node tools/folha.mjs <cena> --tira 4.2 --fps 15 --q 8 --saida t.jpg  8 quadros seguidos a 15 fps a partir de 4,2 s
//   node tools/folha.mjs <cena> --tempos 1,2.5,7 --saida f.jpg          nesses tempos
//   opções: --largura 180 (cada quadro), --colunas 6, --fiscais (liga as faixas de conferência: vermelha = cortado, laranja = rosto sob a legenda)
import fs from 'node:fs';
import path from 'node:path';
import { lemoDir, pastaDaCena, argumentos, formatoDe } from './comum.mjs';
import { montar, SemCatalogo } from './montar.mjs';

const { opt, pos } = argumentos(process.argv.slice(2), ['--fiscais']);
const dir = pastaDaCena(pos[0]);
try { montar(dir); } catch (e) { console.error(e.message); process.exit(e instanceof SemCatalogo ? 2 : 1); }
const { openDemo, closeServer } = await import(path.join(lemoDir(), 'core/render/page.mjs'));
const fmt = formatoDe(dir);   // a tela da cena: vertical ou horizontal (usa.json)
const { browser, page } = await openDemo(dir, { w: fmt.W, h: fmt.H, warnings: true, gl: false });
try {
  const DUR = await page.evaluate(() => window.DUR);
  let ts;
  if (opt.tempos) ts = opt.tempos.split(',').map(Number).filter(Number.isFinite);
  else if (opt.tira !== undefined) { const a = +opt.tira, fps = +(opt.fps || 15), q = +(opt.q || 8); ts = Array.from({ length: q }, (_, i) => a + i / fps); }
  else if (opt.n) { const n = +opt.n; ts = Array.from({ length: n }, (_, i) => DUR * (i + 0.5) / n); }
  else { const c = +(opt.cada || 1); ts = []; for (let t = c / 2; t < DUR; t += c) ts.push(t); }
  ts = ts.filter(t => t >= 0 && t < DUR).slice(0, 120);
  if (!ts.length) throw new Error('nenhum tempo dentro do vídeo');
  const larg = +(opt.largura || 180), col = Math.min(+(opt.colunas || 6), ts.length), saida = path.resolve(opt.saida || 'folha.jpg');
  if (opt.fiscais) await page.evaluate(() => { if (window.PALCO) window.PALCO.conferir = true; });
  const fotos = [];
  for (const t of ts) { const cena = await page.evaluate(t => { window.render(t); return (window.PALCO && window.PALCO.atual && window.PALCO.atual.nome) || ''; }, t);
    fotos.push({ t, cena, url: 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64') }); }
  // a grade é desenhada numa página em branco do mesmo navegador (um canvas), para escrever o tempo sem depender do ffmpeg
  const grade = await browser.newPage();
  const url = await grade.evaluate(async ({ fotos, larg, col, W, H }) => {
    const alt = Math.round(larg * H / W), rot = 26, lin = Math.ceil(fotos.length / col);
    const F = document.createElement('canvas'); F.width = col * larg; F.height = lin * (alt + rot); const g = F.getContext('2d');
    g.fillStyle = '#1b1030'; g.fillRect(0, 0, F.width, F.height); g.font = '15px sans-serif'; g.textBaseline = 'middle';
    for (const [i, f] of fotos.entries()) { const im = new Image(); im.src = f.url; await im.decode(); const x = (i % col) * larg, y = Math.floor(i / col) * (alt + rot);
      g.drawImage(im, x, y, larg, alt); g.fillStyle = '#ffe14d'; g.fillText(`${f.t.toFixed(2)} s ${f.cena}`.slice(0, Math.max(8, Math.floor(larg / 8))), x + 4, y + alt + rot / 2); }
    return F.toDataURL('image/jpeg', 0.85);
  }, { fotos, larg, col, W: fmt.W, H: fmt.H });
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`folha: ${saida} (${ts.length} quadros: ${ts.map(t => t.toFixed(2)).join(', ')})`);
} catch (e) { console.error(e.message); process.exitCode = 1; }
finally { await browser.close(); closeServer(); }
