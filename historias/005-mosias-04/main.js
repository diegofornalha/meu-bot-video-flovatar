// 005 · Mosias 4: o povo cai por terra, pede perdão e ouve do rei Benjamim como cuidar uns dos outros.
// O Espírito do Senhor aparece só como luz (halo/facho). Tempos: python3 ferramentas/tempos.py 5.
import { carregar, Palco, Legenda, PLANOS, multidao, etiqueta, letreiro, halo, facho, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 61.87;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n, tam = 90) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam, cor: '#ffe14d', borda: 12 }));
const PLAT = [1500, 1190];
const torre = c => { const t = c.peca('torre', 'atras', PLAT); return (x, y, st) => t.pose({ x, y, s: st }); };
const grade = c => { const g = c.peca('torre-grade', 'frente', PLAT); return (x, y, sx, sy) => g.pose({ x, y, s: 1, sx, sy }); };
const TODOS = ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6', 'zar7', 'zar8'];
/** O rei falando do alto da torre, em plano fechado. */
const noAlto = (c, t, rei, tor, gr, extra = {}) => { c.camera(2050, 1200, 2400); tor(2050, 2120, 1.6); gr(2050, 2120, 1.6, 1.2); rei.pose({ x: 1947, y: 2120, s: 0.5, e: 'feliz', fala: true, ...respira(t, 0, 1.3), inclina: 3 + Math.sin(t * 2.2) * 2, ...extra }, t); };

// 1 · gancho: "O povo inteiro caiu no chão. E agora?"
cena('gancho', 0, 3.45, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), q = letreiro(c.tela, '?', { tam: 420, cor: '#ffe14d', borda: 32 });
  return t => {
    c.camera(1500, 1750, kf(t, [[0, 2500], [3.82, 2420]]));
    povo(t, (i, g) => ({ e: t > 2.66 ? 'medo' : 'surpreso', pisca: false, inclina: (i % 2 ? -1 : 1) * (16 + Math.sin(t * 3 + i) * 1.5), y: g.y + 150, sy: 0.75, pulo: pulinho(t, 1.16 + (i % 4) * 0.05, 24) }));
    q({ x: W / 2, y: 560, giro: 6 + Math.sin(t * 3) * 4, k: rampa(t, 2.76, 2.91, k => k) });
  };
});

// 2 · "Depois da mensagem do anjo, a multidão se sente menor que o pó da terra."
cena('pequeno', 3.45, 8.45, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), p = c.ator('zar3'), tag = etiqueta(c.tela, 'Menor que o pó', { tam: 88, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.solo.cam);
    const some = 1 - rampa(t, 5.41, 5.92), enc = rampa(t, 6.52, 7.93, solta), S = lerp(0.5, 0.24, enc);
    luz(0.7 * some, 1500, 2700, 760); brilho({ x: 1500, y: 1050, r: 620 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.8 * some });
    p.pose({ x: 1500 - 206 * S, y: lerp(2700, 2560, enc), s: S, e: t > 6.24 ? 'triste' : 'surpreso', inclina: 5 * enc, ...respira(t), pulo: pulinho(t, 4.3, 40), pisca: false }, t);
    tag({ x: W / 2, y: 520, k: rampa(t, 7.31, 7.75, k => k) });
  };
});

// 3 · "E todo mundo pede junto: perdão!"
cena('perdao', 8.45, 11.87, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), tag = etiqueta(c.tela, 'Perdão!', { tam: 150 });
  return t => {
    c.camera(1500, 1750, kf(t, [[8.71, 2500], [12.24, 2400]]));
    povo(t, (i, g) => ({ e: t > 10.83 ? 'chora' : 'ora', fala: t > 10.83 && t < 11.73, pisca: false, y: g.y + 70, sy: 0.88, inclina: (i % 2 ? -1 : 1) * 5, pulo: pulinho(t, 10.84 + (i % 4) * 0.04, 30) }));
    tag({ x: W / 2, y: 420, k: rampa(t, 10.83, 11.11, k => k), giro: -3 + Math.sin(t * 6) * 1.5 });
  };
});

