// 004 · Mosias 3: o rei Benjamim conta o que o anjo anunciou sobre a vinda de Jesus Cristo.
// Jesus e o anjo nunca são personagens: aparecem como luz (halo/facho). Tempos: python3 ferramentas/tempos.py 4.
import { carregar, Palco, Legenda, PLANOS, multidao, etiqueta, letreiro, halo, facho, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 59.31;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n, tam = 90) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam, cor: '#ffe14d', borda: 12 }));
const escuro = (c, cor = '#2a3a7a', op = 0.55) => { const r = el('rect', { x: -100, y: -100, width: 3200, height: 3200, fill: cor, opacity: op, style: 'mix-blend-mode:multiply' }, c.atras); return k => r.setAttribute('opacity', op * k); };
const PLAT = [1500, 1190];
const torre = c => { const t = c.peca('torre', 'atras', PLAT); return (x, y, st) => t.pose({ x, y, s: st }); };
const grade = c => { const g = c.peca('torre-grade', 'frente', PLAT); return (x, y, sx, sy) => g.pose({ x, y, s: 1, sx, sy }); };

// 1 · gancho: "Um anjo acorda o rei… com a melhor notícia do mundo."
cena('gancho', 0, 4.63, 'fundo-palacio', c => {
  const noite = escuro(c), luz = facho(c, 'atras'), brilho = halo(c, 'atras'), cama = c.peca('cama-fundo', 'atras'), rei = c.ator('benjamim'), frente = c.peca('cama-frente', 'frente');
  const bs = brilhos(c.tela, 4), boas = etiqueta(c.tela, 'Boas novas!', { tam: 96, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, kf(t, [[0, 2400], [4.96, 2300]]));
    const vem = rampa(t, 0.12, 1.19), acorda = rampa(t, 1.19, 1.33, solta);
    noite(1 - 0.35 * vem);
    luz(0.25 + 0.6 * vem, 1500, 2250, 760); brilho({ x: 1500, y: 1100, r: 700 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.25 + 0.6 * vem });
    cama.pose({ x: 1500, y: 2330, s: 0.95 }); frente.pose({ x: 1500, y: 2330, s: 0.95 });
    rei.pose({ x: lerp(2032, 1420, acorda), y: lerp(1800, 2090, acorda), s: 0.42, inclina: -90 * (1 - acorda), e: acorda < 0.5 ? 'dorme' : t > 2.33 ? 'feliz' : 'surpreso', pulo: pulinho(t, 1.34, 50) + pulinho(t, 2.36, 60) + pulinho(t, 3.85, 40), pisca: false, sai: acorda < 1 }, t);
    bs.forEach((b, i) => b({ x: [170, 900, 250, 840][i], y: [520, 440, 1000, 1060][i], giro: t * 40 + i * 50, k: rampa(t, 0.67 + i * 0.12, 1 + i * 0.12, k => k) * (0.8 + 0.2 * Math.sin(t * 8 + i)) }));
    boas({ x: W / 2, y: 300, k: rampa(t, 2.77, 3.02, k => k) });
  };
});

// 2 · "Benjamim conta pro povo o que ouviu."
cena('conta', 4.63, 7.38, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), nome = etiqueta(c.tela, 'Rei Benjamim', { tam: 92 });
  return t => {
    c.camera(2050, 1200, kf(t, [[4.96, 2400], [7.62, 2320]]));
    tor(2050, 2120, 1.6); gr(2050, 2120, 1.6, 1.2);
    rei.pose({ x: 1947, y: 2120, s: 0.5, e: 'feliz', fala: t > 5.22, ...respira(t, 0, 1.3), pulo: pulinho(t, 5.62, 40), inclina: 3 + Math.sin(t * 2.2) * 2 }, t);
    nome({ x: 330, y: 285, k: rampa(t, 5.15, 5.49, k => k) });
  };
});

