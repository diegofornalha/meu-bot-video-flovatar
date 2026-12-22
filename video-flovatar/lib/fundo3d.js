// fundo3d.js: o cenário 3D realista atrás do palco SVG. O three.js desenha num <canvas id="gl"> que fica embaixo do
// svg#palco; os personagens, a legenda e a auditoria continuam no SVG, por cima.
// O realismo vem de: sol com sombras projetadas; materiais que reagem à luz, com textura e relevo feitos por código;
// um céu de foto (lib/ceus/, CC0) que também ilumina a cena; vento; e o tratamento de filme (fundo desfocado, brilho,
// sombra de contato, cor e grão). Os personagens 2D ficam DENTRO do mundo: pisam num ponto dele (c.pe do flov.js), mudam
// de tamanho com a distância, lançam no chão a sombra com o desenho deles e passam atrás do que está na frente (a
// máscara de profundidade devolve ao palco, numa camada por cima deles, o pedaço do mundo que os cobre).
// Tudo é função pura do tempo, como no flov.js: a cena põe a câmera e a luz a cada quadro e o palco.pintar() desenha.
// Unidades: metros. A praça de cada vale fica em volta de (0, 0, 0), com o chão plano em y = 0; a câmera de sempre fica
// a 1,6 m do chão, e quem está no plano `dupla` do flov.js pisa a uns 6,5 m dela.
// Nada aqui toca no DOM ao importar (os testes rodam no Node): renderizador, foto do céu e filme nascem no mundo3d().
import * as THREE from './vendor/three.module.js';
export { THREE };
export const W = 1080, H = 1920;

