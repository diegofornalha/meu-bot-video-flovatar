// 002 · Mosias 1: o rei Benjamim ensina os filhos e passa o reino a Mosias. Cada evento usa o segundo da palavra narrada.
// Medidas: um personagem ocupa de x − 609·s a x + 1022·s (virado, o contrário) e 2050·s de altura; a largura visível é h × 0,5625.
// Para o queixo ficar acima da legenda: y ≤ cy + 0,2422·h − 30 + 750·s, com cy nunca maior que 3000 − h/2 (c.piso(s) faz a conta).
import { carregar, Palco, Legenda, etiqueta, letreiro, halo, noite, el, kf, rampa, passo, respira, pulinho, lerp, mola, solta, W, H } from './flov.js';

const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (faixa vermelha = alguém cortado; laranja = rosto sob a legenda)
const DUR = 54.2;

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };
const brilhos = (pai, n) => Array.from({ length: n }, () => letreiro(pai, '✦', { tam: 90, cor: '#ffe14d', borda: 12 }));

// 1 · gancho: "Imagina ganhar do seu pai uma espada, uma bússola misteriosa… e um reino inteiro!"
// No quadro zero já estão o pai, o filho e os três presentes em silhueta; cada um ganha cor na palavra dele.
cena('gancho', 0, 6.63, 499, c => {
  const pai = c.ator('benjamim'), filho = c.ator('mosias'), luz = halo(c, 'tela');
  const itens = [['espada', 250, 900, 0.34, 1.88, -8], ['esfera', 830, 880, 0.36, 3.01, 0], ['coroa', 540, 580, 0.56, 5.45, 0]].map(([peca, x, y, s, em, rot]) => ({ x, y, s, em, rot, o: c.peca(peca, 'tela') }));
  const bs = brilhos(c.tela, 4);
  return t => {
    c.camera(1500, 1800, kf(t, [[0, 2350], [6.63, 2250]]));
    pai.pose({ x: 1117, y: 2580, s: 0.36, e: 'feliz', fala: t > 0.95 && t < 1.86, ...respira(t), pulo: pulinho(t, 0.04, 30) + pulinho(t, 5.38, 40) }, t);
    filho.pose({ x: 1883, y: 2580, s: 0.36, dir: -1, e: t > 5.38 ? 'feliz' : t > 1.68 ? 'surpreso' : 'neutro', pulo: pulinho(t, 0.12, 30) + pulinho(t, 1.73, 46) + pulinho(t, 3, 40) + pulinho(t, 5.42, 70), ...respira(t, 2), pisca: t < 1.86 }, t);
    const kc = rampa(t, 5.38, 5.72, k => k);
    luz({ x: 540, y: 420, r: 430 * (0.94 + 0.06 * Math.sin(t * 5)), k: 0.9 * kc });
    for (const it of itens) {
      const k = rampa(t, it.em, it.em + 0.28, k => k), visto = t >= it.em;
      it.o.g.style.filter = visto ? '' : 'brightness(0)';
      it.o.pose({ x: it.x, y: it.y + Math.sin(t * 2.6 + it.x) * 10, s: it.s * (visto ? 0.8 + 0.2 * mola(k) : 0.8 + 0.02 * Math.sin(t * 4 + it.x)), rot: it.rot, op: visto ? 1 : 0.5 });
    }
    bs.forEach((b, i) => b({ x: 540 + [-330, 330, -250, 260][i], y: 420 + [-120, -90, 170, 190][i], giro: t * 50 + i * 40, k: rampa(t, 5.56 + i * 0.08, 5.77 + i * 0.08, k => k) * (0.85 + 0.15 * Math.sin(t * 9 + i)) }));
  };
});

