// Deserto (1 Néfi 2): a terra seca por onde Leí leva a família, a rocha onde Néfi ora de noite e o vale do rio, com as tendas, que desce para o Mar Vermelho.
// Três lugares num mundo só, longe um do outro para um não aparecer no plano do outro:
//  - a trilha no deserto aberto, em volta de (0, 0, 0): pedregulho e areia clara, arbustos secos, uma ou outra acácia,
//    pedras e, ao longe, os morros de rocha em camadas. O caminho batido corre ao longo de x (quem anda passa de lado
//    para a câmera de sempre) e um ramal dele some para o fundo. O chão é plano (y = 0) até 17 m do meio.
//  - a rocha da oração, num outeiro baixo em (-34, 1,4, 26): um lajedo de 2,3 m de altura atrás de quem se ajoelha, o
//    deserto aberto em volta e o céu inteiro por cima.
//  - o vale do rio, do outro lado de um morro (a crista fica em x de 95 a 125): o terreiro do acampamento em volta de
//    (230, 0, 0), plano (y = 0) por 9 m, com quatro tendas de pano grosso ao fundo (z de -9 a -18), a fogueira, os
//    potes, as trouxas e a lenha; o chão desce devagar até o rio, que passa à direita (x = 254), cruza o fundo em
//    z = -48 e segue pelo meio do quadro, entre palmeiras e mato verde, até o mar, em z = -300.
// Nada de violência nem de marca: tendas simples (pano liso ou listrado, paus, estais e estacas), barro, pano e pedra.
//
// Para a cena:
//   mundo.fachoDaResposta.forca   0 a 1: a luz que desce do céu sobre quem ora na rocha (nasce em 0; Deus só aparece
//                                 como luz). O clarão em volta (mundo.luzDaResposta) acompanha sozinho.
//   mundo.fogueira                { chama, luz, lugar }: o fogo do acampamento. Segue o `fogo` do ambiente (apagado de
//                                 dia e à tarde, aceso de noite); para mandar à mão, chama.userData.forca (0 a 1) e
//                                 luz.userData.forca.
//   O sol muda de lugar com o ambiente (a sombra e a foto do céu vão junto), e a área de sombra acompanha a câmera:
//   fica na trilha, na rocha ou no acampamento, o que estiver mais perto dela.
//
// Ambientes (mundo.ambientes): aurora (o sol nascendo baixo, à esquerda do fundo), dia (sol alto e seco), tarde (sol
// baixo da esquerda, dourado, sombras compridas) e noite (estrelada, com a lua à esquerda do fundo).
//
// Câmeras sugeridas ([de], [para], fov), com gente de 1,7 m:
//   trilha, a família (6):      [0, 1.5, 11.8]       → [0, 1.33, 0]         fov 40   (pisam em x de -2,6 a 2,6, z de -1 a 1; andando, x de -6 a 6)
//   trilha, o casal:            [0.4, 1.4, 8.4]      → [0.2, 1.3, 0]        fov 40   (pisam em x de -1,2 a 1,4, z de -0,4 a 0,4)
//   trilha, geral (a partida):  [-2, 2.3, 17]        → [1.5, 1.2, 0]        fov 44   (o ramal da trilha some para os morros)
//   a rocha, quem ora:          [-34.5, 2.55, 31.0]  → [-34.1, 2.55, 26]    fov 40   (ajoelha em (-34, 26); a rocha fica atrás)
//   a rocha, a resposta:        [-35.6, 2.3, 33.6]   → [-33.7, 3.3, 26]     fov 40   (o facho inteiro, do céu até ele)
//   acampamento, os dois:       [230, 1.5, 7.6]      → [230, 1.37, 0]       fov 40   (pisam em (229, 0) e (231, 0,2); as tendas dos dois lados, o rio no meio)
//   acampamento, os três:       [230.3, 1.7, 9.4]    → [230, 1.3, -1]       fov 40   (o pai em (230, -2,2), os dois em (228,6; 0,4) e (231,5; 0,4))
//   acampamento, um só:         [230.2, 1.45, 5.0]   → [230.1, 1.4, 0]      fov 40   (pisa em (230, 0))
//   acampamento, geral:         [229, 3.4, 19]       → [230.4, 0.6, -8]     fov 46   (as quatro tendas, o fogo, o rio e o mar)
//   o rio, da margem:           [240, 1.5, -14]      → [236, -0.6, -60]     fov 44
import { THREE, AMB, add, mat, liso, recorte, cil, juntar, instancias, comVento, luzDosDoisLados, rnd, fbm, clamp, suave, lerp } from '../fundo3d.js';
import { matKit, matBarro, chao, linhas, manchas, agua, tendaGeo, fogueiraGeo, trouxaGeo, roloGeo, poteGeo, cestoGeo, esteira, acaciaGeo, palmeiraGeo, arbustoSecoGeo, arvoreSecaGeo, pedraGeo, tufo, copa } from '../pecas3d.js';

