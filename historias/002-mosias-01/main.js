// v002 · Mosias 1 · a esfera que guiava conforme a atenção. Mundo 3D: palacio (salão), zaraenla (praça e templo), deserto (trilha de Leí).
import { carregar, Palco, Legenda, etiqueta, letreiro, tinge, vinheta, el, grupo, kf, rampa, passo, respira, pulinho, lerp, clamp, mola, solta, MED, PE, W } from './flov.js';
import { mundo3d, dramatico } from './fundo3d.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;
const DUR = 77.96;
const reta = k => k;

const salao = await mundo3d('palacio', { ambiente: 'salao' });
const cidade = await mundo3d('zaraenla', { ambiente: 'manha' });
const deserto = await mundo3d('deserto', { ambiente: 'dia' });

// a penumbra do salão: sem a luz das janelas, só um resto de fogo
const PENUMBRA = { ...dramatico(salao.ambientes.salao), raios: 0.05, fogo: 0.3, exp: 1.2 };

// a areia no ar da cena dos infiéis: escurece sem pintar o chão de laranja
const TEMPESTADE = { ...dramatico(deserto.ambientes.dia, 0.62), fog: '#8c7a62', dens: 0.012, luz: '#cbbca6' };

const cenas = [];
/** Quem se inclina gira na ponta do pé (ou no calcanhar), não no meio do corpo: sem isto a sola desce abaixo do chão e o chão 3D a corta. */
const SOLA = { folga: 46, frente: 560, tras: 330 };
const apoiado = a => { const pose = a.pose.bind(a); a.pose = (p, t) => { const r = (p.inclina || 0) * Math.PI / 180; pose({ ...p, pulo: (p.pulo || 0) + (p.s || 0.5) * (SOLA.folga + Math.sin(Math.abs(r)) * (r > 0 ? SOLA.frente : SOLA.tras)) }, t); }; return a; };
const cena = (nome, ini, fim, mundo, montar) => { const c = palco.cena(nome, ini, fim, mundo), ator = c.ator.bind(c); c.ator = (...q) => apoiado(ator(...q)); cenas.push({ c, desenhar: montar(c) }); };

// —— ajudantes ——
const FPX = 960 / Math.tan(20 * Math.PI / 180);
/** Enquadramento em que quem pisa em (x, z) tem `h` px de altura e o queixo em `queixo`; em(px, atras) = onde pisar para aparecer nesse px. */
function quadro(m, x, z, h, { queixo = 1330, giro = 0, olho = null } = {}) {
  const dist = 1.7 * FPX / h, P = m.plano(x, z, { dist, giro, queixo, olho }), g = giro * Math.PI / 180, fr = [-Math.sin(g), -Math.cos(g)], di = [Math.cos(g), -Math.sin(g)];
  P.em = (px, atras = 0) => { const d = dist + atras, l = (px - 540) / FPX * d; return [P.de[0] + fr[0] * d + di[0] * l, P.de[2] + fr[1] * d + di[1] * l]; };
  return P;
}
const anda = (m, t, a, b, A, B) => m.cameraMove(t, a, b, A.de, B.de, A.para, B.para);
/** Ponto do desenho do personagem (px, py) → ponto do cenário, com o pulo, a inclinação e o respiro do quadro. */
function ponto(a, px, py) {
  const u = a.u, r = u.inclina * Math.PI / 180, x = (px - PE[0]) * u.sx, y = (py - PE[1]) * u.sy;
  return [u.x + u.dir * u.s * (x * Math.cos(r) - y * Math.sin(r)), u.y - u.pulo + u.s * (x * Math.sin(r) + y * Math.cos(r))];
}
const meio = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
/** Etiqueta presa em cima da cabeça de alguém. sobe = px acima do cabelo (com coroa, some 90 a mais). */
function nome(c, texto, { tam = 72, cor } = {}) {
  const e = etiqueta(c.tela, texto, { tam, cor }), meia = texto.length * tam * 0.23 + 60;
  return (a, k, { sobe = 46, giro = -3, dx = 0 } = {}) => { const u = a.u, [x, y] = c.naTela(u.x + MED.cabeca * u.dir * u.s, u.y - MED.alt * u.s); e({ x: clamp(x + dx, meia, W - meia), y: y - sobe, k, giro }); };
}
const luzEm = (pai, cor = 'fl-brilho') => { const o = el('circle', { fill: `url(#${cor})`, style: 'mix-blend-mode:screen' }, pai); return (x, y, r, k) => { o.style.display = k > 0.001 ? '' : 'none'; o.setAttribute('cx', x); o.setAttribute('cy', y); o.setAttribute('r', r); o.setAttribute('opacity', clamp(k)); }; };
/** Objeto na mão: brilho atrás e a peça, sem a sombra de chão. centro = o meio do desenho. pose({ p, s, rot, luz, apaga, op, vis }) */
function objeto(c, ref, centro, { raio = 620, camada = 'frente' } = {}) {
  const fundo = luzEm(c.atras), g = el('g', {}, c[camada]), brilho = luzEm(g), o = grupo(dados.pecas[ref], g); o.querySelector('ellipse[opacity=".27"]')?.remove();
  const f = ({ p, s = 0.3, rot = 0, luz = 0, apaga = 0, op = 1, vis = true, sx = 1 }) => {
    const on = vis && op > 0.001 && s > 0.001; g.style.display = on ? '' : 'none'; if (!on) { fundo(0, 0, 1, 0); return; }
    g.setAttribute('opacity', op); fundo(p[0], p[1], raio * s * (1 + 0.9 * luz), luz * op); brilho(p[0], p[1], raio * s * (0.62 + 0.3 * luz), luz * 0.6);
    o.setAttribute('transform', `translate(${p[0]} ${p[1]}) rotate(${rot}) scale(${s * sx} ${s}) translate(${-centro[0]} ${-centro[1]})`);
    o.style.filter = apaga > 0.01 ? `brightness(${1 - 0.5 * apaga}) saturate(${1 - 0.6 * apaga})` : '';
  };
  f.dentro = o; return f;
}
/** A esfera: a mesma peça do começo ao fim; os ponteiros giram (ag, em graus). */
function esferaEm(c) {
  const f = objeto(c, 'esfera', [1500, 2360], { raio: 820 }), ps = [...f.dentro.querySelectorAll('path')].filter(p => /^M(1590,2225|1410,2435|1455,2250|1545,2410)/.test(p.getAttribute('d')));
  return o => { ps.forEach(p => p.setAttribute('transform', `rotate(${o.ag || 0} 1500 2330)`)); f(o); };
}
/** A coroa de luz: o reino prometido. Só claridade (sem contorno nem pedras), pairando acima do cabelo de alguém. */
let nCoroa = 0;
function coroaDeLuz(c) {
  const b = luzEm(c.atras), id = `mosias01-cl${++nCoroa}`, g = el('g', { style: 'mix-blend-mode:screen' }, c.frente), o = grupo(dados.pecas['mosias01-coroa-luz'].replaceAll('mosias01-cl-', id + '-'), g);
  return (a, k, t) => { const on = k > 0.001; g.style.display = on ? '' : 'none'; if (!on) { b(0, 0, 1, 0); return; } const u = a.u, alto = 110 + (1 - k) * 160 + 14 * Math.sin(t * 3), [x, y] = ponto(a, 1500, 640 - alto);
    b(x, y, 1150 * u.s, 0.8 * k); o.setAttribute('opacity', clamp(k) * (0.92 + 0.08 * Math.sin(t * 5))); o.setAttribute('transform', a.g.getAttribute('transform') + ' ' + a.c.getAttribute('transform') + ` translate(0 ${-alto})`); };
}
/** Riscos de vento e poeira, presos à tela, soprando para a esquerda. */
function ventania(c) {
  el('defs', {}, c.tela).innerHTML = '<radialGradient id="po-deserto"><stop offset="0" stop-color="#dcbf8c" stop-opacity=".9"/><stop offset=".5" stop-color="#cfae78" stop-opacity=".5"/><stop offset="1" stop-color="#cfae78" stop-opacity="0"/></radialGradient>';
  const r = Array.from({ length: 16 }, (_, i) => el('path', { fill: 'none', stroke: i % 3 ? '#e9cf9c' : '#fff3d6', 'stroke-width': 7 + i % 4 * 3, 'stroke-linecap': 'round' }, c.tela));
  const po = Array.from({ length: 12 }, () => el('circle', { fill: 'url(#po-deserto)' }, c.tela));
  return (t, k) => {
    r.forEach((p, i) => { const q = (t * (1.1 + i % 5 * 0.16) + i * 0.273) % 1, x = lerp(1250, -420, q), y = i % 2 ? 300 + (i * 97) % 560 : 1560 + (i * 71) % 300; p.style.display = k > 0.01 ? '' : 'none'; p.setAttribute('opacity', 0.75 * k * Math.sin(q * Math.PI)); p.setAttribute('d', `M${x},${y}q90,-26 180,0t${150 + i % 4 * 40},0`); });
    po.forEach((p, i) => { const q = (t * (0.8 + i % 4 * 0.14) + i * 0.19) % 1; p.style.display = k > 0.01 ? '' : 'none'; p.setAttribute('cx', lerp(1200, -160, q)); p.setAttribute('cy', 1470 + (i * 61) % 260 - q * 120); p.setAttribute('r', 110 + i % 5 * 40 + q * 120); p.setAttribute('opacity', 0.8 * k * Math.sin(q * Math.PI)); });
  };
}
/** A bengala do rei velho: na mão que fica livre (a outra entrega), presa ao desenho dele. */
const bordao = a => { const g = el('g', {}); g.innerHTML = dados.pecas['mosias01-bordao']; a.c.appendChild(g); return a; };
const MAO = [1960, 2130];      // onde fica o que se segura, no desenho de quem está virado para a direita
const S_ESF = 0.95;            // a esfera em relação a quem a segura

