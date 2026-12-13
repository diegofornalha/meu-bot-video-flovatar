// 006 · Mosias 5: o povo acredita, sente o coração mudar e faz um convênio; passam a ser chamados pelo nome de Cristo.
// O Espírito do Senhor aparece só como luz (halo/facho). Tempos: python3 ferramentas/tempos.py 6.
import { carregar, Palco, Legenda, PLANOS, multidao, etiqueta, letreiro, halo, facho, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 49.79;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n, tam = 90) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam, cor: '#ffe14d', borda: 12 }));
const coracao = (pai, tam = 240, cor = '#ff5a7a') => letreiro(pai, '♥', { tam, cor, borda: Math.round(tam / 10) });
const PLAT = [1500, 1190];
const torre = c => { const t = c.peca('torre', 'atras', PLAT); return (x, y, st) => t.pose({ x, y, s: st }); };
const grade = c => { const g = c.peca('torre-grade', 'frente', PLAT); return (x, y, sx, sy) => g.pose({ x, y, s: 1, sx, sy }); };
const TODOS = ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6', 'zar7', 'zar8'];
/** O rei falando do alto da torre, em plano fechado. */
const noAlto = (c, t, rei, tor, gr, extra = {}) => { c.camera(2050, 1200, 2400); tor(2050, 2120, 1.6); gr(2050, 2120, 1.6, 1.2); rei.pose({ x: 1947, y: 2120, s: 0.5, e: 'feliz', fala: true, ...respira(t, 0, 1.3), inclina: 3 + Math.sin(t * 2.2) * 2, ...extra }, t); };
/** Plano geral: o rei na torre à esquerda e o povo embaixo, à direita. */
const geral = c => { const tor = torre(c), povo = multidao(c, ['zar2', 'zar3', 'zar6', 'zar1', 'zar4', 'zar7'], { x0: 1330, x1: 2150, y: 2340, s: 0.2, dir: -1, porFileira: 3 }), rei = c.ator('benjamim'), gr = grade(c);
  return (t, reiExtra, povoFn) => { tor(960, 1600, 0.6); gr(960, 1600, 0.6, 0.6); rei.pose({ x: 919, y: 1600, s: 0.2, e: 'feliz', fala: true, inclina: Math.sin(t * 2.5) * 3, ...reiExtra }, t); povo(t, povoFn); }; };

