// 007 · Mosias 6: os nomes do convênio são anotados, Mosias vira rei e lavra a própria terra; três anos de paz.
// O rei Benjamim morre fora de quadro (só a coroa no pedestal). Tempos: python3 ferramentas/tempos.py 7.
import { carregar, Palco, Legenda, PLANOS, multidao, etiqueta, letreiro, halo, facho, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 50.35;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n, tam = 90) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam, cor: '#ffe14d', borda: 12 }));
const certos = (pai, n, tam = 150) => Array.from({ length: n }, () => letreiro(pai, '✓', { tam, cor: '#8fe36a', borda: 18 }));
const escuro = (c, cor = '#2a3a7a', op = 0.45) => { const r = el('rect', { x: -100, y: -100, width: 3200, height: 3200, fill: cor, opacity: op, style: 'mix-blend-mode:multiply' }, c.atras); return k => r.setAttribute('opacity', op * k); };
const PLAT = [1500, 1190];
const torre = c => { const t = c.peca('torre', 'atras', PLAT); return (x, y, st) => t.pose({ x, y, s: st }); };
const grade = c => { const g = c.peca('torre-grade', 'frente', PLAT); return (x, y, sx, sy) => g.pose({ x, y, s: 1, sx, sy }); };
const TODOS = ['zar1', 'zar2', 'zar3', 'zar4', 'zar5', 'zar6', 'zar7', 'zar8'];

// 1 · gancho: "Quantos nomes cabem numa lista só?"
cena('gancho', 0, 2.51, 'fundo-zaraenla', c => {
  const rolo = c.peca('pergaminho', 'meio', [2300, 1970]), a = c.ator('zar5'), b = c.ator('zar2');
  const q = letreiro(c.tela, '?', { tam: 300, cor: '#ffe14d', borda: 28 }), tag = etiqueta(c.tela, 'A lista', { tam: 92, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, kf(t, [[0, 2400], [2.86, 2320]]));
    rolo.pose({ x: 1120, y: 2520, s: 0.5 + 0.02 * Math.sin(t * 3), rot: -6 });
    a.pose({ ...PLANOS.dupla.b, e: t > 1.82 ? 'surpreso' : 'neutro', ...respira(t), pulo: pulinho(t, 1.85, 46), pisca: t < 1.8 }, t);
    b.pose({ x: 1660, y: 2350, s: 0.26, dir: -1, e: t > 1.82 ? 'surpreso' : 'neutro', ...respira(t, 2), pulo: pulinho(t, 1.95, 36), pisca: t < 1.8 }, t);
    tag({ x: 300, y: 300, k: rampa(t, 0.44, 0.66, k => k), giro: -3 });
    q({ x: 760, y: 560 + Math.sin(t * 3) * 10, giro: 8, k: rampa(t, 1.82, 1.99, k => k) });
  };
});