// 2 · "Zaraenla. Depois de muita confusão,"
cena('zaraenla', 6.63, 10.43, 'fundo-zaraenla', c => {
  const a = c.ator('zar1'), b = c.ator('zar3'), nome = etiqueta(c.tela, 'Zaraenla', { tam: 116 }), ano = etiqueta(c.tela, 'c. 124 a.C.', { tam: 80, cor: '#ffb21f' });
  const briga = letreiro(c.tela, '!?', { tam: 230, cor: '#ff5a4a', borda: 28 });
  return t => {
    c.camera(1500, 1560, kf(t, [[6.63, 2940], [10.43, 2860]]));
    const entra = 1 - rampa(t, 7.87, 8.28, solta), treme = t > 8.55 ? Math.sin(t * 28) * 2.5 : 0;
    a.pose({ x: 1080 - entra * 900, y: 2430, s: 0.3, e: 'bravo', fala: t > 8.41, inclina: 6 + treme, sai: entra > 0.01, pisca: false }, t);
    b.pose({ x: 1920 + entra * 900, y: 2430, s: 0.3, dir: -1, e: 'furioso', fala: t > 8.72, inclina: 6 - treme, sai: entra > 0.01, pisca: false }, t);
    nome({ x: W / 2, y: 300, k: rampa(t, 6.71, 6.99, k => k) }); ano({ x: W / 2, y: 428, k: rampa(t, 7.43, 7.7, k => k), giro: 3 });
    const [bx, by] = c.naTela(1500, 1780); briga({ x: bx, y: by, giro: Math.sin(t * 14) * 5, k: rampa(t, 9.31, 9.47, k => k) });
  };
});

// 3 · "o rei Benjamim finalmente vive em paz."
cena('paz', 10.43, 13.11, 'fundo-zaraenla', c => {
  const rei = c.ator('benjamim'), nome = etiqueta(c.tela, 'Rei Benjamim', { tam: 110 }), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(1500, 1850, kf(t, [[10.43, 2350], [13.11, 2220]]));
    rei.pose({ x: 1397, y: 2640, s: 0.5, e: t > 12.51 ? 'feliz' : 'neutro', ...respira(t, 0, 1.4), pulo: pulinho(t, 12.52, 60), inclina: Math.sin(t * 1.8) * 1.5 }, t);
    nome({ x: W / 2, y: 300, k: rampa(t, 10.71, 10.92, k => k) });
    bs.forEach((b, i) => b({ x: [170, 880, 230][i], y: [760, 700, 1180][i], giro: t * 40 + i * 50, k: rampa(t, 12.53 + i * 0.1, 12.65 + i * 0.1, k => k) * (0.85 + 0.15 * Math.sin(t * 8 + i)) }));
  };
});

// 4 · "Ele tem três filhos: Mosias, Helorum e Helamã."  (Mosias atrás, no meio e mais alto; os irmãos na frente, um de cada lado)
cena('filhos', 13.11, 17.94, 'fundo-palacio', c => {
  const mos = c.ator('mosias'), helo = c.ator('helorum'), hela = c.ator('helama');
  const tags = [etiqueta(c.tela, 'Mosias', { tam: 76 }), etiqueta(c.tela, 'Helorum', { tam: 54 }), etiqueta(c.tela, 'Helamã', { tam: 54 })];
  return t => {
    c.camera(1500, 1800, 2400);
    const v1 = 1 - rampa(t, 13.2, 13.96, solta), v2 = 1 - rampa(t, 13.67, 14.17, solta);
    mos.pose({ x: 1430, y: 2210, s: 0.34, e: t > 15.09 ? 'feliz' : 'neutro', pulo: pulinho(t, 15.09, 60), ...respira(t, 3) }, t);
    helo.pose({ x: 1062 - v1 * 760, y: 2600, s: 0.34, e: t > 16.15 ? 'feliz' : 'neutro', ...(v1 > 0.01 ? passo(t) : { ...respira(t, 1), pulo: pulinho(t, 16.15, 60) }), sai: v1 > 0.01 }, t);
    hela.pose({ x: 1938 + v2 * 760, y: 2600, s: 0.34, dir: -1, e: t > 16.96 ? 'feliz' : 'neutro', ...(v2 > 0.01 ? passo(t + 0.4) : { ...respira(t, 2), pulo: pulinho(t, 16.96, 60) }), sai: v2 > 0.01 }, t);
    const onde = [[1500, 1513], [1135, 1903], [1865, 1903]], quando = [16.8, 17.54, 18.18];
    tags.forEach((g, i) => { const [x, y] = c.naTela(...onde[i]); g({ x, y: y - 38, k: rampa(t, quando[i], quando[i] + 0.22, k => k), giro: [-3, -4, 4][i] }); });
  };
});