const ROCHA = [-34, 26], OUTEIRO = 1.4, ACAMP = [230, 0], FOGO = [230.7, -5.6], AGUA = -1.9, FOZ = -300;
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** O x do meio do rio em cada z: passa à direita do acampamento, cruza o fundo dele e segue, em curvas, para o mar. */
export const rio = z => 229 + 25 * (1 - suave((-z - 4) / 60)) + 4 * Math.sin(z / 38) * suave(-z / 50);
// as quatro tendas da família: [x, z, tamanho, giro (a porta olha para o terreiro), cor do pano, listrada]
const TENDAS = [[225.7, -9.2, 1.3, 1.15, '#b49a7a', 1], [234.7, -10.4, 1.15, -1.2, '#a08a70', 0], [219.6, -17.4, 1.05, 0.6, '#c4ac8a', 0], [241.2, -18.2, 1.1, -0.5, '#aa9274', 1]];

// —— o caminho batido: a trilha ao longo de x e o ramal que some para o fundo ——
const zDaTrilha = x => { const d = Math.abs(x) - 12; return d <= 0 ? 0 : -Math.sign(x) * 0.02 * d ** 1.6; };
const xDoRamal = z => 2.5 + 5 * Math.sin(z / 26);
const trilha = (x, z) => Math.max((1 - suave((Math.abs(z - zDaTrilha(x)) - 1.7) / 1.5)) * (1 - suave((Math.abs(x) - 50) / 25)),
  z < 0 ? (1 - suave((Math.abs(x - xDoRamal(z)) - 1.0) / 1.2)) * suave(-z / 8) * (1 - suave((-z - 140) / 50)) : 0);
const terreiro = (x, z) => 1 - suave((Math.hypot(x - ACAMP[0], (z + 3) * 0.9) - 8) / 6);

/** O deserto aberto: plano em volta da trilha, ondas leves depois, o outeiro da rocha e, longe, os morros de rocha. */
function deserto(x, z) {
  const d = Math.hypot(x, z);
  let h = (fbm(x / 21, z / 21, 3) - 0.5) * 1.5 * suave((d - 17) / 30) + (fbm(x / 85, z / 85, 7) - 0.42) * 12 * suave((d - 60) / 100);
  h = lerp(OUTEIRO, Math.max(h, -1.1), suave((Math.hypot(x - ROCHA[0], z - ROCHA[1]) - 5.5) / 11));
  const k = suave((d - 170) / 130); if (k <= 0) return h;
  return h + k * ((26 + 74 * fbm(x / 130, z / 130, 11)) * (0.5 + 0.5 * (1 - Math.abs(fbm(x / 62, z / 62, 17) * 2 - 1))) + fbm(x / 27, z / 27, 15) * 7);
}
/** O vale do rio: o terreiro plano do acampamento, o chão que desce até a margem, o leito, as duas paredes do vale (a
 *  do poente, baixa, é o morro que o separa do deserto) e, para o fundo, o chão que afunda no mar. s = x - rio(z). */
function vale(x, z, s) {
  const a = Math.abs(s), longe = suave((Math.hypot(x - ACAMP[0], z - ACAMP[1] + 4) - 14) / 12);
  let h = -9 * suave((-z - 265) / 90) + (fbm(x / 16, z / 16, 23) - 0.5) * 0.9 * longe;
  h += s < 0 ? 26 * suave((a - 75) / 55) * (0.78 + 0.22 * fbm(x / 40, z / 40, 29)) * (1 - suave((-z - 360) / 140))
    : 46 * suave((a - 34) / 90) * (0.7 + 0.5 * fbm(x / 50, z / 50, 31)) + 44 * suave((a - 150) / 200) * fbm(x / 110, z / 110, 37);
  h += 55 * suave((z - 170) / 160) * (0.5 + fbm(x / 70, z / 70, 41));                                // rio acima, os morros fecham o vale
  const margem = Math.min(h, lerp(AGUA + 0.3, h, suave((a - 5) / 11)));
  return Math.min(h, lerp(AGUA - 0.75, margem, suave((a - 2.4) / 3)));
}
function terreno(x, z) {
  const s = x - rio(z), k = suave((s + 200) / 65);
  return k <= 0 ? deserto(x, z) : k >= 1 ? vale(x, z, s) : lerp(deserto(x, z), vale(x, z, s), k);
}
/** A altura do chão em (x, z): a trilha (0), o outeiro da rocha (1,4), o terreiro do acampamento (0), o leito do rio
 *  (abaixo da água, que fica em -1,9) e os morros. É onde os personagens pisam. */
