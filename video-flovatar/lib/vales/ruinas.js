// Ruínas (Mosias 8): a terra desolada que os homens de Lími acharam, com colunas caídas, muros quebrados, armas velhas e as 24 placas de ouro.
// Uma planície seca ao fim da tarde, com o mato tomando conta de uma cidade que ficou vazia: duas fileiras de colunas
// de pedra (umas de pé, outras em toco, outras deitadas), um portal ao fundo, muros de blocos pela metade, espadas de
// lâmina carcomida e peitorais de cobre e latão esquecidos no capim e, no meio, em cima de um altar de pedra com três
// degraus, as 24 placas de ouro. Nada de ossos, de sangue nem de coisa que lembre violência: só o silêncio de um lugar
// antigo. O sol vem baixo da esquerda e risca o ar; um facho de luz desce sobre as placas.
//
// O altar fica em (0, 0, -7), com as placas a 1,4 m do chão; as colunas, em x = ±3,3, de z = -3 a -15; o portal, em
// z = -20. O chão é plano (y = 0) em volta do altar; os três degraus dele sobem a 0,2, 0,4 e 0,6 m.
// Para a cena: mundo.fachoDasPlacas.forca (0 a 1, o facho que desce do céu sobre as placas; nasce em 0,2 e acompanha os
// `raios` do ambiente: no crepúsculo quase some) e mundo.luzDasPlacas.userData.forca (o brilho dourado em volta delas;
// nasce em 1,5 e não depende do ambiente).
//
// Ambientes (mundo.ambientes): tarde (o de sempre: dourado, sombras compridas), dia (sol seco e claro), porDoSol (o céu
// em brasa) e crepusculo (azul e roxo, as primeiras estrelas, o ouro brilhando no escuro).
//
// Câmeras sugeridas ([de], [para], fov), com gente de 1,7 m a uns 5 a 8 m:
//   geral (a chegada):        [0, 1.7, 10]      → [0, 2.4, -8]     fov 48   (quem chega pisa em z de 2,5 a 4,5)
//   médio, o altar ao fundo:  [1.6, 1.6, 1.4]   → [-0.2, 1.5, -7]  fov 40   (pisam em z de -4 a -3)
//   olhos a 1,6 m, as placas: [-1.5, 1.6, -2.6] → [0.3, 1.45, -7]  fov 36   (alguém ao lado do altar, em x = 1,6, z = -5,6)
//   detalhe das placas:       [0.55, 1.78, -5.7] → [0, 1.44, -7]   fov 30
//   detalhe das armas:        [-3.4, 0.85, 5.1] → [-2.35, 0.45, 2.5] fov 38  (um peitoral encostado na pedra, uma espada fincada, outra no chão)
//   de lado, contra o sol:    [7.5, 1.5, 2.5]   → [-3, 1.9, -9]    fov 46
import { THREE, AMB, add, mat, liso, recorte, caixa, juntar, instancias, comVento, luzDosDoisLados, rnd, fbm, clamp, suave, lerp } from '../fundo3d.js';
import { matKit, chao, manchas, colunaDePedra, tocoDeColuna, colunaCaida, muroEmRuina, placasDeOuro, espadaGeo, peitoralGeo, pedraGeo, tufo, flores, copa, tronco, ARVORES, arbustoSecoGeo, arvoreSecaGeo } from '../pecas3d.js';