// 1 · "Um rei entrega pro filho uma esfera que só guia conforme a atenção que recebe, e o reino vai junto."
cena('gancho', 0, 6.59, salao, c => {
  const rei = bordao(c.ator('benjamim')), filho = c.ator('mosias'), esf = esferaEm(c), coroa = coroaDeLuz(c), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, 0.6, 690, { queixo: 1190 }), B = quadro(salao, 0, 0.6, 712, { queixo: 1195, giro: 2 }), R = A.em(212), F = A.em(868);
  return t => {
    anda(salao, t, 0, 6.59, A, B); luz(salao.ambiente('salao'), 0.3);
    const da = rampa(t, 0.48, 1.7), aten = rampa(t, 3.84, 4.5);
    rei.pose({ ...c.pe(...R), e: t > 1.7 ? 'feliz' : 'serio', fala: false, inclina: 3 * rampa(t, 0.3, 1.1) - 4 * rampa(t, 1.9, 2.6), ...respira(t), pisca: t > 0.5 }, t);
    filho.pose({ ...c.pe(...F), dir: -1, e: t < 0.9 ? 'neutro' : t < 3.84 ? 'surpreso' : t < 5.44 ? 'neutro' : 'feliz', inclina: 2 * rampa(t, 0.8, 1.6) + 2 * aten - 5 * rampa(t, 5.3, 5.7), ...respira(t, 2), pulo: pulinho(t, 5.74, 26), pisca: t < 3.6 || t > 5 }, t);
    const p = meio(ponto(rei, ...MAO), ponto(filho, ...MAO), 0.12 + 0.76 * da);
    esf({ p: [p[0], p[1] - 40 * Math.sin(da * Math.PI)], s: S_ESF * filho.u.s, rot: -8 + 14 * da, luz: 0.35 + 0.15 * Math.sin(t * 3) * (1 - aten) + 0.6 * aten, ag: kf(t, [[0, 0], [2.5, 25], [3.1, 200], [3.8, 150], [4.4, 325], [6.5, 335]]) });
    coroa(filho, rampa(t, 5.3, 5.8) * (1 - rampa(t, 6.24, 6.54)), t);
  };
});

