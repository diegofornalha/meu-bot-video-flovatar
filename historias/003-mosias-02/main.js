// 003 · Mosias 2: o povo arma as tendas em volta do templo e o rei Benjamim discursa do alto de uma torre.
// Cada evento usa o segundo da palavra narrada (python3 ferramentas/tempos.py 3). Planos e medidas: ver LEIA-ME.
import { carregar, Palco, Legenda, PLANOS, multidao, etiqueta, letreiro, halo, facho, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 54.12;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n, tam = 90) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam, cor: '#ffe14d', borda: 12 }));
const PLAT = [1500, 1190];   // âncora da torre e da grade: o meio do tablado, onde o rei pisa
/** Torre com alguém em cima: o tablado fica em (x, y); `st` é o tamanho da torre; a grade (na frente) tem altura própria. */
const torre = c => { const t = c.peca('torre', 'atras', PLAT); return { t, grade: null, pose(x, y, st, op = 1, sy = 1) { t.pose({ x, y: y + (1 - sy) * 1500 * st, s: st, sy, op }); } }; };
const grade = c => { const g = c.peca('torre-grade', 'frente', PLAT); return (x, y, sx, sy, op = 1) => g.pose({ x, y, s: 1, sx, sy, op }); };

// 1 · gancho: "Como falar pra uma multidão inteira… sem microfone?"
cena('gancho', 0, 4.04, 'fundo-zaraenla', c => {
  const povo = multidao(c, ['zar2', 'zar3', 'zar6', 'zar1', 'zar4', 'zar7'], { x0: 1340, x1: 1900, y: 2440, s: 0.2, dir: -1, porFileira: 3 });
  const rei = c.ator('benjamim'), qs = [0, 1, 2].map(() => letreiro(c.tela, '?', { tam: 150, cor: '#ffe14d', borda: 20 }));
  return t => {
    c.camera(1500, 1700, kf(t, [[0, 2600], [4.4, 2520]]));
    rei.pose({ x: 1000, y: 2530, s: 0.32, e: t > 2.65 ? 'surpreso' : 'feliz', fala: t < 2.24, inclina: 5 + Math.sin(t * 3) * 2, pulo: pulinho(t, 0.06, 30) + pulinho(t, 2.95, 50), ...respira(t), pisca: t < 2.65 }, t);
    povo(t, (i, g) => ({ e: t > 2.65 ? (i % 2 ? 'serio' : 'triste') : 'neutro', pulo: pulinho(t, 0.96 + i * 0.06, 26), inclina: t > 2.65 ? Math.sin(t * 2.2 + i) * 4 : 0 }));
    qs.forEach((q, i) => { const g = povo.gente[i]; const [x, y] = c.naTela(g.x - 40, g.y - 1320 * 0.2); q({ x, y: y - 100 + Math.sin(t * 3 + i) * 8, giro: [-8, 6, 10][i], k: rampa(t, 2.69 + i * 0.14, 2.95 + i * 0.14, k => k) }); });
  };
});

// 2 · "Mosias chama o povo, e vem gente de todo lado."
cena('chama', 4.04, 7.79, 'fundo-zaraenla', c => {
  const tras = [c.ator('zar7'), c.ator('zar4')], frente = [c.ator('zar5'), c.ator('zar2')], mos = c.ator('mosias'), nome = etiqueta(c.tela, 'Mosias', { tam: 100 });
  return t => {
    c.camera(1500, 1700, 2600);
    mos.pose({ x: 1440, y: 2520, s: 0.3, e: 'feliz', fala: t > 4.42 && t < 5.78, pulo: pulinho(t, 4.84, 50) + pulinho(t, 7.14, 40), dir: t > 6.62 && t < 7.37 ? -1 : 1, x: t > 6.62 && t < 7.37 ? 1560 : 1440, ...respira(t) }, t);
    const vem = d => 1 - rampa(t, 5.91 + d, 6.76 + d, solta);
    [[tras[0], 900, 2210, 1, 0], [frente[0], 990, 2450, 1, 0.2], [tras[1], 2100, 2210, -1, 0.1], [frente[1], 2010, 2450, -1, 0.3]].forEach(([p, x, y, dir, d], i) => {
      const v = vem(d); p.pose({ x: x - dir * v * 900, y, s: 0.22, dir, e: 'feliz', ...(v > 0.01 ? passo(t + i * 0.3) : { ...respira(t, i), pulo: Math.abs(Math.sin(t * 5 + i)) * 12 }), sai: v > 0.01 }, t);
    });
    const [nx, ny] = c.naTela(1440 + 62, 2520 - 0.3 * 2050); nome({ x: nx, y: ny - 95, k: rampa(t, 4.47, 4.71, k => k) });
  };
});