// —— números puros ——
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const suave = k => { k = clamp(k); return k * k * (3 - 2 * k); };
/** Sorteio fixo pela semente (o mesmo número dá sempre o mesmo valor entre 0 e 1). */
export const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// O valor de cada canto da grade do ruído: contas com inteiros (rápidas e iguais em qualquer máquina; o seno de números
// grandes, usado antes, custava 2 µs por chamada e deixava o vale um minuto e meio para montar).
const canto = (i, j, s) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul((s * 8191) | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruído suave de 0 a 1 em (x, z), com semente. */
export function ruido(x, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = canto(i, j, s), b = canto(i + 1, j, s), c = canto(i, j + 1, s), d = canto(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Ruído em camadas (colinas com detalhe), de 0 a 1. */
export function fbm(x, z, s = 0, camadas = 4) {
  let t = 0, a = 0.5, f = 1, soma = 0;
  for (let k = 0; k < camadas; k++) { t += a * ruido(x * f, z * f, s + k * 13); soma += a; a *= 0.5; f *= 2.03; }
  return t / soma;
}
const mod = (k, n) => ((k % n) + n) % n;
/** Ruído que se repete sem emenda: (u, v) de 0 a 1, com px × py células. Para as texturas. */
export function ruidoP(u, v, px, py = px, s = 0) {
  const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
  const i0 = mod(i, px) | 0, j0 = mod(j, py) | 0, i1 = (i0 + 1) % px, j1 = (j0 + 1) % py, p = canto(i0, j0, s), q = canto(i1, j0, s), r = canto(i0, j1, s), t = canto(i1, j1, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
export function fbmP(u, v, px, py = px, s = 0, camadas = 5) {
  let t = 0, a = 0.5, soma = 0;
  for (let k = 0; k < camadas; k++) { t += a * ruidoP(u, v, px, py, s + k * 17); soma += a; a *= 0.5; px *= 2; py *= 2; }
  return t / soma;
}
let _pedra = 0;
/** Pedras arredondadas que se repetem sem emenda: n × n casas, uma pedra (ou nenhuma) em cada. Devolve a altura de 0 a 1
 *  em (u, v); a pedra que deu a altura fica em _pedra (para cada uma ter o seu tom). */
function pedrasP(u, v, n, s = 0, cheio = 0.5) {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let h = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const ci = mod(i + a, n), cj = mod(j + b, n); if (canto(ci, cj, s) > cheio) continue;
    const px = i + a + 0.25 + 0.5 * canto(ci, cj, s + 1), py = j + b + 0.25 + 0.5 * canto(ci, cj, s + 2), r = 0.16 + 0.3 * canto(ci, cj, s + 3), ex = 0.75 + 0.5 * canto(ci, cj, s + 4);
    const d = Math.hypot((x - px) * ex, (y - py) / ex) / r; if (d < 1) { const k = Math.min(1, 1.5 * Math.sqrt(1 - d * d)); if (k > h) { h = k; _pedra = ci * 131 + cj; } }
  }
  return h;
}
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const b8 = v => Math.round(clamp(v) * 255);
const degrau = (a, b, x) => suave((x - a) / (b - a));

// —— texturas por código (DataTexture: o mesmo resultado em qualquer máquina, e roda no Node) ——
function tex(dados, n, m, srgb, repete = true) {
  const t = new THREE.DataTexture(dados, n, m);
  if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
/** Uma superfície que se repete sem emenda: alt(u, v) → relevo de 0 a 1; cor(u, v, h) → [r, g, b] de 0 a 1.
 *  Devolve { map (com o relevo no alfa), normalMap }. `forca` = quanto o relevo marca a luz. */
export function superficie(n, alt, cor, forca = 2) {
  const hs = new Float32Array(n * n), a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) hs[y * n + x] = clamp(alt(x / n, y / n));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, h = hs[i], c = cor(x / n, y / n, h);
    a[i * 4] = b8(c[0]); a[i * 4 + 1] = b8(c[1]); a[i * 4 + 2] = b8(c[2]); a[i * 4 + 3] = b8(h);
    const dx = (hs[y * n + mod(x + 1, n)] - hs[y * n + mod(x - 1, n)]) * forca * n / 64, dy = (hs[mod(y + 1, n) * n + x] - hs[mod(y - 1, n) * n + x]) * forca * n / 64, l = Math.hypot(dx, dy, 1);
    b[i * 4] = b8(0.5 - dx / l * 0.5); b[i * 4 + 1] = b8(0.5 - dy / l * 0.5); b[i * 4 + 2] = b8(0.5 + 1 / l * 0.5); b[i * 4 + 3] = 255;
  }
  return { map: tex(a, n, n, true), normalMap: tex(b, n, n, false) };
}
let _sup = null;
/** As superfícies do motor (feitas uma vez): terra batida com pedrinhas, chão de capim, blocos de pedra, reboco de
 *  adobe, madeira, pano, casca de árvore, ondas da água; e os recortes de folha e de palma (com transparência). */
export function superficies() {
  if (_sup) return _sup;
  const seixo = (u, v) => Math.max(pedrasP(u, v, 20, 9, 0.42), pedrasP(u, v, 54, 14, 0.3) * 0.45);
  const terra = superficie(512, (u, v) => fbmP(u, v, 6, 6, 1) * 0.42 + (fbmP(u, v, 48, 48, 4, 2) - 0.5) * 0.1 + seixo(u, v) * 0.5,
    (u, v, h) => { const c = mix3([0.40, 0.33, 0.25], [0.64, 0.56, 0.44], fbmP(u, v, 7, 7, 3, 4)), q = seixo(u, v), k = 0.8 + 0.45 * fbmP(u, v, 6, 6, 1), t = 0.75 + 0.4 * rnd(_pedra * 1.7);
      return mix3([c[0] * k, c[1] * k, c[2] * k], [0.60 * t, 0.58 * t, 0.54 * t], degrau(0.05, 0.3, q) * 0.85); }, 2.0);
  const grama = superficie(512, (u, v) => fbmP(u, v, 10, 10, 5) * 0.7 + ruidoP(u, v, 160, 40, 6) * 0.3,
    (u, v, h) => { const c = mix3([0.16, 0.27, 0.07], [0.36, 0.47, 0.16], fbmP(u, v, 9, 9, 8, 4)); return mix3(c, [0.45, 0.44, 0.18], degrau(0.62, 0.9, fbmP(u, v, 4, 4, 12, 3)) * 0.6).map(x => x * (0.72 + 0.5 * h)); }, 2);
  // blocos de 0,5 × 0,25 da textura, em fiadas desencontradas; a junta fica mais funda e mais escura
  const bloco = (u, v) => { const fi = Math.floor(v * 4), x = mod(u * 2 + (fi % 2) * 0.5, 2), bi = Math.floor(x), bx = x - bi, by = v * 4 - fi; return { e: Math.min(bx, 1 - bx, (by < 0.5 ? by : 1 - by) * 0.5), id: fi * 7 + bi * 3 + (fi % 2) }; };
  const pedra = superficie(512, (u, v) => { const k = bloco(u, v); return degrau(0, 0.035, k.e) * (0.62 + 0.3 * fbmP(u, v, 12, 12, 20 + k.id) + 0.08 * ruidoP(u, v, 96, 96, 2)); },
    (u, v) => { const k = bloco(u, v), t = 0.84 + 0.28 * rnd(k.id * 3.1), c = mix3([0.58, 0.50, 0.37], [0.76, 0.67, 0.50], fbmP(u, v, 10, 10, 30, 4)), suj = degrau(0.5, 0.85, fbmP(u, v, 6, 2, 33, 4)) * 0.3;
      return mix3([0.27, 0.23, 0.17], c.map(x => x * t * (1 - suj)), degrau(0, 0.03, k.e)); }, 3);
  const trinca = (u, v) => 1 - degrau(0, 0.011, Math.abs(fbmP(u, v, 5, 5, 41, 4) - 0.5));
  const adobe = superficie(256, (u, v) => fbmP(u, v, 8, 8, 40) * 0.7 + 0.3 - trinca(u, v) * 0.3,
    (u, v, h) => { const k = (0.88 + 0.16 * h) * (1 - trinca(u, v) * 0.3); return mix3([0.62, 0.52, 0.40], [0.76, 0.66, 0.52], fbmP(u, v, 4, 4, 43, 4)).map(x => x * k); }, 1.2);
  const madeira = superficie(256, (u, v) => fbmP(u, v, 3, 48, 50, 4) * 0.8 + ruidoP(u, v, 6, 160, 51) * 0.2,
    (u, v, h) => mix3([0.24, 0.15, 0.09], [0.52, 0.35, 0.21], h).map(x => x * (0.85 + 0.3 * fbmP(u, v, 4, 4, 53, 3))), 2.4);
  const pano = superficie(256, (u, v) => 0.5 + 0.045 * Math.sin(u * Math.PI * 2 * 64) * Math.sin(v * Math.PI * 2 * 64) + (fbmP(u, v, 5, 5, 60, 4) - 0.5) * 0.6,
    (u, v, h) => { const k = 0.82 + 0.2 * fbmP(u, v, 6, 6, 61, 4) + 0.06 * (h - 0.5); return [0.93 * k, 0.89 * k, 0.80 * k]; }, 1.2);
  const casca = superficie(256, (u, v) => fbmP(u, v, 14, 3, 70, 4), (u, v, h) => mix3([0.20, 0.14, 0.09], [0.48, 0.37, 0.26], h), 3);
  const onda = superficie(256, (u, v) => fbmP(u, v, 6, 6, 80, 4), () => [1, 1, 1], 0.9).normalMap;
  // recorte de folhagem: muitas folhas ovais sobre fundo transparente
  const nf = 256, folhas = new Uint8Array(nf * nf * 4), lista = Array.from({ length: 190 }, (_, k) => ({ x: rnd(k * 3.3 + 1), y: rnd(k * 5.1 + 2), c: Math.cos(rnd(k * 7.7) * Math.PI), s: Math.sin(rnd(k * 7.7) * Math.PI), w: 0.02 + rnd(k * 9.1) * 0.018, l: 0.042 + rnd(k * 11.3) * 0.04, t: rnd(k * 13.7) }));
  for (let y = 0; y < nf; y++) for (let x = 0; x < nf; x++) {
    const u = x / nf, v = y / nf, i = (y * nf + x) * 4; let dentro = null, nerv = 0;
    for (const f of lista) { let dx = u - f.x, dy = v - f.y; dx -= Math.round(dx); dy -= Math.round(dy); if (dx * dx + dy * dy > f.l * f.l) continue; const p = dx * f.c + dy * f.s, q = -dx * f.s + dy * f.c; if ((p / f.l) ** 2 + (q / f.w) ** 2 < 1) { dentro = f; nerv = Math.abs(q) < f.w * 0.12 ? 1 : 0; } }
    const c = dentro ? mix3([0.14, 0.30, 0.07], [0.36, 0.52, 0.15], dentro.t).map(k => k * (1 + nerv * 0.25)) : [0.2, 0.36, 0.09];
    folhas[i] = b8(c[0]); folhas[i + 1] = b8(c[1]); folhas[i + 2] = b8(c[2]); folhas[i + 3] = dentro ? 255 : 0;
  }
  // recorte de palma: a nervura no meio e os folíolos em pente (u atravessa, v vai do cabo à ponta)
  const pw = 128, ph = 512, palma = new Uint8Array(pw * ph * 4);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const u = x / pw, v = y / ph, i = (y * pw + x) * 4, d = Math.abs(u - 0.5), meia = 0.48 * Math.sin(Math.PI * clamp(v * 0.92 + 0.08)) ** 0.6;
    const pente = mod(v * 72 - d * 9, 1) < 0.7, dentro = d < 0.03 || (d < meia && pente && v > 0.04), c = mix3([0.15, 0.30, 0.07], [0.36, 0.50, 0.14], clamp(d * 2.2 + rnd(Math.floor(v * 72 - d * 9)) * 0.3));
    palma[i] = b8(c[0]); palma[i + 1] = b8(c[1]); palma[i + 2] = b8(c[2]); palma[i + 3] = dentro ? 255 : 0;
  }
  // mancha redonda de borda macia (a sombra de contato pintada no chão, embaixo das coisas)
  const nm = 64, mancha = new Uint8Array(nm * nm * 4);
  for (let y = 0; y < nm; y++) for (let x = 0; x < nm; x++) { const r = Math.hypot(x / nm - 0.5, y / nm - 0.5) * 2, i = (y * nm + x) * 4; mancha[i + 3] = b8((1 - degrau(0.25, 1, r)) ** 1.5); }
  return _sup = { terra, grama, pedra, adobe, madeira, pano, casca, onda, folhas: tex(folhas, nf, nf, true), palma: tex(palma, pw, ph, true, false), mancha: tex(mancha, nm, nm, false, false) };
}

// —— o vento: balança o que é alto (capim, milho, copas), em função do tempo do vídeo ——
export const TEMPO = { value: 0 };
const gl = v => Number(v).toFixed(4);
// Emenda o programa de um material sem perder as emendas anteriores (vento + luz dos dois lados no mesmo material).
function emenda(material, chave, f) {
  const antes = material.onBeforeCompile, chaveAntes = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (s, r) => { if (antes) antes(s, r); f(s); };
  material.customProgramCacheKey = () => chaveAntes + '|' + chave;
  return material;
}
/** Faz o material balançar com o vento: nada até a altura `base`, tudo a partir de `topo` (metros, no espaço da peça). */
export function comVento(material, { forca = 0.06, base = 0, topo = 1 } = {}) {
  return emenda(material, `vento:${forca}:${base}:${topo}`, s => {
    s.uniforms.uTempo = TEMPO;
    s.vertexShader = 'uniform float uTempo;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 pe = instanceMatrix[3].xyz;
      #else
        vec3 pe = modelMatrix[3].xyz;
      #endif
      float flex = smoothstep(${gl(base)}, ${gl(topo)}, position.y); flex *= flex;
      float fase = pe.x * .53 + pe.z * .37;
      transformed.x += flex * ${gl(forca)} * (sin(fase - uTempo * 1.7) + .4 * sin(position.z * 3.1 + fase * 2.3 - uTempo * 3.4));
      transformed.z += flex * ${gl(forca)} * .6 * sin(fase * 1.3 - uTempo * 1.3 + 1.7);`);
  });
}
/** Folha e capim: a luz usa a normal que a forma traz (para cima, ou para fora da copa) dos dois lados da folha, em vez de
 *  virar no verso. Assim a copa inteira recebe a luz como um volume macio, e a folha contra o sol deixa passar um pouco de luz. */
export function luzDosDoisLados(material, passa = 0.35) {
  material.side = THREE.DoubleSide;
  return emenda(material, `doisLados:${passa}`, s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * ${gl(passa)} * .3183 * max(dot(-normal, directionalLights[0].direction), 0.);
        #endif`);
  });
}

// —— materiais e formas ——
/** Material que reage à luz, com uma superfície de superficies(): mat('pedra', { cor }). */
export function mat(nome, extra = {}) {
  const s = superficies()[nome], { cor = '#ffffff', ...resto } = extra;
  return new THREE.MeshStandardMaterial({ color: cor, map: s.map, normalMap: s.normalMap, roughness: 0.92, metalness: 0, ...resto });
}
/** Material liso, só com cor (para o que é pequeno demais para textura). */
export const liso = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.9, metalness: 0, ...extra });
/** Material de recorte (folhagem, palma): transparente onde a textura é vazia, e a sombra respeita o recorte. */
export function recorte(nome, extra = {}) {
  const map = superficies()[nome];
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, ...extra });
  m.userData.sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
  return m;
}
const comSombra = (o, lanca = true, recebe = true) => { o.castShadow = lanca; o.receiveShadow = recebe; if (o.material.userData.sombra) o.customDepthMaterial = o.material.userData.sombra; return o; };
/** Põe a malha m no pai, em (x, y, z). Ela lança e recebe sombra (lanca/recebe = false para desligar). Devolve m. */
export function add(pai, m, x = 0, y = 0, z = 0, lanca = true, recebe = true) { m.position.set(x, y, z); pai.add(m); return comSombra(m, lanca, recebe); }
/** Caixa com a textura na mesma medida em todas as faces: ela se repete a cada `uv` metros. */
export function caixa(w, h, d, uv = 1.6) {
  const g = new THREE.BoxGeometry(w, h, d), t = g.attributes.uv, lados = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; t.setXY(i, t.getX(i) * lados[f][0] / uv, t.getY(i) * lados[f][1] / uv); }
  return g;
}
export function cil(r0, r1, h, n = 12, uv = 1.6) {
  const g = new THREE.CylinderGeometry(r0, r1, h, n), t = g.attributes.uv, volta = Math.PI * (r0 + r1) / uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * volta, t.getY(i) * h / uv);
  return g;
}
export const esfera = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
export const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
/** Junta várias formas numa só (posição, normal, uv e cor), para desenhar tudo de uma vez. */
export function juntar(geos) {
  const partes = geos.map(g => g.index ? g.toNonIndexed() : g), total = partes.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), cor = new Float32Array(total * 3).fill(1); let o = 0;
  for (const g of partes) {
    const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); if (g.attributes.color) cor.set(g.attributes.color.array, o * 3); o += n;
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); r.setAttribute('color', new THREE.BufferAttribute(cor, 3)); return r;
}
/** Pinta a forma inteira de uma cor (por vértice), para o juntar() manter cores diferentes num material só. */
export function pintar(g, cor) { const c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

/** Muitas cópias da mesma forma num desenho só (capim, pedrinhas, tendas): itens = [{ x, y, z, giro, rx, rz, s, sx, sy, sz, cor }].
 *  Devolve a malha instanciada. lanca/recebe = sombra. */
export function instancias(pai, geo, material, itens, lanca = true, recebe = true) {
  const o = new THREE.InstancedMesh(geo, material, itens.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), p = new THREE.Vector3(), s = new THREE.Vector3();
  itens.forEach((it, i) => {
    const k = it.s ?? 1; e.set(it.rx || 0, it.giro || 0, it.rz || 0, 'YXZ'); q.setFromEuler(e);
    m.compose(p.set(it.x, it.y || 0, it.z), q, s.set(k * (it.sx ?? 1), k * (it.sy ?? 1), k * (it.sz ?? 1)));
    o.setMatrixAt(i, m); if (it.cor) o.setColorAt(i, c.set(it.cor));
  });
  o.frustumCulled = false; pai.add(o); return comSombra(o, lanca, recebe);
}

/** O material do chão: mistura capim e terra batida conforme o atributo `terra` (0 a 1) de cada vértice, com a textura
 *  em duas escalas (para a repetição não aparecer) e a cor do vértice por cima (as manchas grandes do terreno). */
export function matChao() {
  const S = superficies(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  emenda(m, 'chao', s => {
    Object.assign(s.uniforms, { tGrama: { value: S.grama.map }, tTerra: { value: S.terra.map }, tGramaN: { value: S.grama.normalMap }, tTerraN: { value: S.terra.normalMap } });
    s.vertexShader = 'attribute float terra; varying float vTerra; varying vec3 vMundo, vNMundo;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTerra = terra; vMundo = (modelMatrix * vec4(transformed, 1.)).xyz; vNMundo = normalize(mat3(modelMatrix) * normal);');
    s.fragmentShader = 'uniform sampler2D tGrama, tTerra, tGramaN, tTerraN; varying float vTerra; varying vec3 vMundo, vNMundo; float wTerra;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec4 g1 = texture2D(tGrama, vMundo.xz / 2.7), g2 = texture2D(tGrama, vMundo.xz / 11.9 + .37);
        vec4 d1 = texture2D(tTerra, vMundo.xz / 3.3), d2 = texture2D(tTerra, vMundo.xz / 14.1 + .11);
        wTerra = smoothstep(.38, .62, vTerra + (d1.a - g1.a) * .3 + (d2.a - .5) * .25);
        diffuseColor.rgb *= mix(mix(g1.rgb, g2.rgb, .45), mix(d1.rgb, d2.rgb, .35), wTerra);`)
      .replace('#include <normal_fragment_maps>', `
        vec3 ng = texture2D(tGramaN, vMundo.xz / 2.7).xyz * 2. - 1., nt = texture2D(tTerraN, vMundo.xz / 3.3).xyz * 2. - 1.;
        vec3 nm = mix(ng, nt, wTerra);
        normal = normalize((viewMatrix * vec4(normalize(vNMundo + vec3(nm.x, 0., nm.y) * .9), 0.)).xyz);`);
  });
  return m;
}

// —— luz e céu ——
// O sol tem a altura do sol da foto do céu (48°) e fica à direita da câmera de sempre, um pouco atrás dela: ilumina o
// que está virado para a praça e deita as sombras de lado, onde elas aparecem.
const ALT_SOL = 48.36 * Math.PI / 180, AZ_SOL = 115 * Math.PI / 180, U_SOL = 0.6006;      // U_SOL: onde o sol está na foto (0 a 1)
export const SOL = new THREE.Vector3(Math.cos(ALT_SOL) * Math.sin(AZ_SOL), Math.sin(ALT_SOL), -Math.cos(ALT_SOL) * Math.cos(AZ_SOL));
const GIRO_CEU = U_SOL - (AZ_SOL / (Math.PI * 2) + 0.5);
// tom/ceu: a cor e a força do céu; sol/forca: a cor e a força do sol; amb: quanto o céu ilumina as sombras; fog: a
// névoa; luz: a cor que tinge os personagens (tinge() do flov.js); top/hor: o céu sem foto (degradê).
export const AMB = {
  manha: { tom: '#ffe9d4', ceu: 0.95, sol: '#ffd9ae', forca: 2.7, amb: 1.35, fog: '#c9d3dc', luz: '#fff1dc', top: '#3a6cb8', hor: '#cfe0ea' },
  dia: { tom: '#ffffff', ceu: 1.0, sol: '#fff1de', forca: 3.2, amb: 1.5, fog: '#c0d0de', luz: '#fff8ee', top: '#3a86e0', hor: '#d8ecf6' },
  tarde: { tom: '#ffd4aa', ceu: 0.85, sol: '#ffb878', forca: 2.7, amb: 1.2, fog: '#dcbc9e', luz: '#ffe6c8', top: '#3a5aa0', hor: '#f4b070' },
  porDoSol: { tom: '#ff9f6c', ceu: 0.7, sol: '#ff8a48', forca: 2.2, amb: 0.9, fog: '#c99272', luz: '#ffd2b0', top: '#4a3a7a', hor: '#ff9848' },
  crepusculo: { tom: '#9a7caa', ceu: 0.45, sol: '#d88a78', forca: 1.0, amb: 0.65, fog: '#6e6682', luz: '#e0c0c8', top: '#3a3a80', hor: '#f09050' },
  noite: { tom: '#2c3a70', ceu: 0.16, sol: '#8fa4e8', forca: 0.5, amb: 0.3, fog: '#141a30', luz: '#9aa6d8', top: '#0c1030', hor: '#2a3460' },
};
const _a = new THREE.Color(), _b = new THREE.Color();
/** Mistura duas cores #hex (k de 0 a 1) e devolve #hex. */
export const misturaCor = (a, b, k) => '#' + _a.set(a).lerp(_b.set(b), clamp(k)).getHexString();
const amb = a => { if (typeof a === 'string') { if (!AMB[a]) throw new Error(`ambiente "${a}" não existe (há: ${Object.keys(AMB).join(', ')})`); return AMB[a]; } return a; };

const ceuMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { tCeu: { value: null }, usaFoto: { value: 0 }, giro: { value: GIRO_CEU }, forca: { value: 1 }, tom: { value: new THREE.Color('#ffffff') },
    top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, nevoa: { value: new THREE.Color() }, chao: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vd; void main(){ vd = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tCeu; uniform float usaFoto, giro, forca; uniform vec3 tom, top, hor, nevoa, chao; varying vec3 vd;
    void main(){ vec3 d = normalize(vd); float y = clamp(d.y, 0., 1.);
      vec3 c = mix(hor, top, pow(y, .55));
      if (usaFoto > .5) { c = texture2D(tCeu, vec2(atan(d.x, -d.z) / 6.2831853 + .5 + giro, clamp(asin(y) / 1.5707963, .003, .997))).rgb;
        float l = dot(c, vec3(.2126, .7152, .0722)); c *= 1. + 2.4 * pow(l, 7.); }       // as nuvens claras brilham
      c *= tom * forca;
      c = mix(c, nevoa, smoothstep(.07, -.01, d.y) * .9);                                 // a névoa junto ao horizonte
      c = mix(c, chao, smoothstep(0., -.1, d.y));
      gl_FragColor = vec4(c, 1.); }`,
});

// —— o renderizador e o filme: um só para a página (o canvas#gl do index.html) ——
let R = null, FILME = null;
/** Quanto o mundo precisa estar na frente do personagem (metros) para cobri-lo: menos que isso é o chão onde ele pisa. */
export const FOLGA_FRENTE = 0.12;
/** O tamanho de um personagem na tela (px de altura) em cada plano pronto do Mundo.plano(): os mesmos da série em 2D. */
export const PLANOS3D = { rosto: 1400, solo: 900, dupla: 600, grupo: 480, aberto: 380, geral: 240 };
export function renderizador() {
  if (R) return R;
  const cv = typeof document !== 'undefined' && document.getElementById('gl');
  if (!cv) throw new Error('falta o <canvas id="gl"> embaixo do svg#palco (o index.html vem do montar: rode-o de novo)');
  // alpha: o quadro de baixo sai opaco, como antes; a camada da frente (o que cobre os personagens) sai com transparência
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: true });
  R.setClearColor(0x000000, 0);
  R.setPixelRatio(1); R.setSize(W, H, false); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  return R;
}
const VERT = 'varying vec2 p; void main(){ p = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** O tratamento de filme: a cena é desenhada num quadro de alta faixa com profundidade, e daí saem o desfoque do fundo
 *  (foco na distância `foco`), o brilho das áreas claras, a sombra de contato, a cor de filme e o grão. (A vinheta é do flov.js: escurece junto os personagens.) */