// 4 · "Na mesma hora, o Espírito do Senhor desce, e vem uma alegria enorme."
cena('espirito', 11.87, 17.51, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), P = PLANOS.trio, tras = c.ator('zar7'), a = c.ator('zar6'), b = c.ator('zar1'), bs = brilhos(c.tela, 5);
  return t => {
    c.camera(1500, 1800, kf(t, [[12.24, 2400], [17.8, 2300]]));
    const desce = rampa(t, 13.54, 14.97), alegre = t > 15.96;
    luz(0.75 * desce, 1500, 2700, 1000); brilho({ x: 1500, y: lerp(500, 1500, desce), r: lerp(500, 1100, desce) * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.75 * desce });
    [[tras, P.tras], [a, P.a], [b, P.b]].forEach(([p, pos], i) => p.pose({ ...pos, e: alegre ? 'feliz' : desce > 0.5 ? 'surpreso' : 'ora', ...respira(t, i), pulo: pulinho(t, 15.98 + i * 0.07, 70) + pulinho(t, 16.48 + i * 0.07, 50), pisca: false }, t));
    bs.forEach((s, i) => s({ x: [150, 930, 240, 860, 540][i], y: [620, 560, 900, 940, 400][i], giro: t * 40 + i * 50, k: rampa(t, 15.96 + i * 0.08, 16.19 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 5 · "Aí o rei Benjamim continua."
cena('continua', 17.51, 19.72, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), nome = etiqueta(c.tela, 'Rei Benjamim', { tam: 92 });
  return t => { noAlto(c, t, rei, tor, gr, { pulo: pulinho(t, 19.05, 40) }); nome({ x: 330, y: 285, k: rampa(t, 18.41, 18.61, k => k) }); };
});

// 6 · "Diz pra acreditar em Deus, se arrepender e pedir perdão de coração."
cena('crer', 19.72, 24.97, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'atras'), p = c.ator('zar6'), tags = ['Acreditar', 'Se arrepender', 'Pedir perdão'].map(x => etiqueta(c.tela, x, { tam: 84, cor: '#ffb21f' })), cor = letreiro(c.tela, '♥', { tam: 150, cor: '#ff5a7a', borda: 18 });
  return t => {
    c.camera(1500, 1900, kf(t, [[20.14, 2300], [25.37, 2200]]));
    brilho({ x: 1500, y: 1300, r: 800 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.6 * rampa(t, 21.11, 21.64) });
    p.pose({ ...PLANOS.solo.a, e: t > 24.09 ? 'feliz' : t > 22.14 ? 'ora' : 'neutro', inclina: t > 22.14 && t < 24.09 ? 5 : 0, ...respira(t, 0, 1.4), pulo: pulinho(t, 20.58, 40) + pulinho(t, 24.13, 60) }, t);
    tags.forEach((g, i) => g({ x: [300, 730, 440][i], y: [330, 460, 600][i], k: rampa(t, [20.55, 22.14, 23.14][i], [20.55, 22.14, 23.14][i] + 0.22, k => k), giro: [-4, 4, -2][i] }));
    cor({ x: 860, y: 660 + Math.sin(t * 4) * 10, giro: 10, k: rampa(t, 24.09, 24.51, k => k) });
  };
});

// 7 · "E pra cuidar dos filhos: nada de criança com fome."
cena('filhos', 24.97, 29.11, 'fundo-zaraenla', c => {
  const pai = c.ator('zar5'), mae = c.ator('zar6'), filho = c.ator('crianca'), pao = c.peca('pao', 'frente');
  return t => {
    c.camera(1500, 1800, 2400);
    const da = rampa(t, 27.12, 28), comeu = t > 28.07;
    pai.pose({ x: 1062, y: 2600, s: 0.34, e: 'feliz', inclina: 4 * da, ...respira(t) }, t);
    mae.pose({ x: 1938, y: 2600, s: 0.34, dir: -1, e: 'feliz', ...respira(t, 2), pulo: pulinho(t, 28.23, 40) }, t);
    filho.pose({ x: 1450, y: 2500, s: 0.22, e: comeu ? 'feliz' : 'triste', pisca: comeu, pulo: pulinho(t, 28.09, 50) + pulinho(t, 28.49, 40), ...respira(t, 1) }, t);
    pao.pose({ x: lerp(1360, 1610, da), y: lerp(2330, 2300, da) - Math.sin(da * Math.PI) * 70, s: 0.3 });
  };
});

// 8 · "Depois vem a parte difícil: ajudar quem pede,"
cena('ajudar', 29.11, 33.17, 'fundo-zaraenla', c => {
  const quem = c.ator('zar7'), pede = c.ator('zar2'), pao = c.peca('pao', 'frente'), tag = etiqueta(c.tela, 'A parte difícil', { tam: 92, cor: '#ffb21f' });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const da = rampa(t, 31.83, 32.73);
    quem.pose({ ...PLANOS.dupla.a, e: da > 0.5 ? 'feliz' : 'desconfiado', inclina: 5 * da, ...respira(t), pisca: false }, t);
    pede.pose({ ...PLANOS.dupla.b, e: da > 0.9 ? 'feliz' : 'triste', inclina: da > 0.9 ? 0 : -4, ...respira(t, 2), pulo: pulinho(t, 32.75, 56), pisca: da > 0.9 }, t);
    pao.pose({ x: lerp(1400, 1610, da), y: 2360 - Math.sin(da * Math.PI) * 60, s: 0.42 });
    tag({ x: W / 2, y: 520, k: rampa(t, 30.51, 30.72, k => k) * (1 - rampa(t, 31.69, 31.83)) });
  };
});