// 2 · "É o seguinte: o rei Benjamim tá lá em Zaraenla, enfim vivendo em paz,"
cena('paz', 6.59, 11.65, cidade, c => {
  const m1 = c.ator('zar1'), m3 = c.ator('zar4'), cr = c.ator('crianca'), rei = c.ator('benjamim'), luz = tinge(c); vinheta(c.tela);
  const nr = nome(c, 'Rei Benjamim', { tam: 82 }), lugar = etiqueta(c.tela, 'Zaraenla', { tam: 96, cor: '#2f8f5b' });
  const A = quadro(cidade, 0, 0, 720, { queixo: 1330, giro: 0, olho: 1.9 }), B = quadro(cidade, 0, 0, 750, { queixo: 1330, giro: 0, olho: 1.9 });
  const P1 = A.em(150, 7), P3 = A.em(930, 8.5), PC = A.em(935, 3.2);
  return t => {
    anda(cidade, t, 6.59, 11.65, A, B); luz(cidade.ambiente('manha'), 0.35);
    const paz = t > 10.55;
    m1.pose({ ...c.pe(...P1), e: paz ? 'ri' : 'feliz', fala: t < 8.6, ...respira(t, 1) }, t);
    m3.pose({ ...c.pe(...P3), dir: -1, e: 'feliz', fala: t > 8.8 && t < 10.4, ...respira(t, 2), pulo: pulinho(t, 10.6, 18) }, t);
    cr.pose({ ...c.pe(...PC, { alt: 1.05 }), dir: -1, e: 'ri', pulo: Math.abs(Math.sin(t * 4.2)) * 26, inclina: Math.sin(t * 4.2) * 4 }, t);
    rei.pose({ ...c.pe(-0.1, 0), dir: 1, e: t < 9.1 ? 'neutro' : 'feliz', ...respira(t, 0, 1.4), inclina: 3 * Math.sin((t - 6.59) * 0.9), pulo: pulinho(t, 11.01, 30) }, t);
    nr(rei, rampa(t, 7.61, 7.85, reta), { sobe: 160 });
    lugar({ x: W / 2, y: 330, k: rampa(t, 9.13, 9.35, reta), giro: -3 });
  };
});

// 3 · "com os três filhos: Mosias, Helorum e Helamã,"
cena('filhos', 11.65, 15.37, cidade, c => {
  const h1 = c.ator('helorum'), h2 = c.ator('helama'), mo = c.ator('mosias'), luz = tinge(c); vinheta(c.tela);
  const n0 = nome(c, 'Mosias', { tam: 82 }), n1 = nome(c, 'Helorum', { tam: 70 }), n2 = nome(c, 'Helamã', { tam: 70 });
  const A = quadro(cidade, 0, 0, 535, { queixo: 1310, giro: 24, olho: 2.5 }), B = quadro(cidade, 0, 0, 548, { queixo: 1310, giro: 22, olho: 2.5 }), M = A.em(505), E = A.em(172, 2.2), D = A.em(915, 2.2);
  return t => {
    anda(cidade, t, 11.65, 15.37, A, B); luz(cidade.ambiente('manha'), 0.35);
    const vez = (a, b) => t > a && t < b, p = (a, x, t0, t1, dir, f) => a.pose({ ...c.pe(...x), dir, e: vez(t0, t1) ? 'feliz' : t > 14.67 ? 'feliz' : 'neutro', ...respira(t, f), pulo: pulinho(t, t0, 44), inclina: vez(t0, t1) ? 3 : 0 }, t);
    p(h1, E, 13.81, 14.67, 1, 1); p(h2, D, 14.67, 15.4, -1, 3); p(mo, M, 12.85, 13.81, 1, 0);
    n0(mo, rampa(t, 12.85, 13.05, reta), { sobe: 150 }); n1(h1, rampa(t, 13.81, 14.0, reta), { sobe: 40 }); n2(h2, rampa(t, 14.67, 14.85, reta), { sobe: 62, giro: 3 });
  };
});

// 4 · "e ele ensina pra eles o idioma dos pais e as profecias."
cena('ensina', 15.37, 19.75, salao, c => {
  const h2 = c.ator('helama'), h1 = c.ator('helorum'), mo = c.ator('mosias'), rei = c.ator('benjamim'), rolo = objeto(c, 'pergaminho', [2300, 1970], { raio: 760 }), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, 1.2, 510, { queixo: 1230, olho: 2.7, giro: -5 }), B = quadro(salao, 0, 1.2, 525, { queixo: 1230, olho: 2.7, giro: -4 });
  const R = A.em(175), M = A.em(925), H1 = A.em(706, 1.8), H2 = A.em(522, 3.8);
  return t => {
    anda(salao, t, 15.37, 19.75, A, B); luz(salao.ambiente('salao'), 0.3);
    const prof = rampa(t, 18.5, 19.0), ouve = (a, x, f, t0) => a.pose({ ...c.pe(...x), dir: -1, e: t > t0 ? 'surpreso' : t > 17.0 ? 'feliz' : 'neutro', ...respira(t, f), inclina: 4 * rampa(t, t0 - 0.3, t0 + 0.2), pulo: pulinho(t, t0, 20) }, t);
    ouve(h2, H2, 3, 18.95); ouve(h1, H1, 1, 18.8); ouve(mo, M, 0, 18.61);
    rei.pose({ ...c.pe(...R), e: 'feliz', fala: t > 15.6 && t < 19.3, ...respira(t, 2), inclina: 2.5 * Math.sin(t * 2.1) }, t);
    rolo({ p: ponto(rei, 1960, 2180), s: 0.92 * rei.u.s, rot: -6 + 4 * Math.sin(t * 2.1), luz: 0.75 * prof });
  };
});

// 5 · "Confiar só na memória não dá."
cena('memoria', 19.75, 22.41, salao, c => {
  const h = c.ator('helama'), luz = tinge(c), que = letreiro(c.tela, '?', { tam: 300, cor: '#ffe14d', borda: 28 }), que2 = letreiro(c.tela, '?', { tam: 190, cor: '#fff', borda: 24 }); vinheta(c.tela);
  const A = quadro(salao, 0, 0, 1040, { queixo: 1345, giro: 10 }), B = quadro(salao, 0, 0, 1090, { queixo: 1345, giro: 8 }), X = A.em(470);
  return t => {
    anda(salao, t, 19.75, 22.41, A, B); luz(salao.ambiente('salao'), 0.3);
    const nao = rampa(t, 21.6, 21.7) * (1 - rampa(t, 22.25, 22.4));
    h.pose({ ...c.pe(...X), e: t < 20.75 ? 'tedio' : t < 21.6 ? 'desconfiado' : 'triste', inclina: -5 * rampa(t, 20.1, 20.6) * (1 - rampa(t, 21.5, 21.65)) + Math.sin((t - 21.6) * 15) * 5 * nao, ...respira(t, 0, 1.5), pisca: false }, t);
    que({ x: 850, y: 420 + 8 * Math.sin(t * 5), k: rampa(t, 20.7, 20.95, reta), giro: 10 + 4 * Math.sin(t * 4) }); que2({ x: 250, y: 400 - 8 * Math.sin(t * 5), k: rampa(t, 21.05, 21.25, reta), giro: -14 });
  };
});