// 1 · gancho: "E se desse pra trocar de coração?"
cena('gancho', 0, 2.24, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'atras'), p = c.ator('zar4'), velho = coracao(c.tela, 300, '#8a8a96'), novo = coracao(c.tela, 300), bs = brilhos(c.tela, 4);
  return t => {
    c.camera(1500, 1900, kf(t, [[0, 2300], [2.62, 2200]]));
    const troca = rampa(t, 0.86, 1.41, solta);
    brilho({ x: 1500, y: 1250, r: 700 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.7 * troca });
    p.pose({ ...PLANOS.solo.a, e: troca > 0.6 ? 'feliz' : 'surpreso', ...respira(t, 0, 1.4), pulo: pulinho(t, 0.14, 40) + pulinho(t, 1.52, 60), pisca: false }, t);
    velho({ x: lerp(540, -260, troca), y: 520, giro: -8 - 40 * troca, k: 1 });
    novo({ x: lerp(1340, 540, troca), y: 520 + Math.sin(t * 4) * 8, giro: lerp(40, 6, troca), k: 1 });
    bs.forEach((s, i) => s({ x: [190, 890, 260, 840][i], y: [330, 350, 720, 740][i], giro: t * 40 + i * 50, k: rampa(t, 1.41 + i * 0.08, 1.68 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 2 · "O rei Benjamim termina de falar e quer saber: o povo acreditou?"
cena('pergunta', 2.24, 7.11, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), q = letreiro(c.tela, '?', { tam: 320, cor: '#ffe14d', borda: 28 });
  return t => {
    noAlto(c, t, rei, tor, gr, { e: t > 5.92 ? 'surpreso' : 'feliz', fala: t < 5.47, pulo: pulinho(t, 2.97, 36) + pulinho(t, 6.2, 44), pisca: t < 5.81 });
    q({ x: 300, y: 430, giro: -8 + Math.sin(t * 3) * 4, k: rampa(t, 6.2, 6.36, k => k) });
  };
});

// 3 · "A resposta vem numa voz só: sim!"
cena('sim', 7.11, 10.45, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), tag = etiqueta(c.tela, 'Sim!', { tam: 190 });
  return t => {
    c.camera(1500, 1750, kf(t, [[7.36, 2500], [10.79, 2400]]));
    const sim = t > 9.94;
    povo(t, (i, g) => ({ e: sim ? 'feliz' : 'neutro', fala: sim && t < 10.16, pisca: !sim, pulo: sim ? pulinho(t, 9.94 + (i % 4) * 0.03, 70) + pulinho(t, 10.08 + (i % 4) * 0.03, 50) : 0 }));
    tag({ x: W / 2, y: 430, k: rampa(t, 9.94, 10.01, k => k), giro: -4 + Math.sin(t * 7) * 2 });
  };
});

// 4 · "E eles contam o que sentiram. O Espírito do Senhor mudou o coração de todo mundo."
cena('sentiram', 10.45, 16.41, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), P = PLANOS.trio, tras = c.ator('zar7'), a = c.ator('zar6'), b = c.ator('zar1'), cs = [0, 1, 2].map(() => coracao(c.tela, 150));
  return t => {
    c.camera(1500, 1800, kf(t, [[10.79, 2400], [16.64, 2300]]));
    const desce = rampa(t, 13.02, 14.25), mudou = rampa(t, 14.74, 15.14);
    luz(0.7 * desce, 1500, 2700, 1000); brilho({ x: 1500, y: lerp(500, 1500, desce), r: lerp(500, 1050, desce) * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.7 * desce });
    [[tras, P.tras], [a, P.a], [b, P.b]].forEach(([p, pos], i) => {
      p.pose({ ...pos, e: mudou > 0.5 ? 'feliz' : desce > 0.3 ? 'ora' : 'neutro', fala: t < 12.55 && i > 0, ...respira(t, i), pulo: pulinho(t, 11.09 + i * 0.1, 30) + pulinho(t, 14.88 + i * 0.08, 56), pisca: desce < 0.3 }, t);
      const [x, y] = c.naTela(pos.x + 206 * pos.s * (pos.dir || 1), pos.y - 2050 * pos.s);
      cs[i]({ x: Math.min(Math.max(x, 150), 930), y: y - 110 + Math.sin(t * 4 + i) * 8, giro: [0, -8, 8][i], k: rampa(t, 14.74 + i * 0.1, 14.93 + i * 0.1, k => k) });
    });
  };
});

