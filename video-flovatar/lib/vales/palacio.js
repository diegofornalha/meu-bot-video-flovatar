// Palácio do rei Lími (Mosias 7 e 8): o salão de adobe, madeira e palha na terra de Néfi, com o trono, e o pátio murado na frente.
// Um rei que vive com o seu povo em cativeiro: nada de castelo. Chão de laje, paredes grossas de adobe com a base de
// pedra, pilares e vigas de madeira, telhado de palha de duas águas, o trono de madeira num estrado baixo, esteiras,
// potes, tochas nas paredes, dois braseiros, uma porta larga virada para o sul e janelas altas dos dois lados. Na
// frente da porta, um patamar de pedra com dois degraus e o pátio de terra batida, murado, onde cabe o povo reunido.
//
// O salão fica em volta de (0, 0, 0): 12 m (x) × 16 m (z), o piso em y = 0; o trono no fundo (z = -6,9), em cima do
// estrado (y = 0,43); a porta em z = 8. O patamar vai de z = 8,6 a 11,6 (y = 0) e o pátio dali até o portão, em z = 30
// (y = -0,45). Os pilares ficam em x = ±3,3: a nave do meio, livre, tem 6 m de largura.
//
// Ambientes (mundo.ambientes): salao (dentro, de dia: a luz entra pelas janelas e pela porta), tochas (dentro, de
// noite), dia (o pátio de dia), tarde (o pátio ao fim da tarde), noite (o pátio à noite, com as tochas da fachada).
// Para anoitecer dentro: mundo.ambiente('salao', 'tochas', k).
//
// Câmeras sugeridas ([de], [para], fov), com gente de 1,7 m a uns 5 a 8 m:
//   salão, geral:            [0, 1.7, 7.2]    → [0, 2.3, -7]     fov 48   (quem fala pisa em z de 0 a 1,5)
//   o rei no trono, médio:   [0.9, 1.6, 0.2]  → [0, 1.55, -6.9]  fov 36   (o rei no estrado, em z = -5,6)
//   conversa, olhos a 1,6 m: [-1.6, 1.6, 4.6] → [1.2, 1.5, -3]   fov 40   (pisam em z de -1,5 a -0,5)
//   detalhe (braseiro, potes): [1.3, 1.25, -1.4] → [4.7, 0.75, -6.6] fov 40
//   do trono para a porta:   [0, 1.6, -3.6]   → [0, 1.6, 8]      fov 44   (quem chega pisa em z de 2 a 4)
//   pátio, geral:            [0, 1.7, 27.5]   → [0, 3.2, 8]      fov 50   (o povo de costas, em z de 19 a 22)
//   o rei no patamar:        [1.4, 1.3, 17.5] → [0, 1.9, 9.6]    fov 40   (o rei e Amon no patamar, em z = 10,4)
//   do patamar para o povo:  [1.6, 2.0, 9.0]  → [0, 0.5, 21]     fov 46   (o povo em z de 15 a 19)
import { THREE, AMB, add, mat, liso, recorte, caixa, cil, instancias, comVento, luzDosDoisLados, tremeluz, rnd, fbm, clamp, suave, lerp } from '../fundo3d.js';
import { matKit, matBarro, emPe, chao, manchas, abrigar, parede, empenaGeo, colunaDeMadeira, viga, telhadoDePalha, degraus, estrado, trono, esteira, banco, mesaBaixa, poteGeo, cesto, pano, casaDeAdobe, tufo, flores, copa, tronco, ARVORES, palmeiraGeo, pedraGeo } from '../pecas3d.js';

const PATIO = -0.45, MURO = 12, PORTAO = 30;
/** O chão de fora: plano em volta do palácio e do pátio, colinas depois e, longe, as serras da terra de Néfi. */
function terreno(x, z) {
  const d = Math.hypot(x, z - 12), longe = suave((d - 44) / 70);
  let h = PATIO + (fbm(x / 64, z / 64, 5) - 0.4) * 24 * longe;
  const k = suave((d - 190) / 140); if (k <= 0) return h;
  return h + k * (26 + fbm(x / 95, z / 95, 9) * 78 + (1 - Math.abs(fbm(x / 36, z / 36, 17) * 2 - 1)) * 26);
}
/** A altura do chão em (x, z): o piso do salão e do patamar (0), o estrado do trono (0,43) e o degrau dele (0,2), os
 *  dois degraus da frente, o pátio (-0,45) e o terreno de fora. É onde os personagens pisam. */
