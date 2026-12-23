// Jerusalém, 600 a.C. (1 Néfi 1 e 2): a cidade murada no alto do morro com o templo, o largo entre as casas, a casa de Leí por dentro, o portão e, do outro lado do vale, o mirante e o monte da rocha.
// Cinco lugares num mundo só, longe um do outro:
//  - o largo entre as casas, em volta de (0, 0, 0), plano de x -8 a 8 e z -5 a 9; o templo aparece por cima dos telhados.
//  - a casa de Leí por dentro, em (-24, 0, 2): a cama, os baús, a esteira, a janela e a lamparina.
//  - o portão visto de fora, em (0, -6, 34), com o adro na frente e a rua que sobe para dentro.
//  - o mirante, em (0, -22, 162), do outro lado do vale, com a cidade inteira atrás de quem pisa ali.
//  - o monte da oração, em (72,6; -22; 150,6), com a rocha grande onde aparece a coluna de fogo.
// Nada de violência: a cidade ameaçada é só luz pesada (o ambiente `sombrio`).
//
// Para a cena (0 a 1; nascem em 0; Deus e as visões só aparecem como luz):
//   mundo.colunaDeFogo.forca   a coluna de fogo sobre a rocha; cresce de baixo para cima.
//   mundo.luzDaVisao.forca     a luz que desce sobre quem ora no monte.
// As sombras do sol e a luz de dentro da casa acompanham o lugar em que a câmera está.
//
// Ambientes (mundo.ambientes): dia, tarde, noite, sombrio; dentro da casa, `casa` (de dia) e `lamparina` (de noite).
//
// Câmeras sugeridas ([de] → [para], fov), com gente de 1,7 m:
//   a casa, geral:                [-24, 1.5, 5.3] → [-24, 1.25, -2]  fov 48
//   a cama de Leí:                [-24.9, 1.5, 2.6] → [-26.3, 0.75, -1.4]  fov 44
//   os baús:                      [-23.6, 1.3, 2.4] → [-22.7, 0.6, -1.6]  fov 40
//   o largo, geral:               [0, 1.6, 8.6] → [0, 2.1, -5]  fov 44
//   o largo, o grupo:             [0, 1.16, 9.3] → [0, 1.78, 0]  fov 40
//   o largo, de lado:             [-6.4, 1.6, 5.6] → [4, 1.7, -3]  fov 44
//   o portão, por fora:           [0, -4.4, 50] → [0, -2.2, 32]  fov 44
//   a cidade vista do mirante:    [0, -20.84, 172.5] → [0, -14.4, 72.5]  fov 36
//   o monte, a rocha:             [73.5, -20.7, 157.2] → [73.6, -19.5, 144.6]  fov 44
//   o monte, a cidade ao fundo:   [75.8, -20.84, 157.4] → [33.6, -13.6, 66.6]  fov 40
import { THREE, AMB, add, mat, liso, recorte, caixa, cil, juntar, instancias, comVento, luzDosDoisLados, tremeluz, rnd, fbm, clamp, suave, lerp } from '../fundo3d.js';
import { matKit, matBarro, emPe, chao, manchas, abrigar, parede, paredeGeo, viga, degraus, esteira, banco, mesaBaixa, poteGeo, cesto, pano, casaDeTetoPlano, casaDeTetoPlanoGeo, muralhaGeo, torreGeo, portaoDaCidade, lamparina, cama, bau, prateleira, tufo, copa, tronco, ARVORES, palmeiraGeo, pedraGeo, arbustoSecoGeo } from '../pecas3d.js';

const MURO = { x0: -30, x1: 30, z0: -54, z1: 32 }, BAIXO = -6, ALTO = 12, VALE = -30, SERRA = -22;
const LARGO = { x0: -8, x1: 8, z0: -5, z1: 9 }, CASA = { x: -24, z: 2, mx: 3.6, mz: 4, pe: 3 };
const MIRANTE = [0, 162], MONTE = [74, 150], ORA = [72.6, 150.6], ROCHA = [ORA[0] + 2.3, ORA[1] - 3.6];
/** O chão dentro da muralha: sobe do portão (-6) ao largo (0) pela rua, fica plano em volta do largo e sobe até o templo (12). */
const chaoDaCidade = z => z >= 12 ? BAIXO * clamp((z - 12) / 16) : z >= -9 ? 0 : ALTO * clamp((-9 - z) / 27);
const naCidade = (x, z, folga = 0) => x > MURO.x0 - folga && x < MURO.x1 + folga && z > MURO.z0 - folga && z < MURO.z1 + folga;
const perto = (x, z, p, r0, r1) => 1 - suave((Math.hypot(x - p[0], z - p[1]) - r0) / r1);
// o caminho que sai do portão, desce ao vale e sobe ao mirante; e a trilha da crista, do mirante ao monte
const caminhoX = z => 6 * Math.sin((z - 48) / 21) * suave((z - 48) / 14) * (1 - suave((z - 140) / 16));
const caminho = (x, z) => Math.max(z > 40 && z < 160 ? 1 - suave((Math.abs(x - caminhoX(z)) - 1.5) / 1.6) : 0, x > 2 && x < MONTE[0] - 4 ? 1 - suave((Math.abs(z - (160 - x / MONTE[0] * 9)) - 1.1) / 1.4) : 0);
/** O terreno: o morro da cidade, o adro plano na frente do portão, o vale fundo ao sul e ao nascente, a serra do sul (o
 *  mirante e o monte, planos no alto) e, longe, os montes da Judeia. Dentro da muralha é o chão da cidade. */