// 5a · "E ensina tudo pra eles,"  (o rei de um lado, os três filhos ouvindo do outro: dois na frente, Mosias atrás)
cena('ensina', 17.94, 19.9, 'fundo-palacio', c => {
  const mos = c.ator('mosias'), rei = c.ator('benjamim'), helo = c.ator('helorum'), hela = c.ator('helama');
  return t => {
    c.camera(1500, 1800, kf(t, [[17.94, 2400], [19.9, 2340]]));
    rei.pose({ x: 1040, y: 2570, s: 0.3, e: 'feliz', fala: t > 17.96 && t < 19.76, inclina: 4 + Math.sin(t * 2.6) * 2.5, ...respira(t), pulo: pulinho(t, 18.43, 36) }, t);
    mos.pose({ x: 1830, y: 2240, s: 0.25, dir: -1, e: t > 19.16 ? 'feliz' : 'neutro', ...respira(t, 3), pulo: pulinho(t, 19.18, 34) }, t);
    helo.pose({ x: 1640, y: 2530, s: 0.25, dir: -1, e: 'neutro', ...respira(t, 1), inclina: 3 * Math.abs(Math.sin(t * 2.2)), pulo: pulinho(t, 18.55, 30) }, t);
    hela.pose({ x: 2020, y: 2530, s: 0.25, dir: -1, e: t > 18.85 ? 'feliz' : 'neutro', ...respira(t, 2), pulo: pulinho(t, 18.85, 30) }, t);
  };
});

// 5b · "principalmente sobre as placas de latão."  6 · "Sem esses registros,"
cena('placas', 19.9, 24.18, 'fundo-palacio', c => {
  const ped = c.peca('pedestal', 'atras'), luz = halo(c, 'atras'), placas = c.peca('placas', 'atras'), rei = c.ator('benjamim'), mos = c.ator('mosias');
  const nome = etiqueta(c.tela, 'Placas de latão', { tam: 80, cor: '#ffb21f' }), duvida = letreiro(c.tela, '?', { tam: 260, cor: '#ffe14d', borda: 30 }), bs = [0, 1, 2].map(() => letreiro(c.tela, '✦', { tam: 56, cor: '#ffe14d', borda: 9 }));
  return t => {
    c.camera(1500, 1800, 2400);
    const some = rampa(t, 22.6, 23.61), aponta = rampa(t, 20.47, 21.18);
    rei.pose({ x: 1074, y: 2600, s: 0.36, e: t > 23.04 ? 'serio' : 'neutro', fala: t > 19.94 && t < 22.19, inclina: lerp(0, 6, aponta) + Math.sin(t * 2.1) * 1.2, ...respira(t), pulo: pulinho(t, 21.25, 40) }, t);
    mos.pose({ x: 1962, y: 2560, s: 0.3, dir: -1, e: t > 23.11 ? 'surpreso' : t > 21.25 ? 'feliz' : 'neutro', inclina: t < 21.18 ? 4 * Math.abs(Math.sin(t * 1.9)) : 0, ...respira(t, 2), pulo: pulinho(t, 21.3, 40) + pulinho(t, 23.15, 46), pisca: t < 23.04 }, t);
    ped.pose({ x: 1560, y: 2560, s: 0.5 });
    const brilha = rampa(t, 21.25, 21.58) * (1 - some);
    luz({ x: 1560, y: 2250, r: 520 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.85 * brilha });
    placas.pose({ x: 1560, y: 2378, s: 0.42 * (1 + 0.06 * brilha * Math.sin(t * 4)), op: 1 - 0.88 * some });
    const [px, py] = c.naTela(1560, 1800); nome({ x: px, y: py, k: rampa(t, 21.25, 21.46, k => k) * (1 - rampa(t, 22.36, 22.43)), giro: 3 });
    bs.forEach((b, i) => { const [x, y] = c.naTela(1560 + [-85, 95, 2][i], [2240, 2225, 2150][i]); b({ x, y, giro: t * 45 + i * 60, k: rampa(t, 21.34 + i * 0.1, 21.5 + i * 0.1, k => k) * (1 - some) * (0.85 + 0.15 * Math.sin(t * 9 + i)) }); });
    const [dx, dy] = c.naTela(1560, 2030); duvida({ x: dx, y: dy, giro: 8 + Math.sin(t * 3) * 4, k: rampa(t, 23.21, 23.43, k => k) });
  };
});