export function altura(x, z) {
  if (Math.abs(x) <= 7.4 && z >= -9.4 && z <= 11.6) {
    if (Math.abs(x) <= 2.3 && z >= -8 && z <= -5.2) return 0.43;
    if (Math.abs(x) <= 2.75 && z >= -8 && z <= -4.75) return 0.2;
    return 0;
  }
  if (Math.abs(x) <= 3.4 && z > 11.6 && z <= 12.5) return z <= 12.05 ? -0.15 : -0.3;
  return terreno(x, z);
}
const noPatio = (x, z) => Math.abs(x) < MURO + 0.3 && z > 8.6 && z < PORTAO + 0.3;
const caminho = (x, z) => z > PORTAO - 1 ? (1 - suave((Math.abs(x - Math.sin((z - PORTAO) / 13) * 2.2) - 1.7) / 1.5)) * (1 - suave((z - 120) / 40)) : 0;
/** O que cobre o chão: terra batida no pátio, em volta do palácio e no caminho do portão; capim no resto. */
function solo(x, z, h) {
  const emVolta = 1 - suave((Math.max(Math.abs(x) - 7.4, Math.abs(z - 1.1) - 10.5) - 0.4) / 2.6), vila = suave((fbm(x / 7, z / 7, 44) - 0.5) / 0.2) * (1 - suave((Math.hypot(x, z - 20) - 70) / 20)) * 0.6;
  let terra = Math.max(noPatio(x, z) ? 1 : 0, caminho(x, z), emVolta * 0.95, vila);
  const n = fbm(x / 9, z / 9, 21), seco = suave((fbm(x / 23, z / 23, 31) - 0.5) / 0.2);
  let tom = [lerp(0.82, 1.12, n), lerp(0.9, 1.1, n), lerp(0.74, 0.96, n)];
  tom = [lerp(tom[0], 1.3, seco * 0.55), lerp(tom[1], 1.13, seco * 0.55), lerp(tom[2], 0.78, seco * 0.55)];
  const tomTerra = [1.1, 1.0, 0.9].map(v => v * lerp(0.9, 1.1, n));
  if (h > 14) { const k = suave((h - 14) / 24); tom = [lerp(tom[0], 0.66, k), lerp(tom[1], 0.8, k), lerp(tom[2], 0.7, k)]; }
  const pedra = h > 46 ? suave((h - 46) / 26) : 0;
  if (pedra > 0) { terra = Math.max(terra, pedra); tomTerra[0] = lerp(tomTerra[0], 0.62, pedra); tomTerra[1] = lerp(tomTerra[1], 0.66, pedra); tomTerra[2] = lerp(tomTerra[2], 0.78, pedra); }
  const k = clamp(terra); return { terra: k, tom: [lerp(tom[0], tomTerra[0], k), lerp(tom[1], tomTerra[1], k), lerp(tom[2], tomTerra[2], k)] };
}