// 6 · "Ele mesmo solta: 'Meus filhos, sem essas placas a gente estaria na ignorância até hoje,"
cena('semplacas', 22.41, 28.29, salao, c => {
  const h1 = c.ator('helorum'), mo = c.ator('mosias'), rei = c.ator('benjamim'), ped = c.peca('pedestal', 'frente'), pl = objeto(c, 'mosias01-placas-latao', [1490, 2690], { raio: 900 }), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, 0.6, 580, { queixo: 1190, giro: 0, olho: 2.5 }), B = quadro(salao, 0, 0.6, 600, { queixo: 1190, giro: 1.5, olho: 2.5 });
  const R = A.em(185), M = A.em(900), H = A.em(604, 2.8), P = A.em(545, -0.1);
  return t => {
    anda(salao, t, 22.41, 28.29, A, B);
    const sem = rampa(t, 24.5, 25.0), ign = rampa(t, 26.4, 27.1);
    luz(salao.ambiente('salao', PENUMBRA, ign), 0.3 + 0.25 * ign);
    h1.pose({ ...c.pe(...H), dir: -1, e: t > 26.73 ? 'medo' : t > 25 ? 'triste' : 'neutro', ...respira(t, 1), inclina: ign * 3 * Math.sin(t * 3) }, t);
    mo.pose({ ...c.pe(...M), dir: -1, e: t > 26.73 ? 'surpreso' : t > 25 ? 'serio' : 'neutro', ...respira(t, 3), inclina: 5 * sem }, t);
    rei.pose({ ...c.pe(...R), e: t < 24.4 ? 'feliz' : 'serio', fala: t > 23.6 && t < 28.2, ...respira(t, 0, 1.3), inclina: 3 * rampa(t, 22.6, 23) + 2 * Math.sin(t * 2.4), pulo: pulinho(t, 22.7, 26) }, t);
    const b = c.pe(...P, { alt: 0.75, unidades: 370 }); ped.pose({ x: b.x, y: b.y, s: b.s * 0.62 });
    // "sem essas placas": elas somem de cima do banco e fica o banco vazio
    pl({ p: [b.x, b.y - 370 * 0.62 * b.s], s: 0.36, luz: 0.6 * (1 - sem), apaga: sem, op: 1 - sem });
  };
});

// 7 · "nem o Leí ia lembrar tudo pra ensinar.'"
cena('lei', 28.29, 30.94, deserto, c => {
  const ne = c.ator('nefi'), le = c.ator('lei'), pl = objeto(c, 'mosias01-placas-latao', [1490, 2400], { raio: 700 }), luz = tinge(c), n = nome(c, 'Leí', { tam: 96 }); vinheta(c.tela);
  const A = quadro(deserto, 0, 0, 720, { queixo: 1230, giro: 6 }), B = quadro(deserto, 0, 0, 745, { queixo: 1230, giro: 4 }), L = A.em(300), N = A.em(900, 1.5);
  return t => {
    anda(deserto, t, 28.29, 30.94, A, B); luz(deserto.ambiente('dia'), 0.3);
    ne.pose({ ...c.pe(...N, { alt: 1.6 }), dir: -1, e: t > 30.2 ? 'feliz' : 'neutro', ...respira(t, 3), pulo: pulinho(t, 30.23, 24) }, t);
    le.pose({ ...c.pe(...L), e: t < 29.0 ? 'serio' : t < 30.1 ? 'desconfiado' : 'feliz', inclina: Math.sin((t - 28.29) * 11) * 4 * (1 - rampa(t, 29.0, 29.3)) + 5 * rampa(t, 29.4, 29.8), fala: t > 30.2, ...respira(t, 0, 1.3), pisca: false }, t);
    pl({ p: ponto(le, 1960, 2180), s: 0.72 * le.u.s, rot: -5, luz: 0.5 * rampa(t, 29.6, 30.1) });
    n(le, rampa(t, 28.55, 28.75, reta), { sobe: 60 });
  };
});

// 8 · "O que segurou foi o registro nas placas de latão,"
cena('latao', 30.94, 34.16, salao, c => {
  const rei = c.ator('benjamim'), ped = c.peca('pedestal', 'frente'), pl = objeto(c, 'mosias01-placas-latao', [1490, 2690], { raio: 900 }), luz = tinge(c), n = etiqueta(c.tela, 'Placas de latão', { tam: 96, cor: '#a9741f' }); vinheta(c.tela);
  const A = quadro(salao, 0, 0, 800, { queixo: 1060, giro: 0 }), B = quadro(salao, 0, 0, 850, { queixo: 1060, giro: -1.5 }), R = A.em(300, 0.3), P = A.em(735, -0.9);
  return t => {
    anda(salao, t, 30.94, 34.16, A, B); luz(salao.ambiente('salao'), 0.3);
    const s = rampa(t, 31.9, 32.9);
    rei.pose({ ...c.pe(...R), e: t > 32.1 ? 'feliz' : 'serio', inclina: 6 * rampa(t, 31.1, 31.6), ...respira(t, 0, 1.3), pulo: 14 + pulinho(t, 32.84, 24) }, t);
    const b = c.pe(...P, { alt: 0.36, unidades: 370 }); ped.pose({ x: b.x, y: b.y, s: b.s });
    pl({ p: [b.x, b.y - 366 * b.s], s: 0.8 * b.s * (1 + 0.05 * Math.sin(s * Math.PI)), luz: 0.15 + 0.75 * s });
    n({ x: W / 2, y: 330, k: rampa(t, 32.84, 33.06, reta), giro: -3 });
  };
});

// 9 · "e o pedido dele é direto:"
cena('pedido', 34.16, 36.06, salao, c => {
  const rei = c.ator('benjamim'), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, -1, 1120, { queixo: 1345, giro: -12 }), B = quadro(salao, 0, -1, 1180, { queixo: 1345, giro: -10 }), R = A.em(450);
  return t => {
    anda(salao, t, 34.16, 36.06, A, B); luz(salao.ambiente('salao'), 0.3);
    rei.pose({ ...c.pe(...R), e: 'serio', fala: t > 34.3 && t < 35.85, ...respira(t, 0, 1.4), inclina: 5 * rampa(t, 35.2, 35.5), pulo: pulinho(t, 35.32, 34), pisca: t > 34.5 }, t);
  };
});

