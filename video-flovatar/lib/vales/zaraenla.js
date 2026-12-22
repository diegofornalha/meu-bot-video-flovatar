// Zaraenla (Mosias 2): templo em degraus, torre de Benjamim, tendas viradas para o templo, rio Sidom, vila, milharal.
// O vale do discurso do rei Benjamim, em estilo realista: o templo de blocos de pedra, a torre de madeira ao lado, as
// tendas de pano do povo em volta com a porta virada para o templo, o rio Sidom, a vila de adobe, o milharal, palmeiras,
// árvores, capim e flores ao vento, e montanhas com neve ao longe.
// Tudo por código, sem modelo nem imagem de fora. A praça (onde a câmera de sempre olha) fica em (0, 0, 0); o templo, em
// (0, 0, -64); a torre, em (7, 0, -30). Lugares devolvidos: praca, templo, torre (com o topo da plataforma).
import { THREE, add, mat, liso, recorte, caixa, cil, esfera, cone, juntar, pintar, instancias, comVento, luzDosDoisLados, matChao, superficies, rnd, ruido, fbm, clamp, suave, lerp } from '../fundo3d.js';

export const TEMPLO = [0, -64], TORRE = [7, -30];
const MILHO = [44, -2], noMilho = (x, z) => x > MILHO[0] - 3 && x < MILHO[0] + 37 && z < MILHO[1] + 3 && z > MILHO[1] - 47;
const rio = z => -26 + 7 * Math.sin(z / 32) + 3 * Math.sin(z / 11);     // o x do meio do rio em cada z

/** A altura do chão em (x, z): plano na praça e no caminho do templo, o leito do rio, colinas e, longe, as montanhas. */
export function altura(x, z) {
  const d = Math.hypot(x, (z + 36) * 0.8), longe = suave((d - 46) / 70);
  let h = (fbm(x / 70, z / 70, 3) - 0.42) * 26 * longe;
  const r = Math.abs(x - rio(z)); h = lerp(-1.4, h, suave((r - 3) / 6));     // o leito (antes da cordilheira: o rio não a corta)
  const k = suave((Math.hypot(x, z + 80) - 200) / 140); if (k <= 0) return h;
  return h + k * (34 + fbm(x / 90, z / 90, 9) * 84 + (1 - Math.abs(fbm(x / 34, z / 34, 17) * 2 - 1)) * 30);    // a cordilheira, com espinhaços
}
/** Onde os morros têm mata fechada (0 a 1): manchas grandes, longe do acampamento. */
const bosque = (x, z) => suave((Math.hypot(x, z + 50) - 80) / 30) * suave((fbm(x / 55, z / 55, 71) - 0.47) / 0.12);
/** O que cobre o chão em (x, z): terra (0 = capim, 1 = terra batida, areia ou pedra) e o tom [r, g, b] que multiplica a textura. */
function solo(x, z, h) {
  const praca = 1 - suave((Math.hypot(x, z - 2) - 6) / 5), caminho = (1 - suave((Math.abs(x + Math.sin(z / 9) * 1.5) - 1.7) / 1.4)) * (z < 4 && z > TEMPLO[1] + 10 ? 1 : 0), patio = 1 - suave((Math.hypot(x - TEMPLO[0], (z - TEMPLO[1]) * 1.2) - 17) / 4);
  const rT = Math.hypot(x - TEMPLO[0], z - TEMPLO[1]), acampamento = suave((rT - 18) / 6) * (1 - suave((rT - 68) / 10)) * suave((fbm(x / 6, z / 6, 44) - 0.42) / 0.2) * 0.75;   // o chão pisado entre as tendas
  let terra = Math.max(praca * 0.95, caminho, patio, acampamento);
  const n = fbm(x / 9, z / 9, 21), seco = suave((fbm(x / 23, z / 23, 31) - 0.52) / 0.2), mata = bosque(x, z);
  let tom = [lerp(0.8, 1.12, n), lerp(0.88, 1.1, n), lerp(0.74, 0.96, n)];
  tom = [lerp(tom[0], 1.32, seco * 0.6), lerp(tom[1], 1.14, seco * 0.6), lerp(tom[2], 0.78, seco * 0.6)];
  if (mata > 0) tom = [lerp(tom[0], 0.5, mata * 0.7), lerp(tom[1], 0.66, mata * 0.7), lerp(tom[2], 0.5, mata * 0.7)];      // o chão escuro embaixo da mata
  const tomTerra = [1.06, 1.0, 0.94].map(v => v * lerp(0.9, 1.1, n));
  const beira = 1 - suave((Math.abs(x - rio(z)) - 4) / 4);
  if (beira > 0) { terra = Math.max(terra, beira); const molhado = h < -0.35 ? 0.5 : 1; tomTerra[0] = lerp(tomTerra[0], 1.25 * molhado, beira); tomTerra[1] = lerp(tomTerra[1], 1.17 * molhado, beira); tomTerra[2] = lerp(tomTerra[2], 1.0 * molhado, beira); }
  if (h > 12) { const k = suave((h - 12) / 22); tom = [lerp(tom[0], 0.7, k), lerp(tom[1], 0.82, k), lerp(tom[2], 0.72, k)]; }
  let pedra = h > 38 ? suave((h - 38) / 24) : 0, neve = h > 88 ? suave((h - 88 - fbm(x / 14, z / 14, 51) * 26) / 12) : 0;
  if (pedra > 0) { terra = Math.max(terra, pedra); tomTerra[0] = lerp(tomTerra[0], 0.6, pedra); tomTerra[1] = lerp(tomTerra[1], 0.68, pedra); tomTerra[2] = lerp(tomTerra[2], 0.86, pedra); }
  if (neve > 0) { tomTerra[0] = lerp(tomTerra[0], 2.0, neve); tomTerra[1] = lerp(tomTerra[1], 2.3, neve); tomTerra[2] = lerp(tomTerra[2], 3.0, neve); }
  const k = clamp(terra); return { terra: k, tom: [lerp(tom[0], tomTerra[0], k), lerp(tom[1], tomTerra[1], k), lerp(tom[2], tomTerra[2], k)] };
}

