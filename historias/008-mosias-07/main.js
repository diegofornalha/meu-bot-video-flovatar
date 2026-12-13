// 008 · Mosias 7: Amon e a expedição a Leí-Néfi; o rei Lími, o tributo aos lamanitas e o aviso do vendaval.
// Só Amon e três companheiros são presos (v.6–7); "metade de tudo… ou a vida" (v.22); o profeta anunciava Cristo (v.26–28).
// Tempos: python3 ferramentas/tempos.py 8.
import { carregar, Palco, Legenda, PLANOS, multidao, etiqueta, letreiro, halo, facho, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 62.68;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n, tam = 90) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam, cor: '#ffe14d', borda: 12 }));
const escuro = (c, cor = '#2a3a7a', op = 0.45) => { const r = el('rect', { x: -100, y: -100, width: 3200, height: 3200, fill: cor, opacity: op, style: 'mix-blend-mode:multiply' }, c.atras); return k => r.setAttribute('opacity', op * k); };
const TODOS = ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6', 'zar7', 'zar8'];
const GRUPO = ['amon', 'zar1', 'zar3', 'zar5'];                 // Amon e os três companheiros que descem (v.6)

// 1 · gancho: "Sumiu um povo inteiro, e faz anos que ninguém sabe nada deles."
cena('gancho', 0, 4.83, 'fundo-zaraenla', c => {
  const a = c.ator('zar5'), b = c.ator('zar2'), rolo = c.peca('pergaminho', 'meio', [2300, 1970]);
  const q = letreiro(c.tela, '?', { tam: 300, cor: '#ffe14d', borda: 28 }), tag = etiqueta(c.tela, 'Sumiram!', { tam: 104, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, kf(t, [[0, 2400], [4.94, 2320]]));
    rolo.pose({ x: 1500, y: 2560, s: 0.32, rot: -4 + Math.sin(t * 2) * 2 });
    a.pose({ ...PLANOS.dupla.a, e: t > 2.9 ? 'triste' : 'surpreso', inclina: Math.sin(t * 2) * 3, ...respira(t), pulo: pulinho(t, 0.1, 40), pisca: t > 2.9 }, t);
    b.pose({ ...PLANOS.dupla.b, e: t > 2.9 ? 'triste' : 'surpreso', ...respira(t, 2), pulo: pulinho(t, 0.25, 34), pisca: t > 2.9 }, t);
    tag({ x: W / 2, y: 330, k: rampa(t, 0, 0.2, k => k), giro: -3 });
    q({ x: W / 2, y: 600 + Math.sin(t * 3) * 10, giro: 8, k: rampa(t, 3.02, 3.2, k => k) });
  };
});

// 2 · "Aí o rei Mosias manda dezesseis homens procurarem."
cena('manda', 4.83, 8.62, 'fundo-zaraenla', c => {
  const rei = c.ator('mosias'), homens = multidao(c, ['amon', 'zar1', 'zar3', 'zar5', 'zar7', 'amon'], { x0: 1560, x1: 1900, y: 2420, s: 0.2, porFileira: 3, dir: -1, sobe: 150 });
  const nome = etiqueta(c.tela, 'Rei Mosias', { tam: 86 }), num = etiqueta(c.tela, '16 homens', { tam: 110, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, 2400);
    rei.pose({ x: 1050, y: 2600, s: 0.36, e: 'serio', fala: t > 6.3 && t < 8.3, inclina: 3, ...respira(t), pulo: pulinho(t, 6.33, 34) }, t);
    homens(t, (i, g) => ({ e: t > 7.3 ? 'feliz' : 'neutro', pisca: t < 7.2, pulo: pulinho(t, 7.3 + (i % 3) * 0.06, 36) }));
    nome({ x: 330, y: 300, k: rampa(t, 5.65, 5.85, k => k) * (1 - rampa(t, 6.6, 6.75)), giro: -3 });
    num({ x: 700, y: 330, k: rampa(t, 6.73, 6.95, k => k), giro: 3 });
  };
});

