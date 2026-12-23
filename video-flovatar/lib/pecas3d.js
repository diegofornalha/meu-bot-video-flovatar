// pecas3d.js: o kit de peças dos mundos 3D (lib/vales/). Formas e peças prontas, todas por código (sem modelo nem imagem
// de fora), para um mundo novo ser montado como um cenário de teatro: paredes, colunas, telhado, móveis, potes, ruínas.
// Medidas em metros; uma pessoa tem 1,7 m. Cada peça nasce com o pé em (x, y, z) e a frente virada para +z (a câmera de
// sempre olha para -z); `giro` é em radianos em volta de y.
// Dois tipos de construtor: os que terminam em Geo devolvem só a forma (para instancias() e juntar() do fundo3d.js); os
// outros põem a peça no `pai` (um THREE.Group ou a cena do mundo) e devolvem o grupo dela.
// O fogo não mora aqui: tocha de parede e braseiro são do mundo (mundo.tocha() e mundo.braseiro(), no fundo3d.js), porque
// trazem a chama e a luz junto com a peça.
// Nada aqui toca no DOM ao importar (os testes montam os mundos no Node).
import { THREE, add, mat, liso, caixa, cil, esfera, cone, juntar, pintar, instancias, matChao, abrigado, superficie, superficies, rnd, ruido, fbmP, ruidoP, clamp, suave, lerp } from './fundo3d.js';

// —— números ——
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const degrau = (a, b, x) => suave((x - a) / (b - a));
const mod = (k, n) => ((k % n) + n) % n;
// sorteio de cada casa de uma grade (contas com inteiros: iguais em qualquer máquina)
const casa = (i, j, s) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul((s * 8191) | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const EIXO_Y = new THREE.Vector3(0, 1, 0), EIXO_Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion();
const distSeg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(x - ax - dx * k, y - ay - dy * k); };

// —— superfícies do kit (cada uma é feita na primeira peça que a usa; repetem sem emenda) ——
// lajes: cada casa da grade tem um ponto; o chão é da laje do ponto mais perto, e a junta fica onde duas empatam
const lajes = (u, v, n, s) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ci = mod(i + a, n), cj = mod(j + b, n), d = Math.hypot(x - (i + a + 0.2 + 0.6 * casa(ci, cj, s)), y - (j + b + 0.2 + 0.6 * casa(ci, cj, s + 1)));
    if (d < d1) { d2 = d1; d1 = d; id = ci * 57 + cj; } else if (d < d2) d2 = d; }
  return { borda: d2 - d1, id }; };
// furos redondos sorteados numa grade (uns maiores que os outros): 1 no fundo do furo, 0 fora
const furos = (u, v, n, sem, chance = 0.4) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let m = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ci = mod(i + a, n), cj = mod(j + b, n); if (casa(ci, cj, sem) > chance) continue;
    const r = 0.1 + 0.3 * casa(ci, cj, sem + 2) ** 2, d = Math.hypot(x - (i + a + 0.2 + 0.6 * casa(ci, cj, sem + 3)), (y - (j + b + 0.2 + 0.6 * casa(ci, cj, sem + 4))) * (0.75 + 0.5 * casa(ci, cj, sem + 5)));
    m = Math.max(m, 1 - degrau(r * 0.5, r, d)); }
  return m; };
const FEITIO = {
  // o reboco: as ondas largas da mão que alisou e o grão fino do barro (sem trinca: de perto, à luz da tocha, toda linha vira desenho)
  reboco: () => superficie(256, (u, v) => 0.5 + 0.5 * (fbmP(u, v, 4, 4, 160, 4) - 0.5) + 0.16 * (fbmP(u, v, 26, 26, 161, 3) - 0.5) + 0.05 * (ruidoP(u, v, 96, 96, 162) - 0.5),
    (u, v, h) => { const k = (0.9 + 0.18 * fbmP(u, v, 5, 5, 164, 4)) * (0.97 + 0.06 * ruidoP(u, v, 64, 64, 165)); return mix3([0.66, 0.57, 0.45], [0.75, 0.66, 0.53], fbmP(u, v, 3, 3, 166, 3)).map(x => x * k); }, 0.9),
  // a cantaria: o grão da pedra, os furos que o tempo abriu, manchas de líquen e o escuro que a chuva deixa escorrendo (ao longo de v)
  cantaria: () => { const poro = (u, v) => Math.max(furos(u, v, 17, 5, 0.16), 0.6 * furos(u, v, 43, 6, 0.2)), escorre = (u, v) => degrau(0.54, 0.8, fbmP(u, v, 20, 3, 174, 3));
    return superficie(512, (u, v) => 0.56 + 0.14 * (fbmP(u, v, 7, 7, 170, 4) - 0.5) + 0.16 * (fbmP(u, v, 40, 40, 171, 3) - 0.5) - 0.16 * poro(u, v),
      (u, v, h) => { const c = mix3([0.58, 0.54, 0.46], [0.74, 0.69, 0.58], fbmP(u, v, 5, 5, 172, 4)), liquen = degrau(0.57, 0.72, fbmP(u, v, 9, 9, 173, 3)) * 0.42, k = (1 - 0.2 * escorre(u, v)) * (1 - 0.14 * poro(u, v)) * (0.9 + 0.2 * h);
        return mix3(c, [0.60, 0.58, 0.34], liquen).map(x => x * k); }, 1.0); },
  laje: () => superficie(512, (u, v) => { const k = lajes(u, v, 5, 3); return degrau(0.006, 0.05, k.borda) * (0.7 + 0.22 * fbmP(u, v, 14, 14, 100 + k.id % 7) + 0.08 * ruidoP(u, v, 90, 90, 101)); },
    (u, v, h) => { const k = lajes(u, v, 5, 3), t = 0.88 + 0.2 * rnd(k.id * 2.3), c = mix3([0.52, 0.48, 0.41], [0.69, 0.64, 0.54], fbmP(u, v, 9, 9, 103, 4)), gasto = degrau(0.45, 0.8, fbmP(u, v, 5, 5, 105, 3)) * 0.14;
      return mix3([0.31, 0.27, 0.22], c.map(x => x * t * (1 + gasto)), degrau(0.004, 0.035, k.borda)); }, 2.0),
  // a palha: as fibras descem ao longo de v, em camadas que se cobrem
  palha: () => { const camada = (u, v) => mod(v * 4 + 0.32 * ruidoP(u, v, 14, 1, 112), 1);
    return superficie(256, (u, v) => 0.5 * fbmP(u, v, 84, 3, 110, 3) + 0.18 * ruidoP(u, v, 22, 2, 111) + 0.32 * camada(u, v),
      (u, v, h) => { const c = camada(u, v), k = (0.62 + 0.55 * fbmP(u, v, 84, 3, 110, 3)) * (0.55 + 0.45 * degrau(0, 0.22, c)) * (0.86 + 0.28 * fbmP(u, v, 5, 5, 113, 3));
        return mix3([0.50, 0.40, 0.22], [0.80, 0.69, 0.42], ruidoP(u, v, 40, 3, 114)).map(x => x * k); }, 2.2); },
  // o trançado: tiras que passam uma por cima, uma por baixo (16 × 16 tiras por repetição)
  esteira: () => { const tira = (u, v) => { const n = 16, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, deitada = (i + j) % 2 === 0, a = deitada ? fy : fx, b = deitada ? fx : fy;
      return { h: (0.3 + 0.7 * Math.sqrt(Math.sin(Math.PI * a))) * (0.62 + 0.38 * Math.sin(Math.PI * b)), deitada, id: deitada ? j : i + 40, a }; };
    return superficie(256, (u, v) => tira(u, v).h * (0.9 + 0.1 * ruidoP(u, v, 120, 120, 120)),
      (u, v, h) => { const k = tira(u, v), t = (0.82 + 0.3 * rnd(k.id * 1.9)) * (k.deitada ? 1.05 : 0.9) * (0.55 + 0.5 * h), f = 0.9 + 0.2 * (k.deitada ? ruidoP(u, v, 6, 150, 121) : ruidoP(u, v, 150, 6, 122));
        return [0.80 * t * f, 0.72 * t * f, 0.55 * t * f]; }, 2.4); },
  ferrugem: () => { const pite = (u, v) => degrau(0.56, 0.8, fbmP(u, v, 22, 22, 131, 3));
    return superficie(256, (u, v) => 0.75 * fbmP(u, v, 9, 9, 130, 4) + 0.25 - 0.4 * pite(u, v),
      (u, v, h) => { const c = mix3([0.23, 0.11, 0.06], [0.58, 0.29, 0.11], fbmP(u, v, 7, 7, 132, 4)), claro = degrau(0.6, 0.85, fbmP(u, v, 16, 16, 133, 3));
        return mix3(mix3(c, [0.72, 0.42, 0.16], claro * 0.6), [0.12, 0.07, 0.05], pite(u, v) * 0.8); }, 2.2); },
  // o azinhavre: bronze escuro com o verde em manchas largas (de longe lê como metal velho, não como brasa)
  azinhavre: () => { const verde = (u, v) => degrau(0.46, 0.66, fbmP(u, v, 5, 5, 141, 4) + 0.16 * (fbmP(u, v, 26, 26, 142, 2) - 0.5));
    return superficie(256, (u, v) => 0.5 + 0.3 * (fbmP(u, v, 9, 9, 140, 3) - 0.5) - 0.1 * verde(u, v),
      (u, v, h) => { const metal = mix3([0.33, 0.23, 0.12], [0.55, 0.40, 0.20], fbmP(u, v, 6, 6, 143, 4)), suj = degrau(0.5, 0.8, fbmP(u, v, 18, 18, 144, 3)) * 0.25;
        return mix3(metal.map(x => x * (1 - suj)), mix3([0.22, 0.40, 0.36], [0.44, 0.62, 0.54], fbmP(u, v, 14, 14, 145, 3)), verde(u, v) * 0.85); }, 0.9); },
  // a placa gravada: uma moldura riscada e fileiras de sinais (traços sorteados numa grade de 3 × 3 pontos: não são letras de verdade)
  ouro: () => { const sulco = (u, v) => { const borda = Math.min(u, 1 - u, v, 1 - v); let d = Math.abs(borda - 0.055);
      if (borda > 0.1) { const cols = 9, lins = 13, x = (u - 0.1) / 0.8 * cols, y = (v - 0.1) / 0.8 * lins, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
        for (let k = 0; k < 3; k++) { const s = i * 31 + j * 57 + k * 7, p = n => 0.2 + 0.3 * Math.floor(casa(i, j, s + n) * 3);
          d = Math.min(d, distSeg(fx, fy, p(1), p(2), p(3), p(4)) * 0.8 / cols); } }
      return d; };
    return superficie(256, (u, v) => 0.25 + 0.75 * degrau(0.002, 0.011, sulco(u, v)) - 0.06 * fbmP(u, v, 30, 30, 150, 2),
      (u, v, h) => mix3([0.50, 0.32, 0.08], [1.0, 0.95, 0.80], degrau(0.3, 0.9, h)).map(x => x * (0.9 + 0.12 * fbmP(u, v, 8, 8, 151, 3))), 2.4); },
};
const _kit = {};
/** Uma superfície do kit pelo nome ({ map, normalMap }), feita na primeira vez que é pedida: reboco (parede de adobe
 *  alisada, calma de perto), cantaria (pedra talhada antiga, com furos, líquen e o escorrido da chuva), laje (piso de
 *  pedras irregulares), palha (telhado: as fibras descem ao longo de v, em camadas), esteira (trançado de tiras),
 *  ferrugem (ferro carcomido), azinhavre (cobre e latão com o verde do tempo) e ouro (placa gravada: uma placa inteira
 *  de 0 a 1, não é para repetir). null se o nome não é do kit. */
export const superficieDoKit = nome => Object.hasOwn(FEITIO, nome) ? (_kit[nome] ||= FEITIO[nome]()) : null;
/** Todas as superfícies do kit de uma vez (para conferir; uma peça pede só a dela, com matKit). */
export function superficiesDoKit() { return Object.fromEntries(Object.keys(FEITIO).map(nome => [nome, superficieDoKit(nome)])); }
/** Material que reage à luz com uma superfície do kit ou do motor: matKit('laje'), matKit('palha', { cor: '#e8d8a8' }). */
export function matKit(nome, extra = {}) {
  const s = superficieDoKit(nome) || superficies()[nome], { cor = '#ffffff', ...resto } = extra;
  if (!s || !s.map) throw new Error(`superfície "${nome}" não existe (do kit: ${Object.keys(FEITIO).join(', ')}; do motor: terra, grama, pedra, adobe, madeira, pano, casca)`);
  return new THREE.MeshStandardMaterial({ color: cor, map: s.map, normalMap: s.normalMap, roughness: 0.92, metalness: 0, ...resto });
}
/** A madeira com o veio em pé (postes, tábuas verticais): o mesmo material, com a textura virada. */
export function emPe(m) { for (const k of ['map', 'normalMap']) { m[k] = m[k].clone(); m[k].center.set(0, 0); m[k].rotation = Math.PI / 2; m[k].needsUpdate = true; } return m; }
/** O barro dos potes: a cor de cada pote vem da instância (ou de `cor`). */
export const matBarro = (cor = '#ffffff') => liso(cor, { roughness: 0.62, side: THREE.DoubleSide });
/** O ouro das placas: metal que espelha o céu e o fogo, com as gravações em relevo; brilha um pouco por conta própria
 *  (para a luz dele aparecer mesmo na sombra). */