// 3 · "O próprio Senhor ia descer do céu e viver entre as pessoas."
cena('descer', 7.38, 11.95, 'fundo-jerusalem', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras');
  const esq = [c.ator('zar5'), c.ator('zar2')], dir = [c.ator('zar7'), c.ator('zar6')];
  return t => {
    c.camera(1500, 1500, kf(t, [[7.62, 3000], [12.31, 2860]]));
    const desce = rampa(t, 9.09, 10.22), entre = rampa(t, 10.36, 11.11);
    luz(0.7 * desce, 1500, 2400, 520);
    brilho({ x: 1500, y: lerp(260, 2050, desce), r: lerp(380, 300, desce) * (0.94 + 0.06 * Math.sin(t * 5)), k: 0.95 * rampa(t, 8.23, 8.73) });
    esq.forEach((p, i) => p.pose({ x: [860, 1100][i], y: [2130, 2330][i], s: 0.2, e: entre > 0.5 ? 'feliz' : 'surpreso', ...respira(t, i), pulo: pulinho(t, 11.19 + i * 0.1, 40), pisca: false }, t));
    dir.forEach((p, i) => p.pose({ x: [2000, 1860][i], y: [2130, 2330][i], s: 0.2, dir: -1, e: entre > 0.5 ? 'feliz' : 'surpreso', ...respira(t, i + 2), pulo: pulinho(t, 11.23 + i * 0.1, 40), pisca: false }, t));
  };
});

// 4 · "Ia curar doentes," · "devolver a visão aos cegos" · "e até levantar mortos."
cena('curar', 11.95, 11.95, 'fundo-jerusalem', c => {
  const brilho = halo(c, 'atras'), p = c.ator('zar3'), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(...PLANOS.solo.cam);
    const cura = rampa(t, 12.72, 13.1);
    brilho({ x: 1500, y: 2000, r: 900 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.85 * cura });
    p.pose({ ...PLANOS.solo.a, e: cura > 0.6 ? 'feliz' : 'triste', inclina: 10 * (1 - cura), sy: 1 - 0.05 * (1 - cura), pulo: pulinho(t, 13.1, 70), pisca: false }, t);
    bs.forEach((b, i) => b({ x: [170, 900, 820][i], y: [640, 560, 1180][i], giro: t * 40 + i * 50, k: rampa(t, 13 + i * 0.1, 13.2 + i * 0.1, k => k) }));
  };
});
cena('cegos', 11.95, 15.3, 'fundo-jerusalem', c => {
  const brilho = halo(c, 'atras'), p = c.ator('zar8'), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(1900, 1900, 2200);
    const ve = rampa(t, 14.35, 14.79);
    brilho({ x: 1900, y: 2000, r: 900 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.85 * ve });
    p.pose({ x: 1797, y: 2700, s: 0.5, e: ve > 0.9 ? 'feliz' : ve > 0.4 ? 'surpreso' : 'dorme', inclina: Math.sin(t * 2) * 3 * (1 - ve), pulo: pulinho(t, 14.98, 70), pisca: false }, t);
    bs.forEach((b, i) => b({ x: [170, 900, 220][i], y: [640, 560, 1180][i], giro: t * 40 + i * 50, k: rampa(t, 14.79 + i * 0.1, 15.01 + i * 0.1, k => k) }));
  };
});
cena('mortos', 15.3, 17.5, 'fundo-jerusalem', c => {
  const brilho = halo(c, 'atras'), volta = c.ator('zar1'), chora = c.ator('zar6');
  return t => {
    c.camera(1100, 1800, 2400);
    const vive = rampa(t, 16.55, 17.07);
    brilho({ x: 780, y: 2050, r: 620 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.9 * rampa(t, 16.01, 16.55) });
    volta.pose({ x: 674, y: 2600, s: 0.36, e: 'feliz', op: vive, ...respira(t), pulo: pulinho(t, 17.12, 50) }, t);
    chora.pose({ x: 1526, y: 2600, s: 0.36, dir: -1, e: vive > 0.5 ? 'feliz' : 'chora', inclina: 6 * (1 - vive), pulo: pulinho(t, 17.18, 70), pisca: false }, t);
  };
});