// 5 · "A vontade de fazer o mal sumiu. Agora só querem fazer o bem."
cena('bem', 16.41, 21.18, 'fundo-zaraenla', c => {
  const a = c.ator('zar1'), b = c.ator('zar3'), pao = c.peca('pao', 'frente'), mal = etiqueta(c.tela, 'O mal', { tam: 110, cor: '#ff5a4a' }), bem = etiqueta(c.tela, 'O bem', { tam: 120 }), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const sumiu = rampa(t, 17.98, 18.45), da = rampa(t, 20.27, 20.85);
    a.pose({ ...PLANOS.dupla.a, e: sumiu < 0.5 ? 'bravo' : t > 19.07 ? 'feliz' : 'surpreso', inclina: 5 * da + (sumiu < 0.5 ? Math.sin(t * 20) * 1.5 : 0), ...respira(t), pulo: pulinho(t, 18.45, 44), pisca: false }, t);
    b.pose({ ...PLANOS.dupla.b, e: da > 0.9 ? 'feliz' : sumiu < 0.5 ? 'medo' : 'neutro', inclina: sumiu < 0.5 ? 5 : 0, ...respira(t, 2), pulo: pulinho(t, 20.87, 56), pisca: false }, t);
    mal({ x: 300, y: 660 - sumiu * 260, giro: -6 + sumiu * 50, k: rampa(t, 16.8, 16.95, k => k) * (1 - sumiu) });
    pao.pose({ x: lerp(1400, 1610, da), y: 2360 - Math.sin(da * Math.PI) * 60, s: 0.42, vis: t > 19.8 });
    bem({ x: W / 2, y: 520, k: rampa(t, 20.75, 20.92, k => k), giro: 3 });
    bs.forEach((s, i) => s({ x: [240, 840, 540][i], y: [400, 420, 330][i], giro: t * 40 + i * 50, k: rampa(t, 20.81 + i * 0.08, 20.99 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 6 · "Aí o povo decide fazer um convênio: obedecer a Deus pelo resto da vida."
cena('convenio', 21.18, 27.19, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 });
  const tag = etiqueta(c.tela, 'Convênio', { tam: 140 }), sub = etiqueta(c.tela, 'promessa com Deus', { tam: 76, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1750, kf(t, [[21.4, 2500], [27.75, 2400]]));
    const ceu = rampa(t, 24.14, 25.07);
    luz(0.6 * ceu, 1500, 2600, 1300); brilho({ x: 1500, y: 900, r: 900 * (0.95 + 0.05 * Math.sin(t * 3)), k: 0.6 * ceu });
    povo(t, (i, g) => ({ e: ceu > 0.5 ? 'ora' : 'feliz', pisca: ceu < 0.5, pulo: pulinho(t, 23.15 + (i % 4) * 0.04, 50), inclina: ceu > 0.5 ? (i % 2 ? -3 : 3) : 0 }));
    tag({ x: W / 2, y: 330, k: rampa(t, 23.14, 23.38, k => k), giro: -3 });
    sub({ x: W / 2, y: 478, k: rampa(t, 24.14, 24.38, k => k), giro: 2 });
  };
});

// 7 · "Era isso que o rei esperava ouvir."
cena('esperava', 27.19, 29.92, 'fundo-zaraenla', c => {
  const g = geral(c), bs = brilhos(c.tela, 2);
  return t => {
    c.camera(1500, 1500, kf(t, [[27.75, 3000], [30.12, 2900]]));
    g(t, { fala: false, pulo: pulinho(t, 28.61, 30) + pulinho(t, 29.27, 40) }, i => ({ e: 'feliz', pulo: Math.abs(Math.sin(t * 4.4 + i)) * 10 }));
    bs.forEach((s, i) => { const [x, y] = c.naTela(960 + [-250, 270][i], 1250 + [0, -60][i]); s({ x, y, giro: t * 40 + i * 70, k: rampa(t, 28.91 + i * 0.1, 29.07 + i * 0.1, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }); });
  };
});

// 8 · "Ele anuncia que, a partir daquele dia,"
cena('anuncia', 29.92, 33.2, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), tag = etiqueta(c.tela, 'A partir de hoje', { tam: 80, cor: '#ffb21f' });
  return t => { noAlto(c, t, rei, tor, gr, { pulo: pulinho(t, 30.4, 40) + pulinho(t, 32.4, 36) }); tag({ x: 350, y: 335, k: rampa(t, 31.54, 31.77, k => k), giro: -3 }); };
});

// 9 · "todos ali são filhos e filhas de Cristo."
cena('filhos', 33.2, 36.24, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), pai = c.ator('zar5'), mae = c.ator('zar6'), filho = c.ator('crianca');
  const t1 = etiqueta(c.tela, 'Filhos e filhas', { tam: 104 }), t2 = etiqueta(c.tela, 'de Cristo', { tam: 104, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, 2400);
    luz(0.6, 1500, 2700, 1100); brilho({ x: 1500, y: 1350, r: 1000 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.65 });
    pai.pose({ x: 1062, y: 2600, s: 0.34, e: 'feliz', ...respira(t), pulo: pulinho(t, 34.22, 44) }, t);
    mae.pose({ x: 1938, y: 2600, s: 0.34, dir: -1, e: 'feliz', ...respira(t, 2), pulo: pulinho(t, 35.01, 44) }, t);
    filho.pose({ x: 1450, y: 2500, s: 0.22, e: 'feliz', ...respira(t, 1), pulo: Math.abs(Math.sin(t * 5)) * 18 }, t);
    t1({ x: W / 2, y: 340, k: rampa(t, 34.2, 34.45, k => k), giro: -3 });
    t2({ x: W / 2, y: 490, k: rampa(t, 35.58, 35.79, k => k), giro: 2 });
  };
});

