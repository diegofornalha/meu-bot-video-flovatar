// node ferramentas/cenarios-mosias.mjs  →  pecas/fundo-zaraenla.svg e pecas/fundo-palacio.svg
// Cenários novos no traço do Flovatar (contorno preto, cor chapada, sombra em opacidade), 3000×3000, sempre o mesmo desenho
// (sorteio com semente fixa). Nos dois o chão onde os personagens pisam começa em y = 2180.
// Zaraenla: céu até y≈850 (estrelas só acima disso), templo em degraus no centro (x 1050–1950, topo em y≈830).
// O sol (850, 640) e as nuvens ficam fora do meio do alto, onde entram a etiqueta do lugar e o título final:
// caixas para noite({ evita }): [640, 430, 1060, 850], [1890, 470, 2270, 650], [2120, 190, 2380, 310].
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let seed = 1; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const entre = (a, b) => a + (b - a) * rnd(), R = n => Math.round(n);
let s = ''; const add = x => { s += x + '\n'; };
const gravar = nome => { fs.writeFileSync(path.join(RAIZ, 'pecas', nome), s); console.log(`pecas/${nome}: ${Math.round(s.length / 1024)} KB`); s = ''; };

// ———————————————————— Zaraenla ————————————————————
seed = 20261212;
add('<defs><linearGradient id="zara-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb4ee"/><stop offset=".7" stop-color="#bfe6f7"/><stop offset="1" stop-color="#e9f6e0"/></linearGradient></defs>');
add('<g id="zaraenla">');
add('<rect width="3000" height="3000" fill="url(#zara-ceu)"/>');
add('<circle cx="850" cy="640" r="230" fill="#fff6cf" opacity=".5"/><circle cx="850" cy="640" r="150" fill="#fff3b8" stroke="#000" stroke-width="11"/>');
for (const [x, y, k] of [[2080, 560, .7], [2250, 250, .45]])
  add(`<path transform="translate(${x} ${y}) scale(${k})" d="M-230,60c-70,0-70-90,0-95c10-80,130-90,160-30c40-70,170-50,170,30c80,0,80,95,0,95Z" fill="#fff" stroke="#000" stroke-width="${R(10 / k)}" stroke-linejoin="round"/>`);