function filme() {
  if (FILME) return FILME;
  const r = renderizador(), alvo = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
  const baixo = () => new THREE.WebGLRenderTarget(W >> 2, H >> 2, { type: THREE.HalfFloatType, depthBuffer: false });
  const b1 = baixo(), b2 = baixo(), tela = new THREE.Scene(), orto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; tela.add(quad);
  const sm = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
  const claro = sm({ t: { value: alvo.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) } }, `uniform sampler2D t; uniform vec2 px; varying vec2 p;
    void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i / 2) * 2. - 1., mod(float(i), 2.) * 2. - 1.) * px;
      vec3 s = min(texture2D(t, p + o).rgb, vec3(8.)); c += s * smoothstep(.9, 1.9, max(s.r, max(s.g, s.b))); } gl_FragColor = vec4(c * .25, 1.); }`);
  const borra = sm({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; varying vec2 p;
    void main(){ vec3 c = texture2D(t, p).rgb * .227; c += (texture2D(t, p + d * 1.385).rgb + texture2D(t, p - d * 1.385).rgb) * .316; c += (texture2D(t, p + d * 3.231).rgb + texture2D(t, p - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }`);
  const U = { tCor: { value: alvo.texture }, tProf: { value: alvo.depthTexture }, tBrilho: { value: b1.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, perto: { value: 0.1 }, longe: { value: 2000 },
    foco: { value: 6.5 }, desfoque: { value: 0.3 }, tanMeio: { value: 0.36 }, uTempo: TEMPO, expo: { value: 1 } };
  const final = sm(U, `uniform sampler2D tCor, tProf, tBrilho; uniform vec2 px; uniform float perto, longe, foco, desfoque, tanMeio, uTempo, expo; varying vec2 p;
    float lin(vec2 q){ float z = texture2D(tProf, q).x * 2. - 1.; return 2. * perto * longe / (longe + perto - z * (longe - perto)); }
    float coc(float d){ return clamp(max((d - foco) / max(d, .001), (foco - d) / foco * .5) * desfoque, 0., 1.); }
    vec3 pos(vec2 q, float d){ return vec3((q * 2. - 1.) * vec2(tanMeio * px.y / px.x, tanMeio) * d, -d); }
    float h12(vec2 q){ uvec2 v = uvec2(q); uint n = v.x * 1664525u + v.y * 1013904223u + uint(uTempo * 997.) * 374761393u; n = (n ^ (n >> 15u)) * 2246822519u; n = (n ^ (n >> 13u)) * 3266489917u; n ^= n >> 16u; return float(n) / 4294967296.; }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){
      float d = lin(p), c0 = coc(d); const float RAIO = 14.; float alcance = RAIO * max(desfoque, .02);
      // o desfoque: cada vizinho entra se o borrão dele chega até aqui; o que está atrás não invade o que está nítido na frente
      vec3 soma = texture2D(tCor, p).rgb; float peso = 1.;
      for (int i = 1; i <= 48; i++) { float fi = float(i), r = sqrt(fi / 48.) * alcance, a = fi * 2.39996; vec2 q = p + vec2(cos(a), sin(a)) * r * px;
        float dt = lin(q), ct = coc(dt); if (dt > d + .3) ct = min(ct, c0);
        float w = clamp(ct * RAIO - r + 1., 0., 1.); soma += min(texture2D(tCor, q).rgb, vec3(12.)) * w; peso += w; }
      vec3 c = soma / peso;
      // a sombra de contato: o quanto os vizinhos próximos se levantam acima do plano deste ponto
      if (d < 60.) { vec3 P = pos(p, d), n = normalize(cross(dFdx(P), dFdy(P))); float oc = 0., volta = h12(gl_FragCoord.xy) * 6.2831853, raio = .55 / (2. * tanMeio * d);
        for (int i = 0; i < 12; i++) { float fi = float(i), a = fi * 2.39996 + volta, r = (fi + .5) / 12.; vec2 q = p + vec2(cos(a) * px.x / px.y, sin(a)) * r * raio;
          vec3 v = pos(q, lin(q)) - P; float l = length(v); oc += max(dot(n, v) / max(l, .0001) - .12, 0.) * (1. - smoothstep(.35, .9, l)); }
        c *= 1. - .62 * clamp(oc / 12. * 2.2, 0., 1.) * (1. - c0) * (1. - smoothstep(25., 60., d)); }
      c += texture2D(tBrilho, p).rgb * .42;
      c = aces(c * expo);
      c = mix(c, c * c * (3. - 2. * c), .28);                                                      // um pouco mais de contraste
      float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.16);                       // cor um pouco mais viva
      c *= mix(vec3(.97, .99, 1.04), vec3(1.03, 1., .96), smoothstep(.15, .75, l));               // sombras frias, luzes quentes
      c += (h12(gl_FragCoord.xy + 4096.) - .5) * .016;                                      // grão
      gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
    }`);
  // O quadro revelado fica numa textura: ele vai inteiro para o canvas (embaixo do palco) e, recortado pela máscara, para
  // a camada da frente da cena (por cima dos personagens). A máscara é a profundidade: o cartão de cada personagem é
  // desenhado só na profundidade (`cart`), e onde o mundo está mais perto da câmera que o cartão, o mundo cobre o personagem.
  const pronta = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const cart = new THREE.WebGLRenderTarget(W, H, { depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
  const copia = sm({ t: { value: pronta.texture } }, 'uniform sampler2D t; varying vec2 p; void main(){ gl_FragColor = vec4(texture2D(t, p).rgb, 1.); }');
  const UF = { t: { value: pronta.texture }, tProf: { value: alvo.depthTexture }, tCart: { value: cart.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, perto: { value: 0.1 }, longe: { value: 2000 }, folga: { value: FOLGA_FRENTE } };
  const frente = sm(UF, `uniform sampler2D t, tProf, tCart; uniform vec2 px; uniform float perto, longe, folga; varying vec2 p;
    float lin(float z){ z = z * 2. - 1.; return 2. * perto * longe / (longe + perto - z * (longe - perto)); }
    float cobre(vec2 q){ float c = texture2D(tCart, q).x; if (c >= 1.) return 0.; return step(lin(texture2D(tProf, q).x) + folga, lin(c)); }
    void main(){   // cinco amostras em volta do ponto: a borda do que cobre o personagem sai macia
      float a = (cobre(p) * 2. + cobre(p + vec2(.8, .3) * px) + cobre(p + vec2(-.3, .8) * px) + cobre(p + vec2(-.8, -.3) * px) + cobre(p + vec2(.3, -.8) * px)) / 6.;
      gl_FragColor = vec4(texture2D(t, p).rgb * a, a); }`);
  const passa = (m, para) => { quad.material = m; r.setRenderTarget(para); r.render(tela, orto); };
  return FILME = { revelar(cena, cam, foco, desfoque, expo, cenaCart = null, telaFrente = null) {
    r.setRenderTarget(alvo); r.render(cena, cam);
    passa(claro, b1);
    for (const raio of [1, 2.2]) { borra.uniforms.t.value = b1.texture; borra.uniforms.d.value.set(raio * 4 / W, 0); passa(borra, b2); borra.uniforms.t.value = b2.texture; borra.uniforms.d.value.set(0, raio * 4 / H); passa(borra, b1); }
    U.perto.value = cam.near; U.longe.value = cam.far; U.foco.value = foco; U.desfoque.value = desfoque; U.expo.value = expo; U.tanMeio.value = Math.tan(cam.fov * Math.PI / 360);
    passa(final, pronta);
    if (telaFrente) {      // a camada da frente: o mesmo quadro, só onde o mundo cobre um personagem; copiada para o canvas 2D da cena
      const g = telaFrente.getContext('2d'); g.clearRect(0, 0, W, H);
      if (cenaCart) { r.setRenderTarget(cart); r.render(cenaCart, cam); UF.perto.value = cam.near; UF.longe.value = cam.far; passa(frente, null); g.drawImage(r.domElement, 0, 0); }
    }
    passa(copia, null);
  } };
}

// —— os personagens dentro do mundo ——
/** A altura do queixo de um personagem, em fração da altura dele (MED.queixo / MED.alt do flov.js): o rosto é a metade de cima. */
export const QUEIXO = 750 / 2050;
const GEO_CARTAO = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), GEO_MANCHA = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), CIMA = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _fr = new THREE.Vector3(), _di = new THREE.Vector3(), _ci = new THREE.Vector3(), _dh = new THREE.Vector3(), _l = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4();

/** Um vale: cena, câmera, céu, sol e névoa próprios. Criado pelo mundo3d(nome); a cena do flov.js o recebe como fundo
 *  (palco.cena(nome, ini, fim, mundo)) e o palco.pintar() o desenha no quadro em que ele é o fundo. */
export class Mundo {
  constructor(nome) {
    this.nome = nome; this.scene = new THREE.Scene(); this.lugares = {}; this.aCadaQuadro = [];
    this.cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 2000);
    this.scene.fog = new THREE.FogExp2('#bfd2de', 0.0014);
    this.ceuMat = ceuMat(); this.ceu = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 24), this.ceuMat); this.ceu.renderOrder = -10; this.ceu.frustumCulled = false; this.scene.add(this.ceu);
    this.cenaCeu = new THREE.Scene(); this.cenaCeu.add(new THREE.Mesh(this.ceu.geometry, this.ceuMat));    // só o céu: dele sai a luz ambiente
    this.sol = new THREE.DirectionalLight('#ffffff', 3); this.sol.castShadow = true; this.scene.add(this.sol, this.sol.target);
    this.sol.shadow.mapSize.set(4096, 4096); this.sol.shadow.bias = -0.00012; this.sol.shadow.normalBias = 0.035; this.sol.shadow.radius = 2.5;
    this.sombraEm(0, -30, 75);
    // as sombras dos personagens 2D: formas invisíveis (corpo e cabeça) que só lançam sombra
    const fantasma = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.vultos = Array.from({ length: 24 }, () => { const g = new THREE.Group(), corpo = new THREE.Mesh(esfera(1), fantasma), cabeca = new THREE.Mesh(esfera(1), fantasma);
      corpo.castShadow = cabeca.castShadow = true; g.add(corpo, cabeca); g.visible = false; this.scene.add(g); return { g, corpo, cabeca }; });
    // os personagens dentro do mundo: de cada um, o cartão da sombra (na cena, só lança sombra), o da máscara (numa cena
    // à parte, só profundidade) e a mancha de contato no chão. Nascem quando o primeiro personagem com silhueta aparece.
    this.cartoes = []; this.cenaCart = new THREE.Scene(); this._tex = new WeakMap();
    /** A altura do chão em (x, z), em metros: plano em zero até o mundo dizer outra coisa (m.altura = (x, z) => …). */
    this.altura = () => 0;
    this.focoFixo = null; this.desfoque = 0.3; this.expo = 1; this._chave = ''; this._chaveLuz = null; this._amb = 1;
    this.camera([0, 1.6, 9], [0, 2, -30]); this.ambiente('dia');
  }
  /** A área que recebe sombras do sol: o quadrado de lado 2 × meia em volta de (x, z). O vale escolhe (fica parada, para a sombra não tremer). */
  sombraEm(x, z, meia) {
    this.sol.target.position.set(x, 0, z); this.sol.position.set(x, 0, z).addScaledVector(SOL, 260); this.sol.target.updateMatrixWorld();
    Object.assign(this.sol.shadow.camera, { left: -meia, right: meia, top: meia, bottom: -meia, near: 110, far: 410 }); this.sol.shadow.camera.updateProjectionMatrix(); return this;
  }
  /** Câmera parada: de (posição), para (o ponto olhado), fov (graus, na vertical). */
  camera(de, para, fov = 40) {
    this.cam.position.set(...de); this.cam.up.set(0, 1, 0); this.cam.lookAt(...para);
    if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld(); return this;
  }
  /** Câmera em movimento entre a e b segundos (suave nas pontas): fica parada antes de a e depois de b. */
  cameraMove(t, a, b, de0, de1, para0, para1, fov0 = 40, fov1 = fov0) {
    const k = suave((t - a) / (b - a));
    return this.camera(de0.map((v, i) => lerp(v, de1[i], k)), para0.map((v, i) => lerp(v, para1[i], k)), lerp(fov0, fov1, k));
  }
  /** Luz, céu e névoa: ambiente('dia') ou a mistura ambiente('manha', 'dia', k). Devolve a cor da luz (para o tinge do flov.js). */
  ambiente(a, b = null, k = 0) {
    const A = amb(a), B = b == null ? null : amb(b), m = (x, y) => B ? misturaCor(x, y, k) : x, n = (x, y) => B ? lerp(x, y, k) : x, u = this.ceuMat.uniforms;
    u.tom.value.set(m(A.tom, B?.tom)); u.forca.value = n(A.ceu, B?.ceu); u.top.value.set(m(A.top, B?.top)); u.hor.value.set(m(A.hor, B?.hor));
    const nevoa = m(A.fog, B?.fog); u.nevoa.value.set(nevoa); this.scene.fog.color.set(nevoa);
    this.sol.color.set(m(A.sol, B?.sol)); this.sol.intensity = n(A.forca, B?.forca); this._amb = n(A.amb, B?.amb);
    // a luz ambiente é refeita a partir do céu quando ele muda (em passos de 5% na mistura, para não refazer a cada quadro)
    this._chave = JSON.stringify([a, b, B ? Math.round(k * 20) : 0]);
    return m(A.luz, B?.luz);
  }
  /** O foco do filme: distância em metros (null = no personagem mais perto) e quanto o fundo desfoca (0 = nada, 0,3 = o de sempre). */
  foco(distancia = null, desfoque = 0.3) { this.focoFixo = distancia; this.desfoque = desfoque; return this; }
  /** Ponto do mundo → px da tela { x, y } (e se está na frente da câmera). */
  naTela(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, frente: v.z < 1 }; }
  /** Onde o raio que passa pelo px (x, y) da tela toca o chão plano y = chao: [x, y, z], ou null (o raio sobe). Serve para
   *  pôr um objeto 3D onde um personagem pisa, ou conferir a que distância o pé dele está. */
  ondePisa(xTela, yTela, chao = 0) {
    const v = new THREE.Vector3(xTela / W * 2 - 1, 1 - yTela / H * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    if (v.y >= -1e-6) return null; const k = (chao - this.cam.position.y) / v.y; return [this.cam.position.x + v.x * k, chao, this.cam.position.z + v.z * k];
  }
  /** Um ponto do chão do mundo visto pela câmera do quadro: { x, y } = px da tela onde ele cai; alt = quantos px tem na
   *  tela, nessa distância, uma coisa de `alt` metros; fundo = a distância à frente da câmera (metros; ≤ 0 = atrás dela). */
  projeta(x, y, z, alt = 1.7) {
    const v = _v.set(x, y, z).applyMatrix4(this.cam.matrixWorldInverse), fundo = -v.z, f = H / 2 / Math.tan(this.cam.fov * Math.PI / 360);
    if (fundo < this.cam.near) return { x: -99999, y: -99999, alt: 0, fundo, atras: true };
    return { x: W / 2 + v.x / fundo * f, y: H / 2 - v.y / fundo * f, alt: alt / fundo * f, fundo, atras: false };
  }
  /** Um enquadramento pronto de quem pisa em (x, z): { de, para, fov } para camera() e cameraMove().
   *  plano: 'rosto' | 'solo' | 'dupla' | 'grupo' | 'aberto' | 'geral' (PLANOS3D: o tamanho do personagem na tela), ou dist
   *  em metros. giro: graus em volta dele (0 = a câmera do lado +z, olhando para −z; + = vai para a direita dele na tela).
   *  olho: a altura da câmera (padrão: o meio do rosto). queixo: em que px da tela cai o queixo de quem tem `alt` metros
   *  (padrão 1330: logo acima da legenda). lado: px que ele fica para a direita (+) ou esquerda (−) do meio da tela. */
  plano(x, z, { plano = 'solo', dist = null, giro = 0, fov = 40, alt = 1.7, olho = null, queixo = 1330, lado = 0, y = null } = {}) {
    if (dist == null && !PLANOS3D[plano]) throw new Error(`plano "${plano}" não existe (há: ${Object.keys(PLANOS3D).join(', ')})`);
    const f = H / 2 / Math.tan(fov * Math.PI / 360), d = dist ?? alt * f / PLANOS3D[plano], chao = y ?? this.altura(x, z), g = giro * Math.PI / 180;
    const hq = alt * QUEIXO, hc = olho ?? alt * (QUEIXO + 1) / 2, sobe = Math.atan((hq - hc) / d) + Math.atan((queixo - H / 2) / f), vira = Math.atan(lado / f);
    const de = [x + Math.sin(g) * d, chao + hc, z + Math.cos(g) * d], a = g + Math.PI + vira;       // a direção para onde a câmera olha, girada para ele sair do meio
    return { de, para: [de[0] + Math.sin(a) * d, de[1] + Math.tan(sobe) * d, de[2] + Math.cos(a) * d], fov };
  }
  /** O cartão i do estoque (cria até 32): sombra (lança a sombra com a silhueta), masc (a profundidade, na cena à parte) e chao (a mancha). */
  cartao(i) {
    while (this.cartoes.length <= i && this.cartoes.length < 32) {
      const S = superficies(), dois = THREE.DoubleSide;
      const gs = new THREE.Group(), sombra = new THREE.Mesh(GEO_CARTAO, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: dois }));
      sombra.castShadow = true; sombra.frustumCulled = false; sombra.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: S.mancha, alphaTest: 0.3, side: dois }); gs.add(sombra);
      const gm = new THREE.Group(), masc = new THREE.Mesh(GEO_CARTAO, new THREE.MeshBasicMaterial({ colorWrite: false, map: S.mancha, alphaTest: 0.3, side: dois })); masc.frustumCulled = false; gm.add(masc);
      const chao = new THREE.Mesh(GEO_MANCHA, new THREE.MeshBasicMaterial({ map: S.mancha, color: '#000000', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      chao.renderOrder = 2; chao.frustumCulled = false;
      this.scene.add(gs, chao); this.cenaCart.add(gm); this.cartoes.push({ gs, sombra, gm, masc, chao });
    }
    return this.cartoes[i] || null;
  }
  /** A textura da silhueta de um personagem (o canvas que o flov.js desenhou no palco.pronto()), feita uma vez. */
  texDe(cv) { let t = this._tex.get(cv); if (!t) { t = new THREE.CanvasTexture(cv); t.anisotropy = 4; this._tex.set(cv, t); } return t; }
  /** Põe no mundo o que cada personagem 2D precisa para parecer dentro dele: o cartão que lança a sombra com o desenho
   *  dele (em pé, virado para a luz), o cartão da máscara (de frente para a câmera: o que do mundo está mais perto que
   *  ele o cobre) e a mancha de contato no chão. Quem não tem silhueta (a história não chamou palco.pronto()) fica com a
   *  sombra de formas arredondadas de antes. atores = [{ x, y, alt, cabeca (px da tela), m3 ({ x, y, z, alt } do c.pe) ou
   *  null, dir, pulo (fração da altura), inclina (graus), sx, sy, op, sil ({ tela, u0, v0, k }) ou null }].
   *  Devolve { perto (a distância do mais próximo, para o foco), fundos (a de cada um), cartoes (quantos foram postos) }. */
  elenco(atores) {
    const cam = this.cam, f = H / 2 / Math.tan(cam.fov * Math.PI / 360), fundos = [], semSil = []; let perto = Infinity, n = 0;
    cam.getWorldDirection(_fr); _di.set(1, 0, 0).applyQuaternion(cam.quaternion); _ci.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const dh = _dh.copy(_di).setY(0).normalize(), girChao = Math.atan2(-dh.z, dh.x), foco = this.luzDeSombra || null, sol = this.dirSol || SOL;
    for (const a of atores) {
      let P = null, hm = 0, fundo = -1;
      if (a.m3) { P = [a.m3.x, a.m3.y, a.m3.z]; hm = a.m3.alt; }
      else { P = this.ondePisa(a.x, a.y); }
      if (P) fundo = _v.set(P[0], P[1], P[2]).sub(cam.position).dot(_fr);
      if (!P || !(fundo > cam.near)) { fundos.push(Infinity); continue; }
      if (!a.m3) hm = a.alt * fundo / f;
      fundos.push(fundo); perto = Math.min(perto, fundo);
      const op = a.op ?? 1; if (op < 0.02) continue;
      if (!a.sil) { semSil.push(a); continue; }
      const c = this.cartao(n); if (!c) continue; n++;
      const tex = this.texDe(a.sil.tela), lado = hm * a.sil.k, dir = a.dir === -1 ? -1 : 1, sx = a.sx ?? 1, sy = a.sy ?? 1, pulo = (a.pulo || 0) * hm, phi = -(a.inclina || 0) * dir * Math.PI / 180;
      const assenta = m => { m.scale.set(dir * lado * sx, lado * sy, 1); m.position.set(-dir * a.sil.u0 * lado * sx, -a.sil.v0 * lado * sy, 0); };
      // a máscara: de frente para a câmera, do tamanho exato do desenho na tela
      c.masc.material.map = tex; assenta(c.masc); c.gm.visible = true;
      c.gm.position.set(P[0], P[1], P[2]).addScaledVector(_ci, pulo); c.gm.quaternion.copy(cam.quaternion); c.gm.rotateZ(phi);
      // a sombra: em pé, de frente para a luz (assim a sombra tem sempre o desenho inteiro), do lado em que a câmera o vê
      c.sombra.customDepthMaterial.map = tex; assenta(c.sombra); c.gs.visible = op > 0.5;
      const L = foco ? _l.copy(foco.position).sub(_v.set(P[0], P[1], P[2])) : _l.copy(sol); L.y = 0; if (L.lengthSq() < 1e-6) L.set(0, 0, 1); L.normalize();
      _v.set(cam.position.x - P[0], 0, cam.position.z - P[2]); if (L.dot(_v) < 0) L.negate();
      _x.crossVectors(CIMA, L); _m.makeBasis(_x, CIMA, L); c.gs.quaternion.setFromRotationMatrix(_m); c.gs.rotateZ(phi); c.gs.position.set(P[0], P[1] + pulo, P[2]);
      // a mancha de contato: some um pouco quando ele pula
      const k = clamp((a.pulo || 0) * 2.5); c.chao.visible = true; c.chao.material.opacity = 0.55 * op * (1 - 0.6 * k);
      c.chao.position.set(P[0] + dh.x * dir * 0.05 * hm, P[1] + 0.02, P[2] + dh.z * dir * 0.05 * hm); c.chao.rotation.set(0, girChao, 0); c.chao.scale.set(0.66 * hm * sx * (1 - 0.3 * k), 1, 0.3 * hm * (1 - 0.3 * k));
    }
    for (let i = n; i < this.cartoes.length; i++) { const c = this.cartoes[i]; c.gs.visible = c.gm.visible = c.chao.visible = false; }
    this.vultosDe(semSil);
    return { perto, fundos, cartoes: n };
  }
  /** Põe as formas que lançam a sombra de cada personagem 2D e devolve a distância do mais próximo (para o foco).
   *  atores = [{ x, y (px da tela onde pisa), alt (altura em px), cabeca (px do meio da cabeça, em x) }]. */
  vultosDe(atores) {
    const direita = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion).setY(0).normalize(), frente = new THREE.Vector3(), eixo = new THREE.Vector3(1, 0, 0); this.cam.getWorldDirection(frente); let perto = Infinity;
    this.vultos.forEach((v, i) => {
      const a = atores[i], P = a && this.ondePisa(a.x, a.y); v.g.visible = !!P; if (!P) return;
      v.g.position.set(...P); const fundo = v.g.position.clone().sub(this.cam.position).dot(frente), mPorPx = fundo * 2 * Math.tan(this.cam.fov * Math.PI / 360) / H, h = a.alt * mPorPx;
      perto = Math.min(perto, fundo); v.g.quaternion.setFromUnitVectors(eixo, direita);
      v.corpo.position.set(0, h * 0.24, 0); v.corpo.scale.set(h * 0.2, h * 0.26, h * 0.13);
      v.cabeca.position.set((a.cabeca - a.x) * mPorPx, h * 0.66, 0); v.cabeca.scale.set(h * 0.3, h * 0.3, h * 0.2);
    });
    return perto;
  }
  /** Desenha o quadro: t = o tempo do vídeo (vento, nuvens, água); atores = os personagens 2D visíveis (para a sombra, a
   *  máscara e o foco; veja elenco()); telaFrente = o canvas 2D da cena que recebe o que do mundo cobre os personagens.
   *  Devolve { fundos }: a distância de cada personagem à câmera (o palco desenha primeiro quem está mais longe). */
  pintar(t = 0, atores = [], telaFrente = null) {
    const r = renderizador(), u = this.ceuMat.uniforms; TEMPO.value = t;
    this.ceu.position.copy(this.cam.position); u.giro.value = GIRO_CEU + t * 0.00008;
    const { perto, fundos, cartoes } = this.elenco(atores);
    for (const f of this.aCadaQuadro) f(t);
    if (this._chave !== this._chaveLuz) {      // a luz ambiente: o céu visto de todos os lados, borrado; embaixo, o rebatido do chão
      u.chao.value.set('#8a7c5c').multiply(u.tom.value).multiplyScalar(u.forca.value * 0.7);
      const giro = u.giro.value; u.giro.value = GIRO_CEU;      // a luz não depende do instante em que foi refeita (o mesmo t dá o mesmo quadro)
      this.pmrem ||= new THREE.PMREMGenerator(r); const novo = this.pmrem.fromScene(this.cenaCeu, 0, 1, 3000); u.giro.value = giro;
      this.envAntigo?.dispose(); this.envAntigo = novo; this.scene.environment = novo.texture; this._chaveLuz = this._chave;
    }
    this.scene.environmentIntensity = this._amb; u.chao.value.copy(this.scene.fog.color);
    filme().revelar(this.scene, this.cam, this.focoFixo ?? (Number.isFinite(perto) ? perto : 7), this.desfoque, this.expo, cartoes ? this.cenaCart : null, telaFrente);
    return { fundos };
  }
}

/** Cria o vale `nome` (lib/vales/<nome>.js) com o céu `ceu` (lib/ceus/<ceu>.jpg); o montar copia os dois quando o
 *  usa.json pede "vale3d". Os lugares que o vale devolve (torre, templo, praça…) ficam em mundo.lugares. */
export async function mundo3d(nome, { ambiente = 'dia', ceu = 'dia-nublado' } = {}) {
  let mod;
  try { mod = await import(`./vales/${nome}.js`); }
  catch (e) { throw new Error(`o vale "${nome}" não está na pasta da cena: ponha "vale3d": "${nome}" no usa.json e rode o montar (${e.message})`); }
  renderizador();
  const m = new Mundo(nome); m.lugares = (await mod.default(m)) || {};
  let foto;
  try { foto = await new THREE.TextureLoader().loadAsync(`ceus/${ceu}.jpg`); }
  catch { throw new Error(`a foto do céu "${ceu}" não está na pasta da cena (ceus/${ceu}.jpg): rode o montar de novo`); }
  foto.colorSpace = THREE.SRGBColorSpace; foto.wrapS = THREE.RepeatWrapping; foto.generateMipmaps = false; foto.minFilter = foto.magFilter = THREE.LinearFilter;
  m.ceuMat.uniforms.tCeu.value = foto; m.ceuMat.uniforms.usaFoto.value = 1;
  m.ambiente(ambiente);
  return m;
}