export const matOuro = (extra = {}) => { const s = superficieDoKit('ouro'); return new THREE.MeshStandardMaterial({ color: '#ffc85a', map: s.map, normalMap: s.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), metalness: 1, roughness: 0.3, emissive: '#8a5a10', emissiveIntensity: 0.3, ...extra }); };

// —— o lugar: chão, sombra de contato, abrigo ——
/** As linhas de uma malha de chão com mais de um lugar fino (para o `xs` e o `zs` do chao()): vão de `de` até `ate`
 *  (metros), uma a cada `passo` dentro de cada trecho de `finos` ([[a, b], …]) e cada vez mais afastadas para longe
 *  deles (`cresce` metros a mais por metro de distância, até `largo`). */
export function linhas(de, ate, finos = [], { passo = 0.7, cresce = 0.12, largo = 14 } = {}) {
  const dist = x => finos.length ? Math.min(...finos.map(([a, b]) => x < a ? a - x : x > b ? x - b : 0)) : 0, xs = [de]; let x = de;
  for (;;) { const p = Math.min(largo, passo + cresce * dist(x)); if (x + p * 1.5 >= ate) break; x += p; xs.push(x); }
  xs.push(ate); return xs;
}
/** O terreno de um mundo: uma malha de `tam` metros de lado em volta de `centro` [x, z], fina no meio e larga ao longe.
 *  altura(x, z) → y; solo(x, z, h) → { terra (0 = capim, 1 = terra batida), tom [r, g, b] que multiplica a textura }.
 *  Mundo com dois lugares afastados: em vez de `tam`, `n` e `centro`, dê as linhas da malha, `xs` e `zs` (de linhas()). */
export function chao(pai, { tam = 900, n = 300, centro = [0, 0], altura = () => 0, solo = () => ({ terra: 0, tom: [1, 1, 1] }), xs = null, zs = null } = {}) {
  const nx = xs ? xs.length - 1 : n, nz = zs ? zs.length - 1 : n, geo = new THREE.PlaneGeometry(2, 2, nx, nz).rotateX(-Math.PI / 2), esp = u => Math.sign(u) * (0.2 * Math.abs(u) + 0.8 * Math.abs(u) ** 3) * tam / 2;
  const p = geo.attributes.position, cores = new Float32Array(p.count * 3), terras = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = xs ? xs[i % (nx + 1)] : esp(p.getX(i)) + centro[0], z = zs ? zs[Math.floor(i / (nx + 1))] : esp(p.getZ(i)) + centro[1], h = altura(x, z), s = solo(x, z, h); p.setXYZ(i, x, h, z); cores.set(s.tom, i * 3); terras[i] = s.terra; }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3)); geo.setAttribute('terra', new THREE.BufferAttribute(terras, 1)); geo.computeVertexNormals();
  return add(pai, new THREE.Mesh(geo, matChao()), 0, 0, 0, false, true);
}
/** Manchas de sombra macia no chão, embaixo do que é pesado (dão peso às coisas onde o sol não chega): lista = [{ x, y,
 *  z, r (raio em metros), sz (achata em z) }]; y = a altura do chão ali. Chame por último, depois das peças. */
export function manchas(pai, lista, opacidade = 0.5) {
  if (!lista.length) return null;
  const m = instancias(pai, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: superficies().mancha, color: '#000000', transparent: true, opacity: opacidade, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    lista.map(k => ({ x: k.x, y: (k.y || 0) + 0.015, z: k.z, s: k.r, sz: k.sz ?? 1, giro: k.giro || 0 })), false, false);
  m.renderOrder = 1; return m;
}
/** Lugar coberto: tudo o que está em `obj` passa a receber só a fração k da luz do céu dentro da caixa [x0, x1, z0, z1]
 *  (abaixo de `teto`); fora dela, a luz inteira. Chame uma vez, com o salão montado: abrigar(palacio, { caixa, teto, k }). */
export function abrigar(obj, opcoes) {
  const vistos = new Set();
  obj.traverse(o => { for (const mt of [].concat(o.material || [])) if (mt.isMeshStandardMaterial && !vistos.has(mt)) { vistos.add(mt); abrigado(mt, opcoes); } });
  return obj;
}

// —— plantas (as formas do vale de Zaraenla, para instancias()) ——
/** Uma fita curva (folha de capim, de milho, de palmeira): pts = os pontos do meio; meias = a meia-largura em cada um;
 *  lado = [x, z], para onde a largura abre; dobra = quanto o meio sobe (folha em V); cor0 → cor1 do pé à ponta. */
export function fita(pts, meias, lado, { cor0 = '#ffffff', cor1 = cor0, cima = 0.6, dobra = 0 } = {}) {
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
/** Um tufo de capim: `folhas` folhas finas de até `alt` metros que saem do mesmo pé e se abrem `abre` metros. As cores
 *  (pé, ponta e a ponta de uma folha em cada três) trocam o capim verde pelo seco: { pe: '#5a4a20', ponta: '#c8b070', ponta2: '#e0cc90' }. */
export function tufo(sem, folhas, alt, abre, { pe = '#27400f', ponta = '#7c9c36', ponta2 = '#a8b04a' } = {}) {
  const gs = [];
  for (let k = 0; k < folhas; k++) {
    const a = k / folhas * Math.PI * 2 + rnd(sem + k) * 1.3, h = alt * (0.6 + rnd(sem + k * 3) * 0.6), cai = abre * (0.5 + rnd(sem + k * 5)), ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05, w = 0.016 + rnd(sem + k * 7) * 0.012;
    const pts = [0, 0.35, 0.7, 1].map(q => [ox + Math.cos(a) * cai * q * q, h * q * (1 - 0.18 * q * cai / abre), oz + Math.sin(a) * cai * q * q]);
    gs.push(fita(pts, [w, w * 0.85, w * 0.55, 0.002], [-Math.sin(a), Math.cos(a)], { cor0: pe, cor1: rnd(sem + k * 11) > 0.7 ? ponta2 : ponta, cima: 0.75 }));
  }
  return juntar(gs);
}
/** Um pé de milho de 2,4 m: o colmo, as folhas compridas que se dobram, a espiga e o pendão. */
export function peDeMilho(sem) {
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
/** Um punhado de `n` flores de uns 0,3 m: hastes finas com a flor aberta em cima (pétalas da cor pedida, miolo amarelo). */
export function flores(sem, petala, n = 5) {
  const gs = [];
  for (let k = 0; k < n; k++) {
    const a = rnd(sem + k) * 6.28, r = 0.03 + rnd(sem + k * 3) * 0.16, h = 0.22 + rnd(sem + k * 5) * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r, tomba = 0.5 + rnd(sem + k * 7) * 0.5;
    gs.push(fita([[x, 0, z], [x, h, z]], [0.006, 0.004], [1, 0], { cor0: '#2c4a14', cor1: '#5c7c2c', cima: 0.8 }));
    const flor = pintar(new THREE.CircleGeometry(0.05, 7), petala); flor.rotateX(-Math.PI / 2 + tomba * 0.6).rotateY(a).translate(x, h, z); gs.push(flor);
    const miolo = pintar(new THREE.CircleGeometry(0.018, 6), '#e8b820'); miolo.rotateX(-Math.PI / 2 + tomba * 0.6).rotateY(a).translate(x, h + 0.004, z); gs.push(miolo);
  }
  const g = juntar(gs), nor = g.attributes.normal; for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); return g;
}
/** A copa de uma árvore: `cartoes` cartões de folhagem em volta de alguns volumes (bolas = [[x, y, z, raio]]), todos
 *  iluminados como um volume só. Serve também de trepadeira num muro (bolas pequenas, em fila). Use com recorte('folhas'). */
export function copa(sem, cartoes, bolas, grande = 1) {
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
/** O tronco de `h` metros com os galhos que entram na copa (as mesmas bolas), e o miolo escuro que fecha a copa por dentro. */
export function tronco(bolas, h) {
  const gs = [pintar(cil(0.17, 0.33, h, 9, 1.2).translate(0, h / 2, 0), '#ffffff')], Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (const b of bolas) {
    const de = new THREE.Vector3(0, h * 0.82, 0), ate = new THREE.Vector3(b[0], b[1], b[2]), dir = ate.clone().sub(de), L = dir.length();
    const galho = pintar(cil(0.05, 0.13, L, 6, 1.2), '#ffffff'); q.setFromUnitVectors(Y, dir.normalize()); galho.applyMatrix4(m.compose(de.clone().addScaledVector(dir, L / 2), q, new THREE.Vector3(1, 1, 1))); gs.push(galho);
    gs.push(pintar(esfera(b[3] * 0.62, 10, 8).translate(b[0], b[1], b[2]), '#27381a'));
  }
  return juntar(gs);
}
/** Duas copas prontas para as árvores de sempre (5 m de altura): bolas para copa() e tronco(), com a altura do tronco. */
export const ARVORES = [{ bolas: [[0, 4.1, 0, 1.7], [-1.5, 3.5, 0.4, 1.3], [1.4, 3.6, -0.5, 1.35], [0.3, 3.4, 1.4, 1.2], [-0.2, 5.0, -0.6, 1.2]], h: 3.0 }, { bolas: [[0.2, 4.4, 0, 1.5], [-1.2, 3.7, -0.8, 1.2], [1.3, 3.9, 0.7, 1.25], [0, 3.3, -1.3, 1.05]], h: 3.2 }];
/** Uma palmeira de `h` metros: o tronco curvo em anéis e as palmas que se abrem e caem da coroa. Devolve { tronco, palmas }
 *  (tronco com mat('casca', { vertexColors: true }); palmas com recorte('palma', { vertexColors: true })). */
export function palmeiraGeo(sem, h = 6) {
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
/** Um arbusto seco de `alt` metros: galhos finos que se abrem do pé e se dividem (sem folhas). Use com liso('#ffffff', { vertexColors: true }). */
export function arbustoSecoGeo(sem, alt = 0.9, galhos = 9) {
  const gs = [], Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), um = new THREE.Vector3(1, 1, 1);
  const vara = (de, ate, r, cor) => { const dir = ate.clone().sub(de), L = dir.length(), g = pintar(cil(r * 0.5, r, L, 4, 1), cor); q.setFromUnitVectors(Y, dir.normalize()); g.applyMatrix4(m.compose(de.clone().addScaledVector(dir, L / 2), q, um)); gs.push(g); };
  for (let k = 0; k < galhos; k++) {
    const a = k / galhos * 6.283 + rnd(sem + k) * 0.9, abre = 0.35 + rnd(sem + k * 3) * 0.5, h = alt * (0.55 + rnd(sem + k * 5) * 0.45), pe = new THREE.Vector3(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04);
    const no = new THREE.Vector3(Math.cos(a) * abre * h * 0.5, h * 0.55, Math.sin(a) * abre * h * 0.5), cor = rnd(sem + k * 7) > 0.5 ? '#6a5a44' : '#84725a'; vara(pe, no, 0.014 * alt + 0.006, cor);
    for (let j = 0; j < 3; j++) { const b = a + (rnd(sem + k * 11 + j) - 0.5) * 1.8; vara(no, new THREE.Vector3(no.x + Math.cos(b) * h * 0.32, h * (0.8 + rnd(sem + k * 13 + j) * 0.25), no.z + Math.sin(b) * h * 0.32), 0.008 * alt + 0.003, cor); }
  }
  return juntar(gs);
}
/** Uma árvore seca de `alt` metros: o tronco torto e os galhos nus (a silhueta contra o céu). Use com mat('casca', { vertexColors: true }). */
export function arvoreSecaGeo(sem, alt = 4.5) {
  const gs = [], Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), um = new THREE.Vector3(1, 1, 1);
  const vara = (de, ate, r0, r1, n = 6) => { const dir = ate.clone().sub(de), L = dir.length(), g = pintar(cil(r1, r0, L, n, 1.2), '#ffffff'); q.setFromUnitVectors(Y, dir.normalize()); g.applyMatrix4(m.compose(de.clone().addScaledVector(dir, L / 2), q, um)); gs.push(g); };
  const galho = (de, dir, L, r, nivel, s) => { const ate = de.clone().addScaledVector(dir, L); vara(de, ate, r, r * 0.6, nivel ? 5 : 8); gs.push(pintar(esfera(r * 0.62, 6, 5).translate(ate.x, ate.y, ate.z), '#ffffff'));
    if (nivel >= 3) return; const n = nivel ? 2 : 3;
    for (let k = 0; k < n; k++) { const a = rnd(s + k * 3.1) * 6.283, abre = 0.45 + rnd(s + k * 5.3) * 0.5, d = dir.clone().multiplyScalar(0.75).add(new THREE.Vector3(Math.cos(a) * abre, 0.25 + rnd(s + k * 7.7) * 0.3, Math.sin(a) * abre)).normalize();
      galho(ate, d, L * (0.55 + rnd(s + k * 9.1) * 0.22), r * 0.55, nivel + 1, s * 1.7 + k * 13.3 + 1); } };
  galho(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.12, 1, 0.05).normalize(), alt * 0.42, alt * 0.045, 0, sem);
  return juntar(gs);
}
/** Uma acácia do deserto de `alt` metros, de copa chata em guarda-sol: o tronco curto que se abre em galhos compridos
 *  e a copa larga e rasa (a largura é 1,3 × a altura). Devolve { tronco, copa }: o tronco com mat('casca', { vertexColors:
 *  true }) e a copa com recorte('folhas', { vertexColors: true }); a cor da instância deixa a folha mais seca ou mais verde. */