// 3 · "Cada família arma sua tenda com a porta virada pro templo."
cena('tendas', 7.79, 11.9, 'fundo-zaraenla', c => {
  const luz = halo(c, 'atras');
  const tendas = [[900, 2300, 0.26, 1, 10.16], [2100, 2300, 0.26, -1, 10.44], [1060, 2820, 0.36, 1, 10.76], [1940, 2820, 0.36, -1, 11.04]].map(([x, y, s, lado, em]) => ({ x, y, s, lado, em, o: c.peca('tenda-costas', y > 2500 ? 'frente' : 'atras') }));
  const pai = c.ator('zar5'), filho = c.ator('crianca'), mae = c.ator('zar6'), nome = etiqueta(c.tela, 'Templo', { tam: 100 });
  return t => {
    c.camera(1500, 1700, 2600);
    luz({ x: 1500, y: 1250, r: 900 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.75 * rampa(t, 10.48, 11.22) });
    for (const d of tendas) { const k = rampa(t, d.em, d.em + 0.3, k => k); d.o.pose({ x: d.x, y: d.y, s: d.s * mola(k), sx: d.lado, vis: t > d.em }); }
    pai.pose({ x: 1230, y: 2420, s: 0.18, e: 'feliz', ...respira(t), pulo: pulinho(t, 8.87, 30) + pulinho(t, 11.24, 30) }, t);
    filho.pose({ x: 1440, y: 2375, s: 0.12, e: 'feliz', pulo: Math.abs(Math.sin(t * 5)) * 16 }, t);
    mae.pose({ x: 1800, y: 2420, s: 0.18, dir: -1, e: 'feliz', ...respira(t, 2), pulo: pulinho(t, 9.16, 30) + pulinho(t, 11.31, 30) }, t);
    nome({ x: W / 2, y: 300, k: rampa(t, 11.22, 11.45, k => k) });
  };
});