// 5 · "Ia sentir fome, sede, cansaço…" · "e uma dor maior do que qualquer um aguenta."
cena('fome', 17.5, 21.23, 834, c => {
  c.esconder('[id^="tumbleweed-wrapper"]');
  const brilho = halo(c, 'atras'), tags = ['Fome', 'Sede', 'Cansaço'].map(x => etiqueta(c.tela, x, { tam: 96, cor: '#ffb21f' }));
  return t => {
    const x0 = kf(t, [[17.72, 1250], [21.55, 1650]], k => k);
    c.camera(x0, 1750, 2500);
    brilho({ x: x0 - 80 + Math.sin(t * 1.4) * 30, y: 2150 + Math.abs(Math.sin(t * 3.2)) * -30, r: 330 * (0.92 + 0.08 * Math.sin(t * 5)), k: 0.9 * (1 - 0.35 * rampa(t, 20.1, 20.92)) });
    tags.forEach((g, i) => g({ x: [300, 760, 520][i], y: [420, 560, 760][i], k: rampa(t, [18.18, 19.12, 20.1][i], [18.18, 19.12, 20.1][i] + 0.22, k => k), giro: [-5, 4, -3][i] }));
  };
});
cena('dor', 21.23, 24.61, 'fundo-getsemani', c => {
  const brilho = halo(c, 'atras'), sombra = escuro(c, '#1a2350', 0.5);
  return t => {
    c.camera(1500, kf(t, [[21.55, 1700], [24.94, 1900]]), kf(t, [[21.55, 2800], [24.94, 2300]]));
    sombra(rampa(t, 21.77, 23.79));
    brilho({ x: 1500, y: 2260, r: 420 * (0.85 + 0.15 * Math.sin(t * 6)), k: 0.95 });
  };
});