// 3 · "Na frente vai Amon."
cena('amon', 8.62, 10.43, 'fundo-zaraenla', c => {
  const amon = c.ator('amon'), tag = etiqueta(c.tela, 'Amon', { tam: 130 }), bs = brilhos(c.tela, 3, 70);
  return t => {
    c.camera(...PLANOS.solo.cam);
    amon.pose({ ...PLANOS.solo.a, e: t > 9.74 ? 'feliz' : 'serio', inclina: 4, ...respira(t, 0, 1.4), pulo: pulinho(t, 9.76, 56), pisca: t > 9.74 }, t);
    tag({ x: W / 2, y: 360, k: rampa(t, 9.74, 9.95, k => k), giro: -3 });
    bs.forEach((s, i) => s({ x: [300, 760, 830][i], y: [520, 470, 700][i], giro: t * 40 + i * 50, k: rampa(t, 9.8 + i * 0.08, 9.98 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 4 · "Só que eles se perdem no deserto: quarenta dias vagando."
cena('deserto', 10.43, 14.8, 'fundo-deserto', c => {
  const g = GRUPO.map(n => c.ator(n)), q = letreiro(c.tela, '?', { tam: 220, cor: '#ffe14d', borda: 24 }), dias = etiqueta(c.tela, '40 dias', { tam: 130, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1900, kf(t, [[10.43, 2500], [14.8, 2400]]));
    const volta = (t - 10.43) * 0.9;
    const dirx = Math.cos(volta) > 0 ? 1 : -1;
    g.forEach((p, i) => p.pose({ x: 1500 + Math.sin(volta) * 260 + (i - 1.5) * 190 * dirx, y: 2420, s: 0.2, dir: dirx, e: t > 11.27 ? 'tedio' : 'neutro', ...passo(t * 0.9 + i * 0.3), inclina: 5 }, t));
    q({ x: 790, y: 560 + Math.sin(t * 3) * 10, giro: 8, k: rampa(t, 11.27, 11.45, k => k) });
    dias({ x: W / 2, y: 330, k: rampa(t, 12.65, 12.86, k => k), giro: -3 });
  };
});

// 5 · "Quando enfim acham a cidade,"
cena('cidade', 14.8, 16.9, 'fundo-zaraenla', c => {
  const g = GRUPO.map(n => c.ator(n)), bs = brilhos(c.tela, 3, 70);
  return t => {
    c.camera(1500, 1700, 2700);
    g.forEach((p, i) => p.pose({ x: 1150 + i * 230, y: 2360, s: 0.2, e: t > 15.94 ? 'surpreso' : 'tedio', ...respira(t, i), pulo: pulinho(t, 15.94 + i * 0.05, 40), pisca: t < 15.9 }, t));
    bs.forEach((s, i) => s({ x: [380, 560, 720][i], y: [540, 460, 540][i], giro: t * 40 + i * 50, k: rampa(t, 16.3 + i * 0.08, 16.46 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 6 · "Amon desce com três companheiros, e a guarda prende os quatro."
cena('presos', 16.9, 21.16, 'fundo-zaraenla', c => {
  const g = GRUPO.map(n => c.ator(n)), guardas = [c.ator('lamanita1'), c.ator('lamanita2')], espadas = [c.peca('espada', 'frente'), c.peca('espada', 'frente')];
  const tres = etiqueta(c.tela, 'Amon + 3', { tam: 100, cor: '#ffb21f' }), ex = letreiro(c.tela, '!', { tam: 260, cor: '#ff5a4a', borda: 26 }), presos = etiqueta(c.tela, 'Presos!', { tam: 120, cor: '#ff5a4a' });
  return t => {
    c.camera(1500, 1800, 2400);
    const vem = rampa(t, 19.3, 20.1, solta);
    g.forEach((p, i) => p.pose({ x: 940 + i * 170, y: 2500 - (i % 2) * 40, s: 0.22, e: t > 20.04 ? 'medo' : 'neutro', ...respira(t, i), pulo: pulinho(t, 20.06 + i * 0.04, 40), pisca: t < 20 }, t));
    guardas.forEach((p, i) => {
      const x = lerp(2400 + i * 200, 1720 + i * 200, vem);
      p.pose({ x, y: 2520 - i * 40, s: 0.24, dir: -1, e: 'bravo', ...(vem > 0.01 && vem < 0.99 ? passo(t) : respira(t, i)), sai: vem < 0.99, pisca: false }, t);
      espadas[i].pose({ x: x - 150, y: 2500 - i * 40, s: 0.26, rot: -20, vis: true });
    });
    tres({ x: 330, y: 300, k: rampa(t, 18.02, 18.22, k => k) * (1 - rampa(t, 19.9, 20.05)), giro: -3 });
    ex({ x: 380, y: 560, giro: -8, k: rampa(t, 20.04, 20.2, k => k) });
    presos({ x: W / 2, y: 330, k: rampa(t, 20.48, 20.68, k => k), giro: 3 });
  };
});

// 7 · "Dois dias na cadeia e o rei de lá quer explicação."
cena('cadeia', 21.16, 24.93, 'fundo-palacio', c => {
  const noite = escuro(c), amon = c.ator('amon'), gr = c.peca('grade-prisao', 'frente');
  const dias = etiqueta(c.tela, '2 dias', { tam: 130, cor: '#ffb21f' }), q = letreiro(c.tela, '?', { tam: 260, cor: '#ffe14d', borda: 26 });
  return t => {
    c.camera(...PLANOS.solo.cam);
    noite(0.8);
    amon.pose({ ...PLANOS.solo.a, e: t > 23.1 ? 'surpreso' : 'triste', ...respira(t, 0, 1.6), pulo: pulinho(t, 23.14, 40), pisca: t > 23.1 }, t);
    gr.pose({ x: 1500, y: 2690, s: 1 });
    dias({ x: W / 2, y: 330, k: rampa(t, 21.46, 21.68, k => k), giro: -3 });
    q({ x: 800, y: 560 + Math.sin(t * 3) * 10, giro: 8, k: rampa(t, 23.92, 24.1, k => k) });
  };
});

// 8 · "Amon se apresenta: viemos de Zaraenla atrás de vocês."
cena('apresenta', 24.93, 29.2, 'fundo-palacio', c => {
  const amon = c.ator('amon'), rei = c.ator('limi'), tag = etiqueta(c.tela, 'De Zaraenla', { tam: 100, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    amon.pose({ ...PLANOS.dupla.a, e: 'feliz', fala: t > 25.3 && t < 29, inclina: t > 26.7 ? 4 : 8 * rampa(t, 25.6, 26.2) * (1 - rampa(t, 26.3, 26.7)), ...respira(t) }, t);
    rei.pose({ ...PLANOS.dupla.b, e: t > 27.43 ? 'surpreso' : 'desconfiado', ...respira(t, 2), pulo: pulinho(t, 27.5, 40), pisca: t > 27.43 }, t);
    tag({ x: W / 2, y: 330, k: rampa(t, 27.43, 27.65, k => k), giro: -3 });
  };
});

// 9 · "E o rei Lími se enche de alegria."
cena('alegria', 29.2, 32.31, 'fundo-palacio', c => {
  const luz = halo(c, 'atras'), rei = c.ator('limi'), nome = etiqueta(c.tela, 'Rei Lími', { tam: 100 }), bs = brilhos(c.tela, 4, 76);
  return t => {
    c.camera(...PLANOS.solo.cam);
    luz({ x: 1500, y: 1900, r: 760 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.5 * rampa(t, 30.64, 31.2) });
    rei.pose({ ...PLANOS.solo.a, e: t > 30.64 ? 'feliz' : 'surpreso', ...respira(t, 0, 1.4), pulo: pulinho(t, 30.66, 60) + pulinho(t, 31.3, 50), pisca: t > 30.64 }, t);
    nome({ x: W / 2, y: 330, k: rampa(t, 30.06, 30.26, k => k), giro: -3 });
    bs.forEach((s, i) => s({ x: [240, 830, 300, 800][i], y: [560, 520, 820, 800][i], giro: t * 40 + i * 50, k: rampa(t, 31.24 + i * 0.08, 31.4 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 10 · "Porque ali o povo vive pagando metade de tudo pros lamanitas."
cena('tributo', 32.31, 37.16, 'fundo-zaraenla', c => {
  const mor = c.ator('zar5'), gua = c.ator('lamanita1'), esp = c.peca('espada', 'frente'), ouro = c.peca('moeda-ouro', 'tela');
  const metade = etiqueta(c.tela, 'Metade de tudo', { tam: 96, cor: '#ffb21f' }), lam = etiqueta(c.tela, 'Lamanitas', { tam: 90 });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const vai = rampa(t, 34.33, 35.3, solta);
    mor.pose({ ...PLANOS.dupla.a, e: 'triste', inclina: 4 * vai, ...respira(t, 0, 1.6), pisca: false }, t);
    gua.pose({ ...PLANOS.dupla.b, e: 'bravo', ...respira(t, 2), pulo: pulinho(t, 35.35, 30), pisca: false }, t);
    esp.pose({ x: 1640, y: 2560, s: 0.32, rot: -18 });
    const [ax, ay] = c.naTela(1074 + 400 * 0.36, 2600 - 420 * 0.36), [bx, by] = c.naTela(1926 - 400 * 0.36, 2600 - 420 * 0.36);
    ouro.pose({ x: lerp(ax, bx, vai), y: lerp(ay, by, vai) - Math.sin(vai * Math.PI) * 60, s: 0.5, vis: t > 34.2 && vai < 1 });
    metade({ x: W / 2, y: 330, k: rampa(t, 34.87, 35.08, k => k), giro: -3 });
    lam({ x: 760, y: 470, k: rampa(t, 36.35, 36.55, k => k), giro: 3 });
  };
});

// 11 · "Metade do milho, metade do rebanho."
cena('metades', 37.16, 39.97, 'fundo-zaraenla', c => {
  const mil = c.peca('espiga', 'tela'), ove = c.peca('ovelha', 'tela');
  const m1 = letreiro(c.tela, '½', { tam: 200, cor: '#ffe14d', borda: 24 }), m2 = letreiro(c.tela, '½', { tam: 200, cor: '#ffe14d', borda: 24 });
  return t => {
    c.camera(1500, 1700, 2600);
    mil.pose({ x: 290, y: 1080, s: 0.42 * mola(rampa(t, 37.89, 38.15, k => k)), rot: Math.sin(t * 3) * 4, vis: t > 37.89 });
    ove.pose({ x: 770, y: 1080, s: 0.38 * mola(rampa(t, 39.09, 39.35, k => k)), vis: t > 39.09 });
    m1({ x: 290, y: 620, giro: -6, k: rampa(t, 38.0, 38.18, k => k) });
    m2({ x: 770, y: 620, giro: 6, k: rampa(t, 39.2, 39.38, k => k) });
  };
});

// 12 · "Quem não paga, paga com a vida."
cena('vida', 39.97, 42.29, 'fundo-zaraenla', c => {
  const mor = c.ator('zar1'), gua = c.ator('lamanita2'), esp = c.peca('espada', 'frente'), tag = etiqueta(c.tela, 'Ou a vida', { tam: 120, cor: '#ff5a4a' });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    mor.pose({ ...PLANOS.dupla.a, e: 'triste', inclina: -4, ...respira(t, 0, 1.6), pisca: false }, t);
    gua.pose({ ...PLANOS.dupla.b, e: 'bravo', inclina: 4, ...respira(t, 2), pisca: false }, t);
    esp.pose({ x: 1640, y: 2560, s: 0.32, rot: -18 });
    tag({ x: W / 2, y: 330, k: rampa(t, 41.08, 41.3, k => k), giro: -3 });
  };
});

// 13 · "Como foram parar nisso?"
cena('como', 42.29, 44.15, 'fundo-palacio', c => {
  const rei = c.ator('limi'), q = letreiro(c.tela, '?', { tam: 300, cor: '#ffe14d', borda: 28 });
  return t => {
    c.camera(...PLANOS.solo.cam);
    rei.pose({ ...PLANOS.solo.a, e: 'desconfiado', inclina: 6, ...respira(t, 0, 1.4), pisca: false }, t);
    q({ x: 800, y: 540 + Math.sin(t * 3) * 10, giro: 8, k: rampa(t, 42.61, 42.8, k => k) });
  };
});

// 14 · "Lími conta: o povo se perdeu"
cena('conta', 44.15, 46.82, 'fundo-palacio', c => {
  const rei = c.ator('limi'), tag = etiqueta(c.tela, 'O povo se perdeu', { tam: 84, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.solo.cam);
    rei.pose({ ...PLANOS.solo.a, e: t > 45.7 ? 'triste' : 'serio', fala: t > 44.4 && t < 46.7, inclina: 3, ...respira(t, 0, 1.4), pisca: t < 45.6 }, t);
    tag({ x: W / 2, y: 330, k: rampa(t, 46.19, 46.4, k => k), giro: -3 });
  };
});

// 15 · "e chegou a matar um profeta que anunciava Cristo."
cena('profeta', 46.82, 49.95, 'fundo-zaraenla', c => {
  const noite = escuro(c, '#3a2a4a'), luz = facho(c, 'atras'), pro = c.ator('profeta');
  const tag = etiqueta(c.tela, 'Um profeta', { tam: 100 }), cristo = etiqueta(c.tela, 'Anunciava Cristo', { tam: 90, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.solo.cam);
    noite(0.4 + 0.6 * rampa(t, 47.42, 47.9));
    luz(0.6 * rampa(t, 49.2, 49.6), 1500, 2700, 760);
    pro.pose({ ...PLANOS.solo.a, e: t > 49.2 ? 'ora' : 'serio', fala: t < 47.3, ...respira(t, 0, 1.4), pisca: t > 49.2 }, t);
    tag({ x: W / 2, y: 330, k: rampa(t, 48.05, 48.25, k => k), giro: -3 });
    cristo({ x: W / 2, y: 470, k: rampa(t, 49.2, 49.4, k => k), giro: 3 });
  };
});

// 16 · "E lembra o aviso antigo: quem planta sujeira colhe vendaval."
cena('vendaval', 49.95, 54.55, 'fundo-deserto', c => {
  const p = c.ator('zar1'), enx = c.peca('enxada', 'frente'), aviso = etiqueta(c.tela, 'O aviso', { tam: 96 }), vento = etiqueta(c.tela, 'Vendaval!', { tam: 130, cor: '#ff5a4a' });
  const brotos = [0, 1, 2].map(i => ({ i, o: c.peca('broto', 'frente') }));
  const traco = [0, 1, 2, 3].map(() => letreiro(c.tela, '〰', { tam: 160, cor: '#ffffff', borda: 14 }));
  return t => {
    c.camera(1500, 1900, 2300);
    const v = rampa(t, 53.7, 54.1);
    p.pose({ x: 1250, y: 2700, s: 0.46, e: v > 0 ? 'medo' : t > 52.18 ? 'feliz' : 'neutro', inclina: v > 0 ? -12 + Math.sin(t * 20) * 3 : 0, ...respira(t, 0, 1.4), pisca: false }, t);
    enx.pose({ x: 1560, y: 2715, s: 0.55, rot: 12 - 30 * v });
    for (const b of brotos) {
      const nasce = mola(rampa(t, 52.4 + b.i * 0.2, 52.7 + b.i * 0.2, k => k));
      b.o.pose({ x: 1750 + b.i * 180 + v * 900, y: 2740 - v * (500 + b.i * 120), s: 0.55 * nasce, rot: v * 200, vis: t > 52.4 + b.i * 0.2 });
    }
    traco.forEach((s, i) => s({ x: lerp(1200, -200, ((t - 53.7) * 1.4 + i * 0.27) % 1), y: [560, 760, 960, 1160][i], giro: 0, k: v * 0.9 }));
    aviso({ x: W / 2, y: 330, k: rampa(t, 50.86, 51.06, k => k) * (1 - rampa(t, 53.5, 53.68)), giro: -3 });
    vento({ x: W / 2, y: 330, k: rampa(t, 53.7, 53.92, k => k), giro: 3 });
  };
});

// 17 · "Mas ainda tem saída."
cena('saida', 54.55, 56.31, 'fundo-palacio', c => {
  const rei = c.ator('limi'), tag = etiqueta(c.tela, 'Tem saída', { tam: 120, cor: '#8fe36a' });
  return t => {
    c.camera(...PLANOS.solo.cam);
    rei.pose({ ...PLANOS.solo.a, e: t > 55.32 ? 'feliz' : 'serio', fala: t < 56.1, ...respira(t, 0, 1.4), pulo: pulinho(t, 55.6, 50), pisca: t > 55.3 }, t);
    tag({ x: W / 2, y: 330, k: rampa(t, 55.6, 55.8, k => k), giro: -3 });
  };
});

// 18 · "Voltar pro Senhor de coração inteiro."
cena('senhor', 56.31, 59.27, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), cor = letreiro(c.tela, '♥', { tam: 240, cor: '#ff5a7a', borda: 24 });
  return t => {
    c.camera(1500, 1750, kf(t, [[56.37, 2500], [59.27, 2400]]));
    luz(0.6 * rampa(t, 57.23, 57.7), 1500, 2500, 1100);
    povo(t, (i, g) => ({ e: t > 57.23 ? 'ora' : 'neutro', pisca: t < 57.2 }));
    cor({ x: W / 2, y: 520 + Math.sin(t * 4) * 10, giro: -6, k: rampa(t, 57.87, 58.1, k => k) * (0.92 + 0.08 * Math.sin(t * 9)) });
  };
});

// 19 · "E então ele livra do cativeiro."
cena('final', 59.27, DUR + 5, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), gr = c.peca('grade-prisao', 'frente');
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 7', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: AS 24 PLACAS DE OURO', { tam: 62, borda: 14 });
  return t => {
    c.camera(1500, 1750, 2500);
    const sobe = rampa(t, 60.42, 61.0, solta);
    povo(t, (i, g) => ({ e: sobe > 0.3 ? 'feliz' : 'neutro', pisca: sobe < 0.3, pulo: sobe > 0.3 ? Math.abs(Math.sin(t * 4.4 + i)) * 14 : 0 }));
    gr.pose({ x: 1500, y: 2690 - sobe * 1700, s: 1, vis: sobe < 0.99 });
    titulo({ x: W / 2, y: 290, k: rampa(t, 61.1, 61.32, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 61.4, 61.58, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 61.7, 61.86, k => k) });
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