// 4 · "Só que é tanta gente que não cabe!"
cena('lotado', 11.9, 14.37, 'fundo-zaraenla', c => {
  const povo = multidao(c, ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6', 'zar7', 'zar8', 'zar3', 'zar6', 'zar1', 'zar4'], { x0: 835, x1: 1760, y: 2490, s: 0.24, porFileira: 4 });
  const exc = [0, 1].map(() => letreiro(c.tela, '!', { tam: 230, cor: '#ff5a4a', borda: 28 }));
  return t => {
    c.camera(1500, 1750, kf(t, [[11.96, 2500], [14.63, 2440]]));
    const aperto = rampa(t, 12.39, 13.5);
    povo(t, (i, g) => ({ dir: i % 2 ? -1 : 1, x: g.x + (i % 2 ? 100 : 0) + Math.sin(t * 8 + i * 2) * 10 * aperto, e: t > 13.49 ? (i % 3 ? 'surpreso' : 'bravo') : 'neutro', pulo: pulinho(t, 13.61 + (i % 4) * 0.05, 30), pisca: false }));
    exc.forEach((x, i) => x({ x: [250, 830][i], y: 560, giro: [-10, 10][i] + Math.sin(t * 14) * 4, k: rampa(t, 13.57 + i * 0.1, 13.79 + i * 0.1, k => k) }));
  };
});

// 5 · "Então o rei Benjamim manda construir uma torre."
cena('torre', 14.37, 17.82, 'fundo-zaraenla', c => {
  const tor = torre(c), gr = grade(c), rei = c.ator('benjamim'), nome = etiqueta(c.tela, 'Torre', { tam: 100, cor: '#ffb21f' }), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(1500, 1700, 2600);
    const sobe = rampa(t, 16.34, 17.19, solta), pronto = rampa(t, 17.08, 17.34, k => k);
    tor.pose(1150, 1475, 0.75, t > 16.34 ? 1 : 0, Math.max(0.02, sobe)); gr(1150, 1475 + (1 - sobe) * 1125, 0.75, 0.75, t > 16.34 ? 1 : 0);
    rei.pose({ x: 1810, y: 2520, s: 0.3, dir: -1, e: 'feliz', fala: t > 16 && t < 16.96, inclina: -4 + Math.sin(t * 2.4) * 2, pulo: pulinho(t, 16.02, 40) + pulinho(t, 17.1, 50), ...respira(t) }, t);
    const [x, y] = c.naTela(1150, 1250); nome({ x, y, k: pronto, giro: -3 });
    bs.forEach((b, i) => { const [bx, by] = c.naTela(1150 + [-400, 400, 330][i], 1500 + [60, -40, 330][i]); b({ x: bx, y: by, giro: t * 40 + i * 50, k: rampa(t, 17.13 + i * 0.1, 17.4 + i * 0.1, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }); });
  };
});

// 6 · "E quem fica longe demais recebe o discurso por escrito."
cena('escrito', 17.82, 21.61, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), longe = [c.ator('zar3'), c.ator('zar8')], rolo = c.peca('pergaminho', 'frente', [2300, 1970]);
  const qs = [0, 1].map(() => letreiro(c.tela, '?', { tam: 130, cor: '#ffe14d', borda: 18 })), nome = etiqueta(c.tela, 'Por escrito', { tam: 90, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1500, 3000);
    tor.pose(960, 1600, 0.6); gr(960, 1600, 0.6, 0.6);
    rei.pose({ x: 919, y: 1600, s: 0.2, e: 'feliz', fala: true, inclina: Math.sin(t * 2.5) * 3, pisca: false }, t);
    const voa = rampa(t, 19.34, 20.66, k => k), chegou = t > 20.66;
    longe.forEach((p, i) => p.pose({ x: [1740, 2010][i], y: 2370, s: 0.24, dir: -1, e: chegou ? 'feliz' : (i ? 'triste' : 'serio'), pulo: pulinho(t, 20.7 + i * 0.1, 44), ...respira(t, i), inclina: chegou ? 0 : Math.sin(t * 2 + i) * 3 }, t));
    qs.forEach((q, i) => { const [x, y] = c.naTela([1690, 1960][i], 2370 - 318); q({ x, y: y - 95 + Math.sin(t * 3 + i) * 6, giro: [-8, 8][i], k: rampa(t, 18.54 + i * 0.16, 18.76 + i * 0.16, k => k) * (1 - rampa(t, 20.42, 20.61)) }); });
    rolo.pose({ x: lerp(1080, 1500, voa), y: lerp(1480, 2090, voa) - Math.sin(voa * Math.PI) * 420, s: 0.34, rot: voa < 1 ? voa * 720 : -8, vis: t > 19.34 });
    nome({ x: W / 2, y: 300, k: rampa(t, 20.9, 21.17, k => k) });
  };
});

// 7 · "Lá do alto, ele abre o coração."
cena('alto', 21.61, 24.6, 'fundo-zaraenla', c => {
  const luz = halo(c, 'atras'), tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), cor = letreiro(c.tela, '♥', { tam: 170, cor: '#ff5a7a', borda: 20 });
  return t => {
    c.camera(2050, kf(t, [[21.92, 1320], [22.92, 1200]]), 2400);
    luz({ x: 2050, y: 1500, r: 900 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.7 * rampa(t, 23.22, 23.8) });
    tor.pose(2050, 2120, 1.6); gr(2050, 2120, 1.6, 1.2);
    rei.pose({ x: 1947, y: 2120, s: 0.5, e: 'feliz', fala: t > 23.06, ...respira(t, 0, 1.3), pulo: pulinho(t, 23.73, 40), inclina: Math.sin(t * 1.9) * 1.5 }, t);
    const [x, y] = c.naTela(1500, 2120 - 0.5 * 2050); cor({ x: 830, y: y + 40 - rampa(t, 23.73, 25.1, k => k) * 60, giro: 10, k: rampa(t, 23.73, 23.91, k => k) * (0.9 + 0.1 * Math.sin(t * 10)) });
  };
});