// —— formas ——
/** Uma fita curva (folha de capim, de milho, de palmeira): pts = os pontos do meio; meias = a meia-largura em cada um;
 *  lado = [x, z], para onde a largura abre; dobra = quanto o meio sobe (folha em V); cor0 → cor1 do pé à ponta. */
function fita(pts, meias, lado, { cor0 = '#ffffff', cor1 = cor0, cima = 0.6, dobra = 0 } = {}) {
  const cols = dobra ? 3 : 2, n = pts.length, pos = [], nor = [], uv = [], cor = [], idx = [], a = new THREE.Color(cor0), b = new THREE.Color(cor1), c = new THREE.Color();
  const S = new THREE.Vector3(lado[0], 0, lado[1]).normalize(), T = new THREE.Vector3(), N = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const p = pts[k], q = k / (n - 1), p0 = pts[Math.max(0, k - 1)], p1 = pts[Math.min(n - 1, k + 1)];
    T.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize(); N.crossVectors(S, T); if (N.y < 0) N.negate(); N.multiplyScalar(1 - cima).y += cima; N.normalize();
    c.copy(a).lerp(b, q);
    for (let j = 0; j < cols; j++) {
      const u = j / (cols - 1), o = (u - 0.5) * 2 * meias[k], sobe = dobra && j === 1 ? dobra * meias[k] : 0;
      pos.push(p[0] + S.x * o, p[1] + sobe, p[2] + S.z * o); nor.push(N.x, N.y, N.z); uv.push(u, q); cor.push(c.r, c.g, c.b);
    }
    if (k < n - 1) for (let j = 0; j < cols - 1; j++) { const i = k * cols + j; idx.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); return g;
}
/** Um tufo de capim: folhas finas que saem do mesmo pé e se abrem. */
function tufo(sem, folhas, alt, abre) {
  const gs = [];
  for (let k = 0; k < folhas; k++) {
    const a = k / folhas * Math.PI * 2 + rnd(sem + k) * 1.3, h = alt * (0.6 + rnd(sem + k * 3) * 0.6), cai = abre * (0.5 + rnd(sem + k * 5)), ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05, w = 0.016 + rnd(sem + k * 7) * 0.012;
    const pts = [0, 0.35, 0.7, 1].map(q => [ox + Math.cos(a) * cai * q * q, h * q * (1 - 0.18 * q * cai / abre), oz + Math.sin(a) * cai * q * q]);
    gs.push(fita(pts, [w, w * 0.85, w * 0.55, 0.002], [-Math.sin(a), Math.cos(a)], { cor0: '#27400f', cor1: rnd(sem + k * 11) > 0.7 ? '#a8b04a' : '#7c9c36', cima: 0.75 }));
  }
  return juntar(gs);
}
/** Um pé de milho: o colmo, as folhas compridas que se dobram, a espiga e o pendão. */
function peDeMilho(sem) {
  const gs = [pintar(cil(0.016, 0.028, 2.2, 5).translate(0, 1.1, 0), '#6c8a3a')];
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4 + rnd(sem + k), y0 = 0.3 + k * 0.24, L = 0.6 + rnd(sem + k * 3) * 0.35, dx = Math.cos(a), dz = Math.sin(a);
    const pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map(q => [dx * L * q, y0 + L * (0.7 * q - 0.95 * q * q), dz * L * q]);
    gs.push(fita(pts, [0.03, 0.05, 0.052, 0.045, 0.03, 0.003], [-dz, dx], { cor0: '#3c6a1c', cor1: '#86ac3e', cima: 0.55, dobra: 0.5 }));
  }
  const esp = pintar(cil(0.035, 0.045, 0.24, 6), '#a9b85a'); esp.rotateZ(0.5).translate(0.07, 1.25, 0); gs.push(esp);
  gs.push(pintar(cone(0.05, 0.4, 5).translate(0, 2.38, 0), '#d6c074'));
  return juntar(gs);
}
/** Um punhado de flores: hastes finas com a flor aberta em cima (pétalas da cor pedida e o miolo amarelo). */
function flores(sem, petala, n = 5) {
  const gs = [];
  for (let k = 0; k < n; k++) {
    const a = rnd(sem + k) * 6.28, r = 0.03 + rnd(sem + k * 3) * 0.16, h = 0.22 + rnd(sem + k * 5) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, tomba = 0.5 + rnd(sem + k * 7) * 0.5;
    gs.push(fita([[x, 0, z], [x, h, z]], [0.006, 0.004], [1, 0], { cor0: '#2c4a14', cor1: '#5c7c2c', cima: 0.8 }));
    const flor = pintar(new THREE.CircleGeometry(0.05, 7), petala); flor.rotateX(-Math.PI / 2 + tomba * 0.6).rotateY(a).translate(x, h, z); gs.push(flor);
    const miolo = pintar(new THREE.CircleGeometry(0.018, 6), '#e8b820'); miolo.rotateX(-Math.PI / 2 + tomba * 0.6).rotateY(a).translate(x, h + 0.004, z); gs.push(miolo);
  }
  const g = juntar(gs), nor = g.attributes.normal; for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); return g;
}
/** A copa de uma árvore: centenas de cartões de folhagem em volta de alguns volumes, todos iluminados como um volume só. */
function copa(sem, cartoes, bolas, grande = 1) {
  const pos = [], nor = [], uv = [], cor = [], n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), d = new THREE.Vector3(), P = new THREE.Vector3(), cima = new THREE.Vector3(0, 1, 0);
  const meio = bolas.reduce((s, b) => s.add(new THREE.Vector3(b[0], b[1], b[2])), new THREE.Vector3()).multiplyScalar(1 / bolas.length), R = Math.max(...bolas.map(b => Math.hypot(b[0] - meio.x, b[1] - meio.y, b[2] - meio.z) + b[3]));
  for (let i = 0; i < cartoes; i++) {
    const b = bolas[i % bolas.length], s = sem + i * 7.3, th = rnd(s) * Math.PI * 2, cy = rnd(s + 1) * 2 - 0.85; if (cy > 1) continue; const sy = Math.sqrt(Math.max(0, 1 - cy * cy));
    d.set(Math.cos(th) * sy, cy, Math.sin(th) * sy).normalize(); P.set(b[0], b[1], b[2]).addScaledVector(d, b[3] * (0.62 + rnd(s + 2) * 0.42)); P.y = b[1] + (P.y - b[1]) * 0.8;
    n.copy(d).add(v.set(rnd(s + 3) - 0.5, rnd(s + 4) - 0.2, rnd(s + 5) - 0.5).multiplyScalar(0.9)).normalize();
    u.crossVectors(n, cima); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); v.crossVectors(n, u);
    const g = rnd(s + 6) * 6.28, c = Math.cos(g), sn = Math.sin(g), t = (0.42 + rnd(s + 7) * 0.32) * grande, ux = u.clone().multiplyScalar(c).addScaledVector(v, sn).multiplyScalar(t), vx = v.clone().multiplyScalar(c).addScaledVector(u, -sn).multiplyScalar(t);
    const N = P.clone().sub(meio).normalize().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.35, 0)).normalize(), fora = clamp(P.distanceTo(meio) / R), k = (0.5 + 0.6 * fora) * (0.85 + 0.25 * clamp((P.y - meio.y) / R + 0.5)), q = [0.92 + rnd(s + 8) * 0.2, 1, 0.82 + rnd(s + 9) * 0.25];
    const u0 = rnd(s + 10), v0 = rnd(s + 11);
    for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      pos.push(P.x + ux.x * a + vx.x * e, P.y + ux.y * a + vx.y * e, P.z + ux.z * a + vx.z * e); nor.push(N.x, N.y, N.z); uv.push(u0 + (a + 1) * 0.5, v0 + (e + 1) * 0.5); cor.push(k * q[0], k * q[1], k * q[2]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); return g;
}
/** O tronco com os galhos que entram na copa, e o miolo escuro que fecha a copa por dentro. */
function tronco(bolas, h) {
  const gs = [pintar(cil(0.17, 0.33, h, 9, 1.2).translate(0, h / 2, 0), '#ffffff')], Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (const b of bolas) {
    const de = new THREE.Vector3(0, h * 0.82, 0), ate = new THREE.Vector3(b[0], b[1], b[2]), dir = ate.clone().sub(de), L = dir.length();
    const galho = pintar(cil(0.05, 0.13, L, 6, 1.2), '#ffffff'); q.setFromUnitVectors(Y, dir.normalize()); galho.applyMatrix4(m.compose(de.clone().addScaledVector(dir, L / 2), q, new THREE.Vector3(1, 1, 1))); gs.push(galho);
    gs.push(pintar(esfera(b[3] * 0.62, 10, 8).translate(b[0], b[1], b[2]), '#27381a'));
  }
  return juntar(gs);
}
/** Uma palmeira: o tronco curvo em anéis e as palmas que se abrem e caem da coroa. Devolve { tronco, palmas }. */
function palmeiraGeo(sem, h = 6) {
  const pos = [], nor = [], uv = [], idx = [], aneis = 12, lados = 8, curva = 0.9;
  for (let k = 0; k <= aneis; k++) { const q = k / aneis, cx = curva * q * q, r = lerp(0.23, 0.14, q) * (1 + 0.05 * (k % 2));
    for (let j = 0; j <= lados; j++) { const a = j / lados * Math.PI * 2; pos.push(cx + Math.cos(a) * r, h * q, Math.sin(a) * r); nor.push(Math.cos(a), 0.15, Math.sin(a)); uv.push(j / lados * 2, q * h / 1.1); }
    if (k < aneis) for (let j = 0; j < lados; j++) { const i = k * (lados + 1) + j; idx.push(i, i + lados + 1, i + 1, i + 1, i + lados + 1, i + lados + 2); } }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); t.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); t.setIndex(idx);
  const cocos = [0, 1, 2, 3].map(k => pintar(esfera(0.13, 8, 6).translate(curva + Math.cos(k * 1.7) * 0.2, h - 0.28, Math.sin(k * 1.7) * 0.2), '#5a4a2c'));
  const palmas = [];
  for (let k = 0; k < 19; k++) {
    const a = k / 19 * Math.PI * 2 + rnd(sem + k) * 0.5, sobe = 0.25 + rnd(sem + k * 3) * 0.95, L = 2.9 + rnd(sem + k * 5) * 0.9, dx = Math.cos(a), dz = Math.sin(a);
    const pts = Array.from({ length: 9 }, (_, i) => { const q = i / 8; return [curva + dx * L * q * (1 - 0.12 * q), h + L * (sobe * q - (0.55 + sobe * 0.5) * q * q), dz * L * q * (1 - 0.12 * q)]; });
    palmas.push(fita(pts, pts.map(() => 0.36), [-dz, dx], { cor0: '#b8c8a0', cor1: '#ffffff', cima: 0.5, dobra: 0.55 }));
  }
  return { tronco: juntar([pintar(t, '#ffffff'), ...cocos]), palmas: juntar(palmas) };
}
/** Uma tenda de duas águas: o pano com a barriga do peso, os dois triângulos das pontas, a porta escura e as estacas. */
function tendaGeo() {
  const a = 1.6, h = 2.05, l = 1.75, gs = [];
  for (const lado of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 5, 6), p = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = t.getX(i), s = 1 - t.getY(i), z = (u - 0.5) * 2 * l;
      p.setXYZ(i, lado * a * s * (1 + 0.04 * Math.sin(Math.PI * u)), h * (1 - s) - 0.17 * Math.sin(Math.PI * s) * (0.6 + 0.4 * Math.sin(Math.PI * u)) - 0.06 * Math.sin(Math.PI * u) * (1 - s), z); t.setXY(i, u * 2 * l / 1.4, s * 2.6 / 1.4); }
    g.computeVertexNormals(); gs.push(pintar(g, '#ffffff'));
  }
  const tri = (z, pts, cor, nz) => { const g = new THREE.BufferGeometry(), v = pts.flatMap(([x, y]) => [x, y, z]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, nz, 0, 0, nz, 0, 0, nz], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x / 1.4, y / 1.4]), 2)); return pintar(g, cor); };
  gs.push(tri(-l, [[a, 0], [-a, 0], [0, h - 0.06]], '#e8e8e8', -1), tri(l, [[-a, 0], [a, 0], [0, h - 0.06]], '#f4f4f4', 1), tri(l + 0.012, [[-0.52, 0], [0.52, 0], [0, 1.5]], '#14100c', 1));
  for (const z of [-l - 0.02, l + 0.03]) gs.push(pintar(cil(0.035, 0.04, h + 0.3, 5).translate(0, (h + 0.3) / 2, z), '#4a3a28'));
  return juntar(gs);
}
/** Uma pedra facetada, com a forma amassada pelo ruído. */
function pedraGeo(sem, det = 2) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + 0.56 * ruido(x * 1.6 + y * 1.1 + 5, z * 1.6 - y * 0.9 + 5, sem); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
}
// a madeira com o veio em pé (postes): a mesma textura, virada
function emPe(m) { for (const k of ['map', 'normalMap']) { m[k] = m[k].clone(); m[k].center.set(0, 0); m[k].rotation = Math.PI / 2; m[k].needsUpdate = true; } return m; }