// 9 · "sem a desculpa de que a pessoa procurou o problema."
cena('desculpa', 33.17, 36.35, 'fundo-zaraenla', c => {
  const quem = c.ator('zar1'), pede = c.ator('zar8'), xis = letreiro(c.tela, 'X', { tam: 330, cor: '#ff5a4a', borda: 30 }), tag = etiqueta(c.tela, 'Sem desculpa', { tam: 100 });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const pego = t > 35.63;
    quem.pose({ ...PLANOS.dupla.a, x: pego ? 1074 : 1222, dir: pego ? 1 : -1, e: pego ? 'surpreso' : 'tedio', inclina: pego ? 0 : -5, ...respira(t), pulo: pulinho(t, 35.64, 50), pisca: false }, t);
    pede.pose({ ...PLANOS.dupla.b, e: 'triste', inclina: -4, ...respira(t, 2), pisca: false }, t);
    xis({ x: W / 2, y: 720, giro: -6, k: rampa(t, 33.79, 34, k => k) });
    tag({ x: W / 2, y: 420, k: rampa(t, 33.9, 34.12, k => k), giro: 3 });
  };
});

// 10 · "Afinal, diz o rei, diante de Deus todo mundo é mendigo."
cena('mendigo', 36.35, 41.17, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), povo = multidao(c, ['zar2', 'zar3', 'zar6', 'zar1', 'zar4', 'zar7'], { x0: 1010, x1: 1990, y: 2260, s: 0.22, porFileira: 3 }), rei = c.ator('benjamim'), ref = etiqueta(c.tela, 'Mosias 4:19', { tam: 96 });
  return t => {
    c.camera(1500, 1500, kf(t, [[36.71, 3000], [40.21, 2880]]));
    const ceu = rampa(t, 38.45, 39.23), ora = t > 39.57;
    brilho({ x: 1500, y: 520, r: 1000 * (0.95 + 0.05 * Math.sin(t * 3)), k: 0.8 * ceu }); luz(0.5 * ceu, 1500, 2600, 1300);
    povo(t, (i, g) => ({ dir: g.x < 1500 ? 1 : -1, e: ora ? 'ora' : 'neutro', inclina: ora ? (g.x < 1500 ? 1 : -1) * 4 : 0, pisca: !ora }));
    rei.pose({ x: 1450, y: 2385, s: 0.26, e: ora ? 'ora' : 'feliz', fala: t < 38.29, ...respira(t), pulo: pulinho(t, 37.46, 36), pisca: !ora }, t);
    ref({ x: W / 2, y: 300, k: rampa(t, 40.21, 40.21, k => k) });
  };
});