// 10 · "examinar tudo com cuidado e guardar os mandamentos."
cena('examina', 36.06, 40.80, salao, c => {
  const h2 = c.ator('helama'), h1 = c.ator('helorum'), mo = c.ator('mosias'), ped = c.peca('pedestal', 'frente'), pl = objeto(c, 'mosias01-placas-latao', [1490, 2690], { raio: 900 }), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, 0.4, 580, { queixo: 1190, giro: 8, olho: 2.5 }), B = quadro(salao, 0, 0.4, 610, { queixo: 1190, giro: 6, olho: 2.5 }), M = A.em(185), H1 = A.em(895), H2 = A.em(634, 2.8), P = A.em(540, -0.3);
  return t => {
    anda(salao, t, 36.06, 40.8, A, B); luz(salao.ambiente('salao'), 0.3);
    const le = 7 * rampa(t, 36.1, 36.6) - 5 * rampa(t, 38.2, 38.7), guarda = rampa(t, 38.6, 39.1), e = t > 38.74 ? 'feliz' : 'serio', olha = t > 39.5;
    h2.pose({ ...c.pe(...H2), dir: -1, e, ...respira(t, 3), inclina: le * 0.4, pulo: pulinho(t, 39.55, 26) }, t);
    h1.pose({ ...c.pe(...H1), dir: -1, e: olha ? 'ri' : e, ...respira(t, 1), inclina: le + 1.5 * Math.sin(t * 2.6), pulo: pulinho(t, 40.05, 26) }, t);
    mo.pose({ ...c.pe(...M), e: olha ? 'ri' : e, ...respira(t), inclina: le + 1.5 * Math.sin(t * 2.2), pulo: pulinho(t, 38.74, 26) }, t);
    const b = c.pe(...P, { alt: 0.75, unidades: 370 }); ped.pose({ x: b.x, y: b.y, s: b.s * 0.62 });
    pl({ p: [b.x, b.y - 370 * 0.62 * b.s], s: 0.36, luz: 0.2 + 0.7 * guarda + 0.1 * Math.sin(t * 4) * guarda });
  };
});

// 11 · "Aí Benjamim envelhece e chama Mosias:"
cena('velho', 40.80, 43.66, salao, c => {
  const rei = bordao(c.ator('benjamim')), mo = c.ator('mosias'), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, -2.2, 680, { queixo: 1180, giro: 0 }), B = quadro(salao, 0, -2.2, 690, { queixo: 1180, giro: -1 }), R0 = A.em(330), R1 = A.em(222), M0 = A.em(1330), M1 = A.em(858);
  return t => {
    anda(salao, t, 40.8, 43.66, A, B); luz(salao.ambiente('salao', 'tarde', rampa(t, 41.2, 42.2)), 0.35);
    const v = rampa(t, 41.3, 42.0), vem = rampa(t, 42.5, 43.35, solta);
    rei.pose({ ...c.pe(...meio(R0, R1, v)), e: t > 42.4 ? 'neutro' : v > 0.4 ? 'tedio' : 'neutro', fala: t > 42.4 && t < 43.2, inclina: 5 * v, sy: 1 - 0.05 * v + 0.012 * Math.sin(t * 2), sx: 1, pulo: 16 }, t);
    mo.pose({ ...c.pe(...meio(M0, M1, vem)), dir: -1, e: vem > 0.8 ? 'neutro' : 'surpreso', ...(vem < 1 ? passo(t, 3.2, 20, 3) : respira(t, 2)), vis: vem > 0, sai: vem < 0.97 }, t);
  };
});

// 12 · "'Reúne o povo todo, que amanhã eu vou anunciar: você é o rei.'"
cena('povo', 43.66, 45.04, cidade, c => {
  const cr = c.ator('crianca'), luz = tinge(c); vinheta(c.tela);
  const A = quadro(cidade, 0, 0, 500, { queixo: 1290, giro: 0, olho: 3.7 }), B = quadro(cidade, 0, 0, 520, { queixo: 1290, giro: 0, olho: 3.7 });
  const L = [['zar1', 215, 0, 1], ['zar2', 850, 0, -1], ['zar3', 420, 3.2, 1], ['zar4', 690, 3.4, -1], ['zar5', 215, 7.5, 1], ['zar6', 860, 7.5, -1]].map(([k, px, z, dir]) => [c.ator(k), A.em(px, z), dir]), C = A.em(530, -0.2);
  return t => {
    anda(cidade, t, 43.66, 45.04, A, B); luz(cidade.ambiente('dia'), 0.3);
    L.forEach(([a, x, dir], i) => a.pose({ ...c.pe(...x), dir, e: t > 44.1 + i * 0.05 ? 'feliz' : 'surpreso', ...respira(t, i), pulo: pulinho(t, 44.18 + i * 0.07, 34) }, t));
    cr.pose({ ...c.pe(...C, { alt: 1.05 }), e: 'ri', pulo: Math.abs(Math.sin(t * 5)) * 24 }, t);
  };
});

cena('anuncia', 45.04, 48.05, salao, c => {
  const rei = bordao(c.ator('benjamim')), mo = c.ator('mosias'), coroa = coroaDeLuz(c), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, 14, 690, { queixo: 1190, giro: 12 }), B = quadro(salao, 0, 14, 705, { queixo: 1190, giro: 10 }), R = A.em(212), M = A.em(862);
  return t => {
    anda(salao, t, 45.04, 48.05, A, B); luz(salao.ambiente('tarde'), 0.35);
    const vc = rampa(t, 46.9, 47.2);
    rei.pose({ ...c.pe(...R), e: t > 46.9 ? 'feliz' : 'serio', fala: t < 47.75, inclina: 4 - 3 * vc + 1.2 * Math.sin(t * 2.3), ...respira(t), pulo: pulinho(t, 45.18, 22) }, t);
    mo.pose({ ...c.pe(...M), dir: -1, e: t < 46.9 ? 'neutro' : 'surpreso', ...respira(t, 2), inclina: 3 * rampa(t, 45.3, 45.7) - 5 * vc, pulo: pulinho(t, 47.0, 30) }, t);
    coroa(mo, rampa(t, 46.94, 47.34) * (1 - rampa(t, 47.66, 47.98)), t);
  };
});