// 10 · "E ganham um nome novo, o nome de Cristo, pra guardar escrito no coração."
cena('nome', 36.24, 41.63, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'atras'), p = c.ator('zar8'), cor = coracao(c.tela, 300), tag = etiqueta(c.tela, 'Nome novo', { tam: 110, cor: '#ffb21f' }), nome = etiqueta(c.tela, 'O nome de Cristo', { tam: 92 }), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(1500, 1900, kf(t, [[36.53, 2300], [42.06, 2200]]));
    const guarda = rampa(t, 40.13, 40.8, solta);
    brilho({ x: 1500, y: 2050, r: 800 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.6 * rampa(t, 38.69, 39.23) });
    p.pose({ ...PLANOS.solo.a, e: guarda > 0.8 ? 'ora' : t > 38.69 ? 'feliz' : 'surpreso', ...respira(t, 0, 1.4), pulo: pulinho(t, 37.15, 50) + pulinho(t, 38.71, 40), pisca: guarda < 0.8 }, t);
    tag({ x: W / 2, y: 330, k: rampa(t, 37.15, 37.31, k => k) * (1 - rampa(t, 38.05, 38.2)), giro: -3 });
    nome({ x: W / 2, y: lerp(330, 590, guarda), k: rampa(t, 38.27, 38.43, k => k) * lerp(1, 0.5, guarda), giro: lerp(3, -4, guarda) });
    cor({ x: 540, y: 600 + Math.sin(t * 4) * 6, giro: 4, k: rampa(t, 39.71, 39.9, k => k) * (1 + 0.45 * guarda) });
    bs.forEach((s, i) => s({ x: [200, 880, 540][i], y: [480, 500, 330][i], giro: t * 40 + i * 50, k: rampa(t, 40.93 + i * 0.08, 41.24 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 11 · "O último conselho?"
cena('conselho', 41.63, 43.32, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), q = letreiro(c.tela, '?', { tam: 320, cor: '#ffe14d', borda: 28 });
  return t => { noAlto(c, t, rei, tor, gr, { pulo: pulinho(t, 42.42, 40) }); q({ x: 300, y: 430, giro: -8 + Math.sin(t * 3) * 4, k: rampa(t, 42.42, 42.59, k => k) }); };
});

// 12 · "Ficar firme, sempre fazendo o bem."
cena('firme', 43.32, 46.36, 'fundo-zaraenla', c => {
  const p = c.ator('zar3'), tag = etiqueta(c.tela, 'Firme', { tam: 150 }), ventos = [0, 1].map(() => letreiro(c.tela, '~', { tam: 640, cor: '#fff', borda: 26 })), cor = coracao(c.tela, 170);
  return t => {
    c.camera(1500, 1900, kf(t, [[43.6, 2300], [46.63, 2220]]));
    const bem = t > 44.63;
    p.pose({ ...PLANOS.solo.a, e: bem ? 'feliz' : 'serio', inclina: bem ? 0 : -2 + Math.sin(t * 9) * 0.8, ...respira(t, 0, 1.2), pulo: pulinho(t, 45.9, 50), pisca: false }, t);
    ventos.forEach((v, i) => { const f = (t * 0.55 + i / 2) % 1; v({ x: 1000 - f * 900, y: [570, 680][i] + Math.sin(t * 2 + i) * 16, k: 1 - rampa(t, 44.55, 44.89), op: Math.sin(f * Math.PI) * 0.9 }); });
    tag({ x: W / 2, y: 380, k: rampa(t, 43.84, 44.06, k => k), giro: -3 });
    cor({ x: 850, y: 640 + Math.sin(t * 4) * 10, giro: 10, k: rampa(t, 45.9, 46.1, k => k) });
  };
});

// 13 · "E o discurso da torre termina assim."
cena('final', 46.36, DUR + 5, 'fundo-zaraenla', c => {
  const g = geral(c);
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 5', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: O REI SE DESPEDE', { tam: 68, borda: 16 });
  return t => {
    c.camera(1500, 1500, 3000);
    g(t, { fala: t < 47.91, pulo: Math.abs(Math.sin(t * 4.4)) * 8 }, i => ({ e: 'feliz', pulo: Math.abs(Math.sin(t * 4.4 + i)) * 12 }));
    titulo({ x: W / 2, y: 290, k: rampa(t, 47.23, 47.47, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 47.72, 47.96, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 48.3, 48.49, k => k) });
  };
});

// —— por cima de tudo: legenda presa às palavras (sem marca escrita no topo) ——
const legenda = new Legenda(dados.palavras, palco.frente, { y: 1520 });
legenda.cortes = cenas.map(x => x.c.ini);

window.DUR = DUR;
window.render = t => {
  const atual = palco.mostrar(t);
  for (const { c, desenhar } of cenas) if (c === atual) desenhar(t);
  legenda.mostrar(t);
  palco.fiscal(atual);
};
window.READY = true;