// 7 · "o povo ia esquecer os mandamentos de Deus."
cena('esquecer', 24.18, 26.84, 'fundo-zaraenla', c => {
  el('rect', { x: -100, y: -100, width: 3200, height: 3200, fill: '#8d8ea6', opacity: 0.5, style: 'mix-blend-mode:multiply' }, c.atras);
  const p3 = c.ator('zar3'), p1 = c.ator('zar2'), p2 = c.ator('zar4');
  const qs = [0, 1, 2].map(() => letreiro(c.tela, '?', { tam: 170, cor: '#ffe14d', borda: 22 }));
  return t => {
    c.camera(1500, 1800, 2400);
    const olha = Math.sin(t * 1.7) > 0 ? 1 : -1;
    p3.pose({ x: 1430 + (olha < 0 ? 140 : 0), y: 2210, s: 0.34, dir: olha, e: 'serio', ...respira(t, 3) }, t);
    p1.pose({ x: 1062, y: 2600, s: 0.34, e: 'triste', inclina: Math.sin(t * 2 + 1) * 3, ...respira(t, 1), pisca: false }, t);
    p2.pose({ x: 1938, y: 2600, s: 0.34, dir: -1, e: 'serio', inclina: Math.sin(t * 2.3) * 3, ...respira(t, 2), pisca: false }, t);
    const onde = [[1132, 1903], [1868, 1903], [1500, 1513]], quando = [27.62, 28.10, 28.50];
    qs.forEach((q, i) => { const [x, y] = c.naTela(...onde[i]); q({ x, y: y - 24 + Math.sin(t * 3 + i) * 8, giro: [-10, 10, 4][i], k: rampa(t, quando[i], quando[i] + 0.2, k => k) }); });
  };
});

// 8 · "Só que Benjamim vai ficando velhinho… é hora de passar o reino."
cena('velhinho', 26.84, 31.47, 'fundo-palacio', c => {
  const trono = c.peca('trono', 'atras'), luz = halo(c, 'atras'), rei = c.ator('benjamim'), bs = brilhos(c.tela, 3);
  return t => {
    c.camera(1560, 1820, kf(t, [[26.84, 2380], [31.47, 2320]]));
    trono.pose({ x: 1900, y: 2440, s: 0.62 });
    const velho = rampa(t, 27.59, 29.38), hora = rampa(t, 29.41, 30.27);
    rei.pose({ x: 1303, y: 2680, s: 0.46, e: t > 29.38 ? 'neutro' : t > 28.39 ? 'dorme' : 'neutro', inclina: 9 * velho * (1 - 0.6 * hora) + Math.sin(t * 1.5) * 1.2, sy: 1 - 0.04 * velho * (1 - hora) + 0.012 * Math.sin(t * 2.4), pulo: pulinho(t, 29.38, 30) + pulinho(t, 30.35, 36), pisca: false }, t);
    luz({ x: 1900, y: 1950, r: 560 * (0.95 + 0.05 * Math.sin(t * 5)), k: 0.8 * hora });
    bs.forEach((b, i) => { const [x, y] = c.naTela(1900 + [-150, 230, 80][i], 1900 + [-400, -60, -480][i]); b({ x, y, giro: t * 45 + i * 60, k: rampa(t, 29.92 + i * 0.12, 30.27 + i * 0.12, k => k) * (0.85 + 0.15 * Math.sin(t * 9 + i)) }); });
  };
});

// 9 · "Ele chama Mosias e manda reunir todo mundo no templo,"
cena('chama', 31.47, 34.53, 'fundo-palacio', c => {
  const rei = c.ator('benjamim'), mos = c.ator('mosias');
  return t => {
    c.camera(1500, 1800, 2400);
    const vem = 1 - rampa(t, 31.54, 32.67, solta), anda = vem > 0.01;
    rei.pose({ x: 1086, y: 2620, s: 0.38, e: 'neutro', fala: t > 32.77, inclina: 4 + Math.sin(t * 2) * 1.5, ...respira(t), pulo: pulinho(t, 32.23, 36) }, t);
    mos.pose({ x: 1914 + vem * 800, y: 2620, s: 0.38, dir: -1, e: 'neutro', ...(anda ? passo(t) : { ...respira(t, 2), inclina: t > 33.32 ? 5 * Math.abs(Math.sin((t - 33.32) * 4)) : 0 }), sai: anda }, t);
  };
});
// 10 · "(…no templo,) no dia seguinte,"
cena('templo', 34.53, 36.05, 'fundo-zaraenla', c => {
  const escuro = noite(c, { ceu: 800, semente: 5, evita: [[640, 430, 1060, 850], [1890, 470, 2270, 650], [2120, 190, 2380, 310]] }), nome = etiqueta(c.tela, 'Templo', { tam: 110 });
  return t => {
    c.camera(1500, kf(t, [[34.53, 1500], [36.05, 1380]]), kf(t, [[34.53, 3000], [36.05, 2560]]));
    escuro(rampa(t, 35.27, 35.7) * (1 - rampa(t, 36.05, 36.05)), t);
    nome({ x: W / 2, y: 300, k: rampa(t, 34.76, 34.99, k => k) });
  };
});
// 11 · "pra anunciar o novo rei."
cena('novo-rei', 36.05, 38.19, 'fundo-palacio', c => {
  const mos = c.ator('mosias'), luz = halo(c, 'tela'), coroa = c.peca('coroa', 'tela'), nome = etiqueta(c.tela, 'Novo rei', { tam: 116 });
  return t => {
    c.camera(1500, 1900, kf(t, [[36.05, 2200], [38.19, 2100]]));
    const k = rampa(t, 37.31, 37.65, k => k);
    mos.pose({ x: 1397, y: 2700, s: 0.5, e: t > 37.31 ? 'surpreso' : 'neutro', pulo: pulinho(t, 37.34, 70), ...respira(t), pisca: t < 37.29 }, t);
    const [hx, hy] = c.naTela(1500, 1675);
    luz({ x: hx, y: hy - 150, r: 300, k: 0.85 * k });
    coroa.pose({ x: hx, y: hy - 50 + Math.sin(t * 3) * 12, s: 0.34 * mola(k), vis: t > 37.31 });
    nome({ x: W / 2, y: 300, k: rampa(t, 37.52, 37.75, k => k) });
  };
});