// 13 · "E põe tudo na mão dele: os assuntos do reino, as placas de latão,"
cena('entrega1', 48.05, 52.53, salao, c => {
  const rei = bordao(c.ator('benjamim')), mo = c.ator('mosias'), rolo = objeto(c, 'pergaminho', [2300, 1970], { raio: 700 }), pl = objeto(c, 'mosias01-placas-latao', [1490, 2400], { raio: 700 }), luz = tinge(c); vinheta(c.tela);
  const n1 = etiqueta(c.tela, 'Assuntos do reino', { tam: 92, cor: '#6b3fa0' }), n2 = etiqueta(c.tela, 'Placas de latão', { tam: 92, cor: '#a9741f' });
  const A = quadro(salao, 0, 0.6, 690, { queixo: 1170, giro: -10 }), B = quadro(salao, 0, 0.6, 705, { queixo: 1170, giro: -8 }), R = A.em(212), M = A.em(868);
  return t => {
    anda(salao, t, 48.05, 52.53, A, B); luz(salao.ambiente('tarde'), 0.35);
    const a = rampa(t, 49.5, 50.4), b = rampa(t, 51.0, 51.9);
    rei.pose({ ...c.pe(...R), e: 'neutro', ...respira(t), inclina: 1 + 3 * Math.sin(a * Math.PI) + 3 * Math.sin(b * Math.PI) }, t);
    mo.pose({ ...c.pe(...M), dir: -1, e: t < 49.9 ? 'neutro' : t < 51.2 ? 'surpreso' : 'feliz', ...respira(t, 2), inclina: 2 * a - 2 * b, pulo: pulinho(t, 50.45, 16) + pulinho(t, 51.95, 20) }, t);
    const r = ponto(rei, ...MAO), m = ponto(mo, ...MAO), m2 = ponto(mo, 1770, 2010), q = meio(meio(r, m, 0.1 + 0.8 * a), m2, b);
    rolo({ p: [q[0], q[1] - 60 * Math.sin(a * Math.PI)], s: 0.7 * mo.u.s, rot: -8 + 16 * a, luz: 0.5 * Math.sin(a * Math.PI) });
    const p = meio(r, m, 0.1 + 0.8 * b); pl({ p: [p[0], p[1] - 60 * Math.sin(b * Math.PI)], s: 0.72 * mo.u.s * mola(rampa(t, 50.75, 51.0, reta)), rot: -6 + 10 * b, luz: 0.2 + 0.4 * b, vis: t > 50.75 });
    n1({ x: W / 2, y: 340, k: rampa(t, 49.87, 50.07, reta) * (1 - rampa(t, 50.58, 50.73)), giro: -3 }); n2({ x: W / 2, y: 340, k: rampa(t, 51.23, 51.43, reta), giro: 3 });
  };
});

// 14 · "as placas de Néfi, a espada de Labão e a tal esfera": plano aberto, com o banco no meio. O que Mosias já recebeu desce da mão dele para o banco e fica lá.
cena('entrega2', 52.53, 56.13, salao, c => {
  const rei = bordao(c.ator('benjamim')), mo = c.ator('mosias'), banco = c.peca('mosias01-banco', 'frente');
  const rolo = objeto(c, 'pergaminho', [2300, 1970], { raio: 700 }), pl = objeto(c, 'mosias01-placas-latao', [1490, 2400], { raio: 700 }), pn = objeto(c, 'mosias01-placas-nefi', [1500, 2360], { raio: 700 }), es = objeto(c, 'espada', [1500, 2060], { raio: 760 }), esf = esferaEm(c), luz = tinge(c); vinheta(c.tela);
  const n = [['Placas de Néfi', '#c48a00', -3], ['Espada de Labão', '#5b6b8c', 3], ['A esfera', '#e23fd9', -3]].map(([x, cor, g]) => [etiqueta(c.tela, x, { tam: 92, cor }), g]);
  const A = quadro(salao, 0, 0.4, 560, { queixo: 1190, giro: 24, olho: 2.5 }), B = quadro(salao, 0, 0.4, 575, { queixo: 1190, giro: 22, olho: 2.5 }), R = A.em(185), M = A.em(900), P = A.em(520, -0.3);
  return t => {
    anda(salao, t, 52.53, 56.13, A, B); luz(salao.ambiente('tarde'), 0.35);
    const k = [52.85, 53.95, 55.3].map(a => rampa(t, a, a + 0.55)), poe = [[52.55, 53.0], [53.66, 54.02], [54.95, 55.35]].map(([a, b]) => rampa(t, a, b)), passa = k.reduce((s, v) => s + Math.sin(v * Math.PI), 0), baixa = poe.reduce((s, v) => s + Math.sin(v * Math.PI), 0);
    rei.pose({ ...c.pe(...R), e: t > 55.3 ? 'feliz' : 'neutro', ...respira(t), inclina: 1 + 3 * passa }, t);
    mo.pose({ ...c.pe(...M), dir: -1, e: t > 55.4 ? 'surpreso' : t > 53.95 ? 'neutro' : 'feliz', ...respira(t, 2), inclina: 2 * passa + 3 * baixa, pulo: pulinho(t, 53.35, 16) + pulinho(t, 54.45, 16) + pulinho(t, 55.8, 20) }, t);
    const b = c.pe(...P, { alt: 0.75, unidades: 370 }), e = b.s * 0.49, u = mo.u.s, topo = b.y - 340 * e; banco.pose({ x: b.x, y: b.y, s: e });
    const r = ponto(rei, ...MAO), m = ponto(mo, ...MAO), nasce = a => mola(rampa(t, a, a + 0.22, reta));
    const leva = i => { const p = meio(r, m, 0.05 + (i > 1 ? 0.99 : 0.9) * k[i]); return [p[0], p[1] - 460 * u * Math.sin(k[i] * Math.PI)]; };
    const desce = (de, dx, alto, q) => { const p = meio(de, [b.x + dx * e, topo - alto * u], q); return [p[0], p[1] - 330 * u * Math.sin(q * Math.PI)]; };
    rolo({ p: desce(ponto(mo, 1770, 2010), -45, 0.7 * 325, poe[0]), s: 0.7 * u, rot: 8 - 14 * poe[0] });
    pl({ p: desce(m, -365, 0.72 * 286, poe[0]), s: 0.72 * u, rot: 4 - 4 * poe[0], luz: 0.3 * (1 - poe[0]) });
    pn({ p: desce(leva(0), 255, 0.68 * 324, poe[1]), s: 0.68 * u * nasce(52.6), rot: (-6 + 10 * k[0]) * (1 - poe[1]), luz: 0.5 * k[0] * (1 - 0.7 * poe[1]), vis: t > 52.6 });
    es({ p: desce(leva(1), 10, 20, poe[2]), s: 0.8 * u * nasce(53.78), rot: lerp(24 - 14 * k[1], -90, poe[2]), luz: 0.5 * k[1] * (1 - poe[2]), vis: t > 53.78 });
    esf({ p: leva(2), s: S_ESF * u * nasce(55.12), rot: -8 + 12 * k[2], luz: 0.3 + 0.6 * k[2], ag: 200 * k[2], vis: t > 55.12 });
    const ini = [52.6, 53.93, 55.43], fim = [53.6, 54.93, 99]; n.forEach(([q, g], i) => q({ x: W / 2, y: 340, k: rampa(t, ini[i], ini[i] + 0.2, reta) * (1 - rampa(t, fim[i], fim[i] + 0.15)), giro: g }));
  };
});

