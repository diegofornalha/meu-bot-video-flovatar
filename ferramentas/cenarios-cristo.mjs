// node ferramentas/cenarios-cristo.mjs  →  pecas/fundo-belem.svg, fundo-getsemani.svg, fundo-calvario.svg, fundo-tumulo.svg
// Cenários das profecias sobre a vida de Jesus Cristo (Mosias 3, 13–16). Jesus nunca aparece como personagem: é sempre luz
// (halo/facho) sobre estes cenários. 3000×3000; o chão onde se pisa começa em y = 2180. Sorteio com semente fixa.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let seed = 1; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = n => Math.round(n);
let s = ''; const add = x => { s += x + '\n'; };
const gravar = nome => { fs.writeFileSync(path.join(RAIZ, 'pecas', nome), s); console.log(`pecas/${nome}: ${Math.round(s.length / 1024)} KB`); s = ''; };
const estrelas = (n, ateY, evita = []) => { for (let i = 0; i < n; i++) { const x = R(rnd() * 3000), y = R(rnd() * ateY), r = (2 + rnd() * 5).toFixed(1); if (evita.some(([a, b, c, d]) => x > a && x < c && y > b && y < d)) continue; add(`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${(.5 + rnd() * .5).toFixed(2)}"/>`); } };
const T = 'stroke="#000" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"';

// ———————————————————— Belém: noite, estrela grande, estábulo (a manjedoura é peça à parte) ————————————————————
seed = 31;
add('<defs><linearGradient id="bel-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141c4a"/><stop offset=".75" stop-color="#34468c"/><stop offset="1" stop-color="#5a6aa8"/></linearGradient><radialGradient id="bel-luz"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient></defs>');
add('<g id="belem">'); add('<rect width="3000" height="3000" fill="url(#bel-ceu)"/>');
estrelas(110, 1250, [[1150, 150, 1850, 900]]);
add('<circle cx="1500" cy="520" r="430" fill="url(#bel-luz)"/>');
add(`<path d="M1500,300L1545,470L1720,520L1545,570L1500,740L1455,570L1280,520L1455,470Z" fill="#ffe14d" ${T}/><path d="M1500,405L1520,500L1615,520L1520,540L1500,635L1480,540L1385,520L1480,500Z" fill="#fff9d8"/>`);
add('<path d="M0,1500C400,1330,800,1440,1200,1380C1700,1300,2300,1250,3000,1430L3000,2300L0,2300Z" fill="#26356b" stroke="#000" stroke-width="10"/>');
add('<path d="M0,1700C500,1580,900,1660,1500,1620C2100,1580,2600,1670,3000,1610L3000,2300L0,2300Z" fill="#1f2c5c" stroke="#000" stroke-width="10"/>');
add(`<g ${T}><rect x="930" y="1330" width="1140" height="860" fill="#4a3526"/><rect x="930" y="1330" width="1140" height="860" fill="#f3d48a" opacity=".28" stroke="none"/>` +
  '<rect x="900" y="1300" width="70" height="900" fill="#8a5a33"/><rect x="2030" y="1300" width="70" height="900" fill="#8a5a33"/>' +
  '<path d="M780,1330L1500,1010L2220,1330L2220,1400L780,1400Z" fill="#a9742f"/><path d="M1500,1010L2220,1330L2220,1400L1500,1400Z" stroke="none" opacity=".16"/></g>');
for (let i = 0; i < 9; i++) add(`<path d="M${860 + i * 150},1392l40,-60" stroke="#000" stroke-width="7" opacity=".3" fill="none"/>`);
add('<rect x="0" y="2180" width="3000" height="820" fill="#5d4c3c"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".16"/>');
for (let i = 0; i < 26; i++) { const x = R(rnd() * 3000), y = R(2260 + rnd() * 700); add(`<path d="M${x},${y}l40,-18l44,14" fill="none" stroke="#d8b25c" stroke-width="9" stroke-linecap="round" opacity=".55"/>`); }
add('</g>'); gravar('fundo-belem.svg');