export default function zaraenla(m) {
  const cena = m.scene, S = superficies();
  m.sombraEm(4, -34, 82); m.altura = altura;

  // —— o chão: capim e terra batida misturados por textura; o tom de cada lugar vai por vértice. A malha é fina perto da praça ——
  const T = 900, N = 330, geo = new THREE.PlaneGeometry(2, 2, N, N); geo.rotateX(-Math.PI / 2);
  const esp = u => Math.sign(u) * (0.2 * Math.abs(u) + 0.8 * Math.abs(u) ** 3) * T / 2;
  const p = geo.attributes.position, cores = new Float32Array(p.count * 3), terras = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = esp(p.getX(i)), z = esp(p.getZ(i)) - 30, h = altura(x, z), s = solo(x, z, h); p.setXYZ(i, x, h, z);
    cores.set(s.tom, i * 3); terras[i] = s.terra;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3)); geo.setAttribute('terra', new THREE.BufferAttribute(terras, 1)); geo.computeVertexNormals();
  add(cena, new THREE.Mesh(geo, matChao()), 0, 0, 0, false, true);

  // —— a água do rio Sidom: um espelho baixo, com ondas pequenas que correm, refletindo o céu ——
  const onda = S.onda.clone(); onda.repeat.set(T / 7, T / 7); onda.needsUpdate = true;
  const agua = new THREE.MeshStandardMaterial({ color: '#1d6f78', roughness: 0.07, metalness: 0, normalMap: onda, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 1.5 });
  add(cena, new THREE.Mesh(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2), agua), 0, -0.72, -30, false, true);
  m.aCadaQuadro.push(t => onda.offset.set(t * 0.011, t * 0.019));

  // manchas de sombra macia no chão, embaixo do que é grande (dão peso às coisas)
  const manchas = [], mancha = (x, z, r, f = 1, sz = 1) => manchas.push({ x, y: altura(x, z) + 0.04, z, s: r, sz, cor: new THREE.Color(f, f, f) });

  // —— o templo: plataformas de blocos de pedra, escadaria na frente (virada para a praça) e a casa no alto ——
  const templo = new THREE.Group(); cena.add(templo); templo.position.set(TEMPLO[0], 0, TEMPLO[1]);
  const blocos = mat('pedra'), blocosClaros = mat('pedra', { cor: '#fff4dc' }), laje = mat('pedra', { cor: '#d9cdb4' });
  [[24, 2.4, 19], [18, 2.4, 14], [12.5, 2.4, 9.5], [8, 2.4, 6]].forEach(([w, h, d], k) => {
    add(templo, new THREE.Mesh(caixa(w, h, d, 2.4), k % 2 ? blocosClaros : blocos), 0, h / 2 + k * h, 0);
    add(templo, new THREE.Mesh(caixa(w + 0.5, 0.22, d + 0.5, 2.4), laje), 0, (k + 1) * h - 0.05, 0);      // a cornija de cada degrau
  });
  for (let k = 0; k < 16; k++) add(templo, new THREE.Mesh(caixa(4.2, (k + 1) * 0.6, 0.42, 2.4), laje), 0, (k + 1) * 0.3, 11.18 - (k + 0.5) * 0.42);   // a escadaria
  for (const sx of [-1, 1]) { const g = add(templo, new THREE.Mesh(caixa(0.55, 1.0, 11.9, 2.4), blocos), sx * 2.37, 4.95, 11.18 - 3.36); g.rotation.x = 0.96;
    add(templo, new THREE.Mesh(caixa(0.9, 1.5, 0.9, 2.4), blocosClaros), sx * 2.37, 0.75, 11.6); }
  const casa = mat('adobe', { cor: '#fff3d8' });
  add(templo, new THREE.Mesh(caixa(6, 3.6, 4.6, 2.2), casa), 0, 9.6 + 1.8, 0);
  add(templo, new THREE.Mesh(caixa(6.1, 0.45, 4.7), liso('#a23c28', { roughness: 0.8 })), 0, 9.6 + 3.15, 0);                    // a faixa pintada
  add(templo, new THREE.Mesh(caixa(7, 0.4, 5.6, 1.4), mat('madeira')), 0, 9.6 + 3.8, 0);
  add(templo, new THREE.Mesh(caixa(1.5, 2.3, 0.3), liso('#120c08')), 0, 9.6 + 1.15, 2.2);                                        // a porta (o vão escuro)
  for (const sx of [-1, 1]) { add(templo, new THREE.Mesh(cil(0.32, 0.36, 3.6, 12, 1.6), blocosClaros), sx * 2.4, 9.6 + 1.8, 2.6); add(templo, new THREE.Mesh(caixa(0.9, 0.3, 0.9), laje), sx * 2.4, 9.6 + 3.5, 2.6); }
  mancha(TEMPLO[0], TEMPLO[1], 17, 0.6, 0.85);

  // —— a torre de Benjamim: quatro postes, travas em X, plataforma de tábuas com parapeito e escada ——
  const torre = new THREE.Group(); cena.add(torre); const ty = altura(...TORRE), TOPO = 6.4; torre.position.set(TORRE[0], ty, TORRE[1]); torre.rotation.y = -0.35;
  const poste = emPe(mat('madeira', { cor: '#c9a580' })), tabua = mat('madeira', { cor: '#e8c9a0' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(torre, new THREE.Mesh(cil(0.13, 0.16, TOPO + 1.2, 8, 1.2), poste), sx * 1.2, (TOPO + 1.2) / 2, sz * 1.2);
  for (const y of [1.8, 4.1]) for (const [w, d, x, z] of [[2.7, 0.14, 0, 1.2], [2.7, 0.14, 0, -1.2], [0.14, 2.7, 1.2, 0], [0.14, 2.7, -1.2, 0]]) add(torre, new THREE.Mesh(caixa(w, 0.16, d, 1.2), tabua), x, y, z);
  for (const [sz, rz] of [[1, 0.62], [-1, -0.62]]) for (const lado of [-1, 1]) { const b = add(torre, new THREE.Mesh(caixa(0.1, 3.7, 0.1, 1.2), poste), 0, 3, 1.25 * sz); b.rotation.z = rz * lado; }
  for (let k = 0; k < 8; k++) add(torre, new THREE.Mesh(caixa(0.38, 0.09, 3.3, 1.2), tabua), -1.4 + k * 0.4, TOPO + 0.04 + (k % 2) * 0.012, 0);      // as tábuas da plataforma
  add(torre, new THREE.Mesh(caixa(3.1, 0.18, 3.1, 1.2), poste), 0, TOPO - 0.1, 0);
  for (const [w, d, x, z] of [[3.2, 0.1, 0, 1.55], [3.2, 0.1, 0, -1.55], [0.1, 3.2, 1.55, 0], [0.1, 3.2, -1.55, 0]]) for (const y of [0.55, 1.0]) add(torre, new THREE.Mesh(caixa(w, 0.1, d, 1.2), tabua), x, TOPO + y, z);
  for (const sx of [-1, 1]) add(torre, new THREE.Mesh(caixa(0.1, TOPO + 0.4, 0.1, 1.2), poste), sx * 0.45, (TOPO + 0.4) / 2, 1.95).rotation.x = -0.12;
  for (let k = 1; k < 12; k++) add(torre, new THREE.Mesh(cil(0.035, 0.035, 0.9, 6).rotateZ(Math.PI / 2), tabua), 0, k * 0.55, 1.95 - (k * 0.55 - (TOPO + 0.4) / 2) * 0.12);
  // panos coloridos pendurados no parapeito (o dia da assembleia)
  for (const [x, cor] of [[-0.8, '#b8402e'], [0.8, '#d8a436']]) add(torre, new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.15, 1, 1), mat('pano', { cor, side: THREE.DoubleSide })), x, TOPO + 0.42, 1.62);
  mancha(TORRE[0], TORRE[1], 3.2, 0.75);

  // —— as tendas do povo: em anéis em volta do templo, a porta virada para ele (Mosias 2:6); a praça fica livre ——
  const tendas = [], panos = ['#f1e7d0', '#dcc49a', '#c79a74', '#cdb994', '#ead9b4', '#b98a68', '#e0d4bc', '#d8b890'];
  for (let anel = 0; anel < 7; anel++) {
    const r = 22 + anel * 7.5, n = 18 + anel * 7;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + anel * 0.37, x = TEMPLO[0] + Math.sin(a) * r, z = TEMPLO[1] + Math.cos(a) * r * 0.9, i = anel * 100 + k;
      if (Math.hypot(x, z) < 13 || Math.abs(x) < 6 && z > TEMPLO[1] && z < 8 || x < rio(z) + 8 || Math.hypot(x - TORRE[0], z - TORRE[1]) < 6 || noMilho(x, z) || z > 12 || rnd(i) < 0.12) continue;
      const s = 0.85 + rnd(i * 7) * 0.35, giro = Math.atan2(TEMPLO[0] - x, TEMPLO[1] - z) + (rnd(i * 5) - 0.5) * 0.25;
      tendas.push({ x, y: altura(x, z) - 0.03, z, s, giro, cor: panos[Math.floor(rnd(i * 3) * panos.length)] }); mancha(x, z, 2.5 * s, 0.7);
    }
  }
  instancias(cena, tendaGeo(), mat('pano', { vertexColors: true, side: THREE.DoubleSide, roughness: 0.96 }), tendas);

  // —— a vila de adobe, na encosta do outro lado do rio: paredes de reboco, vigas de madeira saindo, porta e janela ——
  const adobes = ['#fff0d6', '#f0d8b4', '#ffe9c4', '#e6c8a0'].map(cor => mat('adobe', { cor })), viga = mat('madeira', { cor: '#a88660' }), vao = liso('#18100a');
  for (let k = 0; k < 26; k++) {
    const x = -48 - rnd(k) * 40, z = -10 - rnd(k * 5) * 60, w = 4 + rnd(k * 3) * 3, d = 3.5 + rnd(k * 9) * 3, h = 2.6 + rnd(k * 11) * 1.6, y = altura(x, z) - 0.3;
    const cs = add(cena, new THREE.Mesh(caixa(w, h, d, 2.2), adobes[k % 4]), x, y + h / 2, z); cs.rotation.y = rnd(k * 13) * 0.5 - 0.25 + 1.2;
    add(cs, new THREE.Mesh(caixa(w + 0.24, 0.3, d + 0.24, 2.2), adobes[(k + 1) % 4]), 0, h / 2 + 0.1, 0);
    for (let v = 0; v < 4; v++) add(cs, new THREE.Mesh(cil(0.09, 0.09, d + 0.9, 6, 1.2).rotateX(Math.PI / 2), viga), -w / 2 + (v + 0.5) * w / 4, h / 2 - 0.3, 0);
    add(cs, new THREE.Mesh(caixa(0.95, 1.6, 0.12), vao), -w / 6, -h / 2 + 0.8, d / 2 + 0.01, false);
    add(cs, new THREE.Mesh(caixa(0.6, 0.6, 0.12), vao), w / 4, 0.25, d / 2 + 0.01, false);
    mancha(x, z, Math.max(w, d) * 0.85, 0.7);
  }

  // —— o milharal, à direita, depois das tendas: fileiras de pés com folhas, espiga e pendão; e a cerca de varas na frente ——
  const pes = [[], []];
  for (let fx = 0; fx < 38; fx++) for (let fz = 0; fz < 52; fz++) {
    const i = fx * 100 + fz, x = MILHO[0] + fx * 0.9 + (rnd(i) - 0.5) * 0.3, z = MILHO[1] - fz * 0.85 + (rnd(i * 3) - 0.5) * 0.3;
    if (fbm(x / 12, z / 12, 7) < 0.33) continue;
    pes[i % 2].push({ x, y: altura(x, z), z, s: 0.8 + rnd(i * 5) * 0.4, giro: rnd(i * 7) * 6, cor: ['#ffffff', '#e8f0d0', '#fff4c8'][i % 3] });
  }
  const matMilho = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.8 })), { forca: 0.09, base: 0.2, topo: 2.3 });
  pes.forEach((lista, k) => instancias(cena, peDeMilho(k * 31 + 5), matMilho, lista, true, true));
  const posteCerca = [], varas = [];
  const trecho = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.3), giro = Math.atan2(x1 - x0, z1 - z0);
    for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n), z = lerp(z0, z1, k / n), y = altura(x, z); posteCerca.push({ x, y: y + 0.55, z, giro: rnd(k + x) * 3, rz: (rnd(k * 3 + z) - 0.5) * 0.1, s: 0.9 + rnd(k * 7) * 0.2 });
      if (k < n) { const xb = lerp(x0, x1, (k + 1) / n), zb = lerp(z0, z1, (k + 1) / n), yb = altura(xb, zb), L = Math.hypot(xb - x, zb - z); for (const hh of [0.45, 0.85]) varas.push({ x: (x + xb) / 2, y: (y + yb) / 2 + hh, z: (z + zb) / 2, giro, rx: -Math.atan2(yb - y, L) + (rnd(k * 5 + hh) - 0.5) * 0.04, sz: L / 2.3 * 1.04 }); } } };
  trecho(MILHO[0] - 2.2, MILHO[1] + 2.5, MILHO[0] - 2.2, MILHO[1] - 46); trecho(MILHO[0] - 2.2, MILHO[1] + 2.5, MILHO[0] + 34, MILHO[1] + 2.5);
  instancias(cena, cil(0.06, 0.075, 1.15, 6, 1.2), poste, posteCerca); instancias(cena, cil(0.04, 0.045, 2.3, 5, 1.2).rotateX(Math.PI / 2), tabua, varas);

  // —— palmeiras na beira do rio ——
  const pg = palmeiraGeo(3), palmas = [];
  for (let k = 0; k < 22; k++) { const z = 30 - k * 7.5 - rnd(k) * 4, x = rio(z) + (k % 2 ? 6.5 : -6.5) + (rnd(k * 3) - 0.5) * 2.5; palmas.push({ x, y: altura(x, z) - 0.1, z, s: 0.8 + rnd(k * 5) * 0.5, giro: rnd(k * 7) * 6.28 }); mancha(x, z, 1.6, 0.8); }
  instancias(cena, pg.tronco, mat('casca', { vertexColors: true }), palmas);
  instancias(cena, pg.palmas, comVento(luzDosDoisLados(recorte('palma', { vertexColors: true })), { forca: 0.13, base: 5, topo: 7.5 }), palmas);

  // —— árvores de copa cheia: espalhadas em volta do acampamento e algumas perto da praça (dão profundidade aos planos fechados) ——
  const bolasA = [[0, 4.1, 0, 1.7], [-1.5, 3.5, 0.4, 1.3], [1.4, 3.6, -0.5, 1.35], [0.3, 3.4, 1.4, 1.2], [-0.2, 5.0, -0.6, 1.2]], bolasB = [[0.2, 4.4, 0, 1.5], [-1.2, 3.7, -0.8, 1.2], [1.3, 3.9, 0.7, 1.25], [0, 3.3, -1.3, 1.05]];
  const arvores = [[], []], lugares = [[-13, -7, 1.25], [14.5, -12, 1.4], [-17, -22, 1.2], [19, 4, 1.1], [-8, -40, 1.0], [24, -50, 1.5], [-15, 6, 1.15]];
  for (let k = 0; k < 70; k++) { const a = rnd(k * 17) * Math.PI * 2, r = 40 + rnd(k * 19) * 100, x = Math.sin(a) * r, z = -50 + Math.cos(a) * r; if (Math.abs(x - rio(z)) < 7 || Math.hypot(x - TEMPLO[0], z - TEMPLO[1]) < 72 || noMilho(x, z) || z > 6) continue; lugares.push([x, z, 1.1 + rnd(k * 23) * 0.8]); }
  lugares.forEach(([x, z, s], k) => { arvores[k % 2].push({ x, y: altura(x, z) - 0.1, z, s, giro: rnd(k * 29) * 6.28, cor: ['#ffffff', '#f4ffd8', '#e4f0c8'][k % 3] }); mancha(x, z, 3.4 * s, 0.75); });
  // a mata dos morros, ao longe: as mesmas árvores, maiores e mais juntas, em manchas (dão desenho e escala ao fundo)
  const mata = [[], []];
  for (let k = 0; k < 5200; k++) { const a = rnd(k * 3.71) * Math.PI * 2, r = 85 + rnd(k * 5.93) ** 0.8 * 290, x = Math.sin(a) * r, z = -50 + Math.cos(a) * r, h = altura(x, z);
    if (h < 0.2 || h > 62 || Math.abs(x - rio(z)) < 8 || noMilho(x, z) || rnd(k * 7.17) > bosque(x, z) * 0.9 + 0.035) continue;
    const s = 1.5 + rnd(k * 9.31) * 1.5; mata[k % 2].push({ x, y: h - 0.2, z, s, sy: 0.9 + rnd(k * 11.3) * 0.5, giro: rnd(k * 13.7) * 6.28, cor: ['#b8c8a0', '#a4b890', '#c4c498', '#98b088'][k % 4] }); mancha(x, z, 3.6 * s, 0.6); }
  const matCopa = comVento(luzDosDoisLados(recorte('folhas', { vertexColors: true }), 0.45), { forca: 0.07, base: 2.2, topo: 5.5 }), matTronco = mat('casca', { vertexColors: true });
  [[bolasA, 3.0, 11], [bolasB, 3.2, 47]].forEach(([bolas, h, sem], k) => { instancias(cena, tronco(bolas, h), matTronco, arvores[k].map(a => ({ ...a, cor: null }))); instancias(cena, copa(sem, 620, bolas), matCopa, arvores[k]);
    instancias(cena, tronco(bolas, h), matTronco, mata[k].map(a => ({ ...a, cor: null })), false, false); instancias(cena, copa(sem + 5, 170, bolas, 1.9), matCopa, mata[k], false, true); });

  // —— pedras: as grandes perto da praça e na beira do rio; os seixos espalhados na terra batida ——
  const rocha = liso('#8d897f', { roughness: 0.92, flatShading: true }), grandes = [];
  for (const [x, z, r] of [[-9, 3, 0.7], [-11, -1, 1.1], [10.5, 2, 0.8], [12, -3, 1.2], [-7.5, -6, 0.5], [7, -8, 0.6], [-5.5, 4.5, 0.35], [5.8, 5.2, 0.4], [-12.2, 1.2, 0.45], [13.4, -0.8, 0.5]]) { grandes.push({ x, y: altura(x, z) + r * 0.22, z, s: r, sx: 1.3, sy: 0.7, giro: rnd(x * z) * 6 }); mancha(x, z, r * 1.7, 0.75); }
  for (let k = 0; k < 60; k++) { const z = 34 - k * 2.6, lado = k % 2 ? 1 : -1, x = rio(z) + lado * (3.4 + rnd(k * 3) * 2.4), r = 0.25 + rnd(k * 5) * 0.55; grandes.push({ x, y: altura(x, z) + r * 0.15, z, s: r, sx: 1.25, sy: 0.65, giro: rnd(k * 7) * 6 }); }
  instancias(cena, pedraGeo(4), rocha, grandes);
  const seixos = [], tons = ['#b9b2a4', '#a39a8a', '#c9c1b0', '#8f8676', '#b5a58c'];
  for (let k = 0; k < 9000; k++) {
    const perto = k < 5200, x = perto ? (rnd(k * 1.37) - 0.5) * 34 : (rnd(k * 1.37) - 0.5) * 120, z = perto ? 12 - rnd(k * 2.11) * 40 : 14 - rnd(k * 2.11) * 110, h = altura(x, z); if (h < -0.6) continue;
    const t = solo(x, z, h).terra; if (rnd(k * 3.3) > 0.12 + t * 0.9) continue;
    const s = 0.018 + rnd(k * 4.7) ** 2.2 * 0.075; seixos.push({ x, y: h + s * 0.2, z, s, sx: 1 + rnd(k * 5.1) * 0.6, sy: 0.55, giro: rnd(k * 6.3) * 6, rx: (rnd(k * 7.1) - 0.5) * 0.5, cor: tons[k % 5] });
  }
  instancias(cena, new THREE.IcosahedronGeometry(1, 1), liso('#ffffff', { roughness: 0.86, flatShading: true }), seixos);

  // —— potes de barro e feixes de lenha perto das tendas da frente (a vida do acampamento) ——
  const perfil = [[0.001, 0], [0.16, 0], [0.26, 0.14], [0.3, 0.32], [0.25, 0.5], [0.15, 0.6], [0.13, 0.66], [0.17, 0.72]].map(([x, y]) => new THREE.Vector2(x, y)), potes = [], lenha = [];
  tendas.filter(t => Math.hypot(t.x, t.z) < 46).forEach((t, k) => { const a = t.giro + 0.9, x = t.x + Math.sin(a) * 2.4 * t.s, z = t.z + Math.cos(a) * 2.4 * t.s, y = altura(x, z);
    potes.push({ x, y, z, s: 0.8 + rnd(k) * 0.5, giro: rnd(k * 3) * 6, cor: ['#b5673c', '#a2552f', '#c47a4a'][k % 3] }); if (k % 2) potes.push({ x: x + 0.5, y, z: z + 0.3, s: 0.55 + rnd(k * 5) * 0.3, cor: '#b5673c' });
    if (k % 3 === 0) for (let j = 0; j < 5; j++) lenha.push({ x: x - 1.1 + (j % 3) * 0.13, y: y + 0.07 + Math.floor(j / 3) * 0.12, z: z + 0.9, giro: t.giro + 1.5 + (rnd(k + j) - 0.5) * 0.2, s: 1 }); });
  instancias(cena, new THREE.LatheGeometry(perfil, 14), liso('#ffffff', { roughness: 0.62, side: THREE.DoubleSide }), potes);
  instancias(cena, cil(0.06, 0.07, 1.0, 6, 0.6).rotateX(Math.PI / 2), mat('casca'), lenha);

  // —— capim e flores ao vento: cheios perto da praça e na beira do caminho, mais ralos para longe (lá a textura do chão basta) ——
  const tufos = [[], [], []], brancas = [], amarelas = [], vermelhas = [];
  const livre = (x, z) => { for (const t of tendas) if (Math.abs(t.x - x) < 2.3 && Math.abs(t.z - z) < 2.3 && Math.hypot(t.x - x, t.z - z) < 2.1 * t.s) return false; return Math.hypot(x - TORRE[0], z - TORRE[1]) > 2.4 && !noMilho(x, z) && !(x > MILHO[0] - 2.6 && x < MILHO[0] - 1.8 && z < MILHO[1] + 3); };
  const semear = (x0, x1, z0, z1, passo, quanto) => { let i = 0; for (let x = x0; x < x1; x += passo) for (let z = z0; z < z1; z += passo) { i++;
    const s0 = x * 12.9898 + z * 78.233, px = x + (rnd(s0) - 0.5) * passo, pz = z + (rnd(s0 + 1) - 0.5) * passo, h = altura(px, pz); if (h < -0.45 || h > 30) continue;
    const s = solo(px, pz, h), beiraDaTerra = 1 - Math.abs(s.terra - 0.35) * 2.2, dens = quanto(px, pz) * (s.terra < 0.5 ? 0.55 + 0.45 * fbm(px / 5, pz / 5, 61) + Math.max(0, beiraDaTerra) * 0.5 : 0);
    if (rnd(s0 + 2) > dens || !livre(px, pz)) continue;
    const alto = suave((fbm(px / 8, pz / 8, 63) - 0.4) / 0.3), tipo = rnd(s0 + 3) < 0.25 + alto * 0.5 ? 1 : rnd(s0 + 3) > 0.9 ? 2 : 0, tom = rnd(s0 + 4);
    tufos[tipo].push({ x: px, y: h - 0.02, z: pz, s: 0.75 + rnd(s0 + 5) * 0.7 + alto * 0.3, giro: rnd(s0 + 6) * 6.28, cor: tom < 0.6 ? '#ffffff' : tom < 0.85 ? '#f6f0b8' : '#d8e8c0' });
    const f = rnd(s0 + 7), campo = fbm(px / 7, pz / 7, 67); if (f < 0.13 && campo > 0.45) (rnd(s0 + 8) < 0.5 ? brancas : rnd(s0 + 8) < 0.8 ? amarelas : vermelhas).push({ x: px + 0.1, y: h, z: pz + 0.1, s: 0.9 + rnd(s0 + 9) * 0.6, giro: rnd(s0 + 10) * 6.28 });
  } };
  semear(-30, 34, -46, 14, 0.42, (x, z) => 1);                                                           // em volta da praça: cheio
  semear(-70, 84, -120, 22, 1.1, (x, z) => x > -30 && x < 34 && z > -46 && z < 14 ? 0 : 0.85);         // o resto do vale à vista: ralo
  const matCapim = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.82 }), 0.5), { forca: 0.07, base: 0.02, topo: 0.7 });
  [tufo(1, 7, 0.34, 0.14), tufo(2, 6, 0.62, 0.2), tufo(3, 9, 0.2, 0.2)].forEach((g, k) => instancias(cena, g, matCapim, tufos[k], false, true));
  const matFlor = comVento(luzDosDoisLados(liso('#ffffff', { vertexColors: true, roughness: 0.7 }), 0.6), { forca: 0.035, base: 0.02, topo: 0.45 });
  instancias(cena, flores(1, '#f6f2e8'), matFlor, brancas, false, true); instancias(cena, flores(2, '#f0c020'), matFlor, amarelas, false, true); instancias(cena, flores(3, '#c8281c', 4), matFlor, vermelhas, false, true);

  // as manchas de contato (por último: desenhadas por cima do chão, sem gravar profundidade)
  const pl = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const mm = instancias(cena, pl, new THREE.MeshBasicMaterial({ map: S.mancha, color: '#000000', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), manchas.map(k => ({ ...k, cor: null })), false, false);
  mm.renderOrder = 1;

  m.contagem = { tendas: tendas.length, capim: tufos.reduce((n, l) => n + l.length, 0), flores: brancas.length + amarelas.length + vermelhas.length, milho: pes[0].length + pes[1].length, seixos: seixos.length, arvores: lugares.length, mata: mata[0].length + mata[1].length };
  return {
    praca: [0, 0, 0], templo: [TEMPLO[0], 0, TEMPLO[1]], topoTemplo: [TEMPLO[0], 13.2, TEMPLO[1]],
    torre: [TORRE[0], ty, TORRE[1]], topoTorre: [TORRE[0], ty + TOPO, TORRE[1]],
  };
}