export default function palacio(m) {
  const cena = m.scene, sombras = [], sombra = (x, z, r, sz = 1, y = altura(x, z)) => sombras.push({ x, y, z, r, sz });
  m.altura = altura; m.solDe(125, 30); m.sombraEm(0, 9, 32); m.nevoa(0.0016);
  // —— a luz de cada hora: dentro do salão a exposição sobe (o olho se acostuma) e o céu só entra pelos vãos ——
  m.ambientes = {
    dia: { ...AMB.dia, forca: 3.3, fogo: 0.35, raios: 1 },
    tarde: { ...AMB.tarde, forca: 2.9, fogo: 0.5, raios: 0.9 },
    noite: { ...AMB.estrelada, amb: 3.4, forca: 1.7, exp: 1.6, fogo: 1, raios: 0, luz: '#b8bcdc' },
    salao: { ...AMB.dia, forca: 3.6, exp: 1.55, fogo: 0.45, raios: 1, luz: '#ffe8cc' },
    tochas: { ...AMB.estrelada, amb: 1.6, forca: 1.2, exp: 1.45, fogo: 1, raios: 0, luz: '#f2c49c' },
  };
  // a luz principal do salão (a que faz sombra): de dia, o clarão das janelas do nascente; de noite, a tocha desse lado
  const principal = m.holofote([4.4, 4.2, 4.2], [-0.7, 0, -1.8], { cor: '#ffe8c8', forca: 60, angulo: 0.9, penumbra: 0.85, alcance: 30 });
  const DIA = { de: new THREE.Vector3(4.4, 4.2, 4.2), cor: new THREE.Color('#ffe9cc'), forca: 62 }, FOGO = { de: new THREE.Vector3(5.3, 3.3, 2.3), cor: new THREE.Color('#ffbc7c'), forca: 30 };
  // o preenchimento (uma luz só, que muda com a hora): de dia, o rebatido quente do chão; de noite, o frio do luar contra o quente do fogo
  const enche = m.luz(0, 2.4, -1, { forca: 0, alcance: 20, fogo: false }), fachosDaLua = [];
  const REBATE = { de: new THREE.Vector3(0, 2.4, -1), cor: new THREE.Color('#ffd9a8'), forca: 7 }, LUAR = { de: new THREE.Vector3(1.5, 3.4, 3.5), cor: new THREE.Color('#93aef0'), forca: 9 };
  m.aCadaQuadro.unshift(t => { const d = clamp(m.raios);
    principal.position.lerpVectors(FOGO.de, DIA.de, d); principal.color.lerpColors(FOGO.cor, DIA.cor, d);
    principal.userData.forca = lerp(FOGO.forca * clamp(m.fogo) * (1 + 0.05 * tremeluz(t, 2.2)), DIA.forca, d);
    enche.position.lerpVectors(LUAR.de, REBATE.de, d); enche.color.lerpColors(LUAR.cor, REBATE.cor, d); enche.userData.forca = lerp(LUAR.forca, REBATE.forca, d) * (0.35 + 0.65 * Math.abs(d * 2 - 1));
    for (const f of fachosDaLua) f.forca = 0.1 * (1 - d); });

  // —— o terreno: o pátio e os arredores, as colinas e as serras ——
  chao(cena, { tam: 1000, n: 300, centro: [0, 12], altura: terreno, solo });

  // —— o palácio: a base de pedra, o piso de laje, as paredes, o telhado ——
  const predio = new THREE.Group(); cena.add(predio);
  add(predio, new THREE.Mesh(caixa(14.8, 1.2, 21.0, 1.6), mat('pedra', { cor: '#d9d0c0' })), 0, -0.62, 1.1);
  add(predio, new THREE.Mesh(caixa(14.84, 0.05, 21.04, 3.2), matKit('laje', { cor: '#f0e6d4' })), 0, -0.024, 1.1, false, true);
  degraus(predio, 0, 0, 11.6, { larg: 6.8, n: 2, espelho: 0.15, piso: 0.45 });
  const friso = { y: 2.32, alt: 0.2, cor: '#a8452c' }, janelas = [-4.5, 0, 4.5].map(x => ({ x, y: 2.8, w: 0.9, h: 1.4 })), ADOBE = '#f6e6cc';
  parede(predio, 0, 0, -8.3, { larg: 13.2, alt: 4.6, friso, cor: ADOBE });
  parede(predio, 0, 0, 8.3, { larg: 13.2, alt: 4.6, vaos: [{ x: 0, w: 3.0, h: 3.3 }], friso, cor: ADOBE });
  for (const sx of [-1, 1]) parede(predio, sx * 6.3, 0, 0, { larg: 16.0, alt: 4.6, vaos: janelas, friso, giro: Math.PI / 2, cor: ADOBE });
  const adobe = matKit('reboco', { cor: ADOBE }), pau = mat('madeira', { cor: '#8f6c48' }), pauEmPe = emPe(mat('madeira', { cor: '#8f6c48' })), ESCURA = '#8f6c48';
  for (const sz of [-1, 1]) { add(predio, new THREE.Mesh(empenaGeo(13.2, 2.5, 0.6, { uv: 2.6 }), adobe), 0, 4.6, sz * 8.3);
    add(predio, new THREE.Mesh(caixa(13.5, 0.24, 0.74, 1.2), pau), 0, 4.6, sz * 8.3); }
  telhadoDePalha(predio, 0, 4.6, 0, { larg: 13.2, comp: 18.8, alt: 2.5, beiral: 0.8 });
  // os pilares, as vigas ao comprido, os tirantes que atravessam o salão e os pendurais até a cumeeira
  const PILARES = [-5.2, -1.7, 1.8, 5.3];
  for (const sx of [-1, 1]) { for (const z of PILARES) { colunaDeMadeira(predio, sx * 3.3, 0, z, { alt: 4.0, raio: 0.18, capitel: 'z' }); sombra(sx * 3.3, z, 0.62); }
    viga(predio, [sx * 3.3, 4.15, -8], [sx * 3.3, 4.15, 8], { larg: 0.26 }); }
  for (const z of PILARES) { viga(predio, [-6.35, 4.45, z], [6.35, 4.45, z]); viga(predio, [0, 4.6, z], [0, 6.96, z], { larg: 0.2, alt: 0.2, cor: ESCURA });
    for (const sx of [-1, 1]) viga(predio, [sx * 2.13, 4.77, z], [sx * 0.17, 6.33, z], { larg: 0.14, alt: 0.14, cor: ESCURA }); }
  // a porta: os batentes, as duas folhas de tábua abertas para fora; e as varas de madeira das janelas
  for (const sx of [-1, 1]) { add(predio, new THREE.Mesh(caixa(0.16, 3.3, 0.7, 1.2), pauEmPe), sx * 1.5, 1.65, 8.3);
    const folha = new THREE.Group(); folha.position.set(sx * 1.52, 0, 8.64); folha.rotation.y = sx * 1.92; predio.add(folha);
    for (let k = 0; k < 4; k++) add(folha, new THREE.Mesh(caixa(0.36, 3.1, 0.06, 1.2), k % 2 ? pauEmPe : emPe(mat('madeira', { cor: '#a07a52' }))), -sx * (0.19 + k * 0.37), 1.6, 0);
    for (const y of [0.6, 2.6]) add(folha, new THREE.Mesh(caixa(1.46, 0.14, 0.05, 1.2), pau), -sx * 0.745, y, 0.05);
    for (const z of [-4.5, 0, 4.5]) for (const dz of [-0.16, 0.16]) add(predio, new THREE.Mesh(cil(0.028, 0.028, 1.4, 6, 0.6), pau), sx * 6.3, 3.5, z + dz); }

  // —— o fundo do salão: o estrado, o trono, o pano liso atrás dele, os braseiros ——
  estrado(predio, 0, 0, -6.6, { larg: 4.6, prof: 2.8, alt: 0.4, degrau: 0.45 });
  trono(predio, 0, 0.43, -6.9); sombra(0, -6.85, 0.9, 0.8, 0.43);
  pano(predio, 0, 4.05, -7.84, { larg: 3.0, alt: 3.1, cor: '#6b5642', dobras: 6 });   // tecido cru, em tom de terra: fundo calmo para o rosto do rei, sem ler como estandarte
  for (const sx of [-1, 1]) pano(predio, sx * 4.5, 3.9, -7.84, { larg: 1.5, alt: 2.9, cor: '#b89a5c', dobras: 3, sem: 2 + sx });
  esteira(predio, 0, 0.43, -5.75, { larg: 1.7, comp: 0.95 });
  for (const sx of [-1, 1]) { m.braseiro(sx * 3.0, 0, -4.2, { pai: predio, forca: 13, alcance: 14 }); sombra(sx * 3.0, -4.2, 0.7); }
  // —— as tochas: duas na parede do fundo e duas por dentro, ao lado da porta (só a chama e o clarão na parede: quem ilumina
  // o fundo são os braseiros), duas em cada parede do lado (entre as janelas) e duas na fachada ——
  for (const sx of [-1, 1]) { m.tocha(sx * 2.6, 2.7, -8, { pai: predio, giro: 0, luz: false }); m.tocha(sx * 2.4, 2.55, 8, { pai: predio, giro: Math.PI, luz: false });
    for (const z of [-2.25, 2.25]) m.tocha(sx * 6, 2.75, z, { pai: predio, giro: -sx * Math.PI / 2, forca: 6.5 });
    m.tocha(sx * 3.4, 2.5, 8.6, { pai: predio, giro: 0, forca: 7, alcance: 16 }); }
  // —— a luz do dia que entra: os fachos das janelas do nascente e o da porta, e o rebatido do chão perto da porta ——
  const S = m.dirSol, chega = (x, y, z) => [x - S.x * y / S.y, 0.02, z - S.z * y / S.y];
  for (const z of [-4.5, 0, 4.5]) { m.facho3d([6.0, 3.5, z], chega(6.0, 3.5, z), { larg: 1.9, larg0: 1.15, forca: 0.2, cor: '#ffe9c0' });
    fachosDaLua.push(m.facho3d([6.0, 3.5, z], chega(6.0, 3.5, z), { larg: 1.7, larg0: 1.1, forca: 0, cor: '#a8c0ff', raio: false })); }
  m.luz(0, 2.2, 6.6, { cor: '#dfe8ff', forca: 22, alcance: 16, raio: true });

  // —— a vida do salão: esteiras, bancos junto às paredes, a mesa baixa, potes e cestos ——
  esteira(predio, 0, 0, -1.3, { larg: 2.4, comp: 3.6 }); esteira(predio, 0, 0, 3.6, { larg: 2.4, comp: 3.0, cor: '#dccfb0' });
  esteira(predio, -4.7, 0, -3.2, { larg: 1.7, comp: 2.6, cor: '#d8c8a4' }); esteira(predio, 4.7, 0, 3.4, { larg: 1.7, comp: 2.4, cor: '#e2d6b8' });
  for (const [x, z, giro, larg] of [[-5.5, 2.0, Math.PI / 2, 2.0], [-5.5, 5.6, Math.PI / 2, 1.6], [5.5, -2.6, Math.PI / 2, 2.0], [5.5, -5.6, Math.PI / 2, 1.6]]) { banco(predio, x, 0, z, { larg, giro }); sombra(x, z, 0.5, larg * 1.2); }
  mesaBaixa(predio, -4.7, 0, -3.2); sombra(-4.7, -3.2, 0.85);
  const potes = { bojudo: [], jarro: [], tigela: [] }, barro = ['#b5673c', '#a2552f', '#c47a4a', '#9a5a38'];
  const poe = (tipo, x, z, s = 1, y = altura(x, z)) => { potes[tipo].push({ x, y, z, s, giro: rnd(x * 7 + z) * 6, cor: barro[potes[tipo].length % 4] }); if (tipo !== 'tigela') sombra(x, z, 0.4 * s, 1, y); };
  poe('bojudo', -5.35, -7.2, 1.25); poe('jarro', -4.7, -7.4, 1.1); poe('bojudo', -5.4, -6.3, 0.9); poe('jarro', 5.3, -7.3, 1.2); poe('bojudo', 4.6, -7.4, 1.0); poe('bojudo', 5.4, -6.4, 0.8);
  poe('jarro', -5.4, 7.3, 1.15); poe('bojudo', -4.7, 7.4, 1.0); poe('bojudo', 5.3, 7.2, 1.2); poe('jarro', 5.4, 6.3, 0.95); poe('bojudo', 5.45, 0.9, 0.85); poe('jarro', -5.45, -0.6, 1.0);
  poe('tigela', -4.9, -3.3, 1, 0.42); poe('tigela', -4.45, -2.95, 0.8, 0.42);
  cesto(predio, 4.6, 0, 6.9, { cheio: 'milho', s: 1.1 }); cesto(predio, -4.6, 0, 6.5, { cheio: 'frutas' }); cesto(predio, 4.9, 0, -0.2, { s: 0.9 }); cesto(predio, -5.3, 0, 3.9, { cheio: 'milho', s: 0.85 });
  for (const [x, z, r] of [[4.6, 6.9, 0.45], [-4.6, 6.5, 0.4], [4.9, -0.2, 0.36], [-5.3, 3.9, 0.34]]) sombra(x, z, r);

  // —— o pátio: o muro baixo de adobe com a capa clara, o portão de paus, bancos, potes grandes e a árvore de sombra ——
  const muro = (x, z, larg, giro = 0) => { parede(cena, x, PATIO, z, { larg, alt: 1.15, esp: 0.46, rodape: 0, madeira: false, giro, cor: '#f0dcbc' });
    add(cena, new THREE.Mesh(caixa(larg + 0.1, 0.12, 0.6, 2.2), mat('adobe', { cor: '#fff0d8' })), x, PATIO + 1.2, z).rotation.y = giro; };
  for (const sx of [-1, 1]) { muro(sx * MURO, (9 + PORTAO) / 2, PORTAO - 9, Math.PI / 2); muro(sx * (MURO + 7.4) / 2, 9, MURO - 7.4 - 0.4); muro(sx * (MURO + 1.9) / 2, PORTAO, MURO - 1.9 + 0.46);
    add(cena, new THREE.Mesh(cil(0.13, 0.16, 3.3, 9, 1.1), pauEmPe), sx * 1.75, PATIO + 1.6, PORTAO); }
  add(cena, new THREE.Mesh(cil(0.11, 0.12, 4.5, 8, 1.2).rotateZ(Math.PI / 2), pau), 0, PATIO + 3.05, PORTAO);
  for (const [x, z, giro, larg] of [[-11.1, 15, Math.PI / 2, 2.2], [11.1, 21, Math.PI / 2, 2.2], [-8.4, 9.8, 0, 1.8]]) { banco(cena, x, PATIO, z, { larg, giro }); sombra(x, z, 0.5, larg * 1.2); }
  poe('bojudo', -10.9, 11.2, 1.5); poe('jarro', -10.1, 10.9, 1.3); poe('bojudo', 10.8, 12.0, 1.4); poe('bojudo', 10.9, 26.5, 1.2); poe('jarro', -10.9, 27.6, 1.25); poe('bojudo', 8.3, 9.9, 1.1);
  for (const [tipo, lista] of Object.entries(potes)) instancias(predio, poteGeo(tipo), matBarro(), lista);      // no grupo do prédio: os de dentro ficam abrigados do céu, os do pátio não

  // —— a vila de Néfi em volta: casas de adobe, árvores, palmeiras, capim e pedras ——
  const livre = (x, z, folga = 0) => !(Math.abs(x) < MURO + 2 + folga && z > -12 - folga && z < PORTAO + 2 + folga) && caminho(x, z) < 0.3;
  const cores = ['#fff0d6', '#f0d8b4', '#ffe9c4', '#e6c8a0'];
  for (let k = 0; k < 34; k++) { const a = rnd(k * 2.9 + 1) * Math.PI * 2, r = 24 + rnd(k * 4.7 + 2) * 58, x = Math.sin(a) * r, z = 14 + Math.cos(a) * r * 0.9; if (!livre(x, z, 4)) continue;
    const w = 4.2 + rnd(k * 3) * 3, d = 3.6 + rnd(k * 9) * 2.6, h = 2.7 + rnd(k * 11) * 1.5; casaDeAdobe(cena, x, terreno(x, z) - 0.3, z, { w, d, h, giro: Math.atan2(-x, 14 - z) + (rnd(k * 13) - 0.5) * 0.7, cor: cores[k % 4], beira: cores[(k + 1) % 4] }); sombra(x, z, Math.max(w, d) * 0.85); }
  const arvores = [[], []], lugares = [[-9.2, 20.5, 1.25], [16.5, 14, 1.3], [-17, 24, 1.15], [18, 31, 1.2], [-15.5, 4, 1.35], [15, -6, 1.2], [-6, 39, 1.1], [9, 44, 1.3], [-21, -8, 1.4], [22, -14, 1.3], [0, -19, 1.5], [-10, -17, 1.2], [11, -20, 1.25]];
  for (let k = 0; k < 90; k++) { const a = rnd(k * 17 + 3) * Math.PI * 2, r = 30 + rnd(k * 19 + 5) * 130, x = Math.sin(a) * r, z = 12 + Math.cos(a) * r; if (!livre(x, z, 6) || terreno(x, z) > 40) continue; lugares.push([x, z, 1.1 + rnd(k * 23) * 0.9]); }
  lugares.forEach(([x, z, s], k) => { arvores[k % 2].push({ x, y: altura(x, z) - 0.1, z, s, giro: rnd(k * 29) * 6.28, cor: ['#ffffff', '#f4ffd8', '#e4f0c8'][k % 3] }); sombra(x, z, 3.2 * s); });
  const matCopa = comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.07, base: 2.2, topo: 5.5 }), matTronco = mat('casca', { vertexColors: true });
  ARVORES.forEach(({ bolas, h }, k) => { instancias(cena, tronco(bolas, h), matTronco, arvores[k].map(a => ({ ...a, cor: null }))); instancias(cena, copa(11 + k * 36, 600, bolas), matCopa, arvores[k]); });
  const pg = palmeiraGeo(3), palmas = [[-14.5, 12], [14.8, 24], [-13.6, 30.5], [20, 4], [-24, 16], [6.5, 36], [-19, 40], [26, 22], [-3.5, -15], [17, -11]].map(([x, z], k) => ({ x, y: altura(x, z) - 0.1, z, s: 0.85 + rnd(k * 5) * 0.45, giro: rnd(k * 7) * 6.28 }));
  instancias(cena, pg.tronco, matTronco, palmas); instancias(cena, pg.palmas, comVento(luzDosDoisLados(recorte('palma', { vertexColors: true })), { forca: 0.13, base: 5, topo: 7.5 }), palmas); for (const p of palmas) sombra(p.x, p.z, 1.6);
  const tufos = [[], [], []], brancas = [], amarelas = [];
  for (let x = -46; x < 46; x += 0.55) for (let z = -30; z < 62; z += 0.55) { const s0 = x * 12.9898 + z * 78.233, px = x + (rnd(s0) - 0.5) * 0.55, pz = z + (rnd(s0 + 1) - 0.5) * 0.55;
    if (noPatio(px, pz) || Math.abs(px) < 8 && pz > -10.2 && pz < 12) continue; const h = terreno(px, pz), s = solo(px, pz, h), perto = 1 - suave((Math.hypot(px, pz - 14) - 30) / 22);
    if (rnd(s0 + 2) > (s.terra < 0.5 ? 0.5 + 0.5 * fbm(px / 5, pz / 5, 61) : 0.04) * (0.25 + 0.75 * perto)) continue;
    const alto = suave((fbm(px / 8, pz / 8, 63) - 0.4) / 0.3), tipo = rnd(s0 + 3) < 0.25 + alto * 0.5 ? 1 : rnd(s0 + 3) > 0.9 ? 2 : 0, tom = rnd(s0 + 4);
    tufos[tipo].push({ x: px, y: h - 0.02, z: pz, s: 0.75 + rnd(s0 + 5) * 0.7 + alto * 0.3, giro: rnd(s0 + 6) * 6.28, cor: tom < 0.6 ? '#ffffff' : tom < 0.85 ? '#f6f0b8' : '#d8e8c0' });
    if (rnd(s0 + 7) < 0.1 && fbm(px / 7, pz / 7, 67) > 0.47) (rnd(s0 + 8) < 0.6 ? brancas : amarelas).push({ x: px + 0.1, y: h, z: pz + 0.1, s: 0.9 + rnd(s0 + 9) * 0.6, giro: rnd(s0 + 10) * 6.28 }); }
  const matCapim = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.82 }), 0.5), { forca: 0.07, base: 0.02, topo: 0.7 });
  [tufo(1, 7, 0.34, 0.14), tufo(2, 6, 0.62, 0.2), tufo(3, 9, 0.2, 0.2)].forEach((g, k) => instancias(cena, g, matCapim, tufos[k], false, true));
  const matFlor = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.7 }), 0.6), { forca: 0.035, base: 0.02, topo: 0.45 });
  instancias(cena, flores(1, '#f6f2e8'), matFlor, brancas, false, true); instancias(cena, flores(2, '#f0c020'), matFlor, amarelas, false, true);
  const pedras = [[-13.6, 18, 0.5], [13.5, 28.5, 0.7], [-13.8, 26, 0.4], [14.2, 11, 0.6], [5.5, 31.6, 0.45], [-4.6, 32, 0.6], [9.5, -11.5, 0.8], [-9, -12, 0.6]].map(([x, z, r]) => ({ x, y: altura(x, z) + r * 0.2, z, s: r, sx: 1.3, sy: 0.7, giro: rnd(x * z) * 6 }));
  instancias(cena, pedraGeo(4), liso('#8d897f', { roughness: 0.92, flatShading: true }), pedras); for (const p of pedras) sombra(p.x, p.z, p.s * 1.7);

  // dentro do salão a luz do céu só entra pelos vãos (tudo o que é do prédio fica abrigado, por dentro); e as sombras de contato
  abrigar(predio, { caixa: [-6.32, 6.32, -8.32, 8.32], teto: 7.4, k: 0.2, borda: 0.3 });
  manchas(cena, sombras, 0.46);
  m.contagem = { capim: tufos.reduce((n, l) => n + l.length, 0), flores: brancas.length + amarelas.length, arvores: lugares.length, potes: Object.values(potes).reduce((n, l) => n + l.length, 0), luzes: m.luzes.length };
  return {
    trono: [0, 0.43, -6.9], estrado: [0, 0.43, -5.7], meio: [0, 0, 0], naveEsquerda: [-4.7, 0, 0], naveDireita: [4.7, 0, 0], porta: [0, 0, 7.6],
    patamar: [0, 0, 10.2], patio: [0, PATIO, 18], portao: [0, PATIO, PORTAO], fogoEsquerdo: [-3.0, 0.8, -4.2], fogoDireito: [3.0, 0.8, -4.2],
  };
}
