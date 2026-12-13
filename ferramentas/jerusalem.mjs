// node ferramentas/jerusalem.mjs  →  pecas/fundo-jerusalem.svg
// Cenário novo no traço do Flovatar (contorno preto, cores chapadas, sombra em opacidade): Jerusalém antiga, 3000×3000.
// Sempre o mesmo desenho: o sorteio tem semente fixa. A rua (onde os personagens pisam) vai de y = 2180 até embaixo.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let seed = 20261211; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const entre = (a, b) => a + (b - a) * rnd(), R = n => Math.round(n);
let s = '';
const add = x => { s += x + '\n'; };

add('<defs><linearGradient id="jeru-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc8f2"/><stop offset=".62" stop-color="#ffe6b8"/><stop offset="1" stop-color="#ffd59a"/></linearGradient></defs>');
add('<g id="jerusalem">');
add('<rect width="3000" height="3000" fill="url(#jeru-ceu)"/>');
add('<circle cx="2330" cy="520" r="250" fill="#fff6cf" opacity=".5"/><circle cx="2330" cy="520" r="165" fill="#fff3b8" stroke="#000" stroke-width="11"/>');
for (const [x, y, k] of [[520, 420, 1], [1500, 260, .8], [2760, 880, .7], [180, 900, .6]])
  add(`<path transform="translate(${x} ${y}) scale(${k})" d="M-230,60c-70,0-70-90,0-95c10-80,130-90,160-30c40-70,170-50,170,30c80,0,80,95,0,95Z" fill="#fff" stroke="#000" stroke-width="${R(10 / k)}" stroke-linejoin="round"/>`);
// morros
add('<path d="M0,1420C400,1250,800,1330,1200,1260C1700,1180,2300,1330,3000,1240L3000,1900L0,1900Z" fill="#d9c08f" stroke="#000" stroke-width="10"/>');
add('<path d="M0,1560C500,1440,900,1520,1500,1470C2100,1420,2600,1520,3000,1480L3000,1900L0,1900Z" fill="#cfb27c" stroke="#000" stroke-width="10"/>');

function casa(x, base, w, h, cor, borda, { cupula = false, porta = false } = {}) {
  const y = base - h; let g = `<g>`;
  if (cupula) g += `<path d="M${R(x + w * .18)},${y}a${R(w * .32)},${R(w * .3)} 0 0 1 ${R(w * .64)},0Z" fill="${rnd() < .5 ? '#c98d4b' : '#d8c08a'}" stroke="#000" stroke-width="${borda}"/>`;
  g += `<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(h)}" fill="${cor}" stroke="#000" stroke-width="${borda}"/>`;
  g += `<rect x="${R(x + w * .72)}" y="${R(y)}" width="${R(w * .28)}" height="${R(h)}" opacity=".12"/>`;                       // lado na sombra
  g += `<rect x="${R(x - 8)}" y="${R(y - 16)}" width="${R(w + 16)}" height="32" rx="8" fill="${cor}" stroke="#000" stroke-width="${borda}"/>`;   // beiral
  const nj = Math.max(1, Math.floor(w / 150));
  for (let i = 0; i < nj; i++) {
    const jx = x + w * (i + .5) / nj - 26, jy = y + entre(60, Math.max(70, h * .35));
    g += `<path d="M${R(jx)},${R(jy + 80)}v-50a26,26 0 0 1 52,0v50Z" fill="#4a3528" stroke="#000" stroke-width="${Math.max(6, borda - 2)}"/>`;
  }
  if (porta) { const px = x + w * .5 - 48; g += `<path d="M${R(px)},${base}v-150a48,48 0 0 1 96,0v150Z" fill="#6b4a2c" stroke="#000" stroke-width="${borda}"/><circle cx="${R(px + 72)}" cy="${base - 80}" r="8"/>`; }
  return g + '</g>';
}
function fileira(base, hmin, hmax, wmin, wmax, cores, borda, opts = {}) {
  let x = -60; while (x < 3040) {
    const w = entre(wmin, wmax), h = entre(hmin, hmax);
    add(casa(x, base, w, h, cores[Math.floor(rnd() * cores.length)], borda, { cupula: rnd() < (opts.cupulas || 0), porta: opts.portas && rnd() < .6 }));
    x += w - 6;
  }
}
function palmeira(x, base, k) {
  add(`<g transform="translate(${x} ${base}) scale(${k})"><path d="M-22,0C-10,-180,-40,-330,10,-520L52,-512C20,-330,40,-180,30,0Z" fill="#8a5a33" stroke="#000" stroke-width="${R(10 / k)}" stroke-linejoin="round"/>` +
    [-150, -95, -40, 15, 70, 125].map(a => `<path transform="translate(30 -515) rotate(${a})" d="M0,0C80,-70,230,-60,300,30C200,10,90,30,0,0Z" fill="#4f9a4a" stroke="#000" stroke-width="${R(10 / k)}" stroke-linejoin="round"/>`).join('') + '</g>');
}
fileira(1700, 230, 400, 190, 300, ['#efe0bd', '#ead7ad', '#f3e6c8'], 8, { cupulas: .25 });
// o templo, no meio da fileira do fundo
add('<g id="templo"><rect x="1120" y="1090" width="760" height="620" fill="#f6ecd2" stroke="#000" stroke-width="11"/>' +
  '<rect x="1090" y="1040" width="820" height="70" rx="10" fill="#e2b93b" stroke="#000" stroke-width="11"/><rect x="1150" y="980" width="700" height="70" rx="10" fill="#f6ecd2" stroke="#000" stroke-width="11"/>' +
  [0, 1, 2, 3, 4].map(i => `<rect x="${1170 + i * 150}" y="1110" width="64" height="520" rx="14" fill="#fff8e6" stroke="#000" stroke-width="10"/>`).join('') +
  '<path d="M1420,1710v-330a80,80 0 0 1 160,0v330Z" fill="#6b4a2c" stroke="#000" stroke-width="11"/>' +
  '<rect x="1740" y="1110" width="140" height="600" opacity=".1"/><rect x="1060" y="1630" width="880" height="80" rx="8" fill="#e7d8b4" stroke="#000" stroke-width="11"/></g>');
palmeira(820, 1760, 0.75); palmeira(2260, 1760, 0.7);
fileira(1950, 300, 520, 250, 370, ['#e6d2a2', '#dfc893', '#ecdcb3'], 10, { cupulas: .2 });
palmeira(240, 2190, 1.05); palmeira(2790, 2190, 1.1);
fileira(2190, 330, 560, 330, 470, ['#dcc38e', '#d5b97f', '#e3cc9b'], 12, { cupulas: .12, portas: true });
// a rua
add('<rect x="0" y="2180" width="3000" height="820" fill="#dcc592"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".12"/>');
for (let i = 0; i < 46; i++) { const x = entre(0, 2900), y = entre(2290, 2960), w = entre(70, 170); add(`<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(w * .32)}" rx="${R(w * .14)}" opacity="${(.06 + rnd() * .07).toFixed(2)}"/>`); }
add('</g>');
fs.writeFileSync(path.join(RAIZ, 'pecas/fundo-jerusalem.svg'), s);
console.log(`pecas/fundo-jerusalem.svg: ${Math.round(s.length / 1024)} KB`);