export function altura(x, z) { return terreno(x, z); }
/** O que cobre o chão: pedregulho e areia clara; o caminho batido; a rocha em camadas nos morros; o verde e a terra
 *  molhada na beira do rio. */
function solo(x, z, h) {
  const s = x - rio(z), a = Math.abs(s), n = fbm(x / 9, z / 9, 21), areia = suave((fbm(x / 38, z / 38, 51) - 0.44) / 0.2);
  let tom = mix3([1.4, 1.2, 0.9], [1.74, 1.54, 1.2], areia).map(v => v * lerp(0.9, 1.1, n)), terra = 1;
  const batido = Math.max(trilha(x, z), s > -60 ? terreiro(x, z) * 0.8 : 0);
  if (batido > 0) tom = mix3(tom, [1.64, 1.44, 1.1], batido * 0.8);
  const pedra = suave((h - 4) / 12);
  if (pedra > 0) { const k = 0.8 + 0.34 * (0.5 + 0.5 * Math.sin(h / 2.3 + 5 * fbm(x / 70, z / 70, 71))); tom = mix3(tom, [1.34 * k, 0.98 * k, 0.74 * k], pedra); }
  if (s > -140) {
    const verde = (1 - suave((a - 5) / 10)) * suave((a - 2.6) / 1.5) * suave((fbm(x / 6, z / 6, 61) - 0.34) / 0.22) * (z > FOZ - 10 ? 1 : 0);
    if (verde > 0) { terra = 1 - 0.95 * verde; tom = mix3(tom, [1.15, 1.2, 0.85].map(v => v * lerp(0.85, 1.1, n)), verde); }
    const molhado = 1 - suave((h - AGUA - 0.1) / 0.5); if (molhado > 0) tom = tom.map(v => v * lerp(1, 0.62, molhado));
  }
  return { terra, tom };
}

// de onde vem a luz em cada ambiente: [azimute, altura], em graus (os gerais também servem neste mundo)
const SOL_DE = { aurora: [-20, 9], manha: [-20, 16], dia: [115, 52], tarde: [-100, 19], porDoSol: [-100, 10], crepusculo: [-100, 6], noite: [-8, 22], estrelada: [-8, 22] };
const deOnde = a => (typeof a === 'string' ? SOL_DE[a] : a && a.de) || SOL_DE.dia;
// a área que recebe sombra em cada lugar: [x, z, meia largura]
const SOMBRAS = [[0, -5, 32], [ROCHA[0], ROCHA[1] - 3, 24], [ACAMP[0], ACAMP[1] - 9, 36]];
/** Uma rocha lisa (a luz a arredonda), para a pedra com grão de matKit('cantaria'). */
function rochaGeo(sem) { const g = pedraGeo(sem, 3), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }

export default function deserto3d(m) {
  const cena = m.scene, sombras = [], sombra = (x, z, r, sz = 1, y = altura(x, z)) => sombras.push({ x, y, z, r, sz });
  m.altura = altura; m.nevoa(0.0021);
  m.ambientes = {
    aurora: { ...AMB.manha, tom: '#ffdcc4', ceu: 0.9, sol: '#ffc48c', forca: 2.6, amb: 1.3, fog: '#ecd0b8', dens: 0.003, luz: '#ffeeda', top: '#4a9be0', hor: '#ffe0a4', foto: 0.6, astro: 0.9, astroCor: '#fff0c4', astroRaio: 0.03, fogo: 0, raios: 1 },
    dia: { ...AMB.dia, tom: '#fff6e6', forca: 3.5, amb: 1.5, fog: '#dcd4be', luz: '#fff6e8', fogo: 0, raios: 0.5 },
    tarde: { ...AMB.tarde, tom: '#ffd0a0', forca: 3.3, amb: 1.3, fog: '#e6c49c', dens: 0.0027, luz: '#ffe2c0', fogo: 0, raios: 1 },
    noite: { ...AMB.estrelada, amb: 3.2, forca: 1.7, exp: 1.6, luz: '#aeb8de', fogo: 1, raios: 0 },
  };
  // —— o sol de cada hora: o ambiente (ou a mistura de dois) diz de onde vem a luz; a sombra fica no lugar em que a câmera está ——
  const ambiente = m.ambiente.bind(m); let chaveDoSol = '', lugarDaSombra = 0;
  m.ambiente = (a, b = null, k = 0) => {
    const luz = ambiente(a, b, k), A = deOnde(a), B = b == null ? A : deOnde(b), q = b == null ? 0 : Math.round(clamp(k) * 20) / 20;
    let volta = B[0] - A[0]; volta -= Math.round(volta / 360) * 360;                          // pelo lado mais curto
    const az = A[0] + volta * q, alt = lerp(A[1], B[1], q), chave = az.toFixed(2) + '/' + alt.toFixed(2);
    if (chave !== chaveDoSol) { chaveDoSol = chave; m.solDe(az, alt); }
    return luz;
  };
  m.sombraEm(...SOMBRAS[0]); m.ambiente('dia');
  m.aCadaQuadro.unshift(() => { const c = m.cam.position; let k = 0, perto = Infinity;
    SOMBRAS.forEach(([x, z], i) => { const d = Math.hypot(c.x - x, c.z - z); if (d < perto) { perto = d; k = i; } });
    if (k !== lugarDaSombra) { lugarDaSombra = k; m.sombraEm(...SOMBRAS[k]); }
    m.luzDaResposta.userData.forca = 26 * clamp(m.fachoDaResposta.forca); });

  // —— o chão: uma malha só, fina nos três lugares (as linhas juntam em volta da trilha e da rocha, e em volta do acampamento e do rio) ——
  chao(cena, { xs: linhas(-560, 640, [[-52, 22], [208, 262]]), zs: linhas(-700, 420, [[-46, 42]]), altura: terreno, solo });
  // —— a água: o rio até a foz e, dali para o fundo, o mar ——
  const rioAgua = agua(cena, 235, AGUA, (FOZ + 420) / 2, { larg: 190, comp: 420 - FOZ, cor: '#2c8088', onda: 5, relevo: 0.35, corre: [0.004, -0.03] });
  const mar = agua(cena, 300, AGUA, FOZ - 900, { larg: 2600, comp: 1800, cor: '#1c5c8c', onda: 11, relevo: 0.5 });
  m.aCadaQuadro.push(rioAgua.userData.corre, mar.userData.corre);

  // —— as pedras: o lajedo da oração, as pedras grandes do deserto e do vale, e o pedregulho ——
  const lajedo = matKit('cantaria', { cor: '#d6bf9e', roughness: 0.97 }), R = ROCHA;
  const LAJEDO = [[0.4, -2.6, 1.55, 1.45, 0.92, 0.9, 0.3], [-2.7, -2.2, 1.0, 1.3, 0.8, 0.42, 1.9], [3.2, -2.0, 0.85, 1.2, 0.78, 0.34, 4.1], [-0.8, -4.4, 1.3, 1.5, 0.7, 0.5, 2.7], [1.95, -0.75, 0.4, 1.3, 0.62, 0.13, 5.2]];
  instancias(cena, rochaGeo(4), lajedo, LAJEDO.map(([x, z, s, sx, sy, y, giro]) => ({ x: R[0] + x, y: OUTEIRO + y, z: R[1] + z, s, sx, sy, giro })));
  for (const [x, z, s, sx] of LAJEDO) sombra(R[0] + x, R[1] + z, s * sx * 1.15, 0.8);
  const GRANDES = [[-11.5, -9.5, 0.7], [13, -12, 0.9], [-15.5, 4.6, 0.5], [17.5, 5.5, 0.6], [-24, -20, 1.2], [27, -24, 1.0], [-7.5, -43, 0.8], [10, -55, 1.2], [-36, -40, 1.6], [44, -50, 1.5], [-2.5, -78, 1.4], [-48, 8, 1.1],
    [-27, 37, 0.6], [-43, 21, 0.9], [-38.5, 33.5, 0.45], [215, 5, 0.8], [245.5, -4.5, 0.7], [221, -30, 1.1], [238, -26.5, 0.6], [212, -52, 1.4], [247, -58, 0.9], [224.5, 9.5, 0.5]];
  instancias(cena, rochaGeo(9), matKit('cantaria', { cor: '#cdb898', roughness: 0.97 }), GRANDES.map(([x, z, r], k) => ({ x, y: altura(x, z) + r * 0.22, z, s: r, sx: 1.3, sy: 0.72, giro: rnd(k * 3.3 + 1) * 6.28 })));
  for (const [x, z, r] of GRANDES) sombra(x, z, r * 1.7);
  const beira = []; for (let k = 0; k < 110; k++) { const z = 40 - k * 3.1, lado = k % 2 ? 1 : -1, x = rio(z) + lado * (2.9 + rnd(k * 3) * 2.6), r = 0.16 + rnd(k * 5) * 0.4; if (z < FOZ + 6) continue;
    beira.push({ x, y: altura(x, z) + r * 0.15, z, s: r, sx: 1.25, sy: 0.62, giro: rnd(k * 7) * 6.28 }); }
  instancias(cena, pedraGeo(4), liso('#a89c88', { roughness: 0.94, flatShading: true }), beira);
  const seixos = [], tons = ['#d2c4a8', '#bcae94', '#e0d4ba', '#a89c86', '#c8b698'];
  const pedregulho = (n, x0, larg, z0, comp, sem) => { for (let k = 0; k < n; k++) { const x = x0 + rnd(k * 1.37 + sem) * larg, z = z0 + rnd(k * 2.11 + sem) * comp, h = terreno(x, z); if (h < AGUA + 0.25) continue;
    const s = 0.02 + rnd(k * 4.7 + sem) ** 2.2 * 0.08; seixos.push({ x, y: h + s * 0.2, z, s, sx: 1 + rnd(k * 5.1 + sem) * 0.6, sy: 0.55, giro: rnd(k * 6.3 + sem) * 6, rx: (rnd(k * 7.1 + sem) - 0.5) * 0.5, cor: tons[k % 5] }); } };
  pedregulho(4600, -34, 68, -48, 66, 0); pedregulho(1100, -48, 28, 13, 26, 300); pedregulho(2300, 211, 40, -42, 58, 700);
  instancias(cena, new THREE.IcosahedronGeometry(1, 1), liso('#ffffff', { roughness: 0.88, flatShading: true }), seixos);

  // —— o mato do deserto: capim queimado de sol em moitas ralas, arbustos secos, árvores secas e as acácias de copa chata ——
  const naFaixa = (x, z) => Math.abs(x) < 17 && z > -8 && z < 5, noLajedo = (x, z) => Math.hypot(x - R[0], z - R[1] + 1.2) < 4.6 || Math.abs(x - R[0]) < 2.2 && z > R[1] && z < R[1] + 9;
  const noAcampamento = (x, z) => terreiro(x, z) > 0.05 || TENDAS.some(([tx, tz, ts]) => Math.hypot(x - tx, z - tz) < 3.6 * ts) || Math.abs(x - ACAMP[0]) < 2.2 && z < 0 && z > -46;
  const tufos = [[], [], []], arbustos = [[], []], juncos = [];
  const semear = (x0, x1, z0, z1, passo, quanto) => { for (let x = x0; x < x1; x += passo) for (let z = z0; z < z1; z += passo) {
    const s0 = x * 12.9898 + z * 78.233, px = x + (rnd(s0) - 0.5) * passo, pz = z + (rnd(s0 + 1) - 0.5) * passo, h = terreno(px, pz); if (h < AGUA + 0.12 || h > 14 || trilha(px, pz) > 0.15 || noLajedo(px, pz) || noAcampamento(px, pz)) continue;
    const dens = quanto(px, pz), faixa = naFaixa(px, pz), a = Math.abs(px - rio(pz)), margem = px > 150 && a < 10 && pz > FOZ ? 1 - suave((a - 5) / 5) : 0;
    if (margem > 0 && a > 3.1 && rnd(s0 + 12) < 0.55 * margem) { juncos.push({ x: px, y: h - 0.03, z: pz, s: 0.8 + rnd(s0 + 13) * 0.9, giro: rnd(s0 + 14) * 6.28, cor: ['#ffffff', '#e8f0c0', '#d0e0a8'][Math.floor(rnd(s0 + 15) * 3)] }); continue; }
    if (!faixa && !(Math.abs(px) < 5 && pz > 2 && pz < 18) && rnd(s0 + 2) < 0.016 * dens) { arbustos[rnd(s0 + 3) < 0.5 ? 0 : 1].push({ x: px, y: h - 0.02, z: pz, s: 0.7 + rnd(s0 + 4) * 0.9, giro: rnd(s0 + 5) * 6.28 }); continue; }
    const moita = suave((fbm(px / 11, pz / 11, 31) - 0.5) / 0.16); if (rnd(s0 + 6) > (0.03 + 0.2 * moita) * dens * (faixa ? 0.4 : 1)) continue;
    const tipo = faixa ? 2 : rnd(s0 + 7) < 0.45 ? 1 : rnd(s0 + 7) > 0.85 ? 2 : 0, tom = rnd(s0 + 8);
    tufos[tipo].push({ x: px, y: h - 0.02, z: pz, s: 0.8 + rnd(s0 + 9) * 0.7, giro: rnd(s0 + 10) * 6.28, cor: tom < 0.55 ? '#ffffff' : tom < 0.8 ? '#fff0c8' : '#dcd8a8' }); } };
  semear(-74, 60, -112, 52, 1.0, (x, z) => 1 - 0.8 * suave((Math.hypot(x + 8, z + 14) - 46) / 40));
  semear(196, 268, -120, 34, 1.0, (x, z) => 1 - 0.7 * suave((Math.hypot(x - 232, z + 30) - 40) / 40));
  const seco = { pe: '#5c4c22', ponta: '#c8b068', ponta2: '#e6d490' }, matCapim = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.85 }), 0.55), { forca: 0.08, base: 0.02, topo: 0.8 });
  [tufo(1, 7, 0.36, 0.15, seco), tufo(2, 7, 0.62, 0.22, seco), tufo(3, 8, 0.2, 0.18, seco)].forEach((g, k) => instancias(cena, g, matCapim, tufos[k], false, true));
  instancias(cena, tufo(5, 9, 0.85, 0.2, { pe: '#2c4416', ponta: '#7a9a3a', ponta2: '#a8b452' }), matCapim, juncos, false, true);
  const galho = comVento(liso('#ffffff', { vertexColors: true, roughness: 0.9 }), { forca: 0.025, base: 0.1, topo: 1 });
  [arbustoSecoGeo(5, 0.9, 9), arbustoSecoGeo(9, 0.65, 7)].forEach((g, k) => instancias(cena, g, galho, arbustos[k]));
  const matTronco = mat('casca', { vertexColors: true, cor: '#d8c8b0' }), matFolha = comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.05, base: 2.4, topo: 5 });
  const ACACIAS = [[-19, -26, 1.0, 0], [23, -36, 1.15, 1], [-33, -62, 1.3, 0], [40, -74, 1.2, 1], [-10, -100, 1.45, 0], [58, -28, 1.1, 1], [-54, -10, 1.2, 0], [-47, 42, 1.1, 1], [12, -150, 1.6, 0], [-70, -120, 1.5, 1],
    [213.5, -30, 1.05, 0], [247, -66, 1.2, 1], [206, 13, 1.15, 0], [198, -70, 1.3, 1]];
  [acaciaGeo(3, 4.6), acaciaGeo(8, 4.2)].forEach((g, k) => { const lista = ACACIAS.filter(a => a[3] === k).map(([x, z, s], i) => ({ x, y: altura(x, z) - 0.05, z, s, giro: i * 2.3 + k, cor: ['#c4c898', '#b4bc8c', '#ccc8a0'][i % 3] }));
    instancias(cena, g.tronco, matTronco, lista.map(a => ({ ...a, cor: null }))); instancias(cena, g.copa, matFolha, lista); });
  for (const [x, z, s] of ACACIAS) sombra(x, z, 2.8 * s, 1);
  const SECAS = [[-26, -12, 0.8, 1], [31, -47, 1.0, 2], [-45, -30, 1.1, 1], [20, -88, 1.2, 2], [-60, 30, 0.9, 1], [204, -44, 1.0, 2]];
  [1, 2].forEach(tipo => instancias(cena, arvoreSecaGeo(tipo * 7, 3.6), mat('casca', { vertexColors: true, cor: '#c8b8a0' }), SECAS.filter(a => a[3] === tipo).map(([x, z, s], k) => ({ x, y: altura(x, z), z, s, giro: x * 1.3 + k }))));
  for (const [x, z, s] of SECAS) sombra(x, z, 0.7 * s);

  // —— a beira do rio: palmeiras, e moitas verdes onde a água chega ——
  const pg = palmeiraGeo(3), palmas = [[247.5, -2.5, 1], [259.8, 7, -1], [242.5, -37, 1], [222.5, -60, -1], [236.5, -72, 1], [219, -92, -1], [238, -110, 1], [222, -132, -1], [243, -152, 1], [226, -178, -1], [240, -205, 1], [221, -238, -1], [262, -22, 1], [248.5, 22, -1]]
    .map(([x, z], k) => ({ x, y: altura(x, z) - 0.1, z, s: 0.8 + rnd(k * 5 + 2) * 0.45, giro: rnd(k * 7 + 1) * 6.28 }));
  instancias(cena, pg.tronco, mat('casca', { vertexColors: true }), palmas);
  instancias(cena, pg.palmas, comVento(luzDosDoisLados(recorte('palma', { vertexColors: true })), { forca: 0.13, base: 5, topo: 7.5 }), palmas); for (const p of palmas) sombra(p.x, p.z, 1.5);
  const moitas = []; for (let k = 0; k < 34; k++) { const z = 26 - k * 5.3 - rnd(k * 3 + 5) * 3, lado = k % 3 === 0 ? -1 : 1, x = rio(z) + lado * (4.6 + rnd(k * 5 + 7) * 3.4), r = 0.45 + rnd(k * 7 + 9) * 0.5; if (noAcampamento(x, z)) continue; moitas.push([x, altura(x, z) + r * 0.5, z, r]); }
  add(cena, new THREE.Mesh(juntar(moitas.map((b, k) => copa(71 + k * 3, 46, [b], 0.6))), comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.035, base: -1.5, topo: 1 })), 0, 0, 0);

  // —— o acampamento: as quatro tendas com a porta para o terreiro, a fogueira, a lenha, os potes, os cestos, as trouxas ——
  const tendas = TENDAS.map(([x, z, s, giro, cor, listrada]) => ({ x, y: altura(x, z) - 0.02, z, s, giro, cor, listrada }));
  const matPano = () => mat('pano', { vertexColors: true, side: THREE.DoubleSide, roughness: 0.97 });
  instancias(cena, tendaGeo({ listras: 2, cordas: true }), matPano(), tendas.filter(t => t.listrada)); instancias(cena, tendaGeo({ cordas: true }), matPano(), tendas.filter(t => !t.listrada));
  for (const t of tendas) sombra(t.x, t.z, 2.7 * t.s, 1);
  // um ponto ao pé da tenda k, nas medidas dela (x para a direita de quem olha a porta de frente, z para fora da porta)
  const junto = (k, lx, lz) => { const t = tendas[k], c = Math.cos(t.giro), s = Math.sin(t.giro), x = t.x + (lx * c + lz * s) * t.s, z = t.z + (-lx * s + lz * c) * t.s; return { x, y: altura(x, z), z }; };
  const jarros = [{ ...junto(0, -1.35, 2.0), s: 0.95, cor: '#a2552f' }, { ...junto(2, 1.3, 2.0), s: 0.85, cor: '#b5673c' }], bojudos = [{ ...junto(0, -1.0, 2.45), s: 0.9, cor: '#b5673c' }, { ...junto(1, 1.3, 2.1), s: 1.0, cor: '#c47a4a' }, { ...junto(3, -1.25, 2.1), s: 0.85, cor: '#a2552f' }, { x: FOGO[0] - 1.25, y: 0, z: FOGO[1] - 0.7, s: 0.7, cor: '#8a4a2c' }];
  const tigelas = [{ x: FOGO[0] - 0.95, y: 0, z: FOGO[1] - 0.05, s: 1, cor: '#b5673c' }];
  instancias(cena, poteGeo('jarro'), matBarro(), jarros); instancias(cena, poteGeo('bojudo'), matBarro(), bojudos); instancias(cena, poteGeo('tigela'), matBarro(), tigelas);
  const trouxas = [{ ...junto(0, 1.35, 2.15), s: 1.1, giro: 0.4, cor: '#c9b28c' }, { ...junto(0, 1.75, 1.7), s: 0.85, giro: 2.1, cor: '#a8744c' }, { ...junto(1, -1.3, 2.2), s: 1.0, giro: 1.2, cor: '#b8a078' }, { ...junto(3, 1.3, 2.0), s: 1.05, giro: 0.2, cor: '#c0a884' }, { ...junto(2, -1.2, 2.3), s: 0.9, giro: 3, cor: '#9c7c5c' }];
  instancias(cena, trouxaGeo(3), mat('pano', { vertexColors: true, roughness: 0.97 }), trouxas);
  const rolos = [{ ...junto(1, -1.75, 1.55), giro: tendas[1].giro + 1.3, cor: '#d8c8a0' }, { ...junto(3, 1.85, 1.5), giro: tendas[3].giro + 1.8, cor: '#c4a878' }, { ...junto(0, 1.9, 2.75), giro: 0.5, cor: '#b89468' }];
  instancias(cena, roloGeo(0.95, 0.13), matKit('esteira', { vertexColors: true }), rolos);
  const cestos = [{ ...junto(1, 1.75, 2.6), s: 0.95, cor: '#e8cf96' }, { ...junto(2, 0.9, 2.5), s: 0.85, cor: '#d8bc84' }];
  instancias(cena, cestoGeo(), matKit('esteira', { vertexColors: true, side: THREE.DoubleSide }), cestos);
  const e0 = junto(0, 0, 2.95); esteira(cena, e0.x, e0.y, e0.z, { giro: tendas[0].giro, larg: 1.5, comp: 2.0, cor: '#d8cba8' });
  for (const o of [...jarros, ...bojudos, ...trouxas, ...cestos]) sombra(o.x, o.z, 0.42, 1, o.y); for (const o of rolos) sombra(o.x, o.z, 0.5, 0.5, o.y);
  add(cena, new THREE.Mesh(fogueiraGeo(2), liso('#ffffff', { vertexColors: true, roughness: 0.95, flatShading: true })), FOGO[0], 0, FOGO[1]); sombra(FOGO[0], FOGO[1], 0.95, 1, 0);
  const lenha = []; for (let k = 0; k < 7; k++) lenha.push({ x: FOGO[0] + 1.75 + (k % 4) * 0.13 - (k > 3 ? -0.06 : 0), y: 0.065 + (k > 3 ? 0.115 : 0), z: FOGO[1] - 0.5 + (rnd(k * 3 + 1) - 0.5) * 0.08, giro: 0.35 + (rnd(k * 5 + 2) - 0.5) * 0.16, s: 0.85 + rnd(k * 7) * 0.3 });
  instancias(cena, cil(0.055, 0.065, 0.9, 6, 0.6).rotateX(Math.PI / 2), mat('casca', { cor: '#cbb89c' }), lenha); sombra(FOGO[0] + 1.95, FOGO[1] - 0.5, 0.7, 1, 0);

  // —— a luz que a cena acende: o fogo do acampamento e a resposta que desce sobre quem ora na rocha ——
  m.fogueira = { chama: m.chama(FOGO[0], 0.1, FOGO[1], { tam: 0.8 }), luz: m.luz(FOGO[0], 0.95, FOGO[1] + 0.25, { cor: '#ffb060', forca: 18, alcance: 15, treme: 0.14 }), lugar: [FOGO[0], 0, FOGO[1]] };
  m.luzDaResposta = m.luz(R[0] + 0.3, OUTEIRO + 2.7, R[1] + 1.3, { cor: '#ffe8b8', forca: 0, alcance: 12, fogo: false });
  m.luz(R[0] - 2.2, OUTEIRO + 2.4, R[1] + 4.6, { cor: '#a8bcf0', forca: 9, alcance: 13 });      // o luar que rebate na pedra: só de noite (segue o `fogo`)
  m.fachoDaResposta = m.facho3d([R[0] + 2.4, OUTEIRO + 26, R[1] - 3.2], [R[0], OUTEIRO + 0.5, R[1]], { larg: 2.5, larg0: 1.0, cor: '#fff0c8', forca: 0, raio: false });

  manchas(cena, sombras, 0.42);
  m.contagem = { tendas: tendas.length, capim: tufos.reduce((n, l) => n + l.length, 0), juncos: juncos.length, arbustos: arbustos[0].length + arbustos[1].length, acacias: ACACIAS.length, palmeiras: palmas.length, moitas: moitas.length, seixos: seixos.length, luzes: m.luzes.length };
  return {
    trilha: [0, 0, 0], trilhaEsquerda: [-6, 0, 0], trilhaDireita: [6, 0, 0], ramal: [xDoRamal(-14), altura(xDoRamal(-14), -14), -14],
    rocha: [R[0], OUTEIRO, R[1]], altoDaRocha: [R[0] + 0.4, OUTEIRO + 2.3, R[1] - 2.6],
    acampamento: [ACAMP[0], 0, ACAMP[1]], tendaDoPai: [tendas[0].x, altura(tendas[0].x, tendas[0].z), tendas[0].z], fogueira: [FOGO[0], 0, FOGO[1]], margem: [240, altura(240, -22), -22], rio: [rio(-48), AGUA, -48], mar: [229, AGUA, FOZ - 60],
  };
}
