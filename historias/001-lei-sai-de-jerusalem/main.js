// 001 · Leí sai de Jerusalém (1 Néfi 1–2). Cada evento usa o segundo da palavra da narração (tempos.json).
import { carregar, Palco, Legenda, etiqueta, letreiro, veu, el, kf, rampa, passo, clamp, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const svg = document.getElementById('palco');
const palco = new Palco(svg, dados);
const DUR = 63.6;

// —— recursos comuns ——
const defs = el('defs', {}, svg);
defs.innerHTML = `
<linearGradient id="g-facho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset="1" stop-color="#fff3a8" stop-opacity="0"/></linearGradient>
<radialGradient id="g-brasa"><stop offset="0" stop-color="#ffd27a" stop-opacity=".85"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>`;
const sorteio = semente => () => { semente = semente + 0x6D2B79F5 | 0; let t = Math.imul(semente ^ semente >>> 15, 1 | semente); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Noite: véu azul que multiplica as cores + estrelas no céu. Devolve (força 0..1). */
function noite(c, semente = 7) {
  const g = el('g', {}, c.tela), r = el('rect', { width: W, height: H, fill: '#34358f', style: 'mix-blend-mode:multiply' }, g), e = el('g', {}, g), rnd = sorteio(semente);
  for (let i = 0; i < 46; i++) el('circle', { cx: (rnd() * W).toFixed(0), cy: (rnd() * 760).toFixed(0), r: (2 + rnd() * 5).toFixed(1), fill: '#fff', opacity: (0.5 + rnd() * 0.5).toFixed(2) }, e);
  return k => { g.style.display = k > 0.001 ? '' : 'none'; r.setAttribute('opacity', 0.72 * k); e.setAttribute('opacity', k); };
}
/** Facho de luz do alto até (x, y). Na camada 'tela' as medidas são da tela; nas outras, do cenário (aí ele fica atrás de quem vem depois).
 *  Luz forte vai ATRÁS do personagem; na frente só um fio (até 0,3), senão o rosto fica lavado. Devolve (força 0..1, x, y, largura). */
function facho(c, camada = 'tela') {
  const p = el('path', { fill: 'url(#g-facho)', style: 'mix-blend-mode:screen' }, c[camada]), topo = camada === 'tela' ? -20 : -200;
  return (k, x = W / 2, y = 1500, larg = 420) => { p.style.display = k > 0.001 ? '' : 'none'; p.setAttribute('opacity', k); p.setAttribute('d', `M${x - larg * 0.28},${topo}L${x + larg * 0.28},${topo}L${x + larg},${y}L${x - larg},${y}Z`); };
}
/** A bola de feno que rola no fundo 834 fica enorme em plano fechado: some com ela nessas cenas. */
const semFeno = c => { const f = c.fundo.querySelector('[id^="tumbleweed-wrapper"]'); if (f) f.style.display = 'none'; };
/** Coluna de fogo sobre um ponto do cenário; k = quanto já cresceu. As três línguas tremem em tempos diferentes. */
function fogueira(c, camada = 'meio') {
  const brasa = el('circle', { r: 900, fill: 'url(#g-brasa)' }, c.atras), o = c.peca('fogo', camada, [1500, 2330]);
  const linguas = ['.f1', '.f2', '.f3'].map(q => o.dentro.querySelector(q));
  return ({ x, y, s = 0.6, k = 1 }, t) => {
    const kk = mola(clamp(k)); o.pose({ x, y, s, sy: Math.max(0.001, kk), vis: k > 0.001 });
    brasa.style.display = k > 0.001 ? '' : 'none'; brasa.setAttribute('cx', x); brasa.setAttribute('cy', y - 700 * s); brasa.setAttribute('r', 1500 * s * (0.9 + 0.06 * Math.sin(t * 9))); brasa.setAttribute('opacity', 0.8 * clamp(k));
    linguas.forEach((g, i) => { const a = 1 + 0.05 * Math.sin(t * (7 + i * 3.1) + i), b = 1 + 0.035 * Math.sin(t * (5.3 + i * 2.3) + i * 2); g.setAttribute('transform', `translate(1500 2330) scale(${b} ${a}) skewX(${2.2 * Math.sin(t * (4 + i * 1.7) + i)}) translate(-1500 -2330)`); });
  };
}
const tremor = (t, forca) => [Math.sin(t * 61) * forca, Math.cos(t * 47) * forca];
const pulinho = (t, t0, alt = 60, dur = 0.42) => { const k = (t - t0) / dur; return k > 0 && k < 1 ? Math.sin(k * Math.PI) * alt : 0; };

// —— cenas (a ordem de criação é a ordem de desenho: quem vem depois fica na frente) ——
const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };

// 1 · gancho: "Você largaria tudo por causa de um sonho?"
cena('gancho', 0, 3.2, 499, c => {
  const bau = c.peca(564, 'meio', [2190, 2880]), lei = c.ator('lei'), duvida = letreiro(c.tela, '?', { tam: 330, cor: '#ffe14d', borda: 34 });
  return t => {
    c.camera(1500, 1800, kf(t, [[0, 2350], [3.2, 2050]]));
    bau.pose({ x: 1850, y: 2620, s: 0.5 * mola(rampa(t, 0.86, 1.2, k => k)), vis: t > 0.86 });
    lei.pose({ x: 1130, y: 2600, s: 0.55, e: t > 2.25 ? 'surpreso' : 'neutro', pulo: pulinho(t, 2.25, 50), acess: 'cajado', pisca: false }, t);
    duvida({ x: 820, y: 470, k: rampa(t, 2.28, 2.5, k => k), giro: 10 });
  };
});

// 2 · "Jerusalém, seiscentos anos antes de Cristo."
cena('jerusalem', 3.2, 6.9, 'fundo-jerusalem', c => {
  const a = c.ator('povo1'), b = c.ator('povo3'), nome = etiqueta(c.tela, 'Jerusalém', { tam: 120 }), ano = etiqueta(c.tela, '600 a.C.', { tam: 92, cor: '#ffb21f' });
  return t => {
    c.camera(1500, kf(t, [[3.2, 1500], [6.9, 1640]]), kf(t, [[3.2, 3000], [6.9, 2640]]));
    a.pose({ x: kf(t, [[3.2, 900], [6.9, 1500]], k => k), y: 2380, s: 0.3, ...passo(t) }, t);
    b.pose({ x: kf(t, [[3.2, 2200], [6.9, 1650]], k => k), y: 2520, s: 0.34, dir: -1, ...passo(t + 0.4) }, t);
    nome({ x: W / 2, y: 330, k: rampa(t, 3.6, 3.85, k => k) }); ano({ x: W / 2, y: 500, k: rampa(t, 4.8, 5.05, k => k), giro: 3 });
  };
});

// 3 · "O povo não queria mais saber de Deus, nem dos profetas."
cena('povo', 6.9, 12.1, 'fundo-jerusalem', c => {
  const p1 = c.ator('povo1'), p3 = c.ator('povo3'), prof = c.ator('profeta'), p2 = c.ator('povo2');
  return t => {
    const fecha = rampa(t, 10.0, 11.0);
    c.camera(lerp(1500, 1200, fecha), lerp(1750, 1950, fecha), lerp(2500, 1800, fecha));
    const vira = t > 8.5, sai = kf(t, [[8.6, 0], [10.4, 900]], k => k * k), cara = t > 7.85 ? 'tedio' : 'neutro';
    p1.pose({ x: 1500 + sai, y: 2430, s: 0.25, dir: vira ? 1 : -1, e: cara, ...(vira ? passo(t) : {}) }, t);
    p3.pose({ x: 2120 + sai, y: 2450, s: 0.25, dir: vira ? 1 : -1, e: cara, ...(vira ? passo(t + 0.3) : {}) }, t);
    prof.pose({ x: 1000, y: 2520, s: 0.4, e: t > 9.6 ? 'triste' : 'neutro', fala: t < 9.0, acess: 'cajado', inclina: t > 9.6 ? 4 : 0 }, t);
    p2.pose({ x: 1810 + sai * 1.15, y: 2500, s: 0.26, dir: vira ? 1 : -1, e: cara, ...(vira ? passo(t + 0.6) : {}) }, t);
  };
});

// 4 e 5 · "Aí um pai de família chamado Leí resolve orar por eles… e aparece uma coluna de fogo bem na frente dele!"
cena('oracao', 12.1, 20.0, 834, c => {
  const pedra = c.peca('rocha', 'atras'), fogo = fogueira(c, 'atras'), lei = c.ator('lei'), nome = etiqueta(c.tela, 'Leí', { tam: 120 }), clarao = veu(c.tela, '#ffb347'); semFeno(c);
  return t => {
    const abre = rampa(t, 16.2, 17.0), perto = rampa(t, 18.1, 19.9);
    const [dx, dy] = tremor(t, 14 * rampa(t, 17.0, 17.15) * (1 - rampa(t, 17.5, 18.0)));
    c.camera(lerp(1250, 1500, abre) + dx, lerp(2050, 1750, abre) + dy + 60 * perto, lerp(1750, 2500, abre) - 250 * perto);
    pedra.pose({ x: 1930, y: 2650, s: 0.55 });
    fogo({ x: 1930, y: 2420, s: 0.6, k: rampa(t, 17.0, 17.5, k => k) }, t);
    const susto = t > 17.25;
    lei.pose({ x: 1090, y: 2660, s: lerp(0.56, 0.52, abre), e: susto ? 'surpreso' : t > 14.6 ? 'ora' : 'neutro', inclina: susto ? -7 : t > 14.6 ? 6 : 0, pulo: pulinho(t, 17.25, 80), pisca: !susto }, t);
    nome({ x: W / 2, y: 300, k: rampa(t, 13.85, 14.1, k => k) * (1 - rampa(t, 15.9, 16.15)) });
    clarao(0.25 * rampa(t, 17.0, 17.1) * (1 - rampa(t, 17.15, 17.6)));
  };
});

// 6 · "Numa visão,"
cena('visao', 20.0, 21.45, 482, c => {
  const lei = c.ator('lei');
  return t => {
    c.fundo.setAttribute('transform', `translate(1500 1500) rotate(${(t - 20) * 9}) scale(1.6) translate(-1500 -1500)`);
    c.camera(1500, 1500, kf(t, [[20, 2500], [21.45, 2200]]));
    lei.pose({ x: 1330, y: 2420 + Math.sin(t * 3) * 18, s: 0.68, e: 'surpreso', acess: 'pergaminho', pisca: false }, t);
    lei.sombra.setAttribute('display', 'none');
  };
});

// 7 · "ele vê que Jerusalém vai ser destruída,"
cena('destruida', 21.45, 24.5, 'fundo-jerusalem', c => {
  const brasa = el('rect', { width: W, height: H, fill: '#ff6a3d', style: 'mix-blend-mode:multiply' }, c.tela);
  const focos = [[620, 1900, 0.5, 22.0], [2420, 1950, 0.55, 22.35], [1500, 2420, 0.42, 22.7], [1010, 2160, 0.62, 23.1], [1990, 2170, 0.64, 23.4]].map(([x, y, s, em]) => ({ x, y, s, em, f: fogueira(c, 'meio') }));
  return t => {
    const [dx, dy] = tremor(t, 16 * rampa(t, 23.3, 23.6));
    c.camera(1500 + dx, 1560 + dy, kf(t, [[21.45, 2900], [24.5, 2500]]));
    brasa.setAttribute('opacity', 0.25 + 0.5 * rampa(t, 21.9, 23.6));
    for (const o of focos) o.f({ x: o.x, y: o.y, s: o.s, k: rampa(t, o.em, o.em + 0.45, k => k) }, t + o.em);
  };
});

// 8 · "e sai avisando todo mundo."
cena('avisa', 24.5, 27.2, 'fundo-jerusalem', c => {
  const p1 = c.ator('povo1'), p3 = c.ator('povo3'), lei = c.ator('lei'), p2 = c.ator('povo2');
  return t => {
    c.camera(1500, 1750, 2500);
    const duvida = t > 26.0 ? 'desconfiado' : 'neutro';
    p1.pose({ x: 1560, y: 2430, s: 0.25, dir: -1, e: duvida }, t);
    p3.pose({ x: 2140, y: 2450, s: 0.25, dir: -1, e: duvida }, t);
    lei.pose({ x: kf(t, [[24.5, 640], [25.3, 900]], solta), y: 2520, s: 0.36, e: 'medo', fala: true, pulo: Math.abs(Math.sin(t * 7)) * 22, inclina: 5, pisca: false }, t);
    p2.pose({ x: 1860, y: 2500, s: 0.26, dir: -1, e: duvida }, t);
  };
});

// 9 e 10 · "O povo? Ri da cara dele… e depois quer acabar com ele."
cena('povo-ri', 27.2, 30.6, 'fundo-jerusalem', c => {
  const p1 = c.ator('povo1'), p3 = c.ator('povo3'), p2 = c.ator('povo2');
  const has = [[300, 560, -12, 28.95], [790, 430, 10, 29.3], [560, 760, -4, 29.65]].map(([x, y, giro, em]) => ({ x, y, giro, em, l: letreiro(c.tela, 'HA!', { tam: 190, cor: '#ffe14d', borda: 26 }) }));
  return t => {
    c.camera(1800, 1850, kf(t, [[27.2, 2300], [30.6, 2200]]));
    const ri = t > 28.85, e = ri ? 'ri' : 'desconfiado', q = (f) => ri ? Math.abs(Math.sin(t * 9 + f)) * 34 : 0;
    p1.pose({ x: 1440, y: 2440, s: 0.31, dir: -1, e, pulo: q(0) }, t);
    p3.pose({ x: 2260, y: 2460, s: 0.31, dir: -1, e, pulo: q(1.1) }, t);
    p2.pose({ x: 1850, y: 2520, s: 0.32, dir: -1, e, pulo: q(2.3) }, t);
    for (const h of has) h.l({ x: h.x, y: h.y, giro: h.giro + Math.sin(t * 12 + h.x) * 3, k: rampa(t, h.em, h.em + 0.16, k => k) });
  };
});
cena('povo-bravo', 30.6, 33.3, 'fundo-jerusalem', c => {
  const p1 = c.ator('povo1'), p3 = c.ator('povo3'), lei = c.ator('lei'), p2 = c.ator('povo2'), raiva = el('rect', { width: W, height: H, fill: '#ff5a4a', style: 'mix-blend-mode:multiply' }, c.tela);
  return t => {
    const [dx, dy] = tremor(t, 9 * rampa(t, 31.2, 31.5));
    c.camera(1500 + dx, 1750 + dy, 2500);
    const vem = kf(t, [[30.8, 0], [33.3, 110]], k => k), tremeu = Math.sin(t * 30) * 2.5;
    p1.pose({ x: 1600 - vem, y: 2430, s: 0.25, dir: -1, e: 'furioso', acess: 'forcado', inclina: 7 + tremeu, fala: true }, t);
    p3.pose({ x: 2160 - vem, y: 2450, s: 0.25, dir: -1, e: 'furioso', inclina: 7 - tremeu, fala: true }, t);
    lei.pose({ x: kf(t, [[30.6, 990], [33.3, 960]], k => k), y: 2520, s: 0.36, e: 'medo', inclina: -6, pulo: pulinho(t, 30.85, 60), pisca: false }, t);
    p2.pose({ x: 1890 - vem * 1.05, y: 2500, s: 0.26, dir: -1, e: 'furioso', inclina: 8 + tremeu, fala: true }, t);
    raiva.setAttribute('opacity', 0.3 * rampa(t, 30.7, 31.3));
  };
});

// 11 · "Então Deus avisa num sonho: pega a sua família e vai embora."
cena('sonho', 33.3, 38.4, 'fundo-jerusalem', c => {
  const luzAtras = facho(c, 'atras'), lei = c.ator('lei'), escuro = noite(c, 11), luz = facho(c);
  const zs = [0, 1, 2].map(i => letreiro(c.tela, 'Z', { tam: 110 + i * 34, cor: '#cfe6ff', borda: 16 }));
  return t => {
    c.camera(1250, 2050, kf(t, [[33.3, 1900], [38.4, 1700]]));
    const acordou = t > 35.9;
    lei.pose({ x: 1090, y: 2700, s: 0.54, e: acordou ? (t > 37.2 ? 'neutro' : 'surpreso') : 'dorme', inclina: acordou ? 0 : -4 + Math.sin(t * 1.6) * 2, pulo: pulinho(t, 35.9, 70), pisca: false }, t);
    const k = rampa(t, 34.15, 34.9); escuro(1 - 0.5 * k);
    luzAtras(0.95 * k, 1200, 2760, 560); const [fx, fy] = c.naTela(1200, 2700); luz(0.26 * k, fx, fy + 40, 430);
    zs.forEach((z, i) => { const f = ((t * 0.55 + i / 3) % 1); z({ x: 760 + f * 150 + i * 14, y: 760 - f * 330, giro: -10 + i * 9, k: acordou ? 0 : 1, op: Math.sin(f * Math.PI) * (1 - k * 0.6) }); });
  };
});

// 12 · "E Leí vai! Larga a casa, o ouro, a prata,"
cena('vai', 38.4, 44.3, 'fundo-jerusalem', c => {
  const ouro = c.peca(564, 'meio', [2190, 2880]), prata = c.peca('bau-prata', 'meio', [2190, 2880]), lei = c.ator('lei');
  return t => {
    const x = kf(t, [[38.6, 780], [44.3, 2080]], k => k);
    c.camera(clamp(x - 100, 1350, 1650), 1750, 2500);
    ouro.pose({ x: 1130, y: 2560, s: 0.5 * mola(rampa(t, 42.0, 42.3, k => k)), vis: t > 42.0 });
    prata.pose({ x: 1470, y: 2660, s: 0.5 * mola(rampa(t, 43.15, 43.45, k => k)), vis: t > 43.15 });
    lei.pose({ x, y: 2600, s: 0.42, e: t < 39.9 ? 'feliz' : 'neutro', acess: 'cajado', ...passo(t, 3.4, 30, 4), pisca: false }, t);
  };
});

// 13 · "e some no deserto com a esposa, Saria, e os quatro filhos."
cena('deserto', 44.3, 49.2, 834, c => {
  const filhos = ['lama', 'lemuel', 'sam', 'nefi'].map(n => c.ator(n)), saria = c.ator('saria'), lei = c.ator('lei');
  const quatro = etiqueta(c.tela, '4 filhos', { tam: 84, cor: '#ffb21f' });
  return t => {
    const x0 = kf(t, [[44.3, 1560], [49.2, 2020]], k => k);
    c.camera(x0 - 400, 1750, 2500);
    filhos.forEach((f, i) => f.pose({ x: x0 - 970 + i * 285, y: 2200, s: 0.24, e: i < 2 ? 'tedio' : 'neutro', ...passo(t + i * 0.23, 3.2, 20, 3) }, t));
    { const a = passo(t + 0.5, 3.2, 22, 3); saria.pose({ x: x0 - 430, y: 2620, s: 0.3, e: t > 46.9 ? 'feliz' : 'neutro', inclina: a.inclina, pulo: a.pulo + pulinho(t, 46.95, 70) }, t); }
    lei.pose({ x: x0, y: 2620, s: 0.3, acess: 'cajado', ...passo(t, 3.2, 22, 3) }, t);
    const [qx, qy] = c.naTela(x0 - 520, 1560); quatro({ x: qx, y: qy, k: rampa(t, 47.7, 47.95, k => k), giro: 4 });
  };
});

// 14 · "Lamã e Lemuel só reclamam: o pai ficou maluco!"
cena('reclamam', 49.2, 53.7, 834, c => {
  const tenda = c.peca('tenda', 'atras'), lama = c.ator('lama'), lemuel = c.ator('lemuel');
  const n1 = etiqueta(c.tela, 'Lamã', { tam: 96 }), n2 = etiqueta(c.tela, 'Lemuel', { tam: 96 }); semFeno(c);
  return t => {
    c.camera(1500, 1850, kf(t, [[49.2, 2400], [53.7, 2300]]));
    tenda.pose({ x: 1500, y: 2330, s: 0.6 });
    const grita = t > 51.7;
    lama.pose({ x: 1110, y: 2790, s: 0.45, e: grita ? 'furioso' : 'bravo', fala: t > 49.5, inclina: grita ? 6 : 0, pulo: grita ? Math.abs(Math.sin(t * 8)) * 26 : 0, pisca: false }, t);
    lemuel.pose({ x: 1890, y: 2820, s: 0.45, dir: -1, e: grita ? 'furioso' : 'desconfiado', fala: t > 50.3, inclina: grita ? 6 : 0, pulo: grita ? Math.abs(Math.sin(t * 8 + 1.3)) * 26 : 0, pisca: false }, t);
    const [ax, ay] = c.naTela(1200, 1800), [bx, by] = c.naTela(1800, 1830);
    const some = 1 - rampa(t, 51.5, 51.75);
    n1({ x: ax, y: ay, k: rampa(t, 49.5, 49.75, k => k) * some }); n2({ x: bx, y: by, k: rampa(t, 50.1, 50.35, k => k) * some, giro: 4 });
  };
});

// 15 e 16 · "Já o mais novo, Néfi, ora pra saber se é verdade… e Deus responde."
cena('nefi', 53.7, 60.6, 834, c => {
  const luzAtras = facho(c, 'atras'), nefi = c.ator('nefi'), escuro = noite(c, 23), luz = facho(c), nome = etiqueta(c.tela, 'Néfi', { tam: 130 });
  const brilhos = [[-330, -250], [300, -330], [-250, 120], [350, 60], [0, -480]].map(([dx, dy]) => ({ dx, dy, l: letreiro(c.tela, '✦', { tam: 110, cor: '#ffe14d', borda: 14 }) }));
  semFeno(c);
  return t => {
    c.camera(1450, 1950, kf(t, [[53.7, 2100], [58.4, 1900], [60.6, 1800]]));
    const resp = rampa(t, 58.6, 59.2), feliz = t > 59.0;
    nefi.pose({ x: 1320, y: 2720, s: 0.56, e: feliz ? 'feliz' : t > 56.1 ? 'ora' : 'neutro', inclina: feliz ? 0 : t > 56.1 ? 6 : 0, pulo: pulinho(t, 59.0, 80), pisca: !feliz }, t);
    escuro(1 - 0.55 * resp);
    luzAtras(0.95 * resp, 1420, 2780, 600); const [fx, fy] = c.naTela(1420, 2720); luz(0.24 * resp, fx, fy + 30, 470);
    nome({ x: W / 2 + 40, y: 300, k: rampa(t, 55.65, 55.9, k => k) * (1 - rampa(t, 58.2, 58.45)) });
    const [bx, by] = c.naTela(1420, 1950);
    brilhos.forEach((b, i) => b.l({ x: bx + b.dx, y: by + b.dy, giro: t * 40 + i * 30, k: rampa(t, 59.0 + i * 0.07, 59.25 + i * 0.07, k => k) * (0.85 + 0.15 * Math.sin(t * 9 + i)) }));
  };
});

// 17 · "E é aí que a aventura começa."
cena('final', 60.6, DUR + 5, 834, c => {
  const tenda = c.peca('tenda', 'atras'), gente = ['lama', 'lemuel', 'sam', 'saria', 'lei', 'nefi'].map(n => c.ator(n));
  const titulo = letreiro(c.tela, 'LIVRO DE MÓRMON', { tam: 132, cor: '#ffe14d', borda: 24 }), cap = etiqueta(c.tela, '1 Néfi 1–2', { tam: 96 }), cont = letreiro(c.tela, 'CONTINUA…', { tam: 96, borda: 18 });
  const lugar = { lama: [1130, 2130, 0.26], lemuel: [1550, 2130, 0.26], sam: [1970, 2130, 0.26], saria: [920, 2500, 0.28], lei: [1340, 2500, 0.28], nefi: [1760, 2500, 0.28] };
  semFeno(c);
  return t => {
    c.camera(1500, 1500, kf(t, [[60.6, 3000], [DUR, 2800]]));
    tenda.pose({ x: 1500, y: 2080, s: 0.7 });
    gente.forEach((g, i) => { const [x, y, s] = lugar[g.nome]; g.pose({ x, y, s, e: i < 2 ? 'tedio' : 'feliz', pulo: i < 2 ? 0 : Math.abs(Math.sin(t * 5 + i)) * 16, acess: g.nome === 'lei' ? 'cajado' : null }, t); });
    titulo({ x: W / 2, y: 400, k: rampa(t, 60.8, 61.05, k => k), giro: -3 });
    cap({ x: W / 2, y: 560, k: rampa(t, 61.3, 61.55, k => k), giro: 3 });
    cont({ x: W / 2, y: 720, k: rampa(t, 62.1, 62.3, k => k) });
  };
});

// —— por cima de tudo: legenda presa às palavras (sem marca escrita no topo: pedido do dono em 11/12/2026) ——
const legenda = new Legenda(dados.palavras, palco.frente, { y: 1520 });

window.DUR = DUR;
window.render = t => {
  const atual = palco.mostrar(t);
  for (const { c, desenhar } of cenas) if (c === atual) desenhar(t);
  legenda.mostrar(t);
};
window.READY = true;