function terreno(x, z) {
  const px = clamp(x, MURO.x0, MURO.x1), pz = clamp(z, MURO.z0, MURO.z1), d = Math.hypot(x - px, z - pz), base = chaoDaCidade(pz);
  if (d === 0) return base;
  const adro = z > MURO.z1 ? 16 * (1 - suave((Math.abs(x) - 9) / 10)) : 0, dd = Math.max(0, d - adro - 2), fundo = VALE + 36 * suave((-12 - z) / 50);
  let h = lerp(base, Math.min(base, fundo), suave(dd / 64));
  h = Math.max(h, VALE + (SERRA - VALE) * (1 - suave((Math.abs(z - 162) - 15) / 30)) * (1 - suave((Math.abs(x - 30) - 115) / 50)));
  const quieto = Math.max(perto(x, z, MIRANTE, 12, 16), perto(x, z, MONTE, 12, 16));
  h += ((fbm(x / 23, z / 23, 3) - 0.5) * 2.4 * suave((dd - 6) / 20) + (fbm(x / 70, z / 70, 5) - 0.5) * 6 * suave((dd - 40) / 60)) * (1 - quieto);
  if (quieto > 0) h = lerp(h, SERRA, quieto);
  const k = suave((Math.hypot(x - 20, z - 60) - 230) / 160); if (k <= 0) return h;
  return h + k * (6 + fbm(x / 100, z / 100, 9) * 44 + (1 - Math.abs(fbm(x / 40, z / 40, 17) * 2 - 1)) * 16);
}
/** A altura do chão em (x, z): o chão da cidade (o largo e a casa de Leí em 0; a rua desce até -6 no portão), o adro do
 *  portão (-6), o mirante e o monte (-22) e o terreno de fora. É onde os personagens pisam. */
export function altura(x, z) { return terreno(x, z); }
/** O que cobre o chão: terra batida na cidade, no adro, nos caminhos e onde se pisa no mirante e no monte; capim seco no
 *  resto, com manchas de terra e de pedra; no fundo do vale o capim ainda é verde. */
function solo(x, z, h) {
  const d = Math.hypot(x - clamp(x, MURO.x0, MURO.x1), z - clamp(z, MURO.z0, MURO.z1)), n = fbm(x / 9, z / 9, 21);
  const adro = z > MURO.z1 ? 1 - suave(Math.max(Math.abs(x) - 9, z - MURO.z1 - 15) / 6) : 0, pisado = Math.max(perto(x, z, MIRANTE, 8, 7), perto(x, z, MONTE, 8, 7));
  const mancha = suave((fbm(x / 13, z / 13, 31) - 0.52) / 0.16) * 0.75, pedra = suave((fbm(x / 31, z / 31, 37) - 0.6) / 0.1) * 0.6;
  const terra = clamp(Math.max(1 - suave((d - 3) / 5), adro, caminho(x, z) * 0.95, pisado * 0.94, mancha * (1 - pisado), pedra * (1 - pisado)));
  const verde = suave((VALE + 7 - h) / 6) * 0.7;
  const tomC = [lerp(1.9, 1.1, verde), lerp(1.3, 1.12, verde), lerp(0.62, 0.7, verde)].map(v => v * lerp(0.82, 1.08, n)), tomT = [1.26, 1.1, 0.86].map(v => v * lerp(0.92, 1.08, n));
  return { terra, tom: [0, 1, 2].map(i => lerp(tomC[i], tomT[i], terra)) };
}
// de que lugar a câmera está olhando: muda a área das sombras do sol e liga a luz de dentro da casa
const ZONAS = { casa: [CASA.x + 2, CASA.z, 15], cidade: [0, 3, 36], portao: [0, 46, 44], mirante: [0, 62, 114], monte: [MONTE[0], MONTE[1], 30] };
const zonaDe = p => Math.abs(p.x - CASA.x) < CASA.mx + 0.3 && Math.abs(p.z - CASA.z) < CASA.mz + 0.3 && p.y < CASA.pe + 0.4 ? 'casa' : naCidade(p.x, p.z) ? 'cidade'
  : Math.hypot(p.x - MONTE[0], p.z - MONTE[1]) < 38 ? 'monte' : p.z > 96 ? 'mirante' : 'portao';