// —— a caminhada: Leí leva a esfera na frente ——
// 15 · "que conduziu os pais deles no deserto."
cena('conduziu', 56.13, 58.96, deserto, c => {
  const sa = c.ator('saria'), ne = c.ator('nefi'), le = c.ator('lei'), esf = esferaEm(c), luz = tinge(c), n = nome(c, 'Leí', { tam: 84 }); vinheta(c.tela);
  const A = quadro(deserto, 0, 0, 510, { queixo: 1250, giro: -3, olho: 3 }), B = quadro(deserto, 0.45, 0, 520, { queixo: 1250, giro: -3, olho: 3 }), L = [A.em(690), A.em(870)], S = [A.em(180), A.em(350)], N = [A.em(440, 2.6), A.em(590, 2.6)];
  return t => {
    anda(deserto, t, 56.13, 58.96, A, B); luz(deserto.ambiente('dia'), 0.3); const k = rampa(t, 56.13, 58.96, reta);
    ne.pose({ ...c.pe(...meio(...N, k), { alt: 1.6 }), e: 'neutro', ...passo(t + 0.2, 2.8, 16, 3) }, t); sa.pose({ ...c.pe(...meio(...S, k), { alt: 1.62 }), e: 'neutro', ...passo(t + 0.1, 2.8, 16, 3) }, t);
    le.pose({ ...c.pe(...meio(...L, k)), e: t > 57.2 ? 'feliz' : 'neutro', ...passo(t, 2.8, 16, 3) }, t);
    esf({ p: ponto(le, ...MAO), s: S_ESF * le.u.s, luz: 0.7 + 0.1 * Math.sin(t * 4), ag: 90 + 10 * Math.sin(t * 5) });
    n(le, rampa(t, 57.19, 57.4, reta), { sobe: 60 });
  };
});

// 16 · "Só que ela dirigia cada um segundo o cuidado que davam a ela;"
cena('cuidado', 58.96, 62.88, deserto, c => {
  const ne = c.ator('nefi'), le = c.ator('lei'), esf = esferaEm(c), luz = tinge(c); vinheta(c.tela);
  const A = quadro(deserto, 0, 0, 700, { queixo: 1190, giro: 9 }), B = quadro(deserto, 0.1, 0, 720, { queixo: 1190, giro: 9 }), L = [A.em(665), A.em(700)], N = A.em(195, 1.4), N1 = A.em(225, 1.4);
  return t => {
    anda(deserto, t, 58.96, 62.88, A, B); luz(deserto.ambiente('dia'), 0.3); const cu = rampa(t, 61.1, 61.8), k = rampa(t, 58.96, 62.88);
    ne.pose({ ...c.pe(...meio(N, N1, k), { alt: 1.6 }), e: t > 61.3 ? 'feliz' : 'neutro', ...respira(t, 2), inclina: 4 * cu, pulo: pulinho(t, 61.5, 24) }, t);
    le.pose({ ...c.pe(...meio(...L, k)), e: t > 61.6 ? 'feliz' : 'serio', ...respira(t, 0, 1.3), inclina: 3 + 5 * cu + 1.2 * Math.sin(t * 2.2), pisca: t < 61 || t > 62 }, t);
    esf({ p: ponto(le, ...MAO), s: S_ESF * le.u.s, luz: 0.12 + 0.9 * cu, ag: kf(t, [[58.96, 0], [59.4, 70], [59.9, 60], [60.4, 200], [60.9, 185], [61.3, 300], [61.9, 450], [62.8, 450]]) });
  };
});

// 17 · "e quando foram infiéis, em vez de avançar, eles foram empurrados pra trás."
cena('infieis', 62.88, 68.15, deserto, c => {
  const la = c.ator('lama'), lm = c.ator('lemuel'), le = c.ator('lei'), esf = esferaEm(c), luz = tinge(c), ar = ventania(c); vinheta(c.tela);
  const A = quadro(deserto, 0, 0, 495, { queixo: 1250, giro: 0, olho: 3 }), B = quadro(deserto, 0, 0, 505, { queixo: 1250, giro: 0, olho: 3 });
  const X = [[745, 0], [290, 0], [505, 2.6]];
  return t => {
    const inf = rampa(t, 63.3, 64.1), av = rampa(t, 64.7, 65.7) * 38, em = rampa(t, 66.12, 67.75), v = rampa(t, 65.95, 66.4), cx = 0.7 * rampa(t, 64.7, 65.8) - 2.6 * em, z = rampa(t, 62.88, 68.15);
    const P = [A.de, A.para].map((p, j) => p.map((q, i) => lerp(q, [B.de, B.para][j][i], z) + (i ? 0 : cx))); deserto.camera(...P);
    luz(deserto.ambiente('dia', TEMPESTADE, inf), 0.3 + 0.2 * inf);
    const p = (a, i, o) => a.pose({ ...c.pe(...A.em(X[i][0] + av - 95 * em, X[i][1]).map((q, j) => j ? q : q + cx), { alt: o.alt || 1.7 }), ...o, inclina: (o.inclina || 0) - 13 * v - 2.5 * v * Math.sin(t * 17 + i), pisca: v < 0.5, ...(v > 0.1 || av < 1 || av > 37 ? respira(t, i) : { pulo: passo(t + i * 0.1, 3, 14).pulo }) }, t);
    p(lm, 1, { e: v > 0.3 ? 'medo' : inf > 0.1 ? 'furioso' : 'tedio', fala: t > 63.2 && t < 64.6 }); p(la, 2, { e: v > 0.3 ? 'medo' : inf > 0.1 ? 'bravo' : 'tedio', inclina: 0 });
    p(le, 0, { e: v > 0.3 ? 'medo' : inf > 0.3 ? 'surpreso' : 'serio' });
    esf({ p: ponto(le, ...MAO), s: S_ESF * le.u.s, luz: 0.8 * (1 - inf), apaga: inf, ag: kf(t, [[62.88, 90], [63.7, 90], [64.6, 180], [68, 180]]) });
    ar(t, v);
  };
});