// 12 · "E entrega os tesouros: as placas, a espada de Labão e a esfera"
cena('tesouros', 38.19, 43.41, 'fundo-palacio', c => {
  const rei = c.ator('benjamim'), mos = c.ator('mosias');
  const itens = [['placas', 190, 46.18, 0.36, 'Placas'], ['espada', 510, 47.46, 0.36, 'Espada de Labão'], ['esfera', 830, 48.44, 0.36, 'Esfera']].map(([peca, x, em, s, texto]) => ({ x, em, s, luz: halo(c, 'tela'), o: c.peca(peca, 'tela'), tag: etiqueta(c.tela, texto, { tam: 54, cor: '#ffb21f' }) }));
  return t => {
    c.camera(1500, 1800, 2400);
    rei.pose({ x: 1074, y: 2600, s: 0.36, e: 'feliz', fala: t > 38.33 && t < 39.89, ...respira(t), inclina: 3 }, t);
    mos.pose({ x: 1926, y: 2600, s: 0.36, dir: -1, e: t > 40.4 ? 'surpreso' : 'neutro', pulo: pulinho(t, 40.42, 40) + pulinho(t, 41.42, 40) + pulinho(t, 42.39, 50), ...respira(t, 2), pisca: t < 40.3 }, t);
    for (const it of itens) {
      const k = rampa(t, it.em, it.em + 0.28, k => k), y = 770 + Math.sin(t * 2.6 + it.x) * 8;
      it.luz({ x: it.x, y: y - 190, r: 230, k: 0.8 * k });
      it.o.pose({ x: it.x, y, s: it.s * mola(k), vis: t > it.em });
      it.tag({ x: it.x, y: 865, k: rampa(t, it.em + 0.1, it.em + 0.32, k => k), giro: 0 });
    }
  };
});
// 13 · "que guiou a família de Leí no deserto."  (Leí leva a esfera na mão: em 1 Néfi 16 ela é achada no chão, não voa)
cena('deserto', 43.41, 45.7, 834, c => {
  c.esconder('[id^="tumbleweed-wrapper"]');
  el('rect', { x: -100, y: -100, width: 3200, height: 3200, fill: '#e8c48a', opacity: 0.3, style: 'mix-blend-mode:multiply' }, c.atras);
  const luz = halo(c, 'atras'), nefi = c.ator('nefi'), saria = c.ator('saria'), lei = c.ator('lei'), esfera = c.peca('esfera', 'frente');
  const ref = etiqueta(c.tela, '1 Néfi 16', { tam: 80 });
  return t => {
    const x0 = kf(t, [[43.41, 1620], [45.7, 1440]], k => k), S = 0.34;
    c.camera(x0, 1800, 2400);
    const p = i => passo(t + i * 0.25, 3.2, 20, 3), pl = p(2);
    nefi.pose({ x: x0 + 120, y: 2210, s: S, dir: -1, e: 'neutro', ...p(1), acess: null }, t);
    saria.pose({ x: x0 + 400, y: 2590, s: S, dir: -1, e: 'neutro', ...p(0), acess: null }, t);
    lei.pose({ x: x0 - 200, y: 2590, s: S, dir: -1, e: 'feliz', ...pl, acess: null }, t);
    const ex = x0 - 200 - 1000 * S, ey = 2590 - 560 * S - (pl.pulo || 0);
    luz({ x: ex, y: ey - 90, r: 330 * (0.94 + 0.06 * Math.sin(t * 5)), k: 0.9 });
    esfera.pose({ x: ex, y: ey, s: 0.26 });
    ref({ x: W / 2, y: 300, k: rampa(t, 44.35, 44.57, k => k) });
  };
});