// 2 · "O rei Benjamim manda anotar o nome de cada pessoa que fez o convênio."
cena('anotar', 2.51, 7.06, 'fundo-zaraenla', c => {
  const rei = c.ator('benjamim'), escriba = c.ator('zar5'), rolo = c.peca('pergaminho', 'frente', [2300, 1970]);
  const nome = etiqueta(c.tela, 'Rei Benjamim', { tam: 86 }), tag = etiqueta(c.tela, 'Convênio', { tam: 104, cor: '#ffb21f' }), bs = brilhos(c.tela, 3, 64);
  return t => {
    c.camera(...PLANOS.dupla.cam);
    const escreve = t > 4.08 ? Math.sin((t - 4.08) * 9) : 0;
    rei.pose({ ...PLANOS.dupla.a, e: 'feliz', fala: t < 6.59, inclina: 3 + Math.sin(t * 2.1) * 1.5, ...respira(t), pulo: pulinho(t, 3.2, 38) }, t);
    escriba.pose({ ...PLANOS.dupla.b, e: t > 6.36 ? 'feliz' : 'neutro', inclina: t > 4.08 ? 5 + escreve * 2 : 0, ...respira(t, 2), pulo: pulinho(t, 4.12, 30) + pulinho(t, 6.4, 44), pisca: t < 6.3 }, t);
    rolo.pose({ x: 1660 + escreve * 8, y: 2440, s: 0.3, rot: 6 });
    nome({ x: 330, y: 300, k: rampa(t, 2.96, 3.18, k => k) * (1 - rampa(t, 5.19, 5.39)), giro: -3 });
    tag({ x: W / 2, y: 430, k: rampa(t, 6.36, 6.57, k => k), giro: 3 });
    bs.forEach((s, i) => s({ x: [660, 860, 760][i], y: [620, 700, 820][i], giro: t * 40 + i * 50, k: rampa(t, 6.42 + i * 0.08, 6.59 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 3 · "E entrou quase todo mundo."
cena('todos', 7.06, 9.5, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), vs = certos(c.tela, 3, 140);
  return t => {
    c.camera(1500, 1750, kf(t, [[6.86, 2500], [9.81, 2400]]));
    povo(t, (i, g) => ({ e: t > 7.45 ? 'feliz' : 'neutro', pisca: t < 7.44, pulo: pulinho(t, 7.51 + (i % 4) * 0.05, 44) }));
    vs.forEach((v, i) => v({ x: [250, 540, 830][i], y: [430, 330, 430][i], giro: [-8, 0, 8][i], k: rampa(t, 7.81 + i * 0.14, 7.99 + i * 0.14, k => k) * (0.9 + 0.1 * Math.sin(t * 7 + i)) }));
  };
});

// 4 · "Só as crianças pequenas ficaram de fora."
cena('criancas', 9.5, 12.13, 'fundo-zaraenla', c => {
  const pai = c.ator('zar1'), bebe = c.ator('crianca');
  const v = certos(c.tela, 1, 130)[0], q = letreiro(c.tela, '?', { tam: 190, cor: '#ffe14d', borda: 22 }), tag = etiqueta(c.tela, 'Criancinhas', { tam: 88, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, 2400);
    pai.pose({ x: 1074, y: 2600, s: 0.36, e: 'feliz', ...respira(t), pulo: pulinho(t, 9.97, 36) }, t);
    bebe.pose({ x: 1800, y: 2470, s: 0.2, dir: -1, e: t > 10.97 ? 'surpreso' : 'feliz', ...respira(t, 2, 1.5), pulo: Math.abs(Math.sin(t * 5)) * 14 }, t);
    v({ x: 300, y: 600, giro: -6, k: rampa(t, 9.97, 10.12, k => k) });
    q({ x: 790, y: 560 + Math.sin(t * 3) * 8, giro: 8, k: rampa(t, 10.97, 11.15, k => k) });
    tag({ x: W / 2, y: 300, k: rampa(t, 10.09, 10.23, k => k), giro: 3 });
  };
});

// 5 · "Depois disso, Benjamim consagra o filho: Mosias vira rei aos trinta anos."
cena('consagra', 12.13, 18.31, 'fundo-zaraenla', c => {
  const luz = halo(c, 'tela'), rei = c.ator('benjamim'), mos = c.ator('mosias'), coroa = c.peca('coroa', 'tela');
  const novo = etiqueta(c.tela, 'Novo rei', { tam: 96 }), idade = etiqueta(c.tela, '30 anos', { tam: 88, cor: '#ffb21f' }), bs = brilhos(c.tela, 3, 70);
  return t => {
    c.camera(1500, 1800, kf(t, [[12.45, 2400], [18.6, 2320]]));
    const passa = rampa(t, 15.75, 16.71, solta);
    rei.pose({ x: 1074, y: 2600, s: 0.36, e: 'feliz', fala: t < 15.6, inclina: 3 * passa + Math.sin(t * 2) * 1.2, ...respira(t), pulo: pulinho(t, 13.57, 36) }, t);
    mos.pose({ x: 1926, y: 2600, s: 0.36, dir: -1, e: passa > 0.5 ? 'feliz' : 'neutro', ...respira(t, 2), pulo: pulinho(t, 14.85, 34) + pulinho(t, 16.75, 54), pisca: passa < 0.5 }, t);
    const [cx, cy] = c.naTela(lerp(1074 + 206 * 0.36, 1926 - 206 * 0.36, passa), 2600 - 0.36 * 2050 - 40);
    coroa.pose({ x: cx, y: cy - Math.sin(passa * Math.PI) * 120, s: 0.24, rot: lerp(-6, 6, passa), vis: t > 14.88 });
    luz({ x: cx, y: cy, r: 300 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.8 * rampa(t, 16.5, 16.9) * (1 - rampa(t, 17.9, 18.56)) });
    novo({ x: W / 2, y: 330, k: rampa(t, 16.71, 16.93, k => k), giro: -3 });
    idade({ x: W / 2, y: 470, k: rampa(t, 17.11, 17.32, k => k), giro: 3 });
    bs.forEach((s, i) => s({ x: [700, 880, 790][i], y: [560, 640, 760][i], giro: t * 40 + i * 50, k: rampa(t, 16.75 + i * 0.08, 16.95 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 6 · "Já tinham passado quase quinhentos anos desde que Leí saiu de Jerusalém."
cena('anos', 18.31, 23.7, 'fundo-jerusalem', c => {
  const gente = [c.ator('zar7'), c.ator('zar3'), c.ator('zar6')];
  const tag = etiqueta(c.tela, '476 anos', { tam: 150 }), data = etiqueta(c.tela, 'c. 124 a.C.', { tam: 92, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1500, kf(t, [[18.6, 3000], [24.17, 2880]]));
    const vai = rampa(t, 21.78, 23.59);
    gente.forEach((p, i) => p.pose({ x: [1480, 1760, 2030][i] - vai * 900, y: [2420, 2300, 2420][i], s: 0.22, e: 'neutro', ...(vai > 0.01 && vai < 0.99 ? passo(t) : respira(t, i)), sai: true }, t));
    tag({ x: W / 2, y: 330, k: rampa(t, 19.78, 20.04, k => k), giro: -2 });
    data({ x: W / 2, y: 470, k: rampa(t, 22.58, 22.8, k => k), giro: 3 });
  };
});

// 7 · "O rei escolhe também sacerdotes pra ensinar o povo."
cena('sacerdotes', 23.7, 27.63, 'fundo-zaraenla', c => {
  const rei = c.ator('benjamim'), a = c.ator('zar1'), b = c.ator('zar7'), tab = c.peca('tabuas', 'frente');
  const tag = etiqueta(c.tela, 'Sacerdotes', { tam: 100 }), ensina = etiqueta(c.tela, 'pra ensinar', { tam: 82, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 1800, 2400);
    rei.pose({ x: 1010, y: 2600, s: 0.34, e: 'feliz', fala: t < 27.2, inclina: 4, ...respira(t), pulo: pulinho(t, 24.31, 34) }, t);
    a.pose({ x: 1660, y: 2520, s: 0.28, dir: -1, e: t > 25.35 ? 'feliz' : 'neutro', ...respira(t, 2), pulo: pulinho(t, 25.39, 44), pisca: t < 25.32 }, t);
    b.pose({ x: 1940, y: 2360, s: 0.24, dir: -1, e: t > 25.35 ? 'feliz' : 'neutro', ...respira(t, 1), pulo: pulinho(t, 25.49, 40), pisca: t < 25.32 }, t);
    tab.pose({ x: 1450, y: 2640, s: 0.8 * mola(rampa(t, 26.53, 26.84, k => k)), vis: t > 26.53 });
    tag({ x: W / 2, y: 300, k: rampa(t, 25.35, 25.59, k => k), giro: -3 });
    ensina({ x: W / 2, y: 440, k: rampa(t, 26.53, 26.76, k => k), giro: 3 });
  };
});

// 8 · "Aí cada família pega suas coisas e volta pra casa."
cena('casa', 27.63, 31.8, 'fundo-zaraenla', c => {
  const tendas = [[1010, 2660, 0.24], [2010, 2660, 0.24]].map(([x, y, s]) => ({ x, y, s, o: c.peca('tenda-costas', 'frente') }));
  const fam = [c.ator('zar5'), c.ator('zar4'), c.ator('crianca')];
  return t => {
    c.camera(1500, 1700, kf(t, [[27.92, 2600], [32.2, 2500]]));
    const guarda = rampa(t, 29.28, 29.8), vai = rampa(t, 30.6, 32.4);
    for (const d of tendas) d.o.pose({ x: d.x, y: d.y, s: d.s * (1 - guarda), vis: guarda < 0.99 });
    fam.forEach((p, i) => p.pose({ x: [1180, 1460, 1700][i] + vai * 1000, y: [2520, 2560, 2500][i], s: [0.28, 0.28, 0.18][i], e: 'feliz', ...(vai > 0.01 && vai < 0.99 ? passo(t) : respira(t, i)), sai: true }, t));
  };
});

// 9 · "Três anos depois, o velho rei Benjamim morre."
cena('morre', 31.8, 35.75, 'fundo-palacio', c => {
  const noite = escuro(c), ped = c.peca('pedestal', 'atras'), luz = halo(c, 'atras'), coroa = c.peca('coroa', 'atras'), bs = brilhos(c.tela, 3, 64);
  const tag = etiqueta(c.tela, 'Três anos depois', { tam: 88, cor: '#ffb21f' });
  return t => {
    c.camera(1500, 2100, kf(t, [[32.2, 2000], [35.97, 1900]]));
    noite(0.55 + 0.35 * rampa(t, 34.47, 35.21));
    ped.pose({ x: 1500, y: 2760, s: 1.0 });
    coroa.pose({ x: 1500, y: 2400 + Math.sin(t * 2) * 6, s: 0.6 });
    luz({ x: 1500, y: 2380, r: 620 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.5 + 0.4 * rampa(t, 34.47, 35.3) });
    tag({ x: W / 2, y: 300, k: rampa(t, 32.74, 33, k => k), giro: -3 });
    bs.forEach((s, i) => s({ x: [380, 700, 540][i], y: [700, 740, 600][i], giro: t * 36 + i * 50, k: rampa(t, 34.95 + i * 0.1, 35.15 + i * 0.1, k => k) * (0.8 + 0.2 * Math.sin(t * 7 + i)) }));
  };
});

// 10 · "E Mosias? Segue o Senhor em tudo."
cena('mosias', 35.75, 38.84, 'fundo-zaraenla', c => {
  const luz = facho(c, 'atras'), brilho = halo(c, 'atras'), mos = c.ator('mosias');
  const q = letreiro(c.tela, '?', { tam: 300, cor: '#ffe14d', borda: 28 }), tag = etiqueta(c.tela, 'Rei Mosias', { tam: 92 });
  return t => {
    c.camera(1500, 1900, kf(t, [[35.97, 2300], [39.12, 2200]]));
    const segue = rampa(t, 37.5, 38.1);
    luz(0.55 * segue, 1500, 2500, 760); brilho({ x: 1500, y: 1250, r: 700 * (0.95 + 0.05 * Math.sin(t * 4)), k: 0.6 * segue });
    mos.pose({ ...PLANOS.solo.a, e: segue > 0.5 ? 'ora' : 'neutro', ...respira(t, 0, 1.3), pulo: pulinho(t, 36.25, 40) + pulinho(t, 38.18, 44), pisca: segue < 0.5 }, t);
    q({ x: 790, y: 520 + Math.sin(t * 3) * 10, giro: 8, k: rampa(t, 36.21, 36.29, k => k) * (1 - rampa(t, 37.08, 37.24)) });
    tag({ x: W / 2, y: 300, k: rampa(t, 36.21, 36.3, k => k), giro: -3 });
  };
});

// 11 · "Pede que todo mundo cuide da terra…"
cena('terra', 38.84, 41.46, 'fundo-zaraenla', c => {
  const a = c.ator('zar3'), b = c.ator('zar6'), brotos = [1380, 1560, 1740, 1920].map((x, i) => ({ x, em: 40.28 + i * 0.22, o: c.peca('broto', 'frente') }));
  return t => {
    c.camera(1500, 1800, 2400);
    a.pose({ x: 1074, y: 2600, s: 0.34, e: 'feliz', ...respira(t), pulo: pulinho(t, 39.6, 36) }, t);
    b.pose({ x: 1926, y: 2600, s: 0.34, dir: -1, e: 'feliz', ...respira(t, 2), pulo: pulinho(t, 39.9, 36) }, t);
    for (const br of brotos) br.o.pose({ x: br.x, y: 2740, s: 0.6 * mola(rampa(t, br.em, br.em + 0.3, k => k)), vis: t > br.em });
  };
});

// 12 · "e vai lavrar junto, pra não pesar no bolso de ninguém."
cena('lavra', 41.46, 44.65, 'fundo-zaraenla', c => {
  const mos = c.ator('mosias'), enx = c.peca('enxada', 'frente'), ouro = c.peca('moeda-ouro', 'tela'), x = letreiro(c.tela, 'X', { tam: 300, cor: '#ff5a4a', borda: 28 });
  const brotos = [1600, 1790, 1980].map((bx, i) => ({ x: bx, em: 42.3 + i * 0.3, o: c.peca('broto', 'frente') }));
  return t => {
    c.camera(1500, 1800, 2400);
    const bate = Math.sin(t * 7.8), trab = t > 41.88 ? 1 : 0;
    mos.pose({ x: 1010, y: 2600, s: 0.36, e: 'feliz', inclina: trab * (3 + bate * 3), pulo: trab * Math.max(0, bate) * 14, ...respira(t) }, t);
    enx.pose({ x: 1255 + trab * bate * 10, y: 2715 - trab * Math.max(0, -bate) * 36, s: 0.55, rot: 12 + trab * bate * 6 });
    for (const br of brotos) br.o.pose({ x: br.x, y: 2740, s: 0.6 * mola(rampa(t, br.em, br.em + 0.3, k => k)), vis: t > br.em });
    ouro.pose({ x: 800, y: 620 + Math.sin(t * 3) * 8, s: 0.95 * mola(rampa(t, 43.58, 43.83, k => k)), vis: t > 43.58 });
    x({ x: 800, y: 600, giro: -6, k: rampa(t, 43.9, 44.08, k => k) });
  };
});

// 13 · "O resultado?"
cena('resultado', 44.65, 45.79, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), q = letreiro(c.tela, '?', { tam: 320, cor: '#ffe14d', borda: 28 });
  return t => {
    c.camera(1500, 1750, 2500);
    povo(t, (i, g) => ({ e: 'neutro', pisca: true, pulo: pulinho(t, 44.99 + (i % 4) * 0.04, 26) }));
    q({ x: W / 2, y: 420 + Math.sin(t * 3) * 10, giro: -6, k: rampa(t, 45.04, 45.25, k => k) });
  };
});

// 14 · "Três anos sem uma briga sequer em Zaraenla."
cena('final', 45.79, DUR + 5, 'fundo-zaraenla', c => {
  const povo = multidao(c, TODOS, { x0: 900, x1: 2000, y: 2300, s: 0.24, porFileira: 4 }), paz = etiqueta(c.tela, 'Três anos de paz', { tam: 96, cor: '#ffb21f' });
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 6', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: A EXPEDIÇÃO DE AMON', { tam: 62, borda: 14 });
  return t => {
    c.camera(1500, 1750, kf(t, [[46.12, 2500], [49.5, 2420]]));
    povo(t, (i, g) => ({ e: 'feliz', pisca: false, pulo: Math.abs(Math.sin(t * 4.4 + i)) * 12 }));
    paz({ x: W / 2, y: 660, k: rampa(t, 46.48, 46.7, k => k) * (1 - rampa(t, 48.9, 49.1)), giro: 3 });
    titulo({ x: W / 2, y: 290, k: rampa(t, 48.54, 48.78, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 48.95, 49.15, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 49.3, 49.48, k => k) });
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