// 8 · "Diz que não é melhor que ninguém,"
cena('igual', 24.6, 27.09, 'fundo-zaraenla', c => {
  const rei = c.ator('benjamim'), outro = c.ator('zar1'), igual = etiqueta(c.tela, '=', { tam: 190, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    rei.pose({ ...PLANOS.dupla.a, e: 'feliz', fala: t < 26.89, ...respira(t), pulo: pulinho(t, 25.86, 36) }, t);
    outro.pose({ ...PLANOS.dupla.b, e: t > 26.3 ? 'feliz' : 'surpreso', ...respira(t, 2), pulo: pulinho(t, 26.32, 46), pisca: false }, t);
    igual({ x: W / 2, y: 690, k: rampa(t, 26.3, 26.55, k => k), giro: Math.sin(t * 3) * 3 });
  };
});

// 9 · "que nunca cobrou ouro nem prata do povo,"
cena('ouro', 27.09, 29.83, 'fundo-zaraenla', c => {
  const rei = c.ator('benjamim'), outro = c.ator('zar6'), ouro = c.peca('moeda-ouro', 'tela'), prata = c.peca('moeda-prata', 'tela');
  const xs = [0, 1].map(() => letreiro(c.tela, 'X', { tam: 330, cor: '#ff5a4a', borda: 30 }));
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const nao = t > 29.15 ? Math.sin((t - 29.15) * 12) * 5 * (1 - rampa(t, 29.78, 29.83)) : 0;
    rei.pose({ ...PLANOS.dupla.a, e: 'feliz', fala: t < 29.83, inclina: nao, ...respira(t) }, t);
    outro.pose({ ...PLANOS.dupla.b, e: t > 29.22 ? 'feliz' : 'neutro', ...respira(t, 2), pulo: pulinho(t, 29.44, 40) }, t);
    [[ouro, 330, 31.82], [prata, 750, 32.4]].forEach(([m, x, em], i) => { m.pose({ x, y: 800 + Math.sin(t * 3 + i) * 8, s: 0.95 * mola(rampa(t, em, em + 0.25, k => k)), vis: t > em }); xs[i]({ x, y: 770, giro: [-6, 6][i], k: rampa(t, 29.22 + i * 0.12, 29.4 + i * 0.12, k => k) }); });
  };
});

// 10 · "e que sempre trabalhou com as próprias mãos."
cena('maos', 29.83, 32.86, 'fundo-zaraenla', c => {
  const brotos = [1580, 1750, 1920, 2090].map((x, i) => ({ x, em: 34.9 + i * 0.4, o: c.peca('broto', 'frente') })), rei = c.ator('benjamim'), enx = c.peca('enxada', 'frente');
  return t => {
    c.camera(1500, 1800, 2400);
    const bate = Math.sin(t * 7.8), trab = t > 30.64 ? 1 : 0;
    rei.pose({ x: 1010, y: 2600, s: 0.36, e: 'feliz', inclina: trab * (3 + bate * 3), pulo: trab * Math.max(0, bate) * 14, ...respira(t) }, t);
    enx.pose({ x: 1255 + trab * bate * 10, y: 2715 - trab * Math.max(0, -bate) * 36, s: 0.55, rot: 12 + trab * bate * 6 });
    for (const b of brotos) b.o.pose({ x: b.x, y: 2730, s: 0.62 * mola(rampa(t, b.em, b.em + 0.3, k => k)), vis: t > b.em });
  };
});