export function acaciaGeo(sem = 1, alt = 4.5) {
  const gs = [], bolas = [], Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), um = new THREE.Vector3(1, 1, 1), topo = alt * 0.9;
  const vara = (de, ate, r0, r1, n = 6) => { const dir = ate.clone().sub(de), L = dir.length(), g = pintar(cil(r1, r0, L, n, 1.2), '#ffffff'); q.setFromUnitVectors(Y, dir.normalize()); g.applyMatrix4(m.compose(de.clone().addScaledVector(dir, L / 2), q, um)); gs.push(g);
    gs.push(pintar(esfera(r1 * 1.02, 6, 5).translate(ate.x, ate.y, ate.z), '#ffffff')); };
  const forca = new THREE.Vector3((rnd(sem) - 0.5) * 0.1 * alt, alt * 0.34, (rnd(sem + 1) - 0.5) * 0.1 * alt);
  vara(new THREE.Vector3(0, -0.2, 0), forca, alt * 0.05, alt * 0.036, 8);
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * 6.283 + rnd(sem + k * 3.1) * 1.1, abre = alt * (0.3 + rnd(sem + k * 5.3) * 0.17), ponta = new THREE.Vector3(forca.x + Math.cos(a) * abre, alt * (0.79 + rnd(sem + k * 7.7) * 0.05), forca.z + Math.sin(a) * abre);
    const meio = forca.clone().lerp(ponta, 0.52); meio.y += alt * 0.06;
    vara(forca, meio, alt * 0.03, alt * 0.02); vara(meio, ponta, alt * 0.02, alt * 0.011, 5); bolas.push([ponta.x, topo, ponta.z, alt * 0.19]);
    for (const j of [-1, 1]) { const b = a + j * (0.55 + rnd(sem + k * 11.3 + j) * 0.5), fim = new THREE.Vector3(meio.x + Math.cos(b) * abre * 0.6, alt * 0.82, meio.z + Math.sin(b) * abre * 0.6);
      vara(meio, fim, alt * 0.014, alt * 0.008, 4); bolas.push([fim.x, topo, fim.z, alt * 0.17]); }
  }
  bolas.push([forca.x, topo + alt * 0.02, forca.z, alt * 0.2]);
  const c = copa(sem * 3 + 7, 300, bolas, 0.6 * alt / 4.5), p = c.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, topo + (p.getY(i) - topo) * 0.45);      // a copa achatada
  return { tronco: juntar(gs), copa: c };
}
/** Uma tenda de duas águas (3,2 × 3,5 m, 2 m de altura): o pano com a barriga do peso, as pontas, a porta escura e as
 *  estacas. Use com mat('pano', { vertexColors: true, side: THREE.DoubleSide }); a cor de cada uma vem da instância.
 *  Opções: listras (quantas faixas escuras correm ao comprido em cada água do pano grosso; 0 = liso), cordas (true = os
 *  quatro estais das pontas, com as estacas fincadas no chão, e as estacas da barra do pano). */
export function tendaGeo({ listras = 0, cordas = false } = {}) {
  const a = 1.6, h = 2.05, l = 1.75, gs = [], escuro = new THREE.Color('#77695c');
  for (const lado of [-1, 1]) {
    let g = new THREE.PlaneGeometry(1, 1, 5, listras ? 4 * listras : 6); const p = g.attributes.position, t = g.attributes.uv, desce = [];
    for (let i = 0; i < p.count; i++) { const u = t.getX(i), s = 1 - t.getY(i), z = (u - 0.5) * 2 * l; desce.push(s);
      p.setXYZ(i, lado * a * s * (1 + 0.04 * Math.sin(Math.PI * u)), h * (1 - s) - 0.17 * Math.sin(Math.PI * s) * (0.6 + 0.4 * Math.sin(Math.PI * u)) - 0.06 * Math.sin(Math.PI * u) * (1 - s), z); t.setXY(i, u * 2 * l / 1.4, s * 2.6 / 1.4); }
    g.computeVertexNormals();
    if (listras) {      // cada faixa é uma fileira inteira de retalhos (a cor não escorre para a vizinha)
      const idx = g.index.array, s3 = []; for (let k = 0; k < idx.length; k += 3) { const m = (desce[idx[k]] + desce[idx[k + 1]] + desce[idx[k + 2]]) / 3; s3.push(m, m, m); }
      g = pintar(g.toNonIndexed(), '#ffffff'); const c = g.attributes.color;
      for (let i = 0; i < c.count; i++) if (Math.floor(s3[i] * 4 * listras) % 4 === 2) c.setXYZ(i, escuro.r, escuro.g, escuro.b);
    } else pintar(g, '#ffffff');
    gs.push(g);
  }
  const tri = (z, pts, cor, nz) => { const g = new THREE.BufferGeometry(), v = pts.flatMap(([x, y]) => [x, y, z]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, nz, 0, 0, nz, 0, 0, nz], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x / 1.4, y / 1.4]), 2)); return pintar(g, cor); };
  gs.push(tri(-l, [[a, 0], [-a, 0], [0, h - 0.06]], '#e8e8e8', -1), tri(l, [[-a, 0], [a, 0], [0, h - 0.06]], '#f4f4f4', 1), tri(l + 0.012, [[-0.52, 0], [0.52, 0], [0, 1.5]], '#14100c', 1));
  for (const z of [-l - 0.02, l + 0.03]) gs.push(pintar(cil(0.035, 0.04, h + 0.3, 5).translate(0, (h + 0.3) / 2, z), '#4a3a28'));
  if (cordas) {
    const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), um = new THREE.Vector3(1, 1, 1);
    const vara = (de, ate, r, cor) => { const A = new THREE.Vector3(...de), dir = new THREE.Vector3(...ate).sub(A), L = dir.length(); q.setFromUnitVectors(Y, dir.normalize()); gs.push(pintar(cil(r, r, L, 5, 0.6).applyMatrix4(m.compose(A.addScaledVector(dir, L / 2), q, um)), cor)); };
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) { const pe = [sx * 1.15, 0, sz * (l + 1.7)];
      vara([0, h + 0.22, sz * (l + 0.02)], [pe[0], 0.12, pe[2]], 0.011, '#b4a488');                                  // o estai, do alto do pau até a estaca
      vara([pe[0] + sx * 0.05, -0.08, pe[2] + sz * 0.07], [pe[0] - sx * 0.035, 0.24, pe[2] - sz * 0.05], 0.022, '#4a3a28'); }
    for (const sx of [-1, 1]) for (const z of [-l * 0.92, -l * 0.31, l * 0.31, l * 0.92]) vara([sx * (a + 0.07), -0.05, z], [sx * (a - 0.02), 0.17, z], 0.02, '#4a3a28');      // as estacas da barra
  }
  return juntar(gs);
}
/** Uma pedra facetada de raio 1 (escale na instância), com a forma amassada pelo ruído. det = 1 (seixo) a 3 (rocha lisa). */
export function pedraGeo(sem, det = 2) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + 0.56 * ruido(x * 1.6 + y * 1.1 + 5, z * 1.6 - y * 0.9 + 5, sem); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
}

// —— o acampamento e a água ——
/** Uma fogueira apagada (1,3 m de roda): a roda de pedras, os tocos queimados e a cinza no meio. Use com liso('#ffffff',
 *  { vertexColors: true, roughness: 0.95, flatShading: true }). O fogo aceso é do mundo: mundo.chama(x, y + 0.1, z) e
 *  mundo.luz(x, y + 0.7, z), que seguem o preset `fogo` do ambiente. */
export function fogueiraGeo(sem = 1) {
  const gs = [pintar(new THREE.CircleGeometry(0.52, 16).rotateX(-Math.PI / 2).translate(0, 0.014, 0), '#77716a'), pintar(new THREE.CircleGeometry(0.27, 12).rotateX(-Math.PI / 2).translate(0.03, 0.02, -0.02), '#a09a92')];
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + rnd(sem + k) * 0.3, r = 0.57 + rnd(sem + k * 3) * 0.07, s = 0.1 + rnd(sem + k * 5) * 0.06;
    gs.push(pintar(pedraGeo(sem + k * 7, 1).scale(s * 1.25, s * 0.8, s).rotateY(rnd(sem + k * 9) * 6.283).translate(Math.cos(a) * r, s * 0.42, Math.sin(a) * r), ['#9a9082', '#857c70', '#a89e8e', '#6e665c'][k % 4])); }
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + rnd(sem + k * 11) * 0.8, L = 0.42 + rnd(sem + k * 13) * 0.22, r = 0.034 + rnd(sem + k * 15) * 0.02;
    gs.push(pintar(cil(r * 0.8, r, L, 6, 0.4).rotateZ(Math.PI / 2 - 0.22).translate(L * 0.42, 0.05 + L * 0.1, 0).rotateY(a), k % 2 ? '#2a2420' : '#3c332c')); }
  return juntar(gs);
}
/** Uma trouxa de pano amarrada em cima (0,55 m de largura e 0,45 de altura): o saco bojudo assentado no chão, o nó e as
 *  duas pontas. Use com mat('pano', { vertexColors: true }); a cor de cada uma vem da instância. */
export function trouxaGeo(sem = 1) {
  const g = new THREE.SphereGeometry(0.27, 14, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.9 + 0.24 * ruido(x * 6 + 3, z * 6 + y * 4 + 3, sem), aperta = 1 - 0.55 * suave((y - 0.08) / 0.19);
    p.setXYZ(i, x * k * aperta, Math.max(-0.13, y * 0.78) + 0.13 + 0.07 * suave((y - 0.08) / 0.19), z * k * aperta); }
  g.computeVertexNormals(); const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 1.2, t.getY(i) * 0.6);
  const gs = [pintar(g, '#ffffff'), pintar(esfera(0.055, 8, 6).scale(1.2, 0.8, 1).translate(0, 0.42, 0), '#dcdcdc')];
  for (const s of [-1, 1]) gs.push(pintar(cone(0.045, 0.16, 5).rotateZ(s * 1.9).translate(s * 0.1, 0.45, 0.01 * s), '#e6e6e6'));
  return juntar(gs);
}
/** Uma esteira ou manta enrolada, deitada ao longo de x: `comp` metros de comprimento e `raio` de grossura, com as duas
 *  voltas de corda. Use com matKit('esteira', { vertexColors: true }) ou mat('pano', { vertexColors: true }). */
export function roloGeo(comp = 0.9, raio = 0.13) {
  const gs = [pintar(cil(raio, raio, comp, 14, 0.5).rotateZ(Math.PI / 2).translate(0, raio, 0), '#ffffff')];
  for (const s of [-1, 1]) gs.push(pintar(new THREE.TorusGeometry(raio + 0.006, 0.012, 5, 14).rotateY(Math.PI / 2).translate(s * comp * 0.28, raio, 0), '#8a7256'));
  return juntar(gs);
}
/** A água de um rio, de um lago ou do mar: um espelho de `larg` (x) × `comp` (z) metros com o meio em (x, y, z), com
 *  ondas pequenas que correm e o céu refletido. É plana: o leito é o chão que desce abaixo dela. Para ela correr com o
 *  tempo do vídeo: mundo.aCadaQuadro.push(agua.userData.corre). Opções: cor, onda (o tamanho da onda, em metros),
 *  relevo (quanto a onda marca o reflexo) e corre ([u, v]: a velocidade, em ondas por segundo). Devolve a malha. */