export default function jerusalem(m) {
  const cena = m.scene, sombras = [], sombra = (x, z, r, sz = 1, y = altura(x, z)) => sombras.push({ x, y, z, r, sz }), G = chaoDaCidade;
  m.altura = altura; m.solDe(125, 32); m.nevoa(0.0015); m.zona = 'cidade'; m.sombraEm(...ZONAS.cidade);
  m.ambientes = {
    dia: { ...AMB.dia, forca: 3.3, fogo: 0, raios: 1 },
    tarde: { ...AMB.tarde, forca: 3.0, amb: 1.25, fogo: 0.25, raios: 0.9 },
    noite: { ...AMB.estrelada, amb: 3.0, forca: 1.6, exp: 1.6, fogo: 1, raios: 0, luz: '#b8bcdc' },
    sombrio: { tom: '#b4acb8', ceu: 0.7, sol: '#e0a88c', forca: 1.9, amb: 1.5, fog: '#5c525a', luz: '#cdb4b0', top: '#262630', hor: '#8a5c4c', foto: 0, nuvens: 1, dens: 0.0032, exp: 1.6, fogo: 0.4, raios: 0 },
    casa: { ...AMB.dia, forca: 3.5, exp: 1.75, fogo: 0, raios: 1, luz: '#ffe8cc' },
    lamparina: { ...AMB.estrelada, amb: 1.5, forca: 1.1, exp: 1.5, fogo: 1, raios: 0, luz: '#f2c49c' },
  };

  // —— o terreno ——
  chao(cena, { tam: 1100, n: 300, centro: [8, 72], altura: terreno, solo });

  // —— a casa de Leí, por dentro: um cômodo de adobe com a base de pedra, o teto de vigas roliças e esteira, a porta e a janela do nascente ——
  const casa = new THREE.Group(); cena.add(casa);
  const cx = CASA.x, cz = CASA.z, PE = CASA.pe, ADOBE = '#f1e0c4', ALT_PAREDE = PE + 0.95, PAU = '#8a6a48';
  add(casa, new THREE.Mesh(caixa(7.7, 0.05, 8.5, 2.2), matKit('reboco', { cor: '#cfae84', roughness: 1 })), cx, -0.013, cz, false, true);              // o chão de terra batida, alisado
  const pp = { alt: ALT_PAREDE, esp: 0.5, rodape: 0.5, cor: ADOBE };
  parede(casa, cx, 0, cz - 4.25, { ...pp, larg: 8.2, vaos: [{ x: -1.25, y: 1.95, w: 0.7, h: 0.7 }] });
  parede(casa, cx, 0, cz + 4.25, { ...pp, larg: 8.2 });
  parede(casa, cx - 3.85, 0, cz, { ...pp, larg: 8.0, giro: Math.PI / 2 });
  parede(casa, cx + 3.85, 0, cz, { ...pp, larg: 8.0, giro: Math.PI / 2, vaos: [{ x: -2.3, w: 1.1, h: 2.1 }, { x: 1.9, y: 1.35, w: 0.8, h: 1.0 }] });
  for (let k = 0; k < 9; k++) viga(casa, [cx - 3.8, PE + 0.09, cz - 3.5 + k * 0.875], [cx + 3.8, PE + 0.09, cz - 3.5 + k * 0.875], { rolica: true, larg: 0.17, cor: PAU });
  add(casa, new THREE.Mesh(caixa(7.7, 0.04, 8.5, 1.6), matKit('esteira', { cor: '#b89868' })), cx, PE + 0.2, cz, false, true);                      // a esteira de caniço por cima das vigas
  add(casa, new THREE.Mesh(caixa(8.2, 0.26, 9.0, 2.6), matKit('reboco', { cor: ADOBE })), cx, PE + 0.35, cz);                                         // a laje de barro do terraço
  for (const dz of [-0.16, 0.16]) add(casa, new THREE.Mesh(cil(0.024, 0.024, 1.0, 6, 0.6), mat('madeira', { cor: PAU })), cx + 3.85, 1.85, cz - 1.9 + dz);
  // a esteira, a cama, a lamparina na prateleira, os dois baús, a mesa baixa, o banco, o pano liso e os potes
  esteira(casa, cx + 0.3, 0, cz - 0.9, { larg: 3.2, comp: 2.2 });
  const leito = cama(casa, cx - 2.45, 0, cz - 3.4), CAMA = [cx - 2.45, leito.userData.alto, cz - 3.4]; sombra(CAMA[0], CAMA[2], 1.15, 0.55, 0);
  prateleira(casa, cx - 1.3, 1.3, cz - 4.0, { larg: 0.9 });
  const lamp = lamparina(casa, cx - 1.3, 1.32, cz - 3.84, { s: 1.5, giro: -Math.PI / 2 }), PAVIO = lamp.userData.pavio;
  m.chama(PAVIO[0], PAVIO[1], PAVIO[2], { tam: 0.14, pai: casa });
  m.luz(PAVIO[0], PAVIO[1] + 0.3, PAVIO[2] + 0.5, { cor: '#ffb46a', forca: 5, alcance: 9, treme: 0.1 });
  bau(casa, cx + 0.8, 0, cz - 3.66, { larg: 1.0, prof: 0.55, alt: 0.56 }); bau(casa, cx + 1.98, 0, cz - 3.64, { larg: 0.8, prof: 0.48, alt: 0.46, giro: -0.14, cor: '#86643e', cinta: '#77736c' });
  sombra(cx + 0.8, cz - 3.66, 0.75, 0.6, 0); sombra(cx + 1.98, cz - 3.64, 0.62, 0.6, 0);
  prateleira(casa, cx + 2.6, 1.45, cz - 4.0, { larg: 1.1 });
  mesaBaixa(casa, cx - 2.6, 0, cz + 1.9, { giro: Math.PI / 2 }); sombra(cx - 2.6, cz + 1.9, 0.8, 1, 0);
  banco(casa, cx + 1.2, 0, cz + 3.6, { larg: 1.7 }); sombra(cx + 1.2, cz + 3.6, 0.5, 2, 0);
  pano(casa, cx - 3.56, 2.55, cz + 0.4, { larg: 1.6, alt: 1.6, cor: '#8a5c46', giro: Math.PI / 2, dobras: 4 });
  cesto(casa, cx - 3.05, 0, cz - 0.2, { cheio: 'frutas' }); cesto(casa, cx + 2.9, 0, cz + 3.5, { s: 0.9 }); sombra(cx - 3.05, cz - 0.2, 0.4, 1, 0); sombra(cx + 2.9, cz + 3.5, 0.36, 1, 0);
  const potes = { bojudo: [], jarro: [], tigela: [] }, potesDaCasa = { bojudo: [], jarro: [], tigela: [] }, barro = ['#b5673c', '#a2552f', '#c47a4a', '#9a5a38'];
  const poe = (lista, tipo, x, z, s = 1, y = altura(x, z)) => { lista[tipo].push({ x, y, z, s, giro: rnd(x * 7 + z) * 6, cor: barro[(lista.bojudo.length + lista.jarro.length + lista.tigela.length) % 4] }); if (tipo !== 'tigela' && s > 0.6) sombra(x, z, 0.4 * s, 1, y); };
  poe(potesDaCasa, 'jarro', cx + 3.1, cz - 3.5, 1.1, 0); poe(potesDaCasa, 'bojudo', cx + 3.05, cz - 2.7, 1.0, 0); poe(potesDaCasa, 'bojudo', cx - 3.1, cz + 3.4, 1.2, 0); poe(potesDaCasa, 'jarro', cx - 2.4, cz + 3.55, 1.0, 0); poe(potesDaCasa, 'bojudo', cx + 3.1, cz + 0.9, 0.85, 0);
  poe(potesDaCasa, 'tigela', cx + 2.3, cz - 3.86, 0.6, 1.47); poe(potesDaCasa, 'bojudo', cx + 2.65, cz - 3.86, 0.3, 1.47); poe(potesDaCasa, 'jarro', cx + 2.95, cz - 3.86, 0.26, 1.47);
  poe(potesDaCasa, 'tigela', cx - 2.65, cz + 1.75, 0.9, 0.42); poe(potesDaCasa, 'tigela', cx - 2.5, cz + 2.25, 0.7, 0.42);
  for (const [tipo, lista] of Object.entries(potesDaCasa)) instancias(casa, poteGeo(tipo), matBarro(), lista);
  // a luz principal do cômodo (a que faz sombra): de dia, o clarão da janela do nascente; de noite, a lamparina. E o preenchimento.
  const DIA = { de: new THREE.Vector3(cx + 3.0, 2.75, cz + 0.4), para: new THREE.Vector3(cx - 0.8, 0, cz - 1.8), cor: new THREE.Color('#ffe9cc'), forca: 30 };
  const FOGO = { de: new THREE.Vector3(cx - 1.4, 1.8, cz - 3.2), para: new THREE.Vector3(cx + 0.6, 0, cz + 0.6), cor: new THREE.Color('#ffbc7c'), forca: 13 };
  const principal = m.holofote(DIA.de.toArray(), DIA.para.toArray(), { cor: '#ffe9cc', forca: DIA.forca, angulo: 1.0, penumbra: 0.9, alcance: 16 });
  principal.shadow.autoUpdate = false; principal.shadow.needsUpdate = true;
  // a sombra dos personagens vira para a luz de dentro só quando a câmera está dentro da casa; fora, para o sol
  Object.defineProperty(m, 'luzDeSombra', { get: () => zonaDe(m.cam.position) === 'casa' ? principal : null, set() {}, enumerable: true, configurable: true });
  const enche = m.luz(cx, 2.0, cz, { forca: 0, alcance: 11, fogo: false });
  const REBATE = { de: new THREE.Vector3(cx + 0.6, 1.9, cz + 0.6), cor: new THREE.Color('#ffd9a8'), forca: 3.2 }, LUAR = { de: new THREE.Vector3(cx + 1.8, 2.2, cz - 0.6), cor: new THREE.Color('#93aef0'), forca: 3.4 };
  const S = m.dirSol, chega = (x, y, z) => [x - S.x * y / S.y, 0.02, z - S.z * y / S.y];
  m.facho3d([cx + 3.6, 1.85, cz - 1.9], chega(cx + 3.6, 1.85, cz - 1.9), { larg: 1.5, larg0: 0.85, forca: 0.2, cor: '#ffe9c0', pai: casa });
  m.facho3d([cx + 3.6, 1.2, cz + 2.3], chega(cx + 3.6, 1.2, cz + 2.3), { larg: 1.9, larg0: 1.2, forca: 0.11, cor: '#ffe9c0', pai: casa });
  const fachoDaLua = m.facho3d([cx + 3.6, 1.85, cz - 1.9], chega(cx + 3.6, 1.85, cz - 1.9), { larg: 1.4, larg0: 0.85, forca: 0, cor: '#a8c0ff', raio: false, pai: casa });
  abrigar(casa, { caixa: [cx - 3.87, cx + 3.87, cz - 4.27, cz + 4.27], teto: PE + 0.4, k: 0.2, borda: 0.3 });

  // —— o largo: o chão de laje, as casas em volta (fachada de verdade), o banco de pedra, o poço, potes e duas tochas ——
  add(cena, new THREE.Mesh(caixa(LARGO.x1 - LARGO.x0 + 0.5, 0.05, LARGO.z1 - LARGO.z0 + 0.5, 3.4), matKit('laje', { cor: '#eee2cc' })), 0, -0.013, (LARGO.z0 + LARGO.z1) / 2, false, true);
  const jan = (x, y = 2.15) => ({ x, y, w: 0.6, h: 0.75 }), porta = x => ({ x, w: 1.0, h: 2.05 });
  casaDeTetoPlano(cena, -3.6, 0, -8, { w: 10.8, d: 6, h: 5.8, cor: '#f4e4c8', vaos: [porta(-3.4), jan(-3.7, 3.6), jan(-0.4, 3.6), jan(2.9, 3.6)] });                        // a do fundo, de sobrado
  casaDeTetoPlano(cena, 8.6, 0, -8, { w: 8, d: 6, h: 3.6, cor: '#eedcba', vaos: [porta(-2.1), jan(1.6)] });                                                             // depois do beco, a térrea
  casaDeTetoPlano(cena, 10.75, 0, -0.8, { w: 8.4, d: 5.5, h: 3.3, giro: -Math.PI / 2, cor: '#f6e8cf', vaos: [porta(2.3), jan(-1.7)] });                                 // nascente
  casaDeTetoPlano(cena, 10.75, 0, 8.7, { w: 6.6, d: 5.5, h: 4.1, giro: -Math.PI / 2, cor: '#ecd8b6', vaos: [porta(-1.4), jan(1.6, 2.4)], funda: 1 });
  casaDeTetoPlano(cena, -10.5, 0, -1.2, { w: 7.6, d: 5, h: 3.7, giro: Math.PI / 2, cor: '#eeddbc', vaos: [porta(-1.8), jan(2.0)] });                                   // poente
  casaDeTetoPlano(cena, -10.5, 0, 8.4, { w: 7.2, d: 5, h: 4.7, giro: Math.PI / 2, cor: '#f5e6ca', vaos: [porta(1.6), jan(-1.6, 2.9), jan(0.6, 2.9)], funda: 1 });
  casaDeTetoPlano(cena, -5.25, 0, 12, { w: 5.5, d: 6, h: 3.5, giro: Math.PI, cor: '#f2e2c4', vaos: [porta(1.2), jan(-1.3)], funda: 1.6 });                               // as duas da boca da rua
  casaDeTetoPlano(cena, 5.25, 0, 12, { w: 5.5, d: 6, h: 3.9, giro: Math.PI, cor: '#eedab8', vaos: [porta(-1.2), jan(1.3, 2.3)], funda: 1.6 });
  add(cena, new THREE.Mesh(caixa(2.8, 0.44, 0.5, 1.4), matKit('cantaria', { cor: '#e6dcc8' })), -1.4, 0.22, LARGO.z0 + 0.27); sombra(-1.4, LARGO.z0 + 0.3, 0.7, 2.6);
  const POCO = [4.9, 3.6], pedraClara = mat('pedra', { cor: '#e4d8bf' });
  add(cena, new THREE.Mesh(new THREE.LatheGeometry([[0.62, 0], [0.86, 0], [0.86, 0.72], [0.9, 0.72], [0.9, 0.84], [0.6, 0.84], [0.6, 0.3]].map(([a, b]) => new THREE.Vector2(a, b)), 20), pedraClara), POCO[0], 0, POCO[1]);
  add(cena, new THREE.Mesh(new THREE.CircleGeometry(0.61, 18).rotateX(-Math.PI / 2), liso('#1c1a16', { roughness: 0.3 })), POCO[0], 0.32, POCO[1], false, false); sombra(POCO[0], POCO[1], 1.35);
  for (const s of [-1, 1]) add(cena, new THREE.Mesh(caixa(0.1, 1.9, 0.1, 1.2), emPe(mat('madeira', { cor: PAU }))), POCO[0] + s * 0.74, 0.95, POCO[1]);
  viga(cena, [POCO[0] - 0.9, 1.86, POCO[1]], [POCO[0] + 0.9, 1.86, POCO[1]], { rolica: true, larg: 0.1, cor: PAU });
  poe(potes, 'bojudo', 0.75, LARGO.z0 + 0.5, 1.25); poe(potes, 'jarro', 1.38, LARGO.z0 + 0.42, 1.1); poe(potes, 'jarro', 5.25, LARGO.z0 + 0.45, 1.15); poe(potes, 'bojudo', -7.5, -3.9, 1.3); poe(potes, 'bojudo', -7.45, 3.9, 1.0);
  poe(potes, 'jarro', 7.5, 4.4, 1.0); poe(potes, 'bojudo', 7.45, -4.3, 1.2); poe(potes, 'bojudo', POCO[0] + 1.15, POCO[1] + 0.5, 0.8); poe(potes, 'jarro', -7.5, 8.3, 1.2); poe(potes, 'bojudo', 3.0, 8.5, 1.1);
  cesto(cena, -7.4, 0, -2.9, { cheio: 'milho', s: 1.05 }); cesto(cena, 7.4, 0, 3.7, { s: 0.95 }); sombra(-7.4, -2.9, 0.42); sombra(7.4, 3.7, 0.4);
  m.tocha(-2.6, 2.75, LARGO.z0 + 0.02, { giro: 0, forca: 7, alcance: 13 }); m.tocha(LARGO.x1 - 0.02, 2.6, 0.6, { giro: -Math.PI / 2, forca: 6.5, alcance: 13 });

  // —— as casas da cidade (vistas de longe): em grade, com ruas estreitas entre elas, assentadas na ladeira ——
  const LIVRES = [[-13.4, 13.9, -11.4, 15.4], [-3.4, 3.4, 15, 33], [-9.5, 9.5, 25.5, 33], [-29, -12.4, -3.4, 7.6], [-20.4, -12.4, 7.6, 12.6], [-20, 20, -55, -34.2], [1.0, 5.4, -22, -11]];
  const TIPOS = [[1, 6.0, 5.0, 3.3], [1, 5.0, 5.6, 3.7], [2, 6.4, 5.2, 5.6], [2, 5.2, 5.0, 6.2], [3, 6.6, 5.4, 3.4], [3, 5.6, 5.0, 3.1]], CORES = ['#fff0d6', '#f0d8b4', '#ffe9c4', '#e6c8a0', '#f6e2c2', '#fff6e4'];
  const casas = TIPOS.map(() => []), postas = [];
  for (let gz = -49.6, r = 0; gz <= 28.6; gz += 6.9, r++) for (let x = MURO.x0 + 2.4 + rnd(r * 7.7) * 1.5, k = 0; x < MURO.x1 - 4 && k < 60; k++) {
    const s0 = r * 37.1 + k * 9.7, t = Math.floor(rnd(s0) * 6), [tipo, w, d] = TIPOS[t], s = 0.94 + rnd(s0 + 1) * 0.12, mw = w * s / 2 + (tipo === 3 ? 0.5 : 0), md = d * s / 2, z = gz + (rnd(s0 + 3) - 0.5) * 0.9, meio = x + mw;
    if (meio + mw > MURO.x1 - 2.4) break;
    if (LIVRES.some(([a, b, c, e]) => meio - mw - 0.3 < b && meio + mw + 0.3 > a && z - md - 0.3 < e && z + md + 0.3 > c)) { x += 1.2; continue; }
    casas[t].push({ x: meio, y: G(z + md), z, s, giro: (rnd(s0 + 4) < 0.84 ? 0 : Math.PI) + (rnd(s0 + 5) - 0.5) * 0.08, cor: CORES[Math.floor(rnd(s0 + 6) * CORES.length)] });
    postas.push([meio, z]); x = meio + mw + 0.4 + rnd(s0 + 7) * 1.1;
  }
  const matCasas = mat('adobe', { vertexColors: true });
  TIPOS.forEach(([tipo, w, d, h], k) => { if (casas[k].length) instancias(cena, casaDeTetoPlanoGeo(tipo, { w, d, h, funda: 3 }), matCasas, casas[k]); });

  // —— o templo, no ponto mais alto: um prédio grande e simples de pedra clara, com o pódio, a escadaria e os dois pilares da entrada ——
  const TZ = -45.5, cant = (cor = '#f3ead8') => matKit('cantaria', { cor, roughness: 0.95 }), templo = new THREE.Group(); templo.position.set(0, ALTO, TZ); cena.add(templo);
  const PISO = 1.6, NAVE = { w: 8.6, h: 11.6, d: 10.8 };
  add(templo, new THREE.Mesh(caixa(15, 3.2, 14, 2.4), mat('pedra', { cor: '#e9dcc0' })), 0, 0, 0);
  degraus(templo, 0, PISO, 7, { larg: 7, n: 5, espelho: 0.27, piso: 0.5 });
  add(templo, new THREE.Mesh(paredeGeo(NAVE.w, NAVE.h, 0.8, [{ x: 0, w: 2.6, h: 6.6 }], { uv: 2.4 }), cant()), 0, PISO, 4.2);
  add(templo, new THREE.Mesh(caixa(NAVE.w, NAVE.h, NAVE.d - 0.8, 2.4), cant()), 0, PISO + NAVE.h / 2, 3.8 - (NAVE.d - 0.8) / 2);
  for (const sx of [-1, 1]) { add(templo, new THREE.Mesh(caixa(1.27, 6.5, 0.12, 1.4), emPe(mat('madeira', { cor: '#6e4e30' }))), sx * 0.65, PISO + 3.25, 3.86);
    add(templo, new THREE.Mesh(caixa(2.5, 6.2, NAVE.d - 2, 2.4), cant('#eee4d0')), sx * (NAVE.w / 2 + 1.25), PISO + 3.1, 2.8 - (NAVE.d - 2) / 2);                         // as câmaras dos lados, mais baixas
    add(templo, new THREE.Mesh(caixa(2.8, 0.3, NAVE.d - 1.7, 2.4), cant('#fbf4e4')), sx * (NAVE.w / 2 + 1.25), PISO + 6.35, 2.8 - (NAVE.d - 2) / 2);
    add(templo, new THREE.Mesh(caixa(1.5, 0.4, 1.5, 1.4), cant('#e6dcc8')), sx * 2.6, PISO + 0.2, 5.6);                                                                // os dois pilares de bronze da entrada
    add(templo, new THREE.Mesh(cil(0.5, 0.58, 7.4, 20, 2), liso('#a97c48', { roughness: 0.5, metalness: 0.55 })), sx * 2.6, PISO + 0.4 + 3.7, 5.6);
    add(templo, new THREE.Mesh(cil(0.86, 0.5, 0.9, 20, 2), liso('#b58a52', { roughness: 0.5, metalness: 0.55 })), sx * 2.6, PISO + 7.8 + 0.45, 5.6);
    for (let k = 0; k < 4; k++) add(templo, new THREE.Mesh(caixa(0.08, 1.0, 0.45, 1), liso('#2c2018')), sx * (NAVE.w / 2 + 0.012), PISO + 8.7, 2.2 - k * 2.4, false, false); }
  add(templo, new THREE.Mesh(caixa(NAVE.w + 0.4, 0.3, NAVE.d + 0.4, 2.4), cant('#fbf4e4')), 0, PISO + NAVE.h - 0.55, 4.6 - NAVE.d / 2 - 0.4);
  add(templo, new THREE.Mesh(caixa(NAVE.w + 0.9, 0.6, NAVE.d + 0.9, 2.4), cant('#fbf4e4')), 0, PISO + NAVE.h + 0.3, 4.6 - NAVE.d / 2 - 0.4);
  for (const sx of [-1, 1]) { add(cena, new THREE.Mesh(caixa(14.5, 3.4, 0.7, 2.2), mat('pedra', { cor: '#eadcc0' })), sx * 11.75, G(-35.2) + 0.9, -35.2); add(cena, new THREE.Mesh(caixa(0.7, 3.4, 17.6, 2.2), mat('pedra', { cor: '#eadcc0' })), sx * 19, ALTO + 0.9, -44); }

  // —— a muralha: os lanços com ameias (acompanham a ladeira em degraus), as torres dos cantos e do meio, e o portão do sul ——
  const lancos = [], lanco = (x, z, larg, giro, base, topo) => lancos.push(muralhaGeo(larg, topo - base, { esp: 1.8, funda: 4 }).rotateY(giro).translate(x, base, z));
  const torre = (x, z, lado, giro, base, topo) => lancos.push(torreGeo(lado, topo - base, { funda: 5 }).rotateY(giro).translate(x, base, z));
  for (const sx of [-1, 1]) {
    lanco(sx * 19.5, MURO.z1, 21, 0, BAIXO, BAIXO + 5.4);
    for (let k = 0; k < 10; k++) { const za = MURO.z1 - k * 8.6, zb = za - 8.6; lanco(sx * MURO.x1, (za + zb) / 2, 8.6, sx * Math.PI / 2, Math.min(G(za), G(zb)), Math.max(G(za), G(zb)) + 5.2); }
    torre(sx * MURO.x1, MURO.z1, 5.2, 0, BAIXO, BAIXO + 8.4); torre(sx * MURO.x1, MURO.z0, 5.2, Math.PI, ALTO, ALTO + 7.6); torre(sx * MURO.x1, -11, 4.6, sx * Math.PI / 2, G(-8.7), G(-13.3) + 7.6); torre(sx * 19.5, MURO.z1 + 0.6, 4.2, 0, BAIXO, BAIXO + 7.4);
  }
  lanco(0, MURO.z0, MURO.x1 - MURO.x0, Math.PI, ALTO, ALTO + 5.2);
  add(cena, new THREE.Mesh(juntar(lancos), mat('pedra', { cor: '#eadcc0', vertexColors: true })));
  portaoDaCidade(cena, 0, BAIXO, MURO.z1, { vao: 4.2, alt: 4.6, larg: 8, topo: 7.4, esp: 4, torre: 5, altTorre: 10.5, funda: 4 });
  for (const sx of [-1, 1]) m.tocha(sx * 3.05, BAIXO + 3.0, MURO.z1 + 2.02, { giro: 0, luz: false });
  m.luz(0, BAIXO + 3.6, MURO.z1 + 4.4, { cor: '#ffb870', forca: 9, alcance: 16, treme: 0.1 });

  // —— o monte da rocha: a rocha grande, a coluna de fogo que desce sobre ela (só luz) e a luz da visão ——
  const rg = pedraGeo(7, 3), ruv = rg.attributes.uv; for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * 4, ruv.getY(i) * 2); rg.computeBoundingBox();
  const RS = [1.9, 1.45, 1.5], rocha = add(cena, new THREE.Mesh(rg, matKit('cantaria', { cor: '#cfc4b0', roughness: 0.97 })), ROCHA[0], SERRA + 0.1, ROCHA[1]); rocha.scale.set(...RS); rocha.rotation.y = 0.5;
  const TOPO = SERRA + 0.1 + rg.boundingBox.max.y * RS[1] - 0.25; sombra(ROCHA[0], ROCHA[1], 2.6, 0.85, SERRA);
  const chamas = [0, 1, 2].map(k => m.chama(ROCHA[0], TOPO + k * 1.2, ROCHA[1], { tam: 2.3 - k * 0.3 }));
  const fachoDoFogo = m.facho3d([ROCHA[0] + 2, TOPO + 36, ROCHA[1] - 5], [ROCHA[0], TOPO, ROCHA[1]], { larg: 1.7, larg0: 1.2, cor: '#ffb45c', forca: 0, raio: false });
  const luzDoFogo = m.luz(ROCHA[0] - 1.3, TOPO + 1.7, ROCHA[1] + 1.5, { cor: '#ffae66', forca: 0, alcance: 30, treme: 0.1, fogo: false });
  const fachoDaVisao = m.facho3d([ORA[0] - 3, SERRA + 32, ORA[1] - 6], [ORA[0], SERRA + 0.5, ORA[1]], { larg: 4.6, larg0: 1.6, cor: '#fff2d2', forca: 0, raio: false });
  const luzDaVisao = m.luz(ORA[0], SERRA + 3.4, ORA[1] + 1.2, { cor: '#fff0d8', forca: 0, alcance: 16, fogo: false });
  m.colunaDeFogo = { forca: 0 }; m.luzDaVisao = { forca: 0 };

  // —— a luz de cada quadro: a zona da câmera (as sombras do sol e a luz de dentro da casa), a coluna de fogo e a visão ——
  m.aCadaQuadro.unshift(t => {
    const zona = zonaDe(m.cam.position), dentro = zona === 'casa', d = clamp(m.raios);
    if (zona !== m.zona) { m.zona = zona; m.sombraEm(...ZONAS[zona]); }
    principal.shadow.autoUpdate = dentro;
    principal.position.lerpVectors(FOGO.de, DIA.de, d); principal.target.position.lerpVectors(FOGO.para, DIA.para, d); principal.target.updateMatrixWorld(); principal.color.lerpColors(FOGO.cor, DIA.cor, d);
    principal.userData.forca = dentro ? lerp(FOGO.forca * clamp(m.fogo) * (1 + 0.05 * tremeluz(t, 2.2)), DIA.forca, d) : 0;
    enche.position.lerpVectors(LUAR.de, REBATE.de, d); enche.color.lerpColors(LUAR.cor, REBATE.cor, d); enche.userData.forca = dentro ? lerp(LUAR.forca, REBATE.forca, d) * (0.35 + 0.65 * Math.abs(d * 2 - 1)) : 0;
    fachoDaLua.forca = 0.1 * (1 - d);
    const k = clamp(m.colunaDeFogo.forca), f = Math.max(m.fogo, 0.02), v = clamp(m.luzDaVisao.forca);
    chamas.forEach((c, i) => { c.userData.forca = clamp(k * 1.6 - i * 0.3) / f; });      // a coluna cresce de baixo para cima e não depende do `fogo` do ambiente
    fachoDoFogo.forca = 0.28 * k; luzDoFogo.userData.forca = 34 * k; fachoDaVisao.forca = 0.42 * v; luzDaVisao.userData.forca = 30 * v;
  });

  // —— o que cresce: oliveiras no vale e na serra, palmeiras entre as casas, capim seco, arbustos e pedras ——
  const fora = (x, z, folga) => !naCidade(x, z, folga) && caminho(x, z) < 0.2 && !(z > MURO.z1 && z < MURO.z1 + 24 && Math.abs(x) < 16);
  const arvores = [[], []], lugares = [[-17, 152, 1.2], [16.5, 148.5, 1.3], [MONTE[0] - 10, MONTE[1] - 5.5, 1.25], [MONTE[0] + 11, MONTE[1] + 2.5, 1.3], [MONTE[0] + 5, MONTE[1] - 13, 1.1], [-15, -1.4, 0.8], [-40, 40, 1.2], [42, 36, 1.3], [-46, 4, 1.1], [44, -8, 1.2]];
  for (let k = 0; k < 120; k++) { const a = rnd(k * 17 + 3) * Math.PI * 2, r = 50 + rnd(k * 19 + 5) * 200, x = 20 + Math.sin(a) * r, z = 70 + Math.cos(a) * r; if (!fora(x, z, 10)) continue;
    const h = terreno(x, z); if (h > 30 || Math.hypot(x - MIRANTE[0], z - MIRANTE[1]) < 20 || Math.hypot(x - MONTE[0], z - MONTE[1]) < 16) continue;
    if (Math.abs(x) < 36 && z > 30 && z < 150 && h > VALE + 3.5) continue;                 // a encosta entre o mirante e a cidade fica limpa: é o fundo atrás das cabeças
    lugares.push([x, z, 0.9 + rnd(k * 23) * 0.6]); }
  lugares.forEach(([x, z, s], k) => { arvores[k % 2].push({ x, y: altura(x, z) - 0.1, z, s, giro: rnd(k * 29) * 6.28, cor: ['#c9d2a4', '#b9c49a', '#d2d8ae'][k % 3] }); sombra(x, z, 3.0 * s); });
  const matCopa = comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.06, base: 2.2, topo: 5.5 }), matTronco = mat('casca', { vertexColors: true });
  ARVORES.forEach(({ bolas, h }, k) => { instancias(cena, tronco(bolas, h), matTronco, arvores[k].map(a => ({ ...a, cor: null }))); instancias(cena, copa(11 + k * 36, 560, bolas), matCopa, arvores[k]); });
  const pg = palmeiraGeo(3), palmas = [[-6.5, -13.5], [15.5, -14], [-16.5, 17], [16.5, 19.5], [22, 1.5], [-17.5, -19], [7, -27], [-23, 13.5]].map(([x, z], k) => ({ x, y: altura(x, z) - 0.1, z, s: 0.8 + rnd(k * 5) * 0.4, giro: rnd(k * 7) * 6.28 }));
  instancias(cena, pg.tronco, matTronco, palmas); instancias(cena, pg.palmas, comVento(luzDosDoisLados(recorte('palma', { vertexColors: true })), { forca: 0.12, base: 5, topo: 7.5 }), palmas);
  const tufos = [[], [], []], arbustos = [[], []];
  for (const [x0, x1, z0, z1] of [[-42, 40, 128, 192], [40, 112, 122, 184], [-34, 34, 34, 62]]) for (let x = x0; x < x1; x += 0.7) for (let z = z0; z < z1; z += 0.7) {
    const s0 = x * 12.9898 + z * 78.233, px = x + (rnd(s0) - 0.5) * 0.7, pz = z + (rnd(s0 + 1) - 0.5) * 0.7; if (!fora(px, pz, 2)) continue;
    const h = terreno(px, pz), s = solo(px, pz, h), limpo = Math.max(perto(px, pz, MIRANTE, 4.5, 3), perto(px, pz, ORA, 4.5, 3), perto(px, pz, ROCHA, 1.6, 1));
    if (rnd(s0 + 2) < 0.006 * (1 - limpo) * (1 - s.terra * 0.6)) arbustos[rnd(s0 + 3) < 0.5 ? 0 : 1].push({ x: px, y: h - 0.02, z: pz, s: 0.7 + rnd(s0 + 4) * 0.8, giro: rnd(s0 + 5) * 6.28 });
    if (rnd(s0 + 6) > ((1 - s.terra) * 0.6 + 0.03) * (1 - limpo)) continue;
    const tipo = rnd(s0 + 7) < 0.4 ? 1 : rnd(s0 + 7) > 0.9 ? 2 : 0, tom = rnd(s0 + 8);
    tufos[tipo].push({ x: px, y: h - 0.02, z: pz, s: 0.75 + rnd(s0 + 9) * 0.7, giro: rnd(s0 + 10) * 6.28, cor: tom < 0.55 ? '#ffffff' : tom < 0.8 ? '#fff0c8' : '#d8dca8' });
  }
  const seco = { pe: '#5c4c22', ponta: '#c8b068', ponta2: '#e6d490' }, matCapim = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.85 }), 0.55), { forca: 0.07, base: 0.02, topo: 0.8 });
  [tufo(1, 7, 0.36, 0.15, seco), tufo(2, 7, 0.62, 0.22, seco), tufo(3, 9, 0.22, 0.2, { pe: '#3c4a1c', ponta: '#96a04a', ponta2: '#c8c070' })].forEach((g, k) => instancias(cena, g, matCapim, tufos[k], false, true));
  const galho = comVento(liso('#ffffff', { vertexColors: true, roughness: 0.9 }), { forca: 0.025, base: 0.1, topo: 1 });
  [arbustoSecoGeo(5, 0.95, 9), arbustoSecoGeo(9, 0.7, 7)].forEach((g, k) => instancias(cena, g, galho, arbustos[k]));
  const pedras = [[MONTE[0] + 6.2, MONTE[1] - 0.4, 0.6], [MONTE[0] - 5.4, MONTE[1] - 5, 0.75], [ROCHA[0] + 2.1, ROCHA[1] + 1.3, 0.5], [ROCHA[0] - 1.6, ROCHA[1] - 1.9, 0.42], [-6.8, 156.6, 0.6], [7.6, 155, 0.5], [9.5, 165.5, 0.4], [-11, 163, 0.7],
    [-8.2, 40.5, 0.65], [8.6, 44.5, 0.5], [6.8, 38.4, 0.36], [-11.5, 47, 0.45], [13, 52, 0.7], [-22, 150, 0.9], [26, 158, 0.8], [52, 146, 0.7], [38, 162, 0.6], [MONTE[0] + 14, MONTE[1] - 8, 1.0]]
    .map(([x, z, r]) => ({ x, y: altura(x, z) + r * 0.18, z, s: r, sx: 1.3, sy: 0.72, giro: rnd(x * z) * 6 }));
  instancias(cena, pedraGeo(4), liso('#a39a8a', { roughness: 0.94, flatShading: true }), pedras); for (const p of pedras) sombra(p.x, p.z, p.s * 1.7);
  for (const [tipo, lista] of Object.entries(potes)) instancias(cena, poteGeo(tipo), matBarro(), lista);

  manchas(cena, sombras, 0.44);
  m.contagem = { casas: postas.length, capim: tufos.reduce((n, l) => n + l.length, 0), arbustos: arbustos[0].length + arbustos[1].length, arvores: lugares.length, palmeiras: palmas.length, potes: Object.values(potes).concat(Object.values(potesDaCasa)).reduce((n, l) => n + l.length, 0), luzes: m.luzes.length };
  return {
    largo: [0, 0, 0], beco: [3.2, 0, LARGO.z0], poco: [POCO[0], 0, POCO[1]], rua: [0, G(20), 20],
    casa: [cx + 0.3, 0, cz - 0.9], cama: CAMA, baus: [cx + 1.3, 0, cz - 3.0], lamparina: PAVIO, portaDaCasa: [cx + 3.2, 0, cz + 2.3],
    portao: [0, BAIXO, MURO.z1 + 2.4], adro: [0, BAIXO, MURO.z1 + 9], templo: [0, ALTO + PISO, TZ + 6.2], topoDoTemplo: [0, ALTO + PISO + NAVE.h + 0.6, TZ],
    mirante: [MIRANTE[0], SERRA, MIRANTE[1]], monte: [ORA[0], SERRA, ORA[1]], rocha: [ROCHA[0], TOPO, ROCHA[1]],
  };
}