// 11 · "E ensina uma frase que ficou famosa:"
cena('frase', 32.86, 35.26, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), ref = etiqueta(c.tela, 'Mosias 2:17', { tam: 100 }), bs = brilhos(c.tela, 2);
  return t => {
    c.camera(2050, 1200, kf(t, [[33.1, 2400], [40.24, 2320]]));
    tor.pose(2050, 2120, 1.6); gr(2050, 2120, 1.6, 1.2);
    rei.pose({ x: 1947, y: 2120, s: 0.5, e: 'feliz', fala: t > 33.13 && t < 35.26, ...respira(t, 0, 1.3), pulo: pulinho(t, 34.6, 44), inclina: 3 + Math.sin(t * 2.2) * 2 }, t);
    ref({ x: 310, y: 340, k: rampa(t, 34.6, 34.84, k => k) });
    bs.forEach((b, i) => b({ x: [70, 560][i], y: [250, 300][i], giro: t * 40 + i * 70, k: rampa(t, 34.74 + i * 0.1, 34.94 + i * 0.1, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 12 · "quem serve o próximo está servindo a Deus."
cena('servir', 35.26, 38.69, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), quem = c.ator('zar7'), prox = c.ator('zar2'), pao = c.peca('pao', 'frente');
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const da = rampa(t, 35.98, 36.84), ceu = rampa(t, 37.49, 38.26);
    luz(0.75 * ceu, 1500, 2700, 900); brilho({ x: 1500, y: 1700, r: 1000, k: 0.5 * ceu });
    quem.pose({ ...PLANOS.dupla.a, e: 'feliz', inclina: 5 * da * (1 - ceu), ...respira(t), pulo: pulinho(t, 38.17, 44) }, t);
    prox.pose({ ...PLANOS.dupla.b, e: t > 36.73 ? 'feliz' : 'triste', ...respira(t, 2), pulo: pulinho(t, 36.84, 50) + pulinho(t, 38.21, 44), pisca: t > 36.73 }, t);
    pao.pose({ x: lerp(1400, 1610, da), y: 2360 - Math.sin(da * Math.PI) * 60, s: 0.42 });
  };
});

// 13 · "Lembra que tudo vem de Deus, até o ar que a gente respira."
cena('tudo', 38.69, 42.72, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'atras'), luz = facho(c, 'atras'), pai = c.ator('zar5'), filho = c.ator('crianca'), mae = c.ator('zar6');
  const ventos = [0, 1, 2].map(() => letreiro(c.tela, '~', { tam: 420, cor: '#fff', borda: 22 }));
  return t => {
    c.camera(1500, kf(t, [[39.05, 1380], [49.06, 1500]]), 3000);
    const ceu = rampa(t, 39.5, 40.41);
    brilho({ x: 1500, y: 420, r: 1100 * (0.95 + 0.05 * Math.sin(t * 3)), k: 0.8 * ceu }); luz(0.5 * ceu, 1500, 2600, 1100);
    const ar = t > 41.33 ? 3 : 1;
    pai.pose({ x: 1150, y: 2330, s: 0.22, e: 'feliz', ...respira(t, 0, ar), pulo: pulinho(t, 40.24, 40) }, t);
    filho.pose({ x: 1440, y: 2330, s: 0.15, e: 'feliz', ...respira(t, 1, ar), pulo: pulinho(t, 40.33, 40) + pulinho(t, 41.83, 30) }, t);
    mae.pose({ x: 1850, y: 2330, s: 0.22, dir: -1, e: t > 41.33 ? 'ora' : 'feliz', ...respira(t, 2, ar), pulo: pulinho(t, 40.28, 40), pisca: false }, t);
    ventos.forEach((v, i) => { const k = rampa(t, 41.33 + i * 0.2, 41.57 + i * 0.2, k => k), f = (t * 0.35 + i / 3) % 1; v({ x: 150 + f * 780, y: [900, 1060, 760][i] + Math.sin(t * 2 + i) * 20, k, op: Math.sin(f * Math.PI) * 0.9 }); });
  };
});