// ———————————————————— Getsêmani: jardim de oliveiras à noite ————————————————————
seed = 32;
add('<defs><linearGradient id="get-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101838"/><stop offset="1" stop-color="#2f3f78"/></linearGradient></defs>');
add('<g id="getsemani">'); add('<rect width="3000" height="3000" fill="url(#get-ceu)"/>');
estrelas(90, 1300, [[1950, 250, 2500, 800]]);
add('<circle cx="2230" cy="520" r="250" fill="#dfe7ff" opacity=".25"/><circle cx="2230" cy="520" r="150" fill="#eef2ff" stroke="#000" stroke-width="11"/><circle cx="2180" cy="480" r="30" fill="#c9d2ee"/><circle cx="2270" cy="570" r="22" fill="#c9d2ee"/>');
add('<path d="M0,1600C500,1440,1000,1540,1500,1480C2100,1410,2600,1500,3000,1450L3000,2300L0,2300Z" fill="#1c2a4f" stroke="#000" stroke-width="10"/>');
function oliveira(x, base, k) {
  add(`<g transform="translate(${x} ${base}) scale(${k})" ${T.replace('12', String(R(12 / k)))}><path d="M-70,0C-40,-120,-90,-220,-30,-330C-60,-420,10,-470,40,-430C90,-340,40,-230,80,-120C90,-60,70,-20,80,0Z" fill="#5b4636"/>` +
    '<path d="M-330,-420c-110,-30,-110,-190,0,-210c-30,-140,150,-200,240,-110c80,-110,280,-50,250,100c110,30,110,200,0,220c-60,90,-430,90,-490,0Z" fill="#4f6b52"/>' +
    '<path d="M60,-420c150,0,200,-80,190,-190c80,50,80,160,0,190c-40,60,-150,70,-190,0Z" stroke="none" opacity=".18"/></g>');
}
for (const [x, b, k] of [[420, 2230, 1.5], [2600, 2240, 1.6], [1020, 2190, .8], [2060, 2195, .75], [80, 2200, .9]]) oliveira(x, b, k);
add('<rect x="0" y="2180" width="3000" height="820" fill="#263a36"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".2"/>');
for (let i = 0; i < 30; i++) { const x = R(rnd() * 3000), y = R(2260 + rnd() * 700); add(`<path d="M${x},${y}l-14,-44l22,30l8,-50l12,52l22,-30l-12,42Z" fill="#35524a" stroke="#000" stroke-width="6" stroke-linejoin="round"/>`); }
add(`<path d="M1250,2420c60,-70,190,-90,300,-60c120,-40,230,10,250,80c-200,60,-400,50,-550,-20Z" fill="#6c6f7a" ${T}/><path d="M1560,2360c120,-40,220,10,240,80c-80,24,-160,36,-240,36Z" opacity=".18"/>`);
add('</g>'); gravar('fundo-getsemani.svg');

// ———————————————————— Calvário: três cruzes no alto do monte, fim de tarde ————————————————————
seed = 33;
add('<defs><linearGradient id="cal-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2748"/><stop offset=".5" stop-color="#7d4a66"/><stop offset=".8" stop-color="#d9795a"/><stop offset="1" stop-color="#f3b77c"/></linearGradient></defs>');
add('<g id="calvario">'); add('<rect width="3000" height="3000" fill="url(#cal-ceu)"/>');
for (const [x, y, k, o] of [[620, 520, 1.5, .55], [2300, 380, 1.3, .5], [1500, 250, 1.9, .45], [2700, 900, 1.1, .4], [240, 1050, 1.2, .4]])
  add(`<path transform="translate(${x} ${y}) scale(${k})" d="M-230,60c-70,0-70-90,0-95c10-80,130-90,160-30c40-70,170-50,170,30c80,0,80,95,0,95Z" fill="#1f1a33" opacity="${o}"/>`);