// 14 · "Mosias obedece,"
cena('obedece', 45.7, 47.3, 'fundo-zaraenla', c => {
  const mos = c.ator('mosias');
  return t => {
    c.camera(1500, 1900, kf(t, [[45.7, 2200], [47.3, 2100]]));
    const sim = t > 46.56 ? Math.abs(Math.sin((t - 46.56) * 5)) * (1 - rampa(t, 46.98, 47.3)) : 0;
    mos.pose({ x: 1397, y: 2700, s: 0.5, e: t > 46.56 ? 'feliz' : 'neutro', inclina: sim * 7, pulo: pulinho(t, 46.56, 40), ...respira(t) }, t);
  };
});
// 15 · "e convoca o povo inteiro."  (duas fileiras de dois, a de trás mais alta; ninguém encosta na borda direita)
cena('convoca', 47.3, 48.98, 'fundo-zaraenla', c => {
  const tras = [c.ator('zar1'), c.ator('zar4')], frente = [c.ator('zar2'), c.ator('zar3')], mos = c.ator('mosias');
  return t => {
    c.camera(1500, 1700, 2600);
    mos.pose({ x: 994, y: 2540, s: 0.32, e: 'feliz', fala: t > 47.44 && t < 48.96, pulo: Math.abs(Math.sin(t * 6)) * 18, inclina: 5 }, t);
    const vem = atraso => 1 - rampa(t, 47.69 + atraso, 48.55 + atraso, solta);
    tras.forEach((p, i) => { const v = vem(i * 0.15); p.pose({ x: 1585 + i * 385 + v * 1000, y: 2200, s: 0.23, dir: -1, e: 'feliz', ...(v > 0.01 ? passo(t + i) : { pulo: Math.abs(Math.sin(t * 5 + i)) * 14 }), sai: v > 0.01 }, t); });
    frente.forEach((p, i) => { const v = vem(0.2 + i * 0.15); p.pose({ x: 1585 + i * 385 + v * 1000, y: 2470, s: 0.23, dir: -1, e: 'feliz', ...(v > 0.01 ? passo(t + i + 0.5) : { pulo: Math.abs(Math.sin(t * 5 + i + 2)) * 14 }), sai: v > 0.01 }, t); });
  };
});

// 16 · "E o discurso do dia seguinte… entrou pra história."
cena('final', 48.98, DUR + 5, 'fundo-zaraenla', c => {
  const luz = halo(c, 'atras'), rei = c.ator('benjamim'), mos = c.ator('mosias');
  const titulo = letreiro(c.tela, 'O LIVRO DE MÓRMON', { tam: 104, cor: '#ffe14d', borda: 22 }), cap = etiqueta(c.tela, 'Mosias 1', { tam: 88 }), cont = letreiro(c.tela, 'A SEGUIR: O DISCURSO DO REI', { tam: 64, borda: 14 });
  return t => {
    c.camera(1500, 1500, 3000);
    luz({ x: 1500, y: 1150, r: 1100 * (0.95 + 0.05 * Math.sin(t * 3)), k: 0.5 * rampa(t, 49.93, 51.36) });
    const discursa = t > 49.83 && t < 51.34;
    rei.pose({ x: 1174, y: 2420, s: 0.3, e: 'feliz', fala: discursa, ...respira(t), pulo: Math.abs(Math.sin(t * 4.4)) * 14 }, t);
    mos.pose({ x: 1826, y: 2420, s: 0.3, dir: -1, e: 'feliz', ...respira(t, 2), pulo: Math.abs(Math.sin(t * 4.4 + 1.2)) * 14 }, t);
    titulo({ x: W / 2, y: 290, k: rampa(t, 51.34, 51.81, k => k), giro: -2 });
    cap({ x: W / 2, y: 412, k: rampa(t, 52.38, 52.64, k => k), giro: 3 });
    cont({ x: W / 2, y: 512, k: rampa(t, 52.92, 53.06, k => k) });
  };
});

// —— por cima de tudo: legenda presa às palavras (sem marca escrita no topo: pedido do dono em 11/12/2026) ——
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