add('<path d="M0,1330C350,1120,700,1240,1100,1180C1600,1100,2200,1010,3000,1220L3000,1900L0,1900Z" fill="#7fb86a" stroke="#000" stroke-width="10"/>');
add('<path d="M0,1500C500,1380,900,1470,1500,1420C2100,1370,2600,1470,3000,1410L3000,1900L0,1900Z" fill="#6aa558" stroke="#000" stroke-width="10"/>');
function arvore(x, base, k) {
  add(`<g transform="translate(${x} ${base}) scale(${k})"><path d="M-26,0L-18,-260L18,-260L26,0Z" fill="#7a5230" stroke="#000" stroke-width="${R(10 / k)}" stroke-linejoin="round"/>` +
    `<path d="M-200,-250c-90,-20,-90,-150,0,-170c-20,-110,120,-160,190,-90c60,-90,220,-40,200,80c90,20,90,160,0,180Z" fill="#3f8f4a" stroke="#000" stroke-width="${R(10 / k)}" stroke-linejoin="round"/>` +
    `<path d="M40,-250c120,0,160,-60,150,-150c60,40,60,130,0,150Z" opacity=".13"/></g>`);
}
function casa(x, base, w, h, cor, borda, porta) {
  const y = base - h; let g = '<g>';
  g += `<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(h)}" fill="${cor}" stroke="#000" stroke-width="${borda}"/>`;
  g += `<rect x="${R(x + w * .72)}" y="${R(y)}" width="${R(w * .28)}" height="${R(h)}" opacity=".12"/>`;
  g += `<path d="M${R(x - 34)},${R(y + 6)}L${R(x + w * .5)},${R(y - h * .34 - 40)}L${R(x + w + 34)},${R(y + 6)}Z" fill="${rnd() < .5 ? '#c9a45c' : '#b98b45'}" stroke="#000" stroke-width="${borda}" stroke-linejoin="round"/>`;   // telhado de palha
  const nj = Math.max(1, Math.floor(w / 170));
  for (let i = 0; i < nj; i++) { const jx = x + w * (i + .5) / nj - 30, jy = y + entre(50, Math.max(60, h * .3)); g += `<rect x="${R(jx)}" y="${R(jy)}" width="60" height="70" rx="6" fill="#4a3528" stroke="#000" stroke-width="${Math.max(6, borda - 2)}"/>`; }
  if (porta) { const px = x + w * .5 - 50; g += `<rect x="${R(px)}" y="${base - 170}" width="100" height="170" fill="#6b4a2c" stroke="#000" stroke-width="${borda}"/><circle cx="${R(px + 76)}" cy="${base - 80}" r="8"/>`; }
  return g + '</g>';
}
function fileira(base, hmin, hmax, wmin, wmax, cores, borda, { portas = false, pula = null } = {}) {
  let x = -60; while (x < 3040) {
    const w = entre(wmin, wmax), h = entre(hmin, hmax);
    if (!pula || x + w < pula[0] || x > pula[1]) add(casa(x, base, w, h, cores[Math.floor(rnd() * cores.length)], borda, portas && rnd() < .6));
    x += w + entre(20, 70);
  }
}
arvore(330, 1640, .8); arvore(2700, 1650, .85);
fileira(1700, 200, 300, 200, 300, ['#efe6d2', '#e4d8bd', '#f4ecdc'], 8, { pula: [900, 2100] });
// o templo em degraus, com a escada no meio e o santuário no alto
add('<g id="templo" stroke="#000" stroke-width="11" stroke-linejoin="round">' +
  [[1050, 1490, 900, 220], [1170, 1290, 660, 200], [1290, 1110, 420, 180]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e9e1cf"/><rect x="${x + w * .76}" y="${y}" width="${w * .24}" height="${h}" stroke="none" opacity=".1"/><rect x="${x - 14}" y="${y - 14}" width="${w + 28}" height="30" rx="8" fill="#d9a441"/>`).join('') +
  '<path d="M1400,1710L1440,1110L1560,1110L1600,1710Z" fill="#f6f0e2"/>' +
  Array.from({ length: 11 }, (_, i) => `<line x1="${R(1402 + i * 3.6)}" y1="${1655 - i * 50}" x2="${R(1598 - i * 3.6)}" y2="${1655 - i * 50}" stroke-width="7"/>`).join('') +
  '<rect x="1370" y="930" width="260" height="180" fill="#f6f0e2"/><path d="M1340,940L1500,830L1660,940Z" fill="#d9a441"/><path d="M1465,1110v-90a35,35 0 0 1 70,0v90Z" fill="#4a3528"/>' +
  '<rect x="1020" y="1690" width="960" height="40" rx="8" fill="#d8ceb8"/></g>');
arvore(880, 1770, .7); arvore(2150, 1770, .72);
fileira(1950, 260, 400, 260, 380, ['#e8dcc4', '#ddd0b3', '#efe6d2'], 10);
arvore(170, 2200, 1.15); arvore(2850, 2200, 1.2);
fileira(2190, 300, 460, 340, 470, ['#e0d2b4', '#d6c7a6', '#eadfc6'], 12, { portas: true });
add('<rect x="0" y="2180" width="3000" height="820" fill="#cdbb86"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".12"/>');
for (let i = 0; i < 40; i++) { const x = entre(0, 2900), y = entre(2290, 2960), w = entre(70, 170); add(`<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(w * .32)}" rx="${R(w * .14)}" opacity="${(.06 + rnd() * .07).toFixed(2)}"/>`); }
for (let i = 0; i < 16; i++) { const x = entre(40, 2960), y = entre(2260, 2960); add(`<path d="M${R(x)},${R(y)}l-14,-46l20,30l8,-52l12,52l20,-34l-12,50Z" fill="#5f9a4e" stroke="#000" stroke-width="6" stroke-linejoin="round"/>`); }
add('</g>');
gravar('fundo-zaraenla.svg');

// ———————————————————— Palácio do rei Benjamim (interior) ————————————————————
seed = 20261213;
add('<defs><linearGradient id="pal-sombra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".5" stop-color="#000" stop-opacity="0"/></linearGradient>' +
  '<linearGradient id="pal-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6ebdf0"/><stop offset="1" stop-color="#d9f1f8"/></linearGradient></defs>');
add('<g id="palacio">');
add('<rect width="3000" height="2200" fill="#d6c3a0"/>');
for (let lin = 0; lin < 13; lin++) for (let x = (lin % 2 ? -160 : 0); x < 3000; x += 330) add(`<rect x="${x}" y="${lin * 170}" width="318" height="158" rx="10" fill="#000" opacity="${(.03 + rnd() * .05).toFixed(3)}"/>`);
// janela em arco, com o céu e os morros lá fora
// janela aberta na parede de pedra (sem vidro), com o céu e os morros lá fora e uma verga de madeira
add('<g stroke="#000" stroke-width="13" stroke-linejoin="round"><rect x="1130" y="620" width="740" height="940" fill="url(#pal-ceu)"/>' +
  '<clipPath id="pal-jan"><rect x="1130" y="620" width="740" height="940"/></clipPath><g clip-path="url(#pal-jan)" stroke-width="10"><path d="M1000,1330C1250,1180,1500,1300,2000,1200L2000,1700L1000,1700Z" fill="#7fb86a"/><path d="M1000,1450C1300,1360,1600,1450,2000,1380L2000,1700L1000,1700Z" fill="#6aa558"/><circle cx="1650" cy="850" r="90" fill="#fff3b8"/><rect x="1130" y="620" width="70" height="940" stroke="none" opacity=".18"/></g>' +
  '<rect x="1130" y="620" width="740" height="940" fill="none"/><rect x="1060" y="560" width="880" height="76" rx="12" fill="#8a5a33"/><rect x="1060" y="1550" width="880" height="56" rx="12" fill="#efe3c8"/></g>');
// tochas na parede (nada de estandarte: fica com cara de castelo medieval)
for (const x of [1000, 2000]) add(`<g stroke="#000" stroke-width="12" stroke-linejoin="round"><circle cx="${x}" cy="900" r="190" fill="#ffd27a" stroke="none" opacity=".28"/><path d="M${x - 26},1240L${x - 44},1000h88L${x + 26},1240Z" fill="#8a5a33"/><path d="M${x},770c70,90,90,130,60,200c-10,30,-40,44,-60,44c-20,0,-50,-14,-60,-44c-30,-70,-10,-110,60,-200Z" fill="#ff8a2a"/><path d="M${x},870c34,50,44,70,28,104c-6,14,-18,20,-28,20c-10,0,-22,-6,-28,-20c-16,-34,-6,-54,28,-104Z" fill="#ffe14d" stroke="none"/></g>`);
// colunas
for (const x of [150, 2620]) add(`<g stroke="#000" stroke-width="13" stroke-linejoin="round"><rect x="${x}" y="200" width="230" height="2000" fill="#efe3c8"/><rect x="${x + 160}" y="200" width="70" height="2000" stroke="none" opacity=".12"/><rect x="${x - 50}" y="120" width="330" height="110" rx="20" fill="#d8ceb8"/><rect x="${x - 50}" y="2090" width="330" height="110" rx="20" fill="#d8ceb8"/>` + [60, 115, 170].map(d => `<line x1="${x + d}" y1="250" x2="${x + d}" y2="2070" stroke-width="7" opacity=".35"/>`).join('') + '</g>');
add('<rect width="3000" height="2200" fill="url(#pal-sombra)"/>');
// chão de pedra e o tapete
add('<rect x="0" y="2180" width="3000" height="820" fill="#b79a72"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".14"/>');
for (let i = 0; i < 6; i++) { const y = 2280 + i * i * 22 + i * 60; add(`<line x1="0" y1="${y}" x2="3000" y2="${y}" stroke="#000" stroke-width="6" opacity=".16"/>`); }
for (let i = -6; i <= 6; i++) add(`<line x1="${1500 + i * 210}" y1="2186" x2="${1500 + i * 420}" y2="3000" stroke="#000" stroke-width="6" opacity=".16"/>`);
// esteira de palha trançada no lugar do tapete
add('<g stroke="#000" stroke-width="12" stroke-linejoin="round"><path d="M1120,2186L1880,2186L2300,3000L700,3000Z" fill="#c9a45c"/><path d="M1120,2186L1190,2186L830,3000L700,3000Z" fill="#a9742f"/><path d="M1810,2186L1880,2186L2300,3000L2170,3000Z" fill="#a9742f"/></g>');
for (let i = 1; i < 7; i++) { const y = 2186 + i * i * 20 + i * 14, k = (y - 2186) / 814; add(`<line x1="${R(1190 - 360 * k)}" y1="${y}" x2="${R(1810 + 360 * k)}" y2="${y}" stroke="#000" stroke-width="6" opacity=".2"/>`); }
add('</g>');
gravar('fundo-palacio.svg');