export function agua(pai, x, y, z, { larg = 200, comp = 200, cor = '#1d6f78', onda = 7, relevo = 0.4, corre = [0.011, 0.019] } = {}) {
  const n = superficies().onda.clone(); n.repeat.set(larg / onda, comp / onda); n.needsUpdate = true;
  const o = add(pai, new THREE.Mesh(new THREE.PlaneGeometry(larg, comp).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.07, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(relevo, relevo), envMapIntensity: 1.5 })), x, y, z, false, true);
  o.userData.corre = t => n.offset.set(t * corre[0], t * corre[1]); return o;
}

// —— arquitetura ——
// os trechos de parede livres na faixa de altura [y0, y1]: o que sobra de -larg/2 a larg/2 tirando os vãos que cruzam a faixa
function trechosLivres(larg, vaos, y0, y1) {
  const cortes = vaos.filter(v => (v.y || 0) < y1 - 1e-3 && (v.y || 0) + v.h > y0 + 1e-3).map(v => [v.x - v.w / 2, v.x + v.w / 2]).sort((a, b) => a[0] - b[0]), livres = []; let x = -larg / 2;
  for (const [a, b] of cortes) { if (a > x + 0.02) livres.push([x, a]); x = Math.max(x, b); }
  if (larg / 2 > x + 0.02) livres.push([x, larg / 2]); return livres;
}
/** A forma de uma parede de `larg` × `alt` metros e `esp` de grossura, em pé no plano xy (o meio em x = 0, a base em
 *  y = 0), com vãos: vaos = [{ x (o meio do vão), y (a base dele; 0 ou nada = porta), w, h }]. A textura repete a cada
 *  `uv` metros; `chanfro` amacia as quinas (pegam luz). Os vãos não podem encostar nas pontas nem uns nos outros. */
export function paredeGeo(larg, alt, esp, vaos = [], { uv = 2.2, chanfro = 0.03 } = {}) {
  const s = new THREE.Shape(), x0 = -larg / 2, portas = vaos.filter(v => !(v.y > 0)).sort((a, b) => a.x - b.x);
  s.moveTo(x0, 0);
  for (const v of portas) { const a = v.x - v.w / 2, b = v.x + v.w / 2; s.lineTo(a, 0); s.lineTo(a, v.h); s.lineTo(b, v.h); s.lineTo(b, 0); }
  s.lineTo(-x0, 0); s.lineTo(-x0, alt); s.lineTo(x0, alt); s.closePath();
  for (const v of vaos) if (v.y > 0) { const h = new THREE.Path(), a = v.x - v.w / 2, b = v.x + v.w / 2; h.moveTo(a, v.y); h.lineTo(b, v.y); h.lineTo(b, v.y + v.h); h.lineTo(a, v.y + v.h); h.closePath(); s.holes.push(h); }
  return extrudar(s, esp, uv, chanfro);
}
function extrudar(forma, esp, uv, chanfro = 0) {
  const g = new THREE.ExtrudeGeometry(forma, { depth: esp - 2 * chanfro, bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelOffset: -chanfro, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -(esp - 2 * chanfro) / 2); const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) / uv, t.getY(i) / uv);
  return g;
}
/** A empena: o triângulo de parede que fecha a ponta de um telhado de duas águas (`larg` na base, `alt` até a cumeeira). */
export function empenaGeo(larg, alt, esp, { uv = 2.2 } = {}) {
  const s = new THREE.Shape(); s.moveTo(-larg / 2, 0); s.lineTo(larg / 2, 0); s.lineTo(0, alt); s.closePath(); return extrudar(s, esp, uv, 0);
}
/** Uma parede de adobe pronta: (x, y, z) = o meio da base; corre ao longo de x (giro a vira). Opções: larg, alt, esp
 *  (0,6: parede grossa), vaos (como em paredeGeo), rodape (altura da base de blocos de pedra; 0 = sem), friso ({ y, alt,
 *  cor }: uma faixa pintada lisa), madeira (true = verga em cima de cada vão e peitoril nas janelas), cor, superficie
 *  ('reboco' = alisada, para ver de perto; 'adobe' = a do motor, com trincas, para o que fica longe). Devolve o grupo. */
