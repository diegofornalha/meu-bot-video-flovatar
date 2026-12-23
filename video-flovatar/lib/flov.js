// flov.js: palco em SVG para personagens no traço do Flovatar.
// Tudo é função pura do tempo: a história chama as poses dentro de window.render(t) e o mesmo t dá sempre o mesmo quadro.
// Espaços: a TELA tem 1080×1920; o CENÁRIO de cada cena é o quadrado 3000×3000 das peças de fundo do Flovatar, e a câmera
// escolhe que pedaço dele aparece. Personagens e objetos pisam no cenário em (x, y), com `s` = tamanho (1 = o tamanho
// que o personagem tem no builder, onde ocupa o fundo quase inteiro).
const NS = 'http://www.w3.org/2000/svg';
export const W = 1080, H = 1920;
export const PE = [1335, 2690];        // onde o personagem pisa, no espaço da peça
export const BASE = [1500, 2690];      // onde os objetos de pecas/*.svg se apoiam
// Quanto um personagem ocupa em volta do ponto onde pisa, em unidades de s (medido com ferramentas/medir.sh):
// o corpo tem os braços abertos, por isso é mais largo que a cabeça. Virado (dir = -1), esquerda e direita trocam.
export const MED = { esq: 609, dir: 1022, alt: 2050, queixo: 750, cabeca: 206 };   // queixo: altura do queixo/barba acima do pé; cabeca: centro da cabeça a partir do pé
// A faixa da tela que a legenda ocupa (texto de 112 px com a linha de base em y = 1520): nenhum rosto pode cair nela.
export const LEGENDA = { topo: 1425, base: 1535, esq: 150, dir: 930 };

export function el(tag, attrs = {}, pai = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (pai) pai.appendChild(e);
  return e;
}
export function grupo(svg, pai, attrs = {}) { const g = el('g', attrs, pai); if (svg) g.innerHTML = svg; return g; }

// —— curvas ——
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const suave = k => k * k * (3 - 2 * k);
export const solta = k => 1 - (1 - k) ** 3;
export const mola = k => { const c = 1.70158; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
export const rampa = (t, a, b, curva = suave) => curva(clamp((t - a) / (b - a)));
/** Valor entre quadros-chave [[t0, v0], [t1, v1], ...]; v pode ser número ou vetor. Antes do primeiro e depois do último, fica parado. */
export function kf(t, ks, curva = suave) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) {
    const k = curva((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])), a = ks[i - 1][1], b = ks[i][1];
    return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k);
  }
  return ks[ks.length - 1][1];
}
/** Passo de caminhada: devolve { pulo, inclina } para somar à pose (o deslocamento em x é da história). */
export const passo = (t, ritmo = 3.2, altura = 26, giro = 3.5) => ({ pulo: Math.abs(Math.sin(t * Math.PI * ritmo)) * altura, inclina: Math.sin(t * Math.PI * ritmo) * giro });