// 18 · "Mosias obedece e chama o povo pro templo."
cena('templo', 68.15, 71.17, cidade, c => {
  const povo = ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6'].map(k => c.ator(k)), mo = c.ator('mosias'), luz = tinge(c), n = etiqueta(c.tela, 'Templo', { tam: 96, cor: '#2f8f5b' }); vinheta(c.tela);
  const A = quadro(cidade, 0, -8, 560, { queixo: 1310, giro: 0, olho: 3.5 }), B = quadro(cidade, 0, -8, 545, { queixo: 1300, giro: 0, olho: 3.5 }), M = A.em(208), L = [[655, 1.6, 30], [910, 1.6, 0], [520, 7, 30], [775, 7, 20], [985, 7, 0], [655, 15, 30]];
  return t => {
    anda(cidade, t, 68.15, 71.17, A, B); luz(cidade.ambiente('dia'), 0.3);
    povo.forEach((a, i) => { const k = rampa(t, 69.2 + i * 0.06, 71.2, reta), [px, z, dx] = L[i]; a.pose({ ...c.pe(...B.em(px + dx * (1 - k), z + 1.8 * (1 - k))), dir: -1, e: t > 69.6 ? 'feliz' : 'neutro', ...(k > 0 ? passo(t + i * 0.17, 2.8, 12, 3) : respira(t, i)) }, t); });
    mo.pose({ ...c.pe(...M), e: t > 68.5 ? 'feliz' : 'neutro', fala: t > 69.2 && t < 70.9, ...respira(t, 0, 1.4), inclina: 6 * rampa(t, 68.5, 68.75) * (1 - rampa(t, 68.95, 69.2)), pulo: pulinho(t, 69.25, 46) + pulinho(t, 69.95, 30) }, t);
    n({ x: W / 2, y: 330, k: rampa(t, 70.37, 70.57, reta), giro: -3 });
  };
});

// 19 · "A esfera guiava na medida da atenção,"
cena('medida', 71.17, 73.59, salao, c => {
  const mo = c.ator('mosias'), esf = esferaEm(c), luz = tinge(c); vinheta(c.tela);
  const A = quadro(salao, 0, 0.4, 1000, { queixo: 1090, giro: -6 }), B = quadro(salao, 0, 0.4, 1080, { queixo: 1090, giro: -4 }), M = A.em(400);
  return t => {
    anda(salao, t, 71.17, 73.59, A, B); const k = rampa(t, 72.3, 73.2), d = rampa(t, 71.17, 71.8);
    luz(salao.ambiente('tarde', dramatico(salao.ambientes.tarde), d), 0.35);
    mo.pose({ ...c.pe(...M), e: t > 73.0 ? 'feliz' : 'neutro', ...respira(t, 0, 1.3), inclina: 3 + 5 * k, pisca: t < 72.3 }, t);
    esf({ p: ponto(mo, 2020, 2130), s: S_ESF * mo.u.s, luz: 0.3 + 0.7 * k, ag: kf(t, [[71.17, 20], [71.7, 160], [72.4, 140], [73.1, 325], [73.59, 330]]) });
  };
});

// 20 · "e foi essa a herança que veio junto do reino."
cena('heranca', 73.59, DUR + 5, salao, c => {
  const rei = bordao(c.ator('benjamim')), filho = c.ator('mosias'), esf = esferaEm(c), coroa = coroaDeLuz(c), luz = tinge(c); vinheta(c.tela);
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 1', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: MOSIAS 2', { tam: 70, borda: 16 });
  const A = quadro(salao, 0, 0.6, 712, { queixo: 1195, giro: 2 }), B = quadro(salao, 0, 0.6, 690, { queixo: 1190, giro: 0 }), R = B.em(212), F = B.em(868);
  return t => {
    anda(salao, t, 73.59, 77.2, A, B); luz(salao.ambiente(dramatico(salao.ambientes.tarde)), 0.35);
    rei.pose({ ...c.pe(...R), e: 'feliz', ...respira(t), inclina: 1 + 1.5 * Math.sin(t * 1.8), pulo: pulinho(t, 74.72, 18) }, t);
    filho.pose({ ...c.pe(...F), dir: -1, e: t < 74.3 ? 'neutro' : 'feliz', ...respira(t, 2), inclina: 3 - 4 * rampa(t, 75.9, 76.3) }, t);
    esf({ p: meio(ponto(rei, ...MAO), ponto(filho, ...MAO), 0.88), s: S_ESF * filho.u.s, luz: 0.95 + 0.05 * Math.sin(t * 4), ag: 335 + 6 * Math.sin(t * 3), rot: 6 });
    coroa(filho, rampa(t, 75.95, 76.45), t);
    titulo({ x: W / 2, y: 250, k: rampa(t, 76.5, 76.68, reta), giro: -2 }); cap({ x: W / 2, y: 375, k: rampa(t, 76.62, 76.8, reta), giro: 3 }); cont({ x: W / 2, y: 480, k: rampa(t, 76.74, 76.92, reta) });
  };
});

const legenda = new Legenda(dados.palavras, palco.frente, { y: 1520 });
legenda.cortes = cenas.map(x => x.c.ini);

window.DUR = DUR;
window.render = t => {
  const atual = palco.mostrar(t);
  for (const { c, desenhar } of cenas) if (c === atual) desenhar(t);
  palco.pintar();
  legenda.mostrar(t);
  palco.fiscal(atual);
};
await palco.pronto();
window.READY = true;