export function parede(pai, x, y, z, { larg = 6, alt = 3, esp = 0.6, vaos = [], giro = 0, cor = '#f3e3c8', rodape = 0.8, friso = null, madeira = true, uv = 2.6, superficie: sup = 'reboco' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  add(g, new THREE.Mesh(paredeGeo(larg, alt, esp, vaos, { uv }), matKit(sup, { cor })));
  const faixa = (y0, h, grossura, material, uvF) => { for (const [a, b] of trechosLivres(larg, vaos, y0, y0 + h)) add(g, new THREE.Mesh(caixa(b - a, h, grossura, uvF), material), (a + b) / 2, y0 + h / 2, 0); };
  if (rodape > 0) faixa(0, rodape, esp + 0.14, mat('pedra', { cor: '#d8cfc0' }), 1.6);
  if (friso) faixa(friso.y, friso.alt, esp + 0.03, liso(friso.cor || '#a8452c', { roughness: 0.85 }), 1);
  if (madeira) { const pau = mat('madeira', { cor: '#8f6c48' });
    for (const v of vaos) { add(g, new THREE.Mesh(caixa(v.w + 0.56, 0.24, esp + 0.1, 1.2), pau), v.x, (v.y || 0) + v.h + 0.05, 0);
      if (v.y > 0) add(g, new THREE.Mesh(caixa(v.w + 0.3, 0.1, esp + 0.12, 1.2), pau), v.x, v.y - 0.02, 0); } }
  return g;
}
/** Um pilar de madeira: (x, y, z) = o pé. Opções: alt (4,2), raio (0,17), base (o bloco de pedra em que ele se apoia),
 *  capitel (o calço de madeira deitado em que a viga descansa: 'x' ou 'z' = para onde ele corre; null = sem), cor. */
export function colunaDeMadeira(pai, x, y, z, { alt = 4.2, raio = 0.17, base = true, capitel = 'x', cor = '#b08a60' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); const hb = base ? 0.3 : 0, hc = capitel ? 0.2 : 0;
  if (base) { add(g, new THREE.Mesh(caixa(raio * 3.4, hb, raio * 3.4, 1.2), mat('pedra', { cor: '#cfc6b4' })), 0, hb / 2, 0); add(g, new THREE.Mesh(cil(raio * 1.25, raio * 1.4, 0.08, 14, 0.8), liso('#8a8172')), 0, hb + 0.04, 0); }
  add(g, new THREE.Mesh(cil(raio * 0.88, raio, alt - hb - hc, 14, 1.1), emPe(mat('madeira', { cor }))), 0, hb + (alt - hb - hc) / 2, 0);
  if (capitel) { const c = add(g, new THREE.Mesh(caixa(raio * 6.4, hc, raio * 2.5, 1.2), mat('madeira', { cor })), 0, alt - hc / 2, 0); if (capitel === 'z') c.rotation.y = Math.PI / 2; }
  return g;
}
/** Uma viga de madeira de [de] até [para] (o meio de cada ponta, em metros): a seção tem `larg` × `alt` (0,24 × 0,3), e
 *  o veio corre ao comprido em qualquer direção. `rolica: true` = um pau roliço de diâmetro `larg`. Serve de viga,
 *  tirante, escora, pendural e caibro: viga(salao, [-6, 4.4, 0], [6, 4.4, 0]). */
export function viga(pai, de, para, { larg = 0.24, alt = 0.3, cor = '#a07a52', rolica = false } = {}) {
  const A = new THREE.Vector3(...de), B = new THREE.Vector3(...para), L = A.distanceTo(B), dir = B.clone().sub(A).normalize();
  const lado = Math.abs(dir.y) > 0.999 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3().crossVectors(dir, EIXO_Y).normalize(), cima = new THREE.Vector3().crossVectors(lado, dir);
  const o = add(pai, new THREE.Mesh(rolica ? cil(larg / 2, larg / 2, L, 9, 1.2).rotateZ(-Math.PI / 2) : caixa(L, alt, larg, 1.2), rolica ? emPe(mat('madeira', { cor })) : mat('madeira', { cor })), (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, cima, lado)); return o;
}
/** Uma coluna de pedra em tambores: (x, y, z) = o pé. Opções: alt (3,4), raio (0,32), tambores (4), capitel (a laje
 *  quadrada em cima), cor. Para a ruína: tocoDeColuna() e colunaCaida(). */
export function colunaDePedra(pai, x, y, z, { alt = 3.4, raio = 0.32, tambores = 4, capitel = true, cor = '#e8dfcc', sem = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); const pedra = matKit('cantaria', { cor, roughness: 0.96 }), hb = 0.26, hc = capitel ? 0.24 : 0, ht = (alt - hb - hc) / tambores;
  add(g, new THREE.Mesh(caixa(raio * 2.9, hb, raio * 2.9, 1.4), pedra), 0, hb / 2, 0);
  for (let k = 0; k < tambores; k++) { const r = raio * (1 - 0.1 * k / tambores), t = add(g, new THREE.Mesh(cil(r * 0.965, r, ht - 0.015, 18, 1.4), pedra), 0, hb + ht * (k + 0.5), 0); t.rotation.y = rnd(sem + k * 3) * 6; }
  if (capitel) add(g, new THREE.Mesh(caixa(raio * 2.8, hc, raio * 2.8, 1.4), pedra), 0, alt - hc / 2, 0);
  return g;
}
/** Um tambor de coluna com uma ponta quebrada (o topo sobe e desce `quebra` metros). O eixo é y, a base em y = 0. */
export function tamborQuebradoGeo(raio, alt, sem, quebra = 0.3) {
  const g = new THREE.CylinderGeometry(raio * 0.97, raio, alt, 18, 1).translate(0, alt / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > alt * 0.5) { const x = p.getX(i), z = p.getZ(i); p.setY(i, alt - quebra * (0.15 + 0.85 * ruido(x * 3.1 / raio + 7, z * 3.1 / raio + 7, sem)) * (0.6 + 0.4 * (x / raio))); }
  g.computeVertexNormals(); const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 6.28 * raio / 1.4, t.getY(i) * alt / 1.4); return g;
}
/** O toco de uma coluna que caiu: a base e um ou dois tambores, o de cima quebrado. (x, y, z) = o pé; alt = a altura que sobrou. */
export function tocoDeColuna(pai, x, y, z, { alt = 1.2, raio = 0.32, cor = '#e8dfcc', sem = 1, giro = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pedra = matKit('cantaria', { cor, roughness: 0.96 }), hb = 0.26, h1 = Math.min(0.75, (alt - hb) * 0.55);
  add(g, new THREE.Mesh(caixa(raio * 2.9, hb, raio * 2.9, 1.4), pedra), 0, hb / 2 - 0.04, 0);
  add(g, new THREE.Mesh(cil(raio * 0.985, raio, h1 - 0.015, 18, 1.4), pedra), 0, hb - 0.04 + h1 / 2, 0);
  add(g, new THREE.Mesh(tamborQuebradoGeo(raio * 0.975, alt - hb - h1, sem, Math.min(0.35, (alt - hb - h1) * 0.7)), pedra), 0, hb - 0.04 + h1, 0);
  return g;
}
/** Uma coluna caída: os tambores deitados em fila no chão, meio enterrados e um pouco fora de linha. (x, y, z) = onde
 *  começa a fila; ela corre para +x (giro a vira). Opções: comp (o comprimento total), raio, sem. */
export function colunaCaida(pai, x, y, z, { comp = 3.2, raio = 0.32, cor = '#e8dfcc', sem = 1, giro = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pedra = matKit('cantaria', { cor, roughness: 0.96 }); let s = 0, k = 0;
  while (s < comp - 0.3) { const L = Math.min(comp - s, 0.7 + rnd(sem + k * 3) * 0.5), ultimo = s + L >= comp - 0.3, geo = ultimo || k === 0 ? tamborQuebradoGeo(raio, L, sem + k, 0.22) : cil(raio * 0.97, raio, L, 18, 1.4).translate(0, L / 2, 0);
    const t = add(g, new THREE.Mesh(geo, pedra), s + (k === 0 ? L : 0), raio * (0.72 + rnd(sem + k * 5) * 0.12), (rnd(sem + k * 7) - 0.5) * 0.3 * (k ? 1 : 0));
    t.quaternion.setFromAxisAngle(EIXO_Y, (rnd(sem + k * 9) - 0.5) * 0.24).multiply(Q.setFromAxisAngle(EIXO_Z, k === 0 ? Math.PI / 2 : -Math.PI / 2)).multiply(Q.setFromAxisAngle(EIXO_Y, rnd(sem + k * 13) * 6));
    s += L + 0.06 + rnd(sem + k * 11) * 0.3; k++; }
  return g;
}
/** Uma água de telhado de palha, deitada: desce de x = 0 (a cumeeira) até x = desce, com `comp` metros ao longo de z (o
 *  meio em z = 0), em `faixas` camadas que se cobrem como escamas. Use com matKit('palha'). O telhadoDePalha() a põe no lugar. */
export function aguaDePalhaGeo(desce, comp, { faixas = 6, esp = 0.2, uv = 1.5 } = {}) {
  const pos = [], uvs = [], passo = desce / faixas;
  const quad = (a, b, c, d, ua, ub, uc, ud) => { for (const [p, t] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { pos.push(...p); uvs.push(t[0] / uv, t[1] / uv); } };
  for (let k = 0; k < faixas; k++) {
    const s0 = Math.max(0, k * passo - passo * 0.22), s1 = (k + 1) * passo, z0 = -comp / 2, z1 = comp / 2, h0 = esp * 0.32, h1 = esp;      // cada camada é uma cunha: fina em cima, grossa na ponta de baixo
    quad([s0, h0, z1], [s1, h1, z1], [s1, h1, z0], [s0, h0, z0], [z1, s0], [z1, s1], [z0, s1], [z0, s0]);                                  // a face de cima (as fibras descem)
    quad([s1, h1, z1], [s1, 0, z1], [s1, 0, z0], [s1, h1, z0], [z1, s1], [z1, s1 + h1], [z0, s1 + h1], [z0, s1]);                      // a testa da camada
    quad([s0, 0, z0], [s1, 0, z0], [s1, 0, z1], [s0, 0, z1], [z0, s0], [z0, s1], [z1, s1], [z1, s0]);                                    // por baixo (o forro)
    quad([s0, 0, z1], [s1, 0, z1], [s1, h1, z1], [s0, h0, z1], [s0, 0], [s1, 0], [s1, h1], [s0, h0]);                                    // as duas pontas
    quad([s1, 0, z0], [s0, 0, z0], [s0, h0, z0], [s1, h1, z0], [s1, 0], [s0, 0], [s0, h0], [s1, h1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals(); return g;
}
/** Um telhado de palha de duas águas, com o madeiramento por baixo (cumeeira, caibros e terças de pau roliço).
 *  (x, y, z) = o meio do retângulo do alto das paredes; a cumeeira corre ao longo de z. Opções: larg (o vão em x, de fora
 *  a fora das paredes), comp (ao longo de z, já com o que passa das empenas), alt (da cumeeira acima das paredes),
 *  beiral (quanto a palha passa da parede), cor, forro (a cor por baixo). Devolve o grupo (cobertura e madeira lançam sombra). */
export function telhadoDePalha(pai, x, y, z, { larg = 8, comp = 10, alt = 2.4, beiral = 0.7, giro = 0, cor = '#efe0b4', madeira = '#8a6a48' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  const ang = Math.atan2(alt, larg / 2), desce = (larg / 2 + beiral) / Math.cos(ang), palha = matKit('palha', { cor, roughness: 1 }), pau = mat('madeira', { cor: madeira });
  const agua = aguaDePalhaGeo(desce, comp, { faixas: Math.max(4, Math.round(desce / 0.85)) });
  for (const lado of [1, -1]) {
    const a = add(g, new THREE.Mesh(agua, palha), 0, alt + 0.05, 0); a.rotation.set(0, lado > 0 ? 0 : Math.PI, -ang, 'YXZ');
    const n = Math.max(2, Math.round(comp / 0.95));      // os caibros descem a água; as terças atravessam por baixo deles
    for (let k = 0; k <= n; k++) { const c = add(g, new THREE.Mesh(cil(0.045, 0.055, desce - 0.1, 6, 1.2), pau), lado * (desce / 2) * Math.cos(ang), alt - (desce / 2) * Math.sin(ang) - 0.02, -comp / 2 + 0.12 + k * (comp - 0.24) / n); c.rotation.z = lado * (Math.PI / 2 - ang); }
    for (const q of [0.3, 0.62, 0.9]) { const s = q * (larg / 2) / Math.cos(ang); add(g, new THREE.Mesh(cil(0.06, 0.07, comp - 0.1, 7, 1.2).rotateX(Math.PI / 2), pau), lado * s * Math.cos(ang), alt - s * Math.sin(ang) - 0.12, 0); }
  }
  add(g, new THREE.Mesh(cil(0.1, 0.11, comp - 0.06, 8, 1.2).rotateX(Math.PI / 2), pau), 0, alt - 0.16, 0);                       // a cumeeira de madeira
  add(g, new THREE.Mesh(cil(0.2, 0.2, comp + 0.1, 10, 1.5).rotateX(Math.PI / 2), palha), 0, alt + 0.17, 0);                      // o rolo de palha que fecha o alto
  return g;
}
/** Degraus de pedra que descem para +z: (x, y, z) = o meio da borda do piso de cima. Opções: larg, n (quantos pisos
 *  entre os dois níveis), espelho (a altura de cada um: o desnível é (n + 1) × espelho), piso (a fundura de cada um), giro. */
export function degraus(pai, x, y, z, { larg = 3, n = 2, espelho = 0.15, piso = 0.4, giro = 0, material = null } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const m = material || matKit('laje', { cor: '#e6dccb' }), H = (n + 1) * espelho;
  for (let k = 1; k <= n; k++) add(g, new THREE.Mesh(caixa(larg, H - k * espelho + 0.3, piso + 0.02, 1.6), m), 0, -k * espelho - (H - k * espelho + 0.3) / 2, (k - 0.5) * piso);
  return g;
}
/** Um estrado baixo de pedra com um degrau em volta (para o trono): (x, y, z) = o meio da base; o fundo encosta na
 *  parede de trás. Opções: larg (4,4), prof (2,6), alt (0,4), degrau (0,45: a largura do degrau na frente e dos lados). */
export function estrado(pai, x, y, z, { larg = 4.4, prof = 2.6, alt = 0.4, degrau: d = 0.45, giro = 0, cor = '#e2d6c2' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const m = matKit('laje', { cor }), borda = mat('pedra', { cor: '#d6ccb8' });
  add(g, new THREE.Mesh(caixa(larg + 2 * d, alt / 2, prof + d, 1.6), borda), 0, alt / 4, d / 2);
  add(g, new THREE.Mesh(caixa(larg, alt, prof, 1.6), borda), 0, alt / 2, 0);
  add(g, new THREE.Mesh(caixa(larg - 0.04, 0.03, prof - 0.04, 2.6), m), 0, alt + 0.012, 0);
  return g;
}

// —— móveis e coisas da casa ——
/** Um trono simples de madeira (um rei que trabalha a terra com o seu povo, não um castelo): (x, y, z) = o pé; a frente
 *  olha para +z. Assento a 0,52 m, encosto de tábuas até `alt` (1,9), braços, e uma manta dobrada da cor `manta`. */
export function trono(pai, x, y, z, { giro = 0, alt = 1.9, larg = 1.1, cor = new THREE.Color(1.55, 1.3, 1.0), manta = '#c9a046' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  const pau = mat('madeira', { cor }), emPeM = emPe(mat('madeira', { cor })), claro = emPe(mat('madeira', { cor: new THREE.Color(cor).multiplyScalar(1.25) })), P = 0.76, as = 0.52;
  add(g, new THREE.Mesh(caixa(larg, 0.1, P, 1.2), pau), 0, as - 0.05, 0);                                                              // o assento
  for (const sx of [-1, 1]) { add(g, new THREE.Mesh(caixa(0.12, as - 0.1, 0.12, 1.2), emPeM), sx * (larg / 2 - 0.06), (as - 0.1) / 2, P / 2 - 0.06);      // as pernas da frente
    add(g, new THREE.Mesh(caixa(0.12, alt, 0.12, 1.2), emPeM), sx * (larg / 2 - 0.06), alt / 2, -P / 2 + 0.06);                          // os montantes do encosto
    add(g, new THREE.Mesh(caixa(0.07, 0.3, P - 0.2, 1.2), pau), sx * (larg / 2 - 0.045), as + 0.15, 0.03);                               // a lateral do braço
    add(g, new THREE.Mesh(caixa(0.15, 0.06, P + 0.04, 1.2), pau), sx * (larg / 2 - 0.045), as + 0.33, 0.02); }                           // o apoio do braço
  add(g, new THREE.Mesh(caixa(larg - 0.24, 0.16, 0.05, 1.2), pau), 0, as - 0.2, P / 2 - 0.07);                                           // a saia da frente
  const n = 4, lt = (larg - 0.26) / n;
  for (let k = 0; k < n; k++) add(g, new THREE.Mesh(caixa(lt - 0.014, alt - as - 0.2, 0.045, 1.2), k % 2 ? emPeM : claro), -larg / 2 + 0.13 + (k + 0.5) * lt, as + (alt - as - 0.2) / 2, -P / 2 + 0.06);
  add(g, new THREE.Mesh(caixa(larg + 0.18, 0.17, 0.16, 1.2), pau), 0, alt - 0.03, -P / 2 + 0.06);                                        // a travessa do alto
  const pano = mat('pano', { cor: manta, side: THREE.DoubleSide });
  add(g, new THREE.Mesh(caixa(larg - 0.3, 0.035, P - 0.1, 0.7), pano), 0, as + 0.018, 0.02);                                             // a manta no assento
  add(g, new THREE.Mesh(caixa(larg - 0.3, 0.3, 0.03, 0.7), pano), 0, as - 0.13, P / 2 - 0.025);                                          // a ponta dela caindo na frente
  add(g, new THREE.Mesh(caixa(larg * 0.46, alt - as - 0.16, 0.03, 0.7), pano), 0, as + (alt - as - 0.16) / 2 + 0.02, -P / 2 + 0.1);      // e a faixa que sobe pelo encosto
  return g;
}
/** Uma esteira trançada no chão: (x, y, z) = o meio. Opções: larg (1,8), comp (2,6), giro, cor. */
export function esteira(pai, x, y, z, { larg = 1.8, comp = 2.6, giro = 0, cor = '#e6dcc4' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  add(g, new THREE.Mesh(caixa(larg, 0.022, comp, 0.8), matKit('esteira', { cor })), 0, 0.012, 0, false, true);
  for (const s of [-1, 1]) add(g, new THREE.Mesh(caixa(larg, 0.026, 0.07, 0.8), matKit('esteira', { cor: '#8a7250' })), 0, 0.014, s * (comp / 2 - 0.03), false, true);
  return g;
}
/** Um banco de tábua: (x, y, z) = o pé, no meio; corre ao longo de x. Assento a 0,46 m. Opções: larg (1,5), giro, cor. */
export function banco(pai, x, y, z, { larg = 1.5, giro = 0, cor = '#a07c54' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pau = mat('madeira', { cor });
  add(g, new THREE.Mesh(caixa(larg, 0.06, 0.34, 1.2), pau), 0, 0.43, 0);
  for (const s of [-1, 1]) add(g, new THREE.Mesh(caixa(0.06, 0.4, 0.3, 1.2), emPe(mat('madeira', { cor }))), s * (larg / 2 - 0.2), 0.2, 0);
  add(g, new THREE.Mesh(caixa(larg - 0.4, 0.08, 0.05, 1.2), pau), 0, 0.22, 0);
  return g;
}
/** Uma mesa baixa (para sentar no chão em volta): (x, y, z) = o pé, no meio. Opções: larg (1,3), prof (0,75), alt (0,42), giro, cor. */
export function mesaBaixa(pai, x, y, z, { larg = 1.3, prof = 0.75, alt = 0.42, giro = 0, cor = '#a07c54' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pau = mat('madeira', { cor }), pe = emPe(mat('madeira', { cor }));
  for (let k = 0; k < 3; k++) add(g, new THREE.Mesh(caixa(larg, 0.05, prof / 3 - 0.012, 1.2), pau), 0, alt - 0.025, (k - 1) * prof / 3);
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) add(g, new THREE.Mesh(caixa(0.08, alt - 0.05, 0.08, 1.2), pe), sx * (larg / 2 - 0.1), (alt - 0.05) / 2, sz * (prof / 2 - 0.09));
    add(g, new THREE.Mesh(caixa(0.05, 0.07, prof - 0.26, 1.2), pau), sx * (larg / 2 - 0.1), alt - 0.12, 0); }
  return g;
}
const POTES = {
  bojudo: [[0.001, 0], [0.16, 0], [0.26, 0.14], [0.3, 0.32], [0.25, 0.5], [0.15, 0.6], [0.13, 0.66], [0.17, 0.72]],            // 0,72 m: o pote de água
  jarro: [[0.001, 0], [0.11, 0], [0.2, 0.18], [0.24, 0.42], [0.2, 0.66], [0.1, 0.82], [0.08, 0.94], [0.12, 1.0]],             // 1 m: alto, de gargalo
  tigela: [[0.001, 0], [0.09, 0], [0.2, 0.07], [0.26, 0.16], [0.27, 0.19], [0.25, 0.19], [0.19, 0.09], [0.001, 0.035]],        // 0,19 m: rasa
};
/** A forma de um pote de barro: tipo = 'bojudo' (0,72 m de altura), 'jarro' (1 m) ou 'tigela' (0,19 m). Use com matBarro(). */
export function poteGeo(tipo = 'bojudo') {
  if (!POTES[tipo]) throw new Error(`pote "${tipo}" não existe (há: ${Object.keys(POTES).join(', ')})`);
  return new THREE.LatheGeometry(POTES[tipo].map(([x, y]) => new THREE.Vector2(x, y)), 16);
}
/** Um pote de barro: (x, y, z) = onde ele se apoia. Opções: tipo, s (escala), cor. Para muitos, use instancias(pai, poteGeo(tipo), matBarro(), itens). */
export function pote(pai, x, y, z, { tipo = 'bojudo', s = 1, cor = '#b5673c', giro = 0 } = {}) {
  const p = add(pai, new THREE.Mesh(poteGeo(tipo), matBarro(cor)), x, y, z); p.scale.setScalar(s); p.rotation.y = giro; return p;
}
/** A forma de um cesto trançado (0,6 m de boca, 0,4 m de altura). Use com matKit('esteira'). */
export function cestoGeo() {
  const g = new THREE.LatheGeometry([[0.001, 0], [0.2, 0], [0.27, 0.2], [0.3, 0.37], [0.315, 0.4], [0.29, 0.4], [0.26, 0.2], [0.19, 0.03], [0.001, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 18), t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 2, t.getY(i) * 1); return g;
}
/** Um cesto: (x, y, z) = onde se apoia. Opções: s (escala), cheio ('milho', 'frutas' ou null = vazio), cor. */
export function cesto(pai, x, y, z, { s = 1, cheio = null, cor = '#e8cf96', giro = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; g.scale.setScalar(s); pai.add(g);
  add(g, new THREE.Mesh(cestoGeo(), matKit('esteira', { cor, side: THREE.DoubleSide })));
  if (cheio) { const cores = cheio === 'milho' ? ['#e8c040', '#d8a830', '#f0d060'] : ['#c8482c', '#d89030', '#8a9a3a', '#b03828'], gs = [];
    for (let k = 0; k < 16; k++) { const a = rnd(k * 3.1 + 2) * 6.283, r = Math.sqrt(rnd(k * 5.3 + 1)) * 0.2, e = cheio === 'milho' ? cil(0.035, 0.03, 0.2, 6).rotateZ(1.4).rotateY(a * 3) : esfera(0.06, 8, 6);
      gs.push(pintar(e.translate(Math.cos(a) * r, 0.33 + (0.2 - r) * 0.35, Math.sin(a) * r), cores[k % cores.length])); }
    add(g, new THREE.Mesh(juntar(gs), liso('#ffffff', { vertexColors: true, roughness: 0.7 }))); }
  return g;
}
/** A forma de um pano pendurado de `larg` × `alt` metros: preso reto em cima (y = 0) e com `dobras` pregas que se abrem para baixo. */
export function panoGeo(larg, alt, { dobras = 5, fundo = 0.07, sem = 1 } = {}) {
  const g = new THREE.PlaneGeometry(larg, alt, dobras * 8, 10), p = g.attributes.position, t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = t.getX(i), v = 1 - t.getY(i), solto = 0.25 + 0.75 * v;
    p.setXYZ(i, p.getX(i) * (1 - 0.035 * v), -v * alt + 0.02 * Math.sin(u * Math.PI * dobras * 2 + sem) * v, fundo * solto * Math.sin(u * Math.PI * 2 * dobras + sem * 1.7 + 0.6 * Math.sin(v * 3 + sem))); t.setXY(i, u * larg / 1.4, v * alt / 1.4); }
  g.computeVertexNormals(); return g;
}
/** Um pano liso pendurado numa vara (uma cor só: sem brasão nem desenho). (x, y, z) = o meio da vara, no alto. Opções:
 *  larg (2,4), alt (3), cor, dobras, vara (false = sem a vara). */
export function pano(pai, x, y, z, { larg = 2.4, alt = 3, cor = '#a8452c', giro = 0, dobras = 5, vara = true, sem = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  add(g, new THREE.Mesh(panoGeo(larg, alt, { dobras, sem }), mat('pano', { cor, side: THREE.DoubleSide })), 0, -0.03, 0.05);
  if (vara) add(g, new THREE.Mesh(cil(0.035, 0.035, larg + 0.4, 8, 1.2).rotateZ(Math.PI / 2), mat('madeira', { cor: '#7a5a3c' })), 0, 0, 0.05);
  return g;
}
/** Uma casa de adobe vista de fora (a vila em volta): (x, y, z) = o meio da base. Opções: w, d, h, giro, cor. */
export function casaDeAdobe(pai, x, y, z, { w = 5, d = 4, h = 3, giro = 0, cor = '#f0d8b4', beira = '#e6c8a0' } = {}) {
  const cs = add(pai, new THREE.Mesh(caixa(w, h, d, 2.2), mat('adobe', { cor })), x, y + h / 2, z), viga = mat('madeira', { cor: '#a88660' }), vao = liso('#18100a'); cs.rotation.y = giro;
  add(cs, new THREE.Mesh(caixa(w + 0.24, 0.3, d + 0.24, 2.2), mat('adobe', { cor: beira })), 0, h / 2 + 0.1, 0);
  for (let v = 0; v < 4; v++) add(cs, new THREE.Mesh(cil(0.09, 0.09, d + 0.9, 6, 1.2).rotateX(Math.PI / 2), viga), -w / 2 + (v + 0.5) * w / 4, h / 2 - 0.3, 0);
  add(cs, new THREE.Mesh(caixa(0.95, 1.6, 0.12), vao), -w / 6, -h / 2 + 0.8, d / 2 + 0.01, false); add(cs, new THREE.Mesh(caixa(0.6, 0.6, 0.12), vao), w / 4, 0.25, d / 2 + 0.01, false);
  return cs;
}

// —— a cidade do Levante antigo: casas de teto plano, muralha com ameias, torre e portão; e as coisas de dentro de casa ——
/** A forma de uma casa de teto plano vista de fora (a cidade ao longe), para instancias(): w × d metros de planta e h até
 *  o terraço; o meio da base em (0, 0, 0), a frente para +z, e mais `funda` metros para baixo do chão (para assentar em
 *  ladeira). Traz a mureta do terraço, as pontas das vigas na frente, a porta de tábua e as janelas pequenas e altas. tipo:
 *  1 = térrea; 2 = sobrado (janelas em cima); 3 = térrea com um quarto no terraço e a escada de fora. A parede é branca
 *  (a cor vem da instância); a madeira e os vãos já vêm pintados. Use com mat('adobe', { vertexColors: true }). */
export function casaDeTetoPlanoGeo(tipo = 1, { w = 6, d = 5, h = 3.4, funda = 2 } = {}) {
  const gs = [], VAO = '#33261c', PAU = '#8a6a4c', BEIRA = '#f2f2f2', poe = (g, cor, x, y, z) => { gs.push(pintar(g.translate(x, y, z), cor)); };
  const mureta = (lw, ld, y, x, z, alt = 0.45) => { for (const s of [-1, 1]) { poe(caixa(lw, alt, 0.24, 2.2), BEIRA, x, y + alt / 2, z + s * (ld / 2 - 0.12)); poe(caixa(0.24, alt, ld - 0.48, 2.2), BEIRA, x + s * (lw / 2 - 0.12), y + alt / 2, z); } };
  const janela = (x, y, z = d / 2 + 0.012) => poe(caixa(0.48, 0.66, 0.06, 1), VAO, x, y, z);
  poe(caixa(w, h + funda, d, 2.2), '#ffffff', 0, (h - funda) / 2, 0); mureta(w, d, h, 0, 0);
  for (let k = 0, n = Math.max(3, Math.round(w / 0.95)); k < n; k++) poe(cil(0.07, 0.07, 0.34, 6, 0.6).rotateX(Math.PI / 2), PAU, -w / 2 + (k + 0.5) * w / n, h - 0.32, d / 2 + 0.1);
  const px = -w * 0.2; poe(caixa(0.96, 1.9, 0.07, 1), '#7a5636', px, 0.95, d / 2 + 0.012); poe(caixa(1.36, 0.17, 0.12, 1), PAU, px, 1.98, d / 2 + 0.03);
  janela(w * 0.24, Math.min(2.25, h - 1.0)); for (const sx of [-1, 1]) poe(caixa(0.06, 0.6, 0.46, 1), VAO, sx * (w / 2 + 0.012), Math.min(2.3, h - 0.95), -d * 0.12);
  if (tipo === 2) { for (const fx of [-0.3, 0.05, 0.36]) janela(w * fx, h - 1.25); for (const sx of [-1, 1]) poe(caixa(0.06, 0.6, 0.46, 1), VAO, sx * (w / 2 + 0.012), h - 1.25, d * 0.2); }
  if (tipo === 3) { const qw = w * 0.5, qd = d * 0.62, qh = 2.3, qx = -w / 2 + qw / 2 + 0.24, qz = -d / 2 + qd / 2 + 0.24;
    poe(caixa(qw, qh, qd, 2.2), '#ffffff', qx, h + qh / 2, qz); mureta(qw, qd, h + qh, qx, qz, 0.3); poe(caixa(0.8, 1.7, 0.07, 1), VAO, qx + qw * 0.1, h + 0.85, qz + qd / 2 + 0.012);
    for (let k = 0, n = 7; k < n; k++) poe(caixa(0.95, (k + 1) * h / n, d / n, 2.2), '#f6f6f6', w / 2 + 0.475, (k + 1) * h / n / 2, d / 2 - (k + 0.5) * d / n); }      // a escada de fora, encostada na parede do lado
  return juntar(gs);
}
/** Uma casa de teto plano para ver de perto (a rua, o largo): a fachada é uma parede de verdade, com os vãos abertos, a
 *  base de pedra, as vergas, as portas de tábua e as varas das janelas; atrás dela, o corpo da casa, a mureta do terraço
 *  e as pontas das vigas. (x, y, z) = o meio da base; a fachada olha para +z (giro a vira); o chão é plano. Opções: w, d,
 *  h (até o terraço), vaos (os da fachada, como em paredeGeo: sem `y` = porta, que ganha a folha de tábua; com `y` =
 *  janela), cor, rodape (a base de pedra; 0 = sem), mureta (0,5), vigas (false = sem as pontas), funda (o embasamento de
 *  pedra que desce abaixo do chão, para a rua em ladeira; 0 = sem). Devolve o grupo. */
export function casaDeTetoPlano(pai, x, y, z, { w = 7, d = 5.5, h = 3.5, giro = 0, vaos = [{ x: -1.6, w: 1.0, h: 2.0 }, { x: 1.6, y: 2.2, w: 0.55, h: 0.7 }], cor = '#f3e3c8', rodape = 0.6, mureta = 0.5, vigas = true, esp = 0.5, funda = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  const reboco = matKit('reboco', { cor }), pau = mat('madeira', { cor: '#8f6c48' }), zf = d / 2 - esp / 2;
  parede(g, 0, 0, zf, { larg: w, alt: h + mureta, esp, vaos, cor, rodape });
  add(g, new THREE.Mesh(caixa(w - 0.04, h, d - esp, 2.6), reboco), 0, h / 2, -esp / 2);                                             // o corpo: as outras três paredes e a laje do terraço
  add(g, new THREE.Mesh(caixa(w - 0.3, h - 0.1, 0.04), liso('#1c140e')), 0, h / 2 - 0.05, d / 2 - esp - 0.03, false, false);          // o escuro de dentro, atrás dos vãos
  add(g, new THREE.Mesh(caixa(w, mureta, 0.3, 2.6), reboco), 0, h + mureta / 2, -d / 2 + 0.15);
  for (const sx of [-1, 1]) add(g, new THREE.Mesh(caixa(0.3, mureta, d - esp - 0.3, 2.6), reboco), sx * (w / 2 - 0.15), h + mureta / 2, -esp / 2 + 0.15);
  if (vigas) { const n = Math.max(3, Math.round(w / 0.9)), gs = []; for (let k = 0; k < n; k++) gs.push(cil(0.075, 0.075, 0.36, 8, 0.6).rotateX(Math.PI / 2).translate(-w / 2 + (k + 0.5) * w / n, h - 0.3, d / 2 + 0.12));
    add(g, new THREE.Mesh(juntar(gs), emPe(mat('madeira', { cor: '#8f6c48' })))); }
  for (const v of vaos) {
    if (!(v.y > 0)) { const n = Math.max(2, Math.round(v.w / 0.3)), lt = (v.w - 0.04) / n;                                           // a folha da porta: tábuas em pé e duas travessas
      for (let k = 0; k < n; k++) add(g, new THREE.Mesh(caixa(lt - 0.012, v.h - 0.03, 0.05, 1.2), emPe(mat('madeira', { cor: k % 2 ? '#8f6c48' : '#9c7850' }))), v.x - v.w / 2 + 0.02 + (k + 0.5) * lt, (v.h - 0.03) / 2, zf - 0.08);
      for (const q of [0.22, 0.78]) add(g, new THREE.Mesh(caixa(v.w - 0.06, 0.1, 0.03, 1.2), pau), v.x, v.h * q, zf - 0.04);
    } else for (const dx of v.w > 0.7 ? [-v.w / 6, v.w / 6] : [0]) add(g, new THREE.Mesh(cil(0.022, 0.022, v.h, 6, 0.6), pau), v.x + dx, v.y + v.h / 2, zf);
  }
  if (funda > 0) add(g, new THREE.Mesh(caixa(w + 0.14, funda, d + 0.14, 1.6), mat('pedra', { cor: '#d8cfc0' })), 0, -funda / 2, 0);
  g.userData = { w, d, h }; return g;
}
/** A forma de um lanço de muralha de cidade: `larg` metros de comprido (ao longo de x, o meio em x = 0) e `alt` do chão
 *  ao adarve, com as ameias no lado de fora (+z) e mais `funda` metros para baixo do chão (para acompanhar a ladeira).
 *  Use com mat('pedra'). Opções: esp (1,8), funda (3), ameias (false = sem). */
export function muralhaGeo(larg, alt, { esp = 1.8, funda = 3, ameias = true } = {}) {
  const gs = [caixa(larg, alt + funda, esp, 1.6).translate(0, (alt - funda) / 2, 0)], n = Math.max(1, Math.round(larg / 1.75));
  if (ameias) for (let k = 0; k < n; k++) gs.push(caixa(0.95, 0.8, 0.5, 1.6).translate(-larg / 2 + (k + 0.5) * larg / n, alt + 0.4, esp / 2 - 0.25));
  return juntar(gs);
}
/** A forma de uma torre quadrada de muralha: `lado` × `lado` metros e `alt` até o terraço, com a faixa saliente no alto,
 *  as ameias dos quatro lados e uma seteira estreita na frente (+z); `funda` metros para baixo do chão.
 *  Use com mat('pedra', { vertexColors: true }). */
export function torreGeo(lado = 5, alt = 10, { funda = 3 } = {}) {
  const gs = [pintar(caixa(lado, alt + funda, lado, 1.6).translate(0, (alt - funda) / 2, 0), '#ffffff'), pintar(caixa(lado + 0.3, 0.45, lado + 0.3, 1.6).translate(0, alt - 0.22, 0), '#f4f4f4')];
  const n = Math.max(2, Math.round(lado / 1.7));
  for (let k = 0; k < n; k++) { const u = -lado / 2 + (k + 0.5) * lado / n;
    for (const s of [-1, 1]) { gs.push(pintar(caixa(0.95, 0.8, 0.5, 1.6).translate(u, alt + 0.4, s * (lado / 2 - 0.1)), '#ffffff')); if (Math.abs(u) < lado / 2 - 0.8) gs.push(pintar(caixa(0.5, 0.8, 0.95, 1.6).translate(s * (lado / 2 - 0.1), alt + 0.4, u), '#ffffff')); } }
  gs.push(pintar(caixa(0.3, 1.1, 0.06, 1).translate(0, alt * 0.66, lado / 2 + 0.012), '#33261c'));
  return juntar(gs);
}
/** O portão de uma cidade murada, visto de fora: o pano de muralha com a passagem, a verga de madeira, as ameias, as duas
 *  torres dos lados (um pouco à frente) e as duas folhas de tábua abertas para dentro. (x, y, z) = o meio da soleira; a
 *  frente (o lado de fora) olha para +z. Opções: vao (a largura da passagem, 4,2), alt (a altura dela, 4,6), larg (o pano
 *  entre as torres, 8), topo (a altura do pano, 7,4), esp (a fundura da passagem, 4), torre (o lado, 5), altTorre (10,5),
 *  funda (quanto tudo desce abaixo do chão), cor. Devolve o grupo. Nada de brasão nem de estandarte. */
export function portaoDaCidade(pai, x, y, z, { vao = 4.2, alt = 4.6, larg = 8, topo = 7.4, esp = 4, torre = 5, altTorre = 10.5, funda = 3, giro = 0, cor = '#eadcc0' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  const pedra = mat('pedra', { cor, vertexColors: true }), pau = mat('madeira', { cor: '#7c5c3e' }), lado = (larg - vao) / 2;
  const pano = [pintar(paredeGeo(larg, topo, esp, [{ x: 0, w: vao, h: alt }], { uv: 1.6, chanfro: 0.04 }), '#ffffff'), pintar(muralhaGeo(larg, 0.02, { esp, funda: 0 }).translate(0, topo - 0.02, 0), '#ffffff')];
  for (const sx of [-1, 1]) { pano.push(pintar(caixa(lado, funda, esp, 1.6).translate(sx * (vao + lado) / 2, -funda / 2, 0), '#ffffff'));
    pano.push(torreGeo(torre, altTorre, { funda }).translate(sx * (larg + torre) / 2, 0, esp / 2 - torre / 2 + 1.2)); }
  add(g, new THREE.Mesh(juntar(pano), pedra));
  add(g, new THREE.Mesh(caixa(vao + 1.2, 0.5, esp + 0.16, 1.2), pau), 0, alt + 0.2, 0);                                              // a verga: uma viga grossa de ponta a ponta da passagem
  for (const sx of [-1, 1]) { const folha = new THREE.Group(); folha.position.set(sx * (vao / 2 - 0.06), 0, -esp / 2 + 0.25); folha.rotation.y = sx * 1.32; g.add(folha);      // as folhas abertas para dentro
    const n = 5, lt = (vao / 2 - 0.06) / n; for (let k = 0; k < n; k++) add(folha, new THREE.Mesh(caixa(lt - 0.015, alt - 0.1, 0.09, 1.2), emPe(mat('madeira', { cor: k % 2 ? '#7c5c3e' : '#8a6846' }))), -sx * (k + 0.5) * lt, (alt - 0.1) / 2, 0);
    for (const q of [0.18, 0.5, 0.82]) add(folha, new THREE.Mesh(caixa(vao / 2 - 0.12, 0.16, 0.05, 1.2), pau), -sx * (vao / 4 - 0.03), alt * q, 0.07); }
  g.userData = { vao, alt, larg, topo, esp }; return g;
}
/** Uma lamparina de barro (o pires de azeite com o bico apertado, de uns 14 cm), para a mesa, o nicho ou a prateleira.
 *  (x, y, z) = onde ela se apoia; o bico aponta para +x (giro o vira). A chama e a luz são do mundo: ponha
 *  mundo.chama(...peca.userData.pavio, { tam: 0.1 }) e mundo.luz(...) (o pavio vem no espaço do `pai`). Opções: s, cor. */
export function lamparina(pai, x, y, z, { s = 1, giro = 0, cor = '#b0683e' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; g.scale.setScalar(s); pai.add(g);
  const pires = new THREE.LatheGeometry([[0.001, 0], [0.04, 0], [0.066, 0.018], [0.072, 0.04], [0.063, 0.04], [0.036, 0.014], [0.001, 0.014]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
  const bico = cil(0.012, 0.03, 0.07, 7, 0.3).rotateZ(-Math.PI / 2 + 0.35).translate(0.085, 0.036, 0), alca = new THREE.TorusGeometry(0.022, 0.007, 5, 10).rotateY(Math.PI / 2).translate(-0.078, 0.028, 0);
  add(g, new THREE.Mesh(juntar([pires, bico, alca]), matBarro(cor)), 0, 0, 0, false);
  add(g, new THREE.Mesh(cil(0.004, 0.004, 0.02, 5, 0.2), liso('#2a2018')), 0.118, 0.058, 0, false);                                  // o pavio
  const c = Math.cos(giro), sn = Math.sin(giro); g.userData.pavio = [x + 0.118 * s * c, y + 0.064 * s, z - 0.118 * s * sn]; return g;
}
/** Uma cama baixa de madeira (o estrado de travessas, o colchão de palha, o rolo de cabeceira e a manta dobrada aos pés).
 *  (x, y, z) = o meio, no chão; o comprido corre ao longo de x, a cabeceira do lado -x (giro a vira). Opções: comp (2),
 *  larg (0,95), alt (0,4: o alto do estrado), cor, manta (a cor; null = sem). grupo.userData.alto = o alto do colchão
 *  (quem deita fica nessa altura: c.pe(x, z, { y })). */
export function cama(pai, x, y, z, { comp = 2, larg = 0.95, alt = 0.4, giro = 0, cor = '#9a7650', manta = '#a8503a' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pau = mat('madeira', { cor }), pe = emPe(mat('madeira', { cor })), pano = c => mat('pano', { cor: c });
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) add(g, new THREE.Mesh(caixa(0.09, alt + (sx < 0 ? 0.28 : 0.06), 0.09, 1.2), pe), sx * (comp / 2 - 0.045), (alt + (sx < 0 ? 0.28 : 0.06)) / 2, sz * (larg / 2 - 0.045));
    add(g, new THREE.Mesh(caixa(0.06, 0.14, larg - 0.18, 1.2), pau), sx * (comp / 2 - 0.045), alt - 0.07, 0); }
  for (const sz of [-1, 1]) add(g, new THREE.Mesh(caixa(comp - 0.18, 0.14, 0.06, 1.2), pau), 0, alt - 0.07, sz * (larg / 2 - 0.045));
  add(g, new THREE.Mesh(caixa(0.05, 0.2, larg - 0.18, 1.2), pau), -comp / 2 + 0.045, alt + 0.16, 0);                                  // a travessa da cabeceira
  add(g, new THREE.Mesh(caixa(comp - 0.2, 0.13, larg - 0.12, 0.9), pano('#e2d4b4')), 0, alt + 0.045, 0);                              // o colchão
  add(g, new THREE.Mesh(cil(0.085, 0.085, larg - 0.24, 12, 0.7).rotateX(Math.PI / 2), pano('#d8c8a4')), -comp / 2 + 0.26, alt + 0.19, 0);   // o rolo de cabeceira
  if (manta) { add(g, new THREE.Mesh(caixa(comp * 0.3, 0.07, larg - 0.08, 0.7), pano(manta)), comp / 2 - comp * 0.15 - 0.1, alt + 0.145, 0);
    add(g, new THREE.Mesh(caixa(comp * 0.3, 0.05, larg - 0.2, 0.7), pano(manta)), comp / 2 - comp * 0.15 - 0.13, alt + 0.2, 0); }
  g.userData.alto = alt + 0.11; return g;
}
/** Um baú de tábuas com a tampa, duas cintas de metal escuro e o fecho. (x, y, z) = o meio, no chão; a frente para +z.
 *  Opções: larg (0,9), prof (0,5), alt (0,5, com a tampa), giro, cor, cinta (a cor do metal). Fechado: o que há dentro
 *  é a cena que conta (um brilho, uma peça 2D). */
export function bau(pai, x, y, z, { larg = 0.9, prof = 0.5, alt = 0.5, giro = 0, cor = '#94704a', cinta = '#4c4032' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pau = mat('madeira', { cor }), metal = liso(cinta, { roughness: 0.55, metalness: 0.6 }), ht = alt * 0.2, hc = alt - ht - 0.05;
  for (const sx of [-1, 1]) add(g, new THREE.Mesh(caixa(0.1, 0.05, prof, 1.2), pau), sx * (larg / 2 - 0.1), 0.025, 0);                 // os pés
  add(g, new THREE.Mesh(caixa(larg, hc, prof, 0.9), pau), 0, 0.05 + hc / 2, 0);
  add(g, new THREE.Mesh(caixa(larg + 0.05, ht, prof + 0.05, 0.9), mat('madeira', { cor: new THREE.Color(cor).multiplyScalar(1.12) })), 0, alt - ht / 2, 0);
  for (const sx of [-1, 1]) { add(g, new THREE.Mesh(caixa(0.07, hc + 0.004, prof + 0.016, 1), metal), sx * larg * 0.28, 0.05 + hc / 2, 0); add(g, new THREE.Mesh(caixa(0.07, ht + 0.012, prof + 0.066, 1), metal), sx * larg * 0.28, alt - ht / 2, 0); }
  add(g, new THREE.Mesh(caixa(0.09, 0.12, 0.03, 1), metal), 0, alt - ht - 0.03, prof / 2 + 0.02);
  g.userData.alto = alt; return g;
}
/** Uma prateleira de parede: a tábua em cima de duas mãos-francesas. (x, y, z) = o meio da tábua, encostada na parede; a
 *  frente para +z. Opções: larg (1,2), prof (0,26), giro, cor. O que vai em cima apoia em y + 0,02. */
export function prateleira(pai, x, y, z, { larg = 1.2, prof = 0.26, giro = 0, cor = '#8f6c48' } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pau = mat('madeira', { cor });
  add(g, new THREE.Mesh(caixa(larg, 0.04, prof, 1.2), pau), 0, 0, prof / 2);
  for (const sx of [-1, 1]) { add(g, new THREE.Mesh(caixa(0.05, 0.22, 0.05, 1.2), pau), sx * (larg / 2 - 0.14), -0.13, 0.025); viga(g, [sx * (larg / 2 - 0.14), -0.22, 0.04], [sx * (larg / 2 - 0.14), -0.03, prof - 0.04], { larg: 0.04, alt: 0.04, cor }); }
  return g;
}

// —— ruínas ——
/** A forma de um muro em ruína: `larg` × até `alt` metros, com o alto quebrado em degraus de bloco (a fiada tem `uv` / 4
 *  de altura, como na textura de pedra). `inteiro` = o lado que ficou mais alto (-1 = esquerda, 1 = direita, 0 = o meio). */
export function muroEmRuinaGeo(larg, alt, esp, sem, { uv = 1.2, inteiro = 0 } = {}) {
  const fiada = uv / 4, passo = uv / 4, n = Math.max(2, Math.round(larg / passo)), s = new THREE.Shape(), x0 = -larg / 2; let ant = 0;
  s.moveTo(x0, 0);
  for (let k = 0; k < n; k++) { const q = (k + 0.5) / n, rampa = inteiro === 0 ? 1 - Math.abs(q - 0.5) * 1.3 : inteiro > 0 ? 0.25 + 0.75 * q : 1 - 0.75 * q;
    const h = Math.max(fiada, Math.round(alt * clamp(rampa * (0.55 + 0.75 * ruido(k * 0.37 + 3, sem * 1.7, sem))) / fiada) * fiada), xa = x0 + k * larg / n;
    if (h !== ant) s.lineTo(xa, h); s.lineTo(x0 + (k + 1) * larg / n, h); ant = h; }
  s.lineTo(-x0, 0); s.closePath();
  const g = extrudar(s, esp, uv, 0), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) + larg / 2 / uv); return g;
}
/** Um muro em ruína, de blocos de pedra, com os blocos que caíram espalhados ao pé. (x, y, z) = o meio da base; corre ao
 *  longo de x. Opções: larg, alt (o ponto mais alto que sobrou), esp (0,6), sem (muda a quebra), inteiro, cor, entulho (quantos blocos caídos). */
export function muroEmRuina(pai, x, y, z, { larg = 5, alt = 2.2, esp = 0.6, giro = 0, sem = 1, inteiro = 0, cor = '#e2d8c4', entulho = 7 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g); const pedra = mat('pedra', { cor });
  add(g, new THREE.Mesh(muroEmRuinaGeo(larg, alt, esp, sem, { inteiro }), pedra), 0, -0.08, 0);
  const blocos = Array.from({ length: entulho }, (_, k) => { const lado = rnd(sem + k * 3.3) > 0.5 ? 1 : -1; return { x: (rnd(sem + k * 5.1) - 0.5) * larg * 1.05, y: 0.06 + rnd(sem + k * 7.3) * 0.1, z: lado * (esp / 2 + 0.25 + rnd(sem + k * 9.7) * 1.1), giro: rnd(sem + k * 11.1) * 6.28, rx: (rnd(sem + k * 13.3) - 0.5) * 0.7, rz: (rnd(sem + k * 15.7) - 0.5) * 0.5, s: 0.7 + rnd(sem + k * 17.9) * 0.5 }; });
  if (blocos.length) instancias(g, caixa(0.56, 0.28, 0.4, 1.2), pedra, blocos);
  return g;
}

// —— as coisas da história das 24 placas (Mosias 8): nada de sangue nem de ossos, só metal velho e ouro ——
/** A forma de uma espada antiga, com a lâmina carcomida e sem o punho (só a espiga): em pé, a ponta para baixo. A guarda
 *  fica em y = 0, a lâmina desce `comp` metros e a espiga sobe 0,17. Fincada no chão: ponha a guarda a uns 0,5 m de altura.
 *  Use com matKit('ferrugem', { vertexColors: true, metalness: 0.55, roughness: 0.7 }). */
export function espadaGeo(sem = 1, comp = 0.9) {
  const lam = new THREE.CylinderGeometry(0.062, 0.004, comp, 4, 12).toNonIndexed(), p = lam.attributes.position;      // 4 lados: os fios em x, a espinha em z
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), fio = Math.abs(x) > 0.004 ? 1 : 0, q = (y + comp / 2) / comp;
    p.setXYZ(i, x * (0.72 + 0.28 * Math.sqrt(clamp(q * 3))) + fio * Math.sign(x) * (ruido(y * 31 + 5, Math.sign(x) * 3 + 9, sem) - 0.62) * 0.012 * clamp(q * 4), y - comp / 2, p.getZ(i) * 0.2); }
  lam.computeVertexNormals();
  return juntar([pintar(lam, '#ffffff'), pintar(caixa(0.25, 0.036, 0.055, 0.3).translate(0, 0.014, 0), '#9ad0b4'), pintar(cil(0.012, 0.016, 0.17, 6, 0.3).translate(0, 0.115, 0), '#c8b89a'), pintar(esfera(0.027, 8, 6).translate(0, 0.21, 0), '#9ad0b4')]);
}
/** A forma de um peitoral (a couraça da frente do peito): 0,64 m de altura e 0,52 de largura nos ombros, de chapa curva:
 *  larga em cima e fina na cintura, com o decote, as cavas dos braços, as duas alças, a borda enrolada em toda a volta, a
 *  aba virada para fora embaixo, o cinturão em relevo com rebites e um aro com o botão no meio do peito. Em pé, a frente
 *  virada para +z; por trás é oca. "Couraças grandes": escale por 1,3.
 *  Use com matKit('azinhavre', { vertexColors: true, metalness: 0.35, roughness: 0.6, side: THREE.DoubleSide }). */
export function peitoralGeo() {
  const nu = 30, alto = 0.56, raioX = y => lerp(0.19, 0.3, suave(clamp(y / alto) * 1.15));
  // o alto da chapa em cada u (de -1 a 1 em volta do peito): o decote no meio, as duas alças e as cavas dos braços
  const topo = u => { const au = Math.abs(u); return alto - 0.12 * Math.max(0, 1 - (u / 0.3) ** 2) - 0.24 * degrau(0.6, 1, au) + 0.07 * clamp(1.6 * (1 - ((au - 0.45) / 0.2) ** 2)); };
  // um ponto da chapa: u em volta do peito, y = a altura; fora = quanto sai da chapa (relevo)
  const ponto = (u, y, fora = 0) => { const q = clamp(y / alto), a = u * 1.2, aba = 0.035 * Math.max(0, 1 - q / 0.14) ** 2 + fora;
    const rx = raioX(y) + aba, rz = lerp(0.13, 0.2, Math.sin(Math.PI * clamp(q * 0.75 + 0.1))) + aba;
    return [rx * Math.sin(a), y, rz * Math.cos(a) + 0.02 * Math.max(0, 1 - Math.abs(u) / 0.09) * Math.sin(Math.PI * q)]; };
  const chapa = (ya, yb, fora, cor, linhas) => { const g = new THREE.PlaneGeometry(1, 1, nu, linhas), p = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = t.getX(i) * 2 - 1, y = lerp(ya(u), yb(u), t.getY(i)); p.setXYZ(i, ...ponto(u, y, fora)); t.setXY(i, t.getX(i) * 1.2, y * 1.6); }
    g.computeVertexNormals(); return pintar(g, cor); };
  // um cordão de metal por cima de uma linha fechada de pontos (a borda enrolada, o aro)
  const cordao = (pts, raio, cor) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true, 'centripetal'), pts.length * 2, raio, 5, true), t = g.attributes.uv;
    for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) * 8); return pintar(g, cor); };
  const borda = [];
  for (let k = 0; k < 14; k++) borda.push(ponto(-1 + k / 7, 0, 0.004));                                     // embaixo, da esquerda para a direita
  for (let k = 0; k < 5; k++) borda.push(ponto(1, topo(1) * k / 5, 0.004));                                 // sobe pelo lado direito
  for (let k = 0; k < 48; k++) { const u = 1 - k / 24; borda.push(ponto(u, topo(u), 0.004)); }              // o alto: cava, alça, decote, alça, cava
  for (let k = 0; k < 5; k++) borda.push(ponto(-1, topo(-1) * (1 - k / 5), 0.004));                         // desce pelo lado esquerdo
  const aro = Array.from({ length: 22 }, (_, k) => { const a = k / 22 * Math.PI * 2, x = 0.095 * Math.cos(a), y = 0.31 + 0.095 * Math.sin(a); return ponto(Math.asin(x / raioX(y)) / 1.2, y, 0.004); });
  const gs = [chapa(() => 0, topo, 0, '#ffffff', 18), chapa(() => 0.035, () => 0.09, 0.011, '#ffe9c0', 2), cordao(borda, 0.011, '#ffe9c0'), cordao(aro, 0.008, '#ffe9c0'),
    pintar(esfera(0.03, 10, 8).scale(1, 1, 0.5).translate(...ponto(0, 0.31, 0)), '#ffe9c0')];
  for (let k = 0; k <= 10; k++) gs.push(pintar(esfera(0.012, 6, 5).translate(...ponto(-0.9 + k * 0.18, 0.0625, 0.013)), '#fff2d0'));      // os rebites do cinturão
  for (const sx of [-1, 1]) gs.push(pintar(esfera(0.013, 6, 5).translate(...ponto(sx * 0.45, topo(0.45) - 0.04, 0.003)), '#fff2d0'));      // e o de cada alça
  return juntar(gs);
}
/** As 24 placas de ouro: um maço empilhado, preso por três argolas, e algumas placas soltas ao lado, uma delas em pé
 *  mostrando as gravações. (x, y, z) = o meio do maço, em cima do que o apoia (uma pedra). Cada placa tem 0,2 × 0,27 m.
 *  Opções: n (24), soltas (quantas ficam fora do maço), giro. Devolve o grupo (grupo.userData.alto = a altura do maço). */
export function placasDeOuro(pai, x, y, z, { n = 24, soltas = 5, giro = 0, sem = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
  const W = 0.2, D = 0.27, E = 0.006, itens = [], noMaco = n - soltas, alto = noMaco * (E + 0.0012);
  for (let k = 0; k < noMaco; k++) itens.push({ x: (rnd(sem + k * 3) - 0.5) * 0.008, y: E / 2 + k * (E + 0.0012), z: (rnd(sem + k * 5) - 0.5) * 0.008, giro: (rnd(sem + k * 7) - 0.5) * 0.05 });
  const inc = Math.atan2(alto, 0.12), apoio = [{ x: 0.03, y: D / 2 * Math.sin(inc), z: D / 2 + 0.12 - D / 2 * Math.cos(inc), rx: inc }, { x: -0.27, y: E / 2, z: 0.1, giro: 0.5 }, { x: -0.3, y: E * 1.5 + 0.004, z: 0.03, giro: 0.86, rz: 0.04 }, { x: 0.06, y: E / 2, z: 0.33, giro: 1.45 }, { x: 0.3, y: E / 2, z: 0.3, giro: 0.2 }, { x: -0.1, y: E / 2, z: -0.34, giro: 1.2 }, { x: 0.33, y: E / 2, z: -0.2, giro: -0.3 }];
  for (let k = 0; k < soltas; k++) itens.push(apoio[k % apoio.length]);
  instancias(g, new THREE.BoxGeometry(W, E, D), matOuro(), itens);
  const argola = new THREE.TorusGeometry(alto * 0.5 + 0.02, 0.006, 8, 20);
  instancias(g, argola, new THREE.MeshStandardMaterial({ color: '#ffc85a', metalness: 1, roughness: 0.28, emissive: '#8a5a10', emissiveIntensity: 0.3 }), [-0.09, 0, 0.09].map(dz => ({ x: -W / 2 + 0.012, y: alto * 0.5, z: dz })));
  g.userData.alto = alto; return g;
}