add('<path d="M0,2000C300,1960,700,1900,1000,1700C1200,1560,1380,1500,1500,1500C1640,1500,1820,1580,2020,1720C2300,1910,2700,1960,3000,1990L3000,2300L0,2300Z" fill="#3b2b33" stroke="#000" stroke-width="12"/>');
const cruz = (x, base, k) => add(`<g transform="translate(${x} ${base}) scale(${k})" stroke="#000" stroke-width="${R(12 / k)}" stroke-linejoin="round"><rect x="-26" y="-560" width="52" height="570" fill="#5b3f2c"/><rect x="-170" y="-430" width="340" height="50" fill="#5b3f2c"/><rect x="6" y="-560" width="20" height="570" stroke="none" opacity=".2"/></g>`);
cruz(1140, 1640, .8); cruz(1860, 1640, .8); cruz(1500, 1510, 1.05);
add('<rect x="0" y="2180" width="3000" height="820" fill="#33252c"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".2"/>');
for (let i = 0; i < 22; i++) { const x = R(rnd() * 3000), y = R(2260 + rnd() * 700); add(`<ellipse cx="${x}" cy="${y}" rx="${R(30 + rnd() * 50)}" ry="12" fill="#000" opacity=".16"/>`); }
add('</g>'); gravar('fundo-calvario.svg');

// ———————————————————— Túmulo vazio: manhã, a pedra rolada para o lado ————————————————————
seed = 34;
add('<defs><linearGradient id="tum-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc4ee"/><stop offset=".7" stop-color="#ffe9b0"/><stop offset="1" stop-color="#fff3d0"/></linearGradient></defs>');
add('<g id="tumulo">'); add('<rect width="3000" height="3000" fill="url(#tum-ceu)"/>');
add('<circle cx="700" cy="760" r="260" fill="#fff6cf" opacity=".6"/><circle cx="700" cy="760" r="160" fill="#fff3b8" stroke="#000" stroke-width="11"/>');
add('<path d="M0,1500C400,1380,800,1460,1200,1400C1700,1330,2300,1300,3000,1440L3000,2300L0,2300Z" fill="#8fc27a" stroke="#000" stroke-width="10"/>');
add(`<path d="M520,2200C520,1700,760,1180,1180,1080C1420,1020,1700,1040,1900,1150C2300,1370,2480,1800,2480,2200Z" fill="#b9a88c" ${T}/><path d="M1900,1150C2300,1370,2480,1800,2480,2200L2200,2200C2200,1800,2100,1400,1900,1150Z" opacity=".14"/>`);
for (const [x, y, w] of [[900, 1500, 220], [1500, 1250, 300], [2050, 1700, 200], [760, 1900, 160], [1250, 1750, 120]]) add(`<path d="M${x},${y}h${w}" stroke="#000" stroke-width="8" opacity=".22" stroke-linecap="round"/>`);
add(`<path d="M1230,2190V1700a270,270 0 0 1 540,0V2190Z" fill="#2a2030" ${T}/>`);
add(`<circle cx="2090" cy="1890" r="310" fill="#a39480" ${T}/><path d="M2090,1580a310,310 0 0 1 0,620a380,310 0 0 0 0,-620Z" opacity=".15"/><path d="M1930,1740c60,-70,150,-100,230,-90" fill="none" stroke="#fff" stroke-width="20" opacity=".4" stroke-linecap="round"/>`);
add('<rect x="0" y="2180" width="3000" height="820" fill="#c9b98f"/><line x1="0" y1="2180" x2="3000" y2="2180" stroke="#000" stroke-width="12"/><rect x="0" y="2186" width="3000" height="70" opacity=".12"/>');
for (let i = 0; i < 24; i++) { const x = R(rnd() * 3000), y = R(2260 + rnd() * 700), c = ['#e86a8a', '#ffd34d', '#ffffff', '#9a7bd6'][i % 4]; add(`<path d="M${x},${y}v-46" stroke="#3f8f4a" stroke-width="9" stroke-linecap="round"/><circle cx="${x}" cy="${y - 56}" r="20" fill="${c}" stroke="#000" stroke-width="7"/>`); }
for (const [x, k] of [[330, 1.2], [2700, 1.3]]) add(`<path transform="translate(${x} 2200) scale(${k})" d="M-200,0c-90,-20,-90,-150,0,-170c-20,-110,120,-160,190,-90c60,-90,220,-40,200,80c90,20,90,160,0,180Z" fill="#3f8f4a" stroke="#000" stroke-width="${R(11 / k)}" stroke-linejoin="round"/>`);
add('</g>'); gravar('fundo-tumulo.svg');