// 6 · "O nome dele? Jesus Cristo. E o da mãe, Maria."
cena('nome', 24.61, 29.42, 'fundo-belem', c => {
  const brilho = halo(c, 'atras'), berco = c.peca('manjedoura', 'meio'), maria = c.ator('maria');
  const q = letreiro(c.tela, '?', { tam: 400, cor: '#ffe14d', borda: 30 }), jc = etiqueta(c.tela, 'Jesus Cristo', { tam: 120 }), mae = etiqueta(c.tela, 'Maria', { tam: 92, cor: '#ffb21f' }), bs = brilhos(c.tela, 4);
  return t => {
    c.camera(1500, 1700, kf(t, [[24.94, 2700], [30, 2560]]));
    const nasce = rampa(t, 26.08, 26.47), vem = 1 - rampa(t, 27.6, 28.17, solta);
    brilho({ x: 1400, y: 2150, r: lerp(300, 560, nasce) * (0.94 + 0.06 * Math.sin(t * 5)), k: 0.55 + 0.4 * nasce });
    berco.pose({ x: 1400, y: 2470, s: 0.75 });
    maria.pose({ x: 1900 + vem * 700, y: 2500, s: 0.3, dir: -1, e: 'feliz', ...(vem > 0.01 ? passo(t) : { ...respira(t), pulo: pulinho(t, 28.51, 44) }), sai: vem > 0.01 }, t);
    q({ x: W / 2, y: 560, giro: 6 + Math.sin(t * 3) * 4, k: rampa(t, 25.2, 25.29, k => k) * (1 - rampa(t, 25.84, 26.01)) });
    jc({ x: W / 2, y: 440, k: rampa(t, 26.08, 26.36, k => k), giro: -3 });
    bs.forEach((b, i) => b({ x: [120, 960, 200, 880][i], y: [300, 330, 620, 660][i], giro: t * 40 + i * 50, k: rampa(t, 26.31 + i * 0.1, 26.47 + i * 0.1, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
    const [mx, my] = c.naTela(1900 - 62, 2500 - 0.3 * 2050); mae({ x: Math.min(mx, 800), y: my - 40, k: rampa(t, 28.5, 28.6, k => k), giro: 4 });
  };
});

// 7 · "Mesmo assim, muita gente não ia acreditar."
cena('duvida', 29.42, 33.23, 'fundo-jerusalem', c => {
  const brilho = halo(c, 'atras'), tras = c.ator('zar7'), f1 = c.ator('zar3'), f2 = c.ator('zar4');
  return t => {
    c.camera(1500, 1800, 2400);
    const vira = t > 32.4, nao = t > 31.74 && !vira ? Math.sin((t - 31.74) * 14) * 5 : 0;
    brilho({ x: 960, y: 2100, r: 430 * (0.94 + 0.06 * Math.sin(t * 5)), k: 0.9 });
    [[tras, 1700, 2240, 'serio'], [f1, 1510, 2530, 'bravo'], [f2, 1890, 2530, 'tedio']].forEach(([p, x, y, cara], i) =>
      p.pose({ x: vira ? x - 190 : x, y, s: 0.25, dir: vira ? 1 : -1, e: t > 31.05 ? cara : 'neutro', inclina: nao, ...respira(t, i), pulo: pulinho(t, 32.41 + i * 0.06, 26), pisca: false }, t));
  };
});

// 8 · "Iam bater e crucificar Jesus."
cena('cruz', 33.23, 36.31, 'fundo-calvario', c => {
  const brilho = halo(c, 'atras'), sombra = escuro(c, '#201a38', 0.45);
  return t => {
    c.camera(1500, kf(t, [[33.48, 1500], [36.74, 1420]]), kf(t, [[33.48, 3000], [36.74, 2640]]));
    sombra(rampa(t, 33.72, 35.91));
    brilho({ x: 1500, y: 1150, r: 520, k: 0.5 * rampa(t, 34.63, 35.73) });
  };
});

// 9 · "Só que, no terceiro dia, ele ia ressuscitar!"
cena('terceiro', 36.31, 40.66, 'fundo-tumulo', c => {
  const sombra = escuro(c, '#3a4a8a', 0.5), brilho = halo(c, 'atras'), luz = facho(c, 'atras'), quem = c.ator('zar6'), dia = etiqueta(c.tela, '3º dia', { tam: 110 }), bs = brilhos(c.tela, 5);
  return t => {
    c.camera(1500, kf(t, [[36.74, 1750], [40.38, 1700]]), kf(t, [[36.74, 2700], [39.47, 2600], [40.38, 2500]]));
    const viva = rampa(t, 39.47, 40.05);
    sombra(1 - rampa(t, 37.19, 39.2));
    brilho({ x: 1500, y: 1900, r: lerp(200, 900, viva) * (0.95 + 0.05 * Math.sin(t * 6)), k: 0.3 * rampa(t, 38.29, 39.2) + 0.7 * viva }); luz(0.5 * viva, 1500, 2500, 700);
    quem.pose({ x: 1000, y: 2500, s: 0.3, e: viva > 0.5 ? 'feliz' : t > 39.06 ? 'surpreso' : 'triste', ...respira(t), pulo: pulinho(t, 39.62, 70) + pulinho(t, 40.37, 50), pisca: false }, t);
    dia({ x: W / 2, y: 320, k: rampa(t, 37.68, 37.92, k => k) });
    bs.forEach((b, i) => b({ x: [150, 930, 240, 860, 540][i], y: [620, 560, 1000, 1060, 470][i], giro: t * 40 + i * 50, k: rampa(t, 39.62 + i * 0.08, 39.88 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 10 · "E tudo isso foi dito mais de cem anos antes de acontecer."
cena('cem', 40.66, 45.01, 'fundo-zaraenla', c => {
  const tor = torre(c), povo = multidao(c, ['zar2', 'zar3', 'zar6', 'zar1', 'zar4', 'zar7'], { x0: 1330, x1: 2150, y: 2340, s: 0.2, dir: -1, porFileira: 3 }), rei = c.ator('benjamim'), gr = grade(c);
  const ano = etiqueta(c.tela, 'c. 124 a.C.', { tam: 100, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1500, kf(t, [[40.38, 3000], [45.41, 2900]]));
    tor(960, 1600, 0.6); gr(960, 1600, 0.6, 0.6);
    rei.pose({ x: 919, y: 1600, s: 0.2, e: 'feliz', fala: true, inclina: Math.sin(t * 2.5) * 3, pisca: false }, t);
    povo(t, i => ({ e: t > 42.8 ? 'surpreso' : 'neutro', pulo: pulinho(t, 42.85 + i * 0.05, 30), pisca: t < 42.76 }));
    ano({ x: W / 2, y: 320, k: rampa(t, 42.35, 42.57, k => k) });
  };
});

// 11 · "O anjo ainda deixa um conselho: pra ser salvo,"
cena('conselho', 45.01, 48.61, 'fundo-palacio', c => {
  const noite = escuro(c), luz = facho(c, 'atras'), brilho = halo(c, 'atras'), rei = c.ator('benjamim');
  const bs = brilhos(c.tela, 3, 70);
  return t => {
    c.camera(1500, 1800, kf(t, [[45.41, 2400], [48.61, 2330]])); noite(0.7);
    luz(0.8, 1900, 2650, 520); brilho({ x: 1900, y: 2050, r: 480 * (0.94 + 0.06 * Math.sin(t * 5)), k: 0.9 });
    bs.forEach((b, i) => b({ x: [700, 930, 820][i], y: [560 - (t - 45.41) * 26, 760 - (t - 45.41) * 20, 1010 - (t - 45.41) * 30][i], giro: t * 40 + i * 50, k: rampa(t, 45.66 + i * 0.14, 45.94 + i * 0.14, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
    rei.pose({ ...PLANOS.dupla.a, e: t > 47.97 ? 'feliz' : 'surpreso', ...respira(t), inclina: t > 46.56 ? 4 * Math.abs(Math.sin((t - 46.56) * 3)) : 0, pulo: pulinho(t, 48.01, 40), pisca: false }, t);
  };
});

// 12 · "é preciso ser como uma criança. Humilde, paciente e cheia de amor."
cena('crianca', 48.61, 54.77, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'atras'), p = c.ator('crianca'), tags = ['Humilde', 'Paciente', 'Cheia de amor'].map(x => etiqueta(c.tela, x, { tam: 84, cor: '#ffb21f' })), cor = letreiro(c.tela, '♥', { tam: 150, cor: '#ff5a7a', borda: 18 });
  return t => {
    c.camera(1500, 1900, kf(t, [[48.61, 2300], [55.09, 2200]]));
    brilho({ x: 1500, y: 2050, r: 800 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.6 * rampa(t, 50.09, 50.7) });
    p.pose({ ...PLANOS.solo.a, e: 'feliz', ...respira(t, 0, 1.4), pulo: pulinho(t, 50.11, 70) + pulinho(t, 51.38, 30) + pulinho(t, 52.34, 30) + pulinho(t, 54.18, 50) }, t);
    tags.forEach((g, i) => g({ x: [300, 760, 480][i], y: [330, 450, 600][i], k: rampa(t, [51.36, 52.32, 53.55][i], [51.36, 52.32, 53.55][i] + 0.22, k => k), giro: [-4, 4, -2][i] }));
    cor({ x: 880, y: 640 + Math.sin(t * 4) * 10, giro: 10, k: rampa(t, 54.16, 54.38, k => k) });
  };
});

// 13 · "E a reação do povo? Foi de cair no chão."
cena('final', 54.77, DUR + 5, 'fundo-zaraenla', c => {
  const povo = multidao(c, ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6', 'zar7', 'zar8'], { x0: 835, x1: 2050, y: 2300, s: 0.24, porFileira: 4 });
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 3', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: A RESPOSTA DO POVO', { tam: 62, borda: 14 });
  return t => {
    c.camera(1500, 1750, 2500);
    povo(t, (i, g) => { const cai = rampa(t, 57.42 + (i % 4) * 0.06, 57.87 + (i % 4) * 0.06, k => k * k); return { e: 'surpreso', pisca: false, pulo: pulinho(t, 55.26 + (i % 4) * 0.05, 30), inclina: (i % 2 ? -1 : 1) * 16 * cai, y: g.y + cai * 150, sy: 1 - 0.25 * cai }; });
    titulo({ x: W / 2, y: 290, k: rampa(t, 55.33, 55.52, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 55.72, 55.89, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 56.09, 56.27, k => k) });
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