/** Respiro para plano parado: devolve { sx, sy } para somar à pose (o corpo enche e esvazia devagar). */
export const respira = (t, fase = 0, forca = 1) => ({ sy: 1 + 0.012 * forca * Math.sin(t * 2.4 + fase), sx: 1 - 0.006 * forca * Math.sin(t * 2.4 + fase) });
export const tremor = (t, forca) => [Math.sin(t * 61) * forca, Math.cos(t * 47) * forca];
export const pulinho = (t, t0, alt = 60, dur = 0.42) => { const k = (t - t0) / dur; return k > 0 && k < 1 ? Math.sin(k * Math.PI) * alt : 0; };
export const sorteio = semente => () => { semente = semente + 0x6D2B79F5 | 0; let t = Math.imul(semente ^ semente >>> 15, 1 | semente); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** n lugares (x de quem pisa) para uma fileira que ocupa exatamente de `de` até `ate` no cenário, sem ninguém cortado.
 *  Devolve { xs, folga }: folga < 0 quer dizer que os corpos se sobrepõem nessa medida (reduza s ou n). */
export function lugares(n, { de, ate, s, dir = 1 }) {
  const larg = (MED.esq + MED.dir) * s, pe = (dir === 1 ? MED.esq : MED.dir) * s, vao = n > 1 ? (ate - de - larg) / (n - 1) : 0;
  return { xs: Array.from({ length: n }, (_, i) => n > 1 ? de + pe + i * vao : (de + ate - larg) / 2 + pe), folga: n > 1 ? vao - larg : ate - de - larg };
}

/** Palavras que o alinhador deixou no mesmo instante são repartidas pelo número de letras (senão o realce pula palavras). */
export function ajeitarTempos(ps) {
  ps = ps.map(w => ({ ...w }));
  for (let i = 0; i < ps.length;) {
    let j = i; while (j + 1 < ps.length && ps[j + 1].start - ps[i].start < 0.03) j++;
    if (j > i) {
      const ini = ps[i].start, fim = Math.max(ps[j].end, ini + 0.12 * (j - i + 1)), lim = ps[j + 1] ? Math.min(fim, ps[j + 1].start) : fim;
      const tot = ps.slice(i, j + 1).reduce((n, w) => n + w.word.length + 1, 0); let a = ini;
      for (let k = i; k <= j; k++) { const d = (lim - ini) * (ps[k].word.length + 1) / tot; ps[k].start = a; ps[k].end = a + d; a += d; }
    }
    i = j + 1;
  }
  return ps;
}

export async function carregar() {
  const [dados, tempos] = await Promise.all([
    fetch('pecas.json').then(r => r.json()),
    fetch('tempos.json').then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  await document.fonts.load('96px Staatliches');
  return { ...dados, palavras: tempos ? ajeitarTempos(tempos.timestamps) : [] };
}

// —— expressões: nome → [olhos, boca] ——
/** Planos prontos: câmera + lugares já conferidos contra a legenda (queixo acima dela) e as bordas. `y` é onde pisam.
 *  Uso: c.camera(...PLANOS.dupla.cam); rei.pose({ ...PLANOS.dupla.a, e: 'feliz' }, t). */
export const PLANOS = {
  solo: { cam: [1500, 1900, 2200], a: { x: 1397, y: 2700, s: 0.5 } },
  dupla: { cam: [1500, 1800, 2400], a: { x: 1074, y: 2600, s: 0.36 }, b: { x: 1926, y: 2600, s: 0.36, dir: -1 } },
  trio: { cam: [1500, 1800, 2400], tras: { x: 1430, y: 2210, s: 0.34 }, a: { x: 1062, y: 2600, s: 0.34 }, b: { x: 1938, y: 2600, s: 0.34, dir: -1 } },
  umEtres: { cam: [1500, 1800, 2400], a: { x: 1040, y: 2570, s: 0.3 }, tras: { x: 1830, y: 2240, s: 0.25, dir: -1 }, b: { x: 1640, y: 2530, s: 0.25, dir: -1 }, c: { x: 2020, y: 2530, s: 0.25, dir: -1 } },
  aberto: { cam: [1500, 1500, 3000], a: { x: 1174, y: 2420, s: 0.3 }, b: { x: 1826, y: 2420, s: 0.3, dir: -1 } },
};

/** Multidão em fileiras entre x0 e x1; a fileira de trás fica uma cabeça acima da da frente (ninguém tapa o rosto de ninguém).
 *  nomes: fichas, da fileira da frente para a de trás; y: onde pisa a da frente. Devolve (t, extra) => posa todo mundo;
 *  extra é um objeto de pose ou uma função (i, pessoa) => pose. Criar a multidão ANTES de quem fica na frente dela. */
export function multidao(c, nomes, { x0, x1, y, s = 0.22, dir = 1, porFileira, sobe = 1150 * s } = {}) {
  const pf = porFileira || Math.ceil(nomes.length / 2), filas = Math.ceil(nomes.length / pf), gente = [];
  const a = x0 + (dir > 0 ? MED.esq : MED.dir) * s, b = x1 - (dir > 0 ? MED.dir : MED.esq) * s;
  for (let f = filas - 1; f >= 0; f--) nomes.slice(f * pf, (f + 1) * pf).forEach((nome, i, fila) =>
    gente.push({ ator: c.ator(nome), nome, fila: f, x: fila.length === 1 ? (a + b) / 2 : a + (b - a) * i / (fila.length - 1), y: y - f * sobe, fase: (f * pf + i) * 1.3 }));
  const posar = (t, extra = {}) => gente.forEach((g, i) => g.ator.pose({ x: g.x, y: g.y, s, dir, ...respira(t, g.fase), ...(typeof extra === 'function' ? extra(i, g) : extra) }, t));
  posar.gente = gente; return posar;
}

export const EXPRESSOES = {
  neutro: ['aberto', 'sorriso'], feliz: ['aberto', 'feliz'], surpreso: ['aberto', 'aberta'],
  bravo: ['bravo', 'triste'], furioso: ['bravo', 'grito'], medo: ['aberto', 'dentes'], chora: ['choro', 'grito'],
  triste: ['tedio', 'triste'], desconfiado: ['desconfiado', 'triste'], tedio: ['tedio', 'sorriso'],
  ora: ['fechado', 'sorriso'], dorme: ['fechado', 'sorriso'], ri: ['fechado', 'feliz'], serio: ['aberto', 'triste'],
};

export class Personagem {
  constructor(dados, nome, pai) {
    const f = dados.personagens[nome]; if (!f) throw new Error(`personagem "${nome}" não está no pecas.json (inclua no usa.json e rode o montar)`);
    const P = k => dados.pecas[k];
    this.nome = nome; this.semente = [...nome].reduce((n, c) => n + c.charCodeAt(0), 0) % 17 / 5;
    this.g = el('g', { 'data-p': nome }, pai);
    this.sombra = el('g', {}, this.g);
    this.c = el('g', {}, this.g);                       // o corpo inteiro: pula, inclina, estica
    const corpo = grupo(P(f.corpo), this.c);
    const s = corpo.querySelector('[id^="body_ground"]'); if (s) this.sombra.appendChild(s);
    if (f.roupa) grupo(P(f.roupa), this.c);
    if (f.cabelo) grupo(P(f.cabelo), this.c);
    const variantes = tab => Object.fromEntries(Object.entries(tab).map(([k, ref]) => [k, grupo(P(ref), this.c, { display: 'none' })]));
    this.olhos = variantes(f.olhos);
    grupo(P(f.nariz), this.c);
    this.bocas = variantes(f.boca);
    if (f.barba) grupo(P(f.barba), this.c);
    this.acess = variantes(f.acessorios || {});
    if (f.chapeu) grupo(P(f.chapeu), this.c);
  }
  /** p: { x, y, s, dir (1 = olha para a direita, -1 = esquerda), e (expressão), fala, pisca, inclina (graus, + = para a frente),
   *  pulo (px do cenário), sx, sy (estica a partir dos pés), op, acess (nome do acessório ou null), vis,
   *  sai (true = pode estar cortado na borda de propósito: entrando ou saindo do quadro).
   *  Em cena com mundo 3D, x, y e s vêm do c.pe(x, z): pose({ ...c.pe(1.2, -3), e: 'feliz' }, t). Quem fica fora do mundo
   *  de propósito (preso à tela) leva solto: true. } */
  pose(p, t) {
    const { x = 1500, y = 2690, s = 0.5, dir = 1, e = 'neutro', fala = false, pisca = true, inclina = 0, pulo = 0, sx = 1, sy = 1, op = 1, acess = null, vis = true, sai = false, m3 = null, solto = false } = p;
    const on = vis && op > 0.001; this.g.style.display = on ? '' : 'none'; this.u = { x, y, s, dir, on, sai, m3, solto, pulo, inclina, sx, sy, op }; if (!on) return;
    this.g.setAttribute('opacity', op);
    this.g.setAttribute('transform', `translate(${x} ${y}) scale(${s * dir} ${s}) translate(${-PE[0]} ${-PE[1]})`);
    this.c.setAttribute('transform', `translate(${PE[0]} ${PE[1] - pulo / s}) rotate(${inclina}) scale(${sx} ${sy}) translate(${-PE[0]} ${-PE[1]})`);
    const k = clamp(1 - pulo / (900 * s), 0.55, 1);
    this.sombra.setAttribute('transform', `translate(${PE[0]} ${PE[1]}) scale(${k}) translate(${-PE[0]} ${-PE[1]})`);
    let [olhos, boca] = EXPRESSOES[e] || EXPRESSOES.neutro;
    if (fala) {     // boca tensa (triste, grito) fala gritando; as outras falam abrindo e sorrindo
      const aberta = Math.sin(t * Math.PI * 2 * 3.3 + this.semente) > -0.15, tensa = boca === 'grito' || boca === 'triste' || boca === 'dentes';
      boca = aberta ? (tensa ? 'grito' : 'aberta') : (tensa ? (boca === 'dentes' ? 'dentes' : 'triste') : 'sorriso');
    }
    if (pisca && olhos === 'aberto' && (t + this.semente) % 3.4 < 0.12) olhos = 'fechado';
    for (const [n, g] of Object.entries(this.olhos)) g.setAttribute('display', n === olhos ? 'inline' : 'none');
    for (const [n, g] of Object.entries(this.bocas)) g.setAttribute('display', n === boca ? 'inline' : 'none');
    for (const [n, g] of Object.entries(this.acess)) g.setAttribute('display', n === acess ? 'inline' : 'none');
  }
}

export class Objeto {
  constructor(svg, pai, ancora = BASE) { this.g = el('g', {}, pai); this.dentro = grupo(svg, this.g); this.a = ancora; }
  /** p: { x, y, s, rot (graus), sx, sy, op, vis } */
  pose(p) {
    const { x = 1500, y = 2690, s = 1, rot = 0, sx = 1, sy = 1, op = 1, vis = true } = p;
    const on = vis && op > 0.001; this.g.style.display = on ? '' : 'none'; if (!on) return;
    this.g.setAttribute('opacity', op);
    this.g.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${s * sx} ${s * sy}) translate(${-this.a[0]} ${-this.a[1]})`);
  }
}

/** O recorte do desenho do personagem que vira a silhueta: um quadrado do espaço da peça, com folga em volta do corpo. */
export const SILHUETA = { x: 441, y: 560, lado: 2200, n: 512 };
/** A silhueta de um personagem: o desenho dele (sem a sombra chapada) num canvas, um pouco engordado para cobrir o traço.
 *  Devolve { tela, u0, v0, k }: u0, v0 = onde ele pisa dentro do recorte (0 a 1, a partir de baixo e da esquerda);
 *  k = o lado do recorte em alturas do personagem. */
async function silhueta(a) {
  const { x, y, lado, n } = SILHUETA, ser = new XMLSerializer(), dentro = [...a.c.children].map(f => ser.serializeToString(f)).join('');
  const svg = `<svg xmlns="${NS}" viewBox="${x} ${y} ${lado} ${lado}" width="${n}" height="${n}">${dentro}</svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
  const tela = document.createElement('canvas'); tela.width = tela.height = n; const g = tela.getContext('2d');
  g.shadowColor = '#000'; g.shadowBlur = 5; g.drawImage(img, 0, 0, n, n); g.drawImage(img, 0, 0, n, n);
  return { tela, u0: (PE[0] - x) / lado, v0: (y + lado - PE[1]) / lado, k: lado / MED.alt };
}
/** Desenha primeiro quem está mais longe da câmera do mundo 3D: troca de lugar só os personagens, dentro da camada de
 *  cada um (o que não é personagem fica onde está). Empate (até 2 cm) fica na ordem em que foram criados. */
function porDistancia(atores, fundos) {
  const camadas = new Map();
  atores.forEach((a, i) => { const pai = a.g.parentNode; if (!camadas.has(pai)) camadas.set(pai, []); camadas.get(pai).push({ g: a.g, f: Math.round(Math.min(fundos[i], 1e6) * 50), i }); });
  for (const [pai, lista] of camadas) {
    if (lista.length < 2) continue;
    const agora = lista.map(k => k.g).sort((p, q) => p.compareDocumentPosition(q) & 4 ? -1 : 1), querida = [...lista].sort((p, q) => q.f - p.f || p.i - q.i).map(k => k.g);
    if (agora.every((no, i) => no === querida[i])) continue;
    const marcas = agora.map(no => { const m = document.createComment(''); pai.replaceChild(m, no); return m; });
    marcas.forEach((m, i) => pai.replaceChild(querida[i], m));
  }
}

export class Cena {
  constructor(palco, nome, ini, fim, fundo) {
    this.palco = palco; this.nome = nome; this.ini = ini; this.fim = fim;
    this.g = el('g', { 'data-cena': nome }, palco.mundo);
    this.cam = el('g', {}, this.g);                     // tudo o que a câmera move
    // fundo: o nome de uma peça (o cenário SVG 3000×3000) ou um vale 3D do mundo3d() (fundo3d.js), que o palco.pintar() desenha
    this.mundo3d = fundo && typeof fundo === 'object' && typeof fundo.pintar === 'function' ? fundo : null;
    this.fundo = fundo != null && !this.mundo3d ? grupo(palco.dados.pecas[fundo], this.cam) : el('g', {}, this.cam);
    this.atras = el('g', {}, this.cam); this.meio = el('g', {}, this.cam); this.frente = el('g', {}, this.cam);
    if (this.mundo3d) {      // por cima dos personagens e embaixo dos letreiros: o que do mundo 3D passa na frente deles (o palco.pintar() preenche)
      const fo = el('foreignObject', { x: 0, y: 0, width: W, height: H, style: 'pointer-events:none' }, this.g);
      this.telaFrente = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas'); this.telaFrente.width = W; this.telaFrente.height = H;
      this.telaFrente.setAttribute('style', `display:block;width:${W}px;height:${H}px`); fo.appendChild(this.telaFrente);
    }
    this.tela = el('g', {}, this.g);                    // preso à tela (véus, letreiros da cena)
    this.atores = [];
    if (this.mundo3d) this.camera(1500, 1500, 3000);    // com mundo 3D a câmera é a do mundo; a do cenário fica parada
  }
  /** Mostra a faixa do cenário centrada em (cx, cy) com `h` de altura (3000 = o cenário inteiro na vertical). */
  camera(cx, cy, h = 3000, giro = 0) {
    const z = H / h, w = W / z;
    cx = clamp(cx, w / 2, 3000 - w / 2); cy = clamp(cy, h / 2, 3000 - h / 2);     // o cenário nunca acaba dentro do quadro
    this.cx = cx; this.cy = cy; this.z = z;
    this.cam.setAttribute('transform', `translate(${W / 2} ${H / 2}) rotate(${giro}) scale(${z}) translate(${-cx} ${-cy})`);
  }
  /** Ponto do cenário → px da tela, com a câmera do quadro atual (para prender etiquetas a quem está em cena). */
  naTela(x, y) { return [(x - this.cx) * this.z + W / 2, (y - this.cy) * this.z + H / 2]; }
  /** Onde alguém pisa no mundo 3D → a pose no palco: { x, y, s } com o tamanho que a distância dá, para espalhar na pose:
   *  rei.pose({ ...c.pe(1.2, -3), e: 'feliz' }, t). x, z em metros do mundo (o y do chão vem de mundo.altura; opts.y troca).
   *  alt = a altura dele em metros (adulto 1,7; criança 1,1). Chame DEPOIS de pôr a câmera do mundo no quadro.
   *  Para um objeto (c.peca) que tem `u` unidades de altura no desenho e deve ter `h` metros: c.pe(x, z, { alt: h, unidades: u }).
   *  Atrás da câmera, devolve vis: false. */
  pe(x, z, { alt = 1.7, y = null, unidades = MED.alt } = {}) {
    const m = this.mundo3d; if (!m) throw new Error(`c.pe(x, z) só existe em cena com mundo 3D (a cena ${this.nome} não tem: palco.cena(nome, ini, fim, mundo))`);
    const chao = y ?? m.altura(x, z), q = m.projeta(x, chao, z, alt);
    if (q.atras) return { x: -99999, y: -99999, s: 0.001, vis: false, m3: null };
    return { x: (q.x - W / 2) / this.z + this.cx, y: (q.y - H / 2) / this.z + this.cy, s: q.alt / (unidades * this.z), m3: { x, y: chao, z, alt: alt * MED.alt / unidades } };
  }
  /** Um ponto qualquer do mundo 3D (metros) → o ponto do cenário onde ele aparece neste quadro: [x, y] (para halo, facho e objetos). */
  doMundo(x, y, z) { const q = this.mundo3d.projeta(x, y, z, 1); return [(q.x - W / 2) / this.z + this.cx, (q.y - H / 2) / this.z + this.cy]; }
  /** Põe um personagem na cena. Com um vale 3D atrás, a sombra chapada do desenho some: quem lança a sombra é o sol do vale. */
  ator(nome, camada = 'meio') { const a = new Personagem(this.palco.dados, nome, this[camada]); if (this.mundo3d) a.sombra.style.display = 'none'; this.atores.push(a); return a; }
  /** O pedaço do cenário que a câmera mostra neste quadro: { esq, dir, topo, base, larg }. */
  vista() { const w = W / this.z, h = H / this.z; return { esq: this.cx - w / 2, dir: this.cx + w / 2, topo: this.cy - h / 2, base: this.cy + h / 2, larg: w }; }
  /** O `y` mais baixo em que um personagem de tamanho `s` pode pisar sem o queixo entrar na faixa da legenda (câmera do quadro atual).
   *  Atenção: a câmera não mostra além do cenário, então `cy` nunca passa de 3000 − h/2; calcule depois de chamar camera(). */
  piso(s) { return this.cy + (LEGENDA.topo - H / 2) / this.z - 30 + MED.queixo * s; }
  /** Some com um elemento do fundo (ex.: a bola de feno do 834, enorme em plano fechado). */
  esconder(seletor) { for (const f of this.fundo.querySelectorAll(seletor)) f.style.display = 'none'; }
  peca(ref, camada = 'meio', ancora = BASE) {
    const svg = this.palco.dados.pecas[ref]; if (svg == null) throw new Error(`peça "${ref}" não está no pecas.json (inclua no usa.json e rode o montar)`);
    return new Objeto(svg, this[camada], ancora);
  }
}

export class Palco {
  constructor(svg, dados) {
    this.svg = svg; this.dados = dados; this.cenas = [];
    this.mundo = el('g', { id: 'mundo' }, svg);
    this.frente = el('g', { id: 'frente' }, svg);     // por cima de todas as cenas: legenda
    this.defs = el('defs', {}, svg); this.defs.innerHTML = `
<linearGradient id="fl-facho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset="1" stop-color="#fff3a8" stop-opacity="0"/></linearGradient>
<radialGradient id="fl-brasa"><stop offset="0" stop-color="#ffd27a" stop-opacity=".85"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
<radialGradient id="fl-brilho"><stop offset="0" stop-color="#fff7c2" stop-opacity=".95"/><stop offset=".45" stop-color="#ffe680" stop-opacity=".5"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
<filter id="fl-suave" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="26"/></filter>`;
    this.conferir = false;                            // true nas fotos de conferência: faixa vermelha na borda onde alguém está cortado
    this.atual = null;                                // a cena do último mostrar(t)
    this.t = null; this.tPintado = null;              // o t do último mostrar(t) e o do último pintar()
    if (typeof window !== 'undefined') window.PALCO = this;   // a auditoria (tools/audit.mjs) lê o palco por aqui
    this.alerta = [el('rect', { x: 0, y: 0, width: 26, height: H, fill: '#f00', display: 'none' }, this.frente), el('rect', { x: W - 26, y: 0, width: 26, height: H, fill: '#f00', display: 'none' }, this.frente),
      el('rect', { x: 0, y: H - 26, width: W, height: 26, fill: '#ff8a00', display: 'none' }, this.frente)];
  }
  /** Chame no fim do render(t): com `conferir` ligado, acende a faixa vermelha do lado em que um personagem está cortado
   *  e a faixa laranja embaixo quando um rosto cai na faixa da legenda. */
  fiscal(cena, folga = 30) {
    let e = false, d = false, leg = false;
    if (this.conferir) for (const a of cena.atores) {
      const u = a.u; if (!u || !u.on || u.sai) continue;
      const x0 = cena.naTela(u.x - (u.dir === 1 ? MED.esq : MED.dir) * u.s, 0)[0], x1 = cena.naTela(u.x + (u.dir === 1 ? MED.dir : MED.esq) * u.s, 0)[0];
      if (x0 < -folga) e = true; if (x1 > W + folga) d = true;
      const [cx, queixo] = cena.naTela(u.x + MED.cabeca * u.dir * u.s, u.y - MED.queixo * u.s), meia = 625 * u.s * cena.z;
      if (queixo > LEGENDA.topo && cx + meia > LEGENDA.esq && cx - meia < LEGENDA.dir) leg = true;
    }
    this.alerta[0].setAttribute('display', e ? 'inline' : 'none'); this.alerta[1].setAttribute('display', d ? 'inline' : 'none'); this.alerta[2].setAttribute('display', leg ? 'inline' : 'none');
  }
  /** O mesmo que o fiscal confere, como relatório (não desenha nada e não depende de `conferir`): a cena do quadro e,
   *  por personagem visível, se está cortado numa borda sem `sai: true` e se o rosto cai na faixa da legenda. */
  auditar(folga = 30) {
    const cena = this.atual; if (!cena) return { cena: '', atores: [] };
    return { cena: cena.nome, semPintar: !!cena.mundo3d && this.tPintado !== this.t, semPronto: !!cena.mundo3d && !this.silhuetas, atores: cena.atores.filter(a => a.u && a.u.on).map(a => {
      const u = a.u, x0 = cena.naTela(u.x - (u.dir === 1 ? MED.esq : MED.dir) * u.s, 0)[0], x1 = cena.naTela(u.x + (u.dir === 1 ? MED.dir : MED.esq) * u.s, 0)[0];
      const [cx, queixo] = cena.naTela(u.x + MED.cabeca * u.dir * u.s, u.y - MED.queixo * u.s), meia = 625 * u.s * cena.z;
      return { nome: a.nome, sai: !!u.sai, cortado: u.sai ? null : x0 < -folga ? 'esquerda' : x1 > W + folga ? 'direita' : null,
        legenda: !u.sai && queixo > LEGENDA.topo && cx + meia > LEGENDA.esq && cx - meia < LEGENDA.dir,
        foraDoMundo: !!cena.mundo3d && !u.m3 && !u.solto };
    }) };
  }
  cena(nome, ini, fim, fundo = null) { const c = new Cena(this, nome, ini, fim, fundo); this.cenas.push(c); return c; }
  /** Liga só a cena do instante t e prende as animações das peças a ele. Devolve a cena. */
  mostrar(t) {
    let atual = this.cenas[this.cenas.length - 1];
    for (const c of this.cenas) if (t >= c.ini && t < c.fim) { atual = c; break; }
    for (const c of this.cenas) c.g.style.display = c === atual ? '' : 'none';
    this.svg.style.setProperty('--t', t.toFixed(4));
    this.atual = atual; this.t = t;
    return atual;
  }
  /** Chame no render(t) depois de desenhar a cena (a câmera e a luz do vale já postas): desenha o vale 3D da cena atual
   *  no canvas#gl, embaixo do SVG, e passa a ele onde cada personagem visível pisa na tela, para o vale lançar a sombra
   *  deles no chão e pôr o foco neles. Em cena sem vale, esconde o canvas. A auditoria acusa cena com vale sem pintar(). */
  pintar() {
    const cena = this.atual, m = cena && cena.mundo3d, gl = typeof document !== 'undefined' && document.getElementById('gl');
    if (gl) gl.style.display = m ? 'block' : 'none';
    if (m) {
      const vivos = cena.atores.filter(a => a.u && a.u.on && !a.u.solto);
      const r = m.pintar(this.t, vivos.map(a => {
        const u = a.u, [x, y] = cena.naTela(u.x, u.y);
        return { x, y, alt: MED.alt * u.s * cena.z, cabeca: cena.naTela(u.x + MED.cabeca * u.dir * u.s, u.y)[0],
          m3: u.m3, dir: u.dir, pulo: u.pulo / (MED.alt * u.s), inclina: u.inclina, sx: u.sx, sy: u.sy, op: u.op, sil: a.silhueta || null };
      }), cena.telaFrente);
      if (r && r.fundos) porDistancia(vivos, r.fundos);
    }
    this.tPintado = this.t;
  }
  /** Em história com mundo 3D, antes do window.READY = true: await palco.pronto(). Tira a silhueta de cada personagem das
   *  cenas com mundo: é com ela que a sombra no chão tem o desenho dele e que as coisas do mundo passam na frente dele.
   *  Sem mundo 3D não faz nada. A auditoria reprova a história com mundo que não chamou. */
  async pronto() {
    const fila = [];
    for (const c of this.cenas) if (c.mundo3d) for (const a of c.atores) if (!a.silhueta) fila.push(silhueta(a).then(s => { a.silhueta = s; }));
    await Promise.all(fila); this.silhuetas = true; return this;
  }
}

// —— letreiros ——
const AMARELO = '#ffe14d', ROSA = '#e23fd9';
/** Escreve o texto num <text>; os algarismos vão em outra fonte, porque o 1 da Staatliches se lê como I. */
function escrever(t, texto) {
  t.textContent = '';
  for (const parte of String(texto).split(/(\d+)/)) if (parte) { const s = el('tspan', {}, t); s.textContent = parte; if (/^\d+$/.test(parte)) s.setAttribute('style', "font-family:'Arial Black','Helvetica Neue',Arial,sans-serif;font-weight:900;font-size:.8em"); }
}
/** Legenda em blocos curtos, presa ao tempo de cada palavra; a palavra dita fica amarela. */
export class Legenda {
  constructor(palavras, pai, { y = 1470, tam = 112, maxLetras = 15, maxPalavras = 3 } = {}) {
    this.y = y; this.tam = tam; this.blocos = []; this.cortes = []; let b = [];
    const FRACA = /^(a|o|as|os|um|uma|de|da|do|das|dos|e|em|na|no|nas|nos|com|por|pra|pro|para|que|se|sua|seu|ao|à|é|mais)$/i;
    for (let i = 0; i < palavras.length; i++) {
      const w = palavras[i], prox = palavras[i + 1]; b.push(w);
      const letras = b.reduce((n, x) => n + x.word.length + 1, 0), fimFrase = /[.!?…:,;]$/.test(w.word);
      if (!(fimFrase || b.length >= maxPalavras || letras >= maxLetras || (prox && letras + prox.word.length > maxLetras + 4))) continue;
      // artigo ou preposição não fecha bloco ("DESERTO COM A"): desce para o bloco seguinte
      if (!fimFrase && prox && b.length > 1 && FRACA.test(w.word)) { b.pop(); this.blocos.push(b); b = [w]; continue; }
      this.blocos.push(b); b = [];
    }
    if (b.length) this.blocos.push(b);
    this.g = el('g', {}, pai); this.texto = el('text', { class: 'letreiro', x: W / 2, y, 'stroke-width': 20, fill: '#fff' }, this.g);
    this.atual = -1;
  }
  mostrar(t) {
    let i = -1;
    for (let k = 0; k < this.blocos.length; k++) {
      const b = this.blocos[k], prox = this.blocos[k + 1];
      const ate = Math.min(prox ? prox[0].start : Infinity, b[b.length - 1].end + 0.45);
      // o bloco entra 1 quadro antes da palavra, mas nunca antes do corte de cena que cai junto dela
      const corte = this.cortes.find(c => Math.abs(c - b[0].start) <= 0.07), de = corte ?? b[0].start - 0.04;
      if (t >= de && t < ate) { i = k; break; }
    }
    // a frase que já acabou não entra na cena seguinte (cortes = começo de cada cena)
    if (i >= 0) { const fim = this.blocos[i][this.blocos[i].length - 1].end; if (this.cortes.some(c => c > fim - 0.05 && c <= t)) i = -1; }
    if (i < 0) { this.g.style.display = 'none'; this.atual = -1; return; }
    this.g.style.display = '';
    const b = this.blocos[i];
    if (i !== this.atual) {
      this.atual = i; this.texto.textContent = ''; this.spans = b.map((w, k) => { const s = el('tspan', {}, this.texto); s.textContent = (k ? ' ' : '') + w.word.replace(/[.,;:…]+$/, '').toUpperCase(); return s; });
      this.texto.setAttribute('font-size', this.tam);
      const larg = this.texto.getComputedTextLength(); if (larg > 940) this.texto.setAttribute('font-size', Math.floor(this.tam * 940 / larg));
    }
    let dita = 0; for (let k = 0; k < b.length; k++) if (t >= b[k].start - 0.04) dita = k;
    this.spans.forEach((s, k) => s.setAttribute('fill', k === dita ? AMARELO : '#fff'));
    const z = lerp(0.82, 1, rampa(t, b[0].start - 0.04, b[0].start + 0.1, mola));
    this.g.setAttribute('transform', `translate(${W / 2} ${this.y - 36}) scale(${z}) translate(${-W / 2} ${-(this.y - 36)})`);
  }
}

/** Etiqueta de nome (faixa rosa com contorno): devolve pose({ x, y, k }) em px de tela; k = 0..1 faz a entrada. */
export function etiqueta(pai, texto, { tam = 92, cor = ROSA } = {}) {
  const g = el('g', {}, pai), caixa = el('rect', { rx: 22, fill: cor, stroke: '#000', 'stroke-width': 11 }, g);
  const t = el('text', { class: 'letreiro', 'font-size': tam, fill: '#fff', 'stroke-width': 12 }, g); escrever(t, texto.toUpperCase());
  let medido = false;
  return ({ x, y, k = 1, giro = -4 }) => {
    g.style.display = k > 0.001 ? '' : 'none'; if (k <= 0.001) return;
    if (!medido) { const l = t.getComputedTextLength() + 70; caixa.setAttribute('x', -l / 2); caixa.setAttribute('y', -tam * 0.86); caixa.setAttribute('width', l); caixa.setAttribute('height', tam * 1.16); medido = true; }
    g.setAttribute('transform', `translate(${x} ${y}) rotate(${giro}) scale(${mola(clamp(k))})`);
  };
}

/** Letreiro grande solto na tela (título, "HA HA"): devolve pose({ x, y, k, giro, tam }). */
export function letreiro(pai, texto, { tam = 150, cor = '#fff', borda = 22 } = {}) {
  const t = el('text', { class: 'letreiro', 'font-size': tam, fill: cor, 'stroke-width': borda }, pai); escrever(t, texto);
  return ({ x, y, k = 1, giro = 0, op = 1 }) => {
    const on = k > 0.001 && op > 0.001; t.style.display = on ? '' : 'none'; if (!on) return;
    t.setAttribute('opacity', op); t.setAttribute('transform', `translate(${x} ${y}) rotate(${giro}) scale(${mola(clamp(k))})`);
  };
}

/** Véu de cor sobre a tela inteira (noite, clarão): devolve (opacidade). */
export function veu(pai, cor) {
  const r = el('rect', { x: 0, y: 0, width: W, height: H, fill: cor }, pai);
  return op => { r.style.display = op > 0.001 ? '' : 'none'; r.setAttribute('opacity', op); };
}
/** Bordas da tela escurecidas (o ar de filme do cenário 3D): na camada 'tela' da cena; fica embaixo da legenda. */
export function vinheta(pai, { forca = 0.38, cor = '#1a1020' } = {}) {
  const id = 'fl-vinheta-' + (++_ids);
  el('defs', {}, pai).innerHTML = `<radialGradient id="${id}" cx="50%" cy="46%" r="72%"><stop offset=".55" stop-color="${cor}" stop-opacity="0"/><stop offset="1" stop-color="${cor}" stop-opacity="${forca}"/></radialGradient>`;
  return el('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${id})` }, pai);
}
/** A luz do lugar nos personagens e objetos da cena (camadas atras, meio e frente; o fundo e a tela ficam como estão).
 *  Devolve (cor, forca): cor #hex, como a que mundo.ambiente(...) devolve; forca de 0 (sem efeito) a 1 (multiplica pela cor). */
export function tinge(c, camadas = ['atras', 'meio', 'frente']) {
  const id = 'fl-luz-' + (++_ids), f = el('filter', { id, 'color-interpolation-filters': 'sRGB', x: '-5%', y: '-5%', width: '110%', height: '110%' }, c.palco.defs);
  const m = el('feColorMatrix', { type: 'matrix', values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0' }, f);
  for (const k of camadas) c[k].setAttribute('filter', `url(#${id})`);
  return (cor, forca = 0.5) => {
    const n = parseInt(String(cor).replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16), k = clamp(forca);
    const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => +(1 - k + k * v / 255).toFixed(4));
    m.setAttribute('values', `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`);
  };
}
let _ids = 0;

// —— luz, noite e fogo (Deus e visões aparecem como luz) ——
/** Facho de luz do alto até (x, y), de borda macia. Na camada 'tela' as medidas são da tela; nas outras, do cenário.
 *  Luz forte vai ATRÁS do personagem (camada 'atras'); na frente, no máximo um fio (0,2), senão o rosto fica lavado.
 *  Devolve (força 0..1, x, y, largura). */
export function facho(c, camada = 'atras') {
  const p = el('path', { fill: 'url(#fl-facho)', filter: 'url(#fl-suave)', style: 'mix-blend-mode:screen' }, c[camada]), topo = camada === 'tela' ? -60 : -300;
  return (k, x = W / 2, y = 1500, larg = 420) => { p.style.display = k > 0.001 ? '' : 'none'; p.setAttribute('opacity', k); p.setAttribute('d', `M${x - larg * 0.28},${topo}L${x + larg * 0.28},${topo}L${x + larg},${y}L${x - larg},${y}Z`); };
}
/** Halo redondo de luz em volta de um ponto do cenário (objeto sagrado, resposta de oração). Devolve ({ x, y, r, k }). */
export function halo(c, camada = 'atras') {
  const o = el('circle', { fill: 'url(#fl-brilho)', style: 'mix-blend-mode:screen' }, c[camada]);
  return ({ x, y, r = 500, k = 1 }) => { o.style.display = k > 0.001 ? '' : 'none'; o.setAttribute('cx', x); o.setAttribute('cy', y); o.setAttribute('r', r); o.setAttribute('opacity', k); };
}
/** Noite: véu azul que multiplica as cores + estrelas SÓ no céu (pontos do cenário acima de `ceu`; por cima de casa ou
 *  de gente a estrela vira neve). Chame depois da câmera do quadro. Devolve (força 0..1, t). */
export function noite(c, { ceu = 1100, semente = 7, forca = 0.6, quantas = 60, evita = [] } = {}) {
  const g = el('g', {}, c.tela), r = el('rect', { width: W, height: H, fill: '#34358f', style: 'mix-blend-mode:multiply' }, g), e = el('g', {}, g), rnd = sorteio(semente);
  // evita = [[x0, y0, x1, y1], ...]: caixas do céu onde não cabe estrela (o sol, as nuvens)
  const est = []; for (let i = 0; i < quantas * 3 && est.length < quantas; i++) { const x = rnd() * 3000, y = rnd() * ceu, raio = 2.5 + rnd() * 5, f = rnd() * 6; if (!evita.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3])) est.push({ x, y, r: raio, f, o: el('circle', { fill: '#fff' }, e) }); }
  return (k, t = 0) => {
    g.style.display = k > 0.001 ? '' : 'none'; if (k <= 0.001) return;
    r.setAttribute('opacity', forca * k); e.setAttribute('opacity', k);
    for (const s of est) { const [x, y] = c.naTela(s.x, s.y); s.o.setAttribute('cx', x); s.o.setAttribute('cy', y); s.o.setAttribute('r', s.r); s.o.setAttribute('opacity', 0.55 + 0.4 * Math.sin(t * 2.2 + s.f)); }
  };
}
/** Coluna de fogo sobre um ponto do cenário (usa a peça 'fogo'); k = quanto já cresceu. */
export function fogueira(c, camada = 'meio') {
  const brasa = el('circle', { r: 900, fill: 'url(#fl-brasa)' }, c.atras), o = c.peca('fogo', camada, [1500, 2330]);
  const linguas = ['.f1', '.f2', '.f3'].map(q => o.dentro.querySelector(q));
  return ({ x, y, s = 0.6, k = 1 }, t) => {
    const kk = mola(clamp(k)); o.pose({ x, y, s, sy: Math.max(0.001, kk), vis: k > 0.001 });
    brasa.style.display = k > 0.001 ? '' : 'none'; brasa.setAttribute('cx', x); brasa.setAttribute('cy', y - 700 * s); brasa.setAttribute('r', 1500 * s * (0.9 + 0.06 * Math.sin(t * 9))); brasa.setAttribute('opacity', 0.8 * clamp(k));
    linguas.forEach((g, i) => { const a = 1 + 0.05 * Math.sin(t * (7 + i * 3.1) + i), b = 1 + 0.035 * Math.sin(t * (5.3 + i * 2.3) + i * 2); g.setAttribute('transform', `translate(1500 2330) scale(${b} ${a}) skewX(${2.2 * Math.sin(t * (4 + i * 1.7) + i)}) translate(-1500 -2330)`); });
  };
}