const ALTAR = [0, -7], PLACAS = 1.4;
// as armas esquecidas: espadas fincadas [x, z, altura da guarda, rx, rz], deitadas [x, z, giro] e peitorais (os de `rx`
// pequeno estão encostados numa pedra, num degrau, num toco ou num muro; os de -1,5 estão deitados no chão)
const FINCADAS = [[-2.0, 2.8, 0.5, 0.2, -0.16], [2.5, 0.5, 0.56, -0.12, 0.2], [-2.7, -4.3, 0.46, 0.16, 0.12], [4.3, -9.2, 0.52, -0.2, -0.1], [-5.3, 1.3, 0.5, 0.1, 0.22], [1.3, -12.2, 0.44, 0.24, 0.05], [-0.9, 5.4, 0.48, -0.1, -0.2]];
const DEITADAS = [[0.95, 3.5, 0.6], [-0.7, -2.6, 2.2], [2.9, -4.4, -0.5], [-4.1, -8.9, 1.3], [4.7, 2.3, 2.9], [-1.6, -13.4, 0.2], [1.9, 5.6, -1.2], [-3.0, 3.3, 1.9]];
const PEITORAIS = [{ x: -2.7, z: 2.5, rx: -0.4, giro: -0.1 }, { x: 1.55, z: -4.56, rx: -0.64, giro: -0.2 }, { x: 3.05, z: -6.42, rx: -0.36, giro: -0.4 }, { x: -1.25, z: -0.5, rx: -1.5, giro: 2.2, y: -0.085 },
  { x: -8.7, z: -6.05, rx: -0.32, giro: 0.14 }, { x: 5.5, z: 5.72, rx: -0.4, giro: -0.15 }, { x: 0.4, z: -15.6, rx: -1.5, giro: 0.9, y: -0.085 }];
const pertoDeArma = (x, z) => PEITORAIS.some(p => Math.hypot(x - p.x, z - p.z) < 0.95) || FINCADAS.some(p => Math.hypot(x - p[0], z - p[1]) < 0.5) || DEITADAS.some(p => Math.hypot(x - p[0], z - p[1]) < 0.7);
/** O chão de fora: plano em volta do altar, ondas leves depois e, longe, os morros de topo chato. */
function terreno(x, z) {
  const d = Math.hypot(x, z + 5);
  let h = (fbm(x / 21, z / 21, 3) - 0.5) * 1.5 * suave((d - 17) / 30) + (fbm(x / 85, z / 85, 7) - 0.45) * 13 * suave((d - 55) / 90);
  const k = suave((d - 170) / 110); if (k <= 0) return h;
  return h + k * (suave((fbm(x / 120, z / 120, 11) - 0.45) / 0.09) * (34 + fbm(x / 55, z / 55, 13) * 20) + fbm(x / 42, z / 42, 15) * 9);
}
/** A altura do chão em (x, z): o terreno e os três degraus do altar (0,2, 0,4 e 0,6 m). É onde os personagens pisam. */
export function altura(x, z) {
  const r = Math.max(Math.abs(x - ALTAR[0]), Math.abs(z - ALTAR[1]));
  return r <= 1.15 ? 0.6 : r <= 1.75 ? 0.4 : r <= 2.35 ? 0.2 : terreno(x, z);
}
/** O que cobre o chão: terra seca e clara, com manchas de capim queimado de sol; pedra avermelhada no alto dos morros. */
function solo(x, z, h) {
  const n = fbm(x / 9, z / 9, 21), limpo = Math.max(1 - suave((Math.hypot(x, z + 6) - 7) / 7), 1 - suave((Math.hypot(x + 2.6, z - 2.9) - 1.8) / 2.6)), capim = suave((fbm(x / 12, z / 12, 31) - 0.47) / 0.14) * (1 - limpo * 0.85);
  const tomT = [1.3, 1.12, 0.84].map(v => v * lerp(0.86, 1.12, n)), tomC = [1.95, 1.22, 0.5].map(v => v * lerp(0.78, 1.08, n)), k = clamp(1 - capim * 0.9), pedra = h > 16 ? suave((h - 16) / 16) : 0;
  const tom = [0, 1, 2].map(i => lerp(lerp(tomC[i], tomT[i], k), [1.25, 0.86, 0.62][i], pedra));
  return { terra: Math.max(k, pedra), tom };
}