// 11 · "E quem não tem nada mesmo?"
cena('nada', 41.17, 43.01, 'fundo-zaraenla', c => {
  const pobre = c.ator('zar8'), pede = c.ator('zar2'), q = letreiro(c.tela, '?', { tam: 300, cor: '#ffe14d', borda: 28 });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    pobre.pose({ ...PLANOS.dupla.a, e: 'triste', inclina: Math.sin(t * 2) * 3, ...respira(t), pisca: false }, t);
    pede.pose({ ...PLANOS.dupla.b, e: 'triste', ...respira(t, 2) }, t);
    q({ x: W / 2, y: 640, giro: 6 + Math.sin(t * 3) * 4, k: rampa(t, 42.04, 42.21, k => k) });
  };
});

// 12 · "Quem diz de coração que daria se tivesse fica sem culpa."
cena('coracao', 43.01, 47.27, 'fundo-zaraenla', c => {
  const brilho = halo(c, 'atras'), p = c.ator('zar8'), cor = letreiro(c.tela, '♥', { tam: 240, cor: '#ff5a7a', borda: 24 }), pao = c.peca('pao', 'tela'), bs = brilhos(c.tela, 3), tag = etiqueta(c.tela, 'Sem culpa', { tam: 100, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1900, kf(t, [[43.34, 2300], [47.49, 2200]]));
    const daria = rampa(t, 46.34, 46.59);
    brilho({ x: 1500, y: 2050, r: 800 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.6 * rampa(t, 43.95, 44.68) });
    p.pose({ ...PLANOS.solo.a, e: t > 46.02 ? 'feliz' : t > 43.95 ? 'ora' : 'triste', ...respira(t, 0, 1.4), pulo: pulinho(t, 46.04, 50) + pulinho(t, 46.7, 60), pisca: t > 46.04 }, t);
    cor({ x: 300, y: 560 + Math.sin(t * 4) * 10, giro: -8, k: rampa(t, 43.95, 44.32, k => k) * (0.92 + 0.08 * Math.sin(t * 9)) });
    pao.pose({ x: lerp(700, 800, daria), y: 560 + Math.sin(t * 2.6) * 8, s: 0.9 * mola(rampa(t, 45.3, 45.5, k => k)), op: lerp(0.55, 1, daria), vis: t > 45.3 });
    bs.forEach((s, i) => s({ x: [560, 950, 900][i], y: [380, 400, 720][i], giro: t * 40 + i * 50, k: rampa(t, 46.7 + i * 0.08, 46.84 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
    tag({ x: W / 2, y: 420, k: rampa(t, 46.69, 46.89, k => k), giro: -3 });
  };
});

// 12b · "Mas quem fala só da boca pra fora continua cobiçando o que não tem."
cena('boca', 47.27, 51.9, 'fundo-zaraenla', c => {
  const p = c.ator('zar1'), pao = c.peca('pao', 'tela'), xis = letreiro(c.tela, 'X', { tam: 330, cor: '#ff5a4a', borda: 30 }), boca = etiqueta(c.tela, 'Só da boca pra fora', { tam: 64, cor: '#ff5a4a' }), cobica = etiqueta(c.tela, 'Cobiçando', { tam: 96, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1900, kf(t, [[47.51, 2300], [51.85, 2200]]));
    const quer = rampa(t, 50.17, 50.7);
    p.pose({ ...PLANOS.solo.a, e: t > 50.17 ? 'desconfiado' : 'tedio', fala: t > 47.95 && t < 49.59, inclina: t > 50.17 ? 4 : 0, ...respira(t, 0, 1.4), pulo: pulinho(t, 48.75, 40) + pulinho(t, 50.17, 36), pisca: false }, t);
    boca({ x: W / 2, y: 420, k: rampa(t, 48.75, 48.97, k => k) * (1 - rampa(t, 50.05, 50.17)), giro: -3 });
    cobica({ x: W / 2, y: 420, k: rampa(t, 50.17, 50.41, k => k), giro: 3 });
    pao.pose({ x: 800, y: 560 + Math.sin(t * 2.6) * 8, s: 0.9 * mola(rampa(t, 50.17, 50.4, k => k)), op: 0.8 * quer, vis: t > 50.17 });
    xis({ x: 800, y: 560, giro: -6, k: rampa(t, 51.15, 51.32, k => k) });
  };
});

// 13 · "Só um detalhe: tudo com sabedoria e ordem."
cena('ordem', 51.9, 55.7, 'fundo-zaraenla', c => {
  const tor = torre(c), rei = c.ator('benjamim'), gr = grade(c), tag = etiqueta(c.tela, 'Sabedoria e ordem', { tam: 78, cor: '#ffb21f' });
  return t => { noAlto(c, t, rei, tor, gr, { pulo: pulinho(t, 52.51, 36) + pulinho(t, 55.07, 40) }); tag({ x: 370, y: 335, k: rampa(t, 53.97, 54.2, k => k), giro: -3 }); };
});

// 14 · "Ninguém precisa correr mais do que aguenta."
cena('correr', 55.7, 58.48, 'fundo-zaraenla', c => {
  const p = c.ator('zar1'), ufa = etiqueta(c.tela, 'Ufa!', { tam: 130, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1900, 2200);
    const corre = rampa(t, 55.87, 57.18, k => k), parou = corre >= 1;
    p.pose({ x: lerp(650, 1397, corre), y: 2700, s: 0.5, e: parou ? 'tedio' : 'medo', ...(parou ? respira(t, 0, 3.2) : passo(t * 1.8)), inclina: parou ? 7 : 6, sai: !parou, pisca: false }, t);
    ufa({ x: W / 2, y: 480, k: rampa(t, 57.77, 57.98, k => k), giro: -4 });
  };
});

// 15 · "E pegou emprestado? Devolve!"
cena('final', 58.48, DUR + 5, 'fundo-zaraenla', c => {
  const a = c.ator('zar3'), b = c.ator('zar5'), enx = c.peca('enxada', 'frente');
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 4', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: UM NOVO CORAÇÃO', { tam: 68, borda: 16 });
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const volta = rampa(t, 60.04, 60.6, solta);
    a.pose({ ...PLANOS.dupla.a, e: volta > 0.5 ? 'feliz' : t > 59.04 ? 'desconfiado' : 'neutro', inclina: 4 * volta, ...respira(t), pulo: pulinho(t, 59.07, 30), pisca: false }, t);
    b.pose({ ...PLANOS.dupla.b, e: volta > 0.9 ? 'feliz' : 'serio', ...respira(t, 2), pulo: pulinho(t, 60.62, 56), pisca: volta > 0.9 }, t);
    enx.pose({ x: lerp(1319, 1681, volta), y: 2715 - Math.sin(volta * Math.PI) * 50, s: 0.55, rot: lerp(12, -12, volta), sx: volta > 0.5 ? -1 : 1 });
    titulo({ x: W / 2, y: 290, k: rampa(t, 60.4, 60.65, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 60.73, 60.91, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 61, 61.14, k => k) });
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