// 14 · "E o que Ele pede em troca? Só guardar os mandamentos."
cena('pede', 42.72, 46.39, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'tela'), a = c.ator('zar3'), b = c.ator('zar8'), tab = c.peca('tabuas', 'tela');
  const qs = [0, 1].map(() => letreiro(c.tela, '?', { tam: 200, cor: '#ffe14d', borda: 24 })), nome = etiqueta(c.tela, 'Mandamentos', { tam: 84, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const sabe = t > 45.47, some = 1 - rampa(t, 44.14, 44.67);
    a.pose({ ...PLANOS.dupla.a, e: sabe ? 'feliz' : 'serio', ...respira(t), inclina: sabe ? 0 : Math.sin(t * 2) * 3, pulo: pulinho(t, 45.48, 50) }, t);
    b.pose({ ...PLANOS.dupla.b, e: sabe ? 'feliz' : 'neutro', ...respira(t, 2), inclina: sabe ? 0 : Math.sin(t * 2 + 1) * 3, pulo: pulinho(t, 45.54, 50) }, t);
    qs.forEach((q, i) => q({ x: [330, 750][i], y: 760 + Math.sin(t * 3 + i) * 10, giro: [-8, 8][i], k: rampa(t, 43.72 + i * 0.12, 43.87 + i * 0.12, k => k) * some }));
    const k = rampa(t, 44.83, 45.1, k => k);
    brilho({ x: 540, y: 640, r: 420 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.9 * k });
    tab.pose({ x: 540, y: 800 + Math.sin(t * 2.6) * 8, s: 0.62 * mola(k), vis: t > 44.83 });
    nome({ x: 540, y: 900, k: rampa(t, 45.47, 45.69, k => k), giro: 0 });
  };
});

// 15 · "Por fim, Benjamim apresenta Mosias, o novo rei."
cena('apresenta', 46.39, 50.59, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), mos = c.ator('mosias'), gr = grade(c), luz = halo(c, 'tela'), coroa = c.peca('coroa', 'tela'), nome = etiqueta(c.tela, 'Novo rei', { tam: 96 });
  return t => {
    c.camera(2050, 1200, 2400);
    tor.pose(2050, 2010, 1.6); gr(2050, 2010, 1.6, 0.9);
    const vem = 1 - rampa(t, 47.98, 48.76, solta), k = rampa(t, 49.83, 50.15, k => k);
    rei.pose({ x: 1624, y: 2010, s: 0.36, e: 'feliz', fala: t > 47.44 && t < 49.3, inclina: 3, ...respira(t), pulo: pulinho(t, 47.98, 36) }, t);
    mos.pose({ x: 2300 + vem * 800, y: 2010, s: 0.36, dir: -1, e: t > 49.83 ? 'feliz' : 'neutro', ...(vem > 0.01 ? passo(t) : { ...respira(t, 2), pulo: pulinho(t, 49.84, 60) }), sai: vem > 0.01 }, t);
    const [hx, hy] = c.naTela(2300 - 74, 2010 - 0.36 * 2050);
    luz({ x: hx, y: hy - 90, r: 210, k: 0.5 * k });
    coroa.pose({ x: hx, y: hy + 20 + Math.sin(t * 3) * 10, s: 0.3 * mola(k), vis: t > 49.83 });
    nome({ x: Math.min(hx - 60, 735), y: hy - 215, k: rampa(t, 49.96, 50.28, k => k) });
  };
});

// 16 · "Mas o discurso ainda não acabou…"
cena('final', 50.59, DUR + 5, 'fundo-zaraenla', c => {
  const tor = torre(c), povo = multidao(c, ['zar2', 'zar3', 'zar6', 'zar1', 'zar4', 'zar7'], { x0: 1330, x1: 1950, y: 2340, s: 0.2, dir: -1, porFileira: 3 }), rei = c.ator('benjamim'), mos = c.ator('mosias'), gr = grade(c), coroa = c.peca('coroa', 'tela');
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 2', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: A MENSAGEM DO ANJO', { tam: 68, borda: 16 });
  return t => {
    c.camera(1500, 1500, 3000);
    tor.pose(960, 1600, 0.6); gr(960, 1600, 0.6, 0.6);
    rei.pose({ x: 800, y: 1600, s: 0.2, e: 'feliz', fala: t < 52.8, inclina: Math.sin(t * 2.5) * 3, pulo: Math.abs(Math.sin(t * 4.4)) * 8 }, t);
    mos.pose({ x: 1120, y: 1600, s: 0.2, dir: -1, e: 'feliz' }, t);
    const [hx, hy] = c.naTela(1120 - 41, 1600 - 0.2 * 2050); coroa.pose({ x: hx, y: hy + 9, s: 0.133 });
    povo(t, i => ({ e: 'feliz', pulo: Math.abs(Math.sin(t * 4.4 + i)) * 10 }));
    titulo({ x: W / 2, y: 290, k: rampa(t, 51.45, 51.64, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 51.84, 52.03, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 52.53, 52.71, k => k) });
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