export default function ruinas(m) {
  const cena = m.scene, sombras = [], sombra = (x, z, r, sz = 1, y = altura(x, z)) => sombras.push({ x, y, z, r, sz });
  m.altura = altura; m.solDe(-98, 17); m.sombraEm(0, -6, 34); m.nevoa(0.0032);
  m.ambientes = {
    tarde: { ...AMB.tarde, tom: '#ffd0a0', forca: 3.3, amb: 1.3, fog: '#e6c49c', luz: '#ffe2c0', raios: 1 },
    dia: { ...AMB.dia, tom: '#fff4e2', forca: 3.4, amb: 1.45, fog: '#dcd4c0', dens: 0.0022, raios: 0.45 },
    porDoSol: { ...AMB.porDoSol, forca: 2.8, amb: 1.05, fog: '#d09870', dens: 0.004, raios: 1.2 },
    crepusculo: { ...AMB.crepusculo, tom: '#8a78b0', ceu: 0.5, sol: '#e09070', forca: 0.7, amb: 1.25, fog: '#544c70', foto: 0.45, estrelas: 0.7, exp: 1.4, raios: 0.25, luz: '#cdbcd6' },
  };

  // —— o chão: a planície seca, as ondas do terreno e os morros de topo chato ao longe ——
  chao(cena, { tam: 1000, n: 300, centro: [0, -6], altura: terreno, solo });

  // —— o altar: três degraus de laje gasta e o bloco de pedra em que as placas ficaram ——
  const pedra = mat('pedra', { cor: '#e4dac6' }), laje = matKit('laje', { cor: '#eadfca' }), bloco = matKit('cantaria', { cor: '#e2d8c4', roughness: 0.96 }), tampo = matKit('cantaria', { cor: '#a89c88', roughness: 0.96 });
  [[4.7, 0.2], [3.5, 0.4], [2.3, 0.6]].forEach(([lado, topo], k) => { add(cena, new THREE.Mesh(caixa(lado, 0.5, lado, 1.2), pedra), ALTAR[0], topo - 0.25, ALTAR[1]); add(cena, new THREE.Mesh(caixa(lado - 0.03, 0.03, lado - 0.03, 2.4), laje), ALTAR[0], topo + 0.012, ALTAR[1]); });
  add(cena, new THREE.Mesh(caixa(1.3, 0.74, 0.85, 1.4), bloco), ALTAR[0], 0.6 + 0.37, ALTAR[1]); add(cena, new THREE.Mesh(caixa(1.5, 0.09, 1.0, 1.4), tampo), ALTAR[0], 0.6 + 0.76, ALTAR[1]);
  placasDeOuro(cena, ALTAR[0] - 0.05, PLACAS + 0.005, ALTAR[1] - 0.08, { giro: 0.22 });
  sombra(ALTAR[0], ALTAR[1], 3.4, 1, 0); sombra(ALTAR[0], ALTAR[1], 1.0, 0.8, 0.6);
  m.luzDasPlacas = m.luz(ALTAR[0] + 0.3, PLACAS + 1.1, ALTAR[1] + 0.9, { cor: '#ffd890', forca: 1.5, alcance: 6, fogo: false });
  m.fachoDasPlacas = m.facho3d([ALTAR[0] - 4.8, 17, ALTAR[1] + 0.9], [ALTAR[0], PLACAS, ALTAR[1]], { larg: 1.7, larg0: 0.9, cor: '#ffe4a4', forca: 0.2 });

  // —— as colunas: duas fileiras; umas de pé, outras em toco, outras deitadas onde caíram ——
  const COL = { alt: 4.4, raio: 0.38, tambores: 5 };
  for (const [x, z, sem] of [[-3.3, -7.7, 1], [-3.3, -11, 2], [3.3, -3, 3], [3.3, -15, 4]]) { colunaDePedra(cena, x, 0, z, { ...COL, sem }); sombra(x, z, 1.0); }
  add(cena, new THREE.Mesh(caixa(1.5, 0.45, 1.05, 1.4), bloco), -3.2, COL.alt + 0.2, -11.05).rotation.y = 0.12;                    // o que sobrou da viga de pedra
  for (const [x, z, alt, sem] of [[-3.3, -3, 1.15, 5], [3.3, -7, 0.95, 6], [3.3, -11, 1.7, 7], [-3.3, -15, 2.5, 8]]) { tocoDeColuna(cena, x, 0, z, { alt, raio: COL.raio, sem, giro: sem }); sombra(x, z, 0.9); }
  colunaCaida(cena, 4.2, 0, -6.4, { comp: 3.4, raio: COL.raio, giro: -0.5, sem: 3 }); colunaCaida(cena, -4.4, 0, -2.2, { comp: 2.6, raio: COL.raio, giro: Math.PI - 0.9, sem: 7 });
  colunaCaida(cena, 4.6, 0, -11.6, { comp: 2.2, raio: COL.raio, giro: 0.35, sem: 11 }); sombra(5.6, -5.6, 1.7, 0.6); sombra(-5.1, -3.2, 1.4, 0.6); sombra(5.6, -11.9, 1.3, 0.6);
  const viga = add(cena, new THREE.Mesh(caixa(2.7, 0.46, 0.95, 1.4), bloco), -5.6, 0.2, -9.2); viga.rotation.set(0.05, 0.7, 0.13); sombra(-5.6, -9.2, 1.6, 0.6);

  // —— o portal ao fundo, ainda de pé, e os muros de blocos pela metade ——
  for (const sx of [-1, 1]) { add(cena, new THREE.Mesh(caixa(1.05, 3.9, 1.05, 1.6), pedra), sx * 2.0, 1.85, -20); sombra(sx * 2.0, -20, 1.1); }
  add(cena, new THREE.Mesh(caixa(5.6, 0.75, 1.15, 1.6), pedra), 0, 4.15, -20); add(cena, new THREE.Mesh(caixa(6.0, 0.22, 1.3, 1.6), bloco), 0, 4.62, -20);
  const MUROS = [[-6.6, -20, 8.2, 3.4, 0, 21, 1], [6.5, -20, 8.0, 2.9, 0, 23, -1], [-10.6, -6.4, 6.4, 2.6, 0.14, 5, -1], [-13.4, -3.0, 5.4, 2.1, Math.PI / 2 + 0.1, 9, 1],
    [10.4, -10.4, 7.2, 3.0, -0.26, 13, 1], [12.6, -1.6, 4.6, 1.6, 1.2, 17, 0], [-6.9, 4.6, 3.4, 1.25, 0.5, 27, 0], [8.6, -17.2, 5.0, 2.2, 1.35, 31, -1]];
  for (const [x, z, larg, alt, giro, sem, inteiro] of MUROS) { muroEmRuina(cena, x, 0, z, { larg, alt, giro, sem, inteiro, entulho: Math.round(larg * 1.3) }); sombra(x, z, larg * 0.5, 0.45); }

  // —— o mato tomando conta: trepadeira e moitas verdes nos muros, capim queimado de sol, arbustos e árvores secas ——
  const verde = comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.035, base: 0.2, topo: 2.5 }), moitas = [];
  for (const [x, z, larg, alt, giro, sem] of MUROS) { const n = Math.round(larg / 1.5), c = Math.cos(giro), s = Math.sin(giro);
    for (let k = 0; k < n; k++) { if (rnd(sem + k * 3.7) < 0.4) continue; const lx = (k + 0.5) / n * larg - larg / 2 + (rnd(sem + k) - 0.5) * 0.6, lz = (rnd(sem + k * 5) > 0.5 ? 1 : -1) * 0.34, r = 0.45 + rnd(sem + k * 7) * 0.4;
      moitas.push([x + lx * c + lz * s, 0.25 + rnd(sem + k * 9) * alt * 0.55, z - lx * s + lz * c, r]); } }
  for (const [x, z, r] of [[-2.4, -19.4, 0.8], [2.6, -19.3, 0.6], [-4.3, -15.6, 0.55], [4.1, -10.6, 0.5], [-9, -4.9, 0.7], [11.4, -8.6, 0.75], [-1.9, -8.9, 0.42], [6.2, 3.4, 0.6]]) moitas.push([x, r * 0.55, z, r]);
  add(cena, new THREE.Mesh(juntar(moitas.map((b, k) => copa(71 + k * 3, 46, [b], 0.62))), verde), 0, 0, 0);      // cada moita com o seu volume (a luz a arredonda)
  const matTronco = mat('casca', { vertexColors: true }), vivas = [[16.5, -15, 1.35], [-17, -17.5, 1.2], [-21, 2, 1.3], [22, 4, 1.25], [3, -31, 1.5], [-9, -30, 1.3]].map(([x, z, s], k) => ({ x, y: altura(x, z) - 0.1, z, s, giro: k * 2.1, cor: ['#d8e0b0', '#c8d0a0', '#e0e4b8'][k % 3] }));
  const matCopa = comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.06, base: 2.2, topo: 5.5 });
  instancias(cena, tronco(ARVORES[0].bolas, ARVORES[0].h), matTronco, vivas.map(a => ({ ...a, cor: null }))); instancias(cena, copa(11, 520, ARVORES[0].bolas), matCopa, vivas); for (const a of vivas) sombra(a.x, a.z, 3.2 * a.s);
  const secas = [[-7.6, -13.6, 1.25, 1], [7.4, -23.5, 1.0, 2], [-12.5, -22, 1.1, 3], [14.5, -5.5, 0.9, 1], [-16, -9, 1.0, 2], [9, 6.5, 0.8, 3], [-24, -30, 1.4, 1], [26, -26, 1.3, 2]];
  [1, 2, 3].forEach(tipo => instancias(cena, arvoreSecaGeo(tipo * 7, 4.6), mat('casca', { vertexColors: true, cor: '#c8b8a0' }), secas.filter(a => a[3] === tipo).map(([x, z, s], k) => ({ x, y: altura(x, z), z, s, giro: x * 1.3 + k }))));
  for (const [x, z, s] of secas) sombra(x, z, 0.8 * s);
  const longe = (x, z) => 1 - suave((Math.hypot(x, z + 6) - 34) / 26), noAltar = (x, z) => Math.max(Math.abs(x - ALTAR[0]), Math.abs(z - ALTAR[1])) < 2.5;
  const tufos = [[], [], []], arbustos = [[], []], brancas = [], amarelas = [];
  for (let x = -46; x < 46; x += 0.6) for (let z = -54; z < 20; z += 0.6) { const s0 = x * 12.9898 + z * 78.233, px = x + (rnd(s0) - 0.5) * 0.6, pz = z + (rnd(s0 + 1) - 0.5) * 0.6; if (noAltar(px, pz) || pertoDeArma(px, pz)) continue;
    const h = terreno(px, pz), s = solo(px, pz, h), perto = longe(px, pz), junto = MUROS.some(([mx, mz, larg]) => Math.hypot(px - mx, pz - mz) < larg * 0.6) || Math.abs(Math.abs(px) - 3.3) < 1.1 && pz < -1 && pz > -17 ? 0.5 : 0;
    if (rnd(s0 + 2) < 0.012 * perto + junto * 0.02) arbustos[rnd(s0 + 3) < 0.5 ? 0 : 1].push({ x: px, y: h - 0.02, z: pz, s: 0.7 + rnd(s0 + 4) * 0.9, giro: rnd(s0 + 5) * 6.28 });
    if (rnd(s0 + 6) > ((1 - s.terra) * 0.95 + 0.1 + junto) * (0.2 + 0.8 * perto)) continue;
    const tipo = rnd(s0 + 7) < 0.4 ? 1 : rnd(s0 + 7) > 0.88 ? 2 : 0, tom = rnd(s0 + 8);
    tufos[tipo].push({ x: px, y: h - 0.02, z: pz, s: 0.8 + rnd(s0 + 9) * 0.8 + junto * 0.5, giro: rnd(s0 + 10) * 6.28, cor: tom < 0.55 ? '#ffffff' : tom < 0.8 ? '#fff0c8' : '#d8dca8' });
    if (rnd(s0 + 11) < 0.05 && fbm(px / 6, pz / 6, 67) > 0.5) (rnd(s0 + 12) < 0.5 ? brancas : amarelas).push({ x: px + 0.1, y: h, z: pz + 0.1, s: 0.8 + rnd(s0 + 13) * 0.5, giro: rnd(s0 + 14) * 6.28 }); }
  const seco = { pe: '#5c4c22', ponta: '#c8b068', ponta2: '#e6d490' }, matCapim = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.85 }), 0.55), { forca: 0.08, base: 0.02, topo: 0.8 });
  [tufo(1, 7, 0.4, 0.16, seco), tufo(2, 7, 0.78, 0.24, seco), tufo(3, 9, 0.24, 0.22, { pe: '#3c4a1c', ponta: '#96a04a', ponta2: '#c8c070' })].forEach((g, k) => instancias(cena, g, matCapim, tufos[k], false, true));
  const galho = comVento(liso('#ffffff', { vertexColors: true, roughness: 0.9 }), { forca: 0.025, base: 0.1, topo: 1 });
  [arbustoSecoGeo(5, 0.95, 9), arbustoSecoGeo(9, 0.7, 7)].forEach((g, k) => instancias(cena, g, galho, arbustos[k]));
  const matFlor = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.7 }), 0.6), { forca: 0.035, base: 0.02, topo: 0.45 });
  instancias(cena, flores(1, '#f6f2e8'), matFlor, brancas, false, true); instancias(cena, flores(2, '#f0c020'), matFlor, amarelas, false, true);

  // —— pedras: as grandes que servem de encosto, os blocos soltos e os seixos da planície ——
  const rochas = [[-2.65, 1.78, 0.62], [5.6, 4.8, 0.85], [-7.6, -1.2, 0.7], [7.4, -2.2, 0.55], [-5.9, -17.6, 0.9], [1.4, 6.2, 0.4], [-11.5, 3, 1.1], [13, 3.5, 0.9], [-0.6, -13.6, 0.5]];
  instancias(cena, pedraGeo(4), liso('#9a9082', { roughness: 0.94, flatShading: true }), rochas.map(([x, z, r]) => ({ x, y: altura(x, z) + r * 0.2, z, s: r, sx: 1.3, sy: 0.72, giro: rnd(x * z) * 6 }))); for (const [x, z, r] of rochas) sombra(x, z, r * 1.7);
  const soltos = [[-1.2, -1.2], [2.1, -1.9], [-2.4, -10.2], [1.8, -16.2], [-0.9, -17.4], [5.2, -0.6], [-5.4, -6.1], [2.9, -12.9], [-4.6, -12.2], [0.5, 1.3], [6.4, -14.2], [-2.2, -5.1]].map(([x, z], k) => ({ x, y: 0.09 + rnd(k * 3) * 0.06, z, giro: rnd(k * 5) * 6.28, rx: (rnd(k * 7) - 0.5) * 0.5, rz: (rnd(k * 9) - 0.5) * 0.4, s: 0.75 + rnd(k * 11) * 0.5 }));
  instancias(cena, caixa(0.56, 0.28, 0.4, 1.2), pedra, soltos);
  const seixos = [], tons = ['#c9bfa8', '#b3a68e', '#d6ccb4', '#a09480', '#c2b294'];
  for (let k = 0; k < 5200; k++) { const x = (rnd(k * 1.37) - 0.5) * 60, z = 16 - rnd(k * 2.11) * 64; if (noAltar(x, z)) continue; const h = terreno(x, z), s = 0.02 + rnd(k * 4.7) ** 2.2 * 0.08;
    seixos.push({ x, y: h + s * 0.2, z, s, sx: 1 + rnd(k * 5.1) * 0.6, sy: 0.55, giro: rnd(k * 6.3) * 6, rx: (rnd(k * 7.1) - 0.5) * 0.5, cor: tons[k % 5] }); }
  instancias(cena, new THREE.IcosahedronGeometry(1, 1), liso('#ffffff', { roughness: 0.88, flatShading: true }), seixos);

  // —— as armas esquecidas (Mosias 8:10-11): espadas de lâmina carcomida, sem o punho, e peitorais grandes de cobre e latão ——
  const ferro = matKit('ferrugem', { vertexColors: true, metalness: 0.5, roughness: 0.74 }), cobre = matKit('azinhavre', { vertexColors: true, metalness: 0.35, roughness: 0.6, side: THREE.DoubleSide });
  const espadas = [[], []]; FINCADAS.forEach(([x, z, alt, rx, rz], k) => espadas[k % 2].push({ x, y: altura(x, z) + alt, z, rx, rz, giro: (k % 2 ? 1 : -1) * (0.15 + 0.22 * (k % 3)), s: 1 + (k % 3) * 0.08 }));      // a folha de frente para quem chega
  DEITADAS.forEach(([x, z, giro], k) => espadas[k % 2].push({ x, y: altura(x, z) + 0.03, z, giro, rx: Math.PI / 2 - 0.04, rz: 0.03 * k, s: 1 + (k % 3) * 0.08 }));
  espadas[0].push({ x: -3.2, y: 0.8, z: -2.6, rx: -0.42, rz: 0.08, s: 1 });                                                           // uma encostada no toco da coluna
  [espadaGeo(1), espadaGeo(4, 0.8)].forEach((g, k) => instancias(cena, g, ferro, espadas[k]));
  const peitorais = PEITORAIS.map((p, k) => ({ ...p, y: altura(p.x, p.z) + (p.y || 0), s: 1.3 + (k % 2) * 0.08, cor: ['#ffffff', '#ffe6cc', '#f4f0dc'][k % 3] }));
  instancias(cena, peitoralGeo(), cobre, peitorais); for (const p of peitorais) sombra(p.x, p.z, 0.5);

  // —— o sol baixo riscando o ar entre as colunas (a poeira da tarde) ——
  const S = m.dirSol, risco = (x, y, z, larg, forca) => m.facho3d([x + S.x * 15, y + S.y * 15, z + S.z * 15], [x - S.x * (y / S.y), 0.05, z - S.z * (y / S.y)], { larg, larg0: larg * 0.8, forca, cor: '#ffd8a0' });
  risco(0.5, 2.0, -5.2, 2.6, 0.11); risco(1.5, 2.6, -9.5, 3.0, 0.1); risco(0, 2.3, -13.5, 2.8, 0.09); risco(2, 3.0, -18.5, 3.4, 0.08);

  manchas(cena, sombras, 0.42);
  m.contagem = { capim: tufos.reduce((n, l) => n + l.length, 0), arbustos: arbustos[0].length + arbustos[1].length, flores: brancas.length + amarelas.length, seixos: seixos.length, espadas: espadas[0].length + espadas[1].length, peitorais: peitorais.length, moitas: moitas.length, luzes: m.luzes.length };
  return {
    placas: [ALTAR[0], PLACAS, ALTAR[1]], altar: [ALTAR[0], 0.6, ALTAR[1]], peDoAltar: [ALTAR[0], 0, ALTAR[1] + 3.2], chegada: [0, 0, 3.5], colunas: [0, 0, -11], portal: [0, 0, -20],
    muro: [-10.6, 0, -4.6], armas: [-2.5, 0, 2.7], colunaCaida: [5.6, 0, -5.6],
  };
}
