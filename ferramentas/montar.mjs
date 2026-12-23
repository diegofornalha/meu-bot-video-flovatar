// node ferramentas/montar.mjs <historia>
// Deixa a pasta da história pronta para o render (ela precisa se bastar: o renderizador só serve a pasta dela).
// Lê historias/<h>/usa.json = { "audio": "001_slug", "personagens": ["lei", ...], "pecas": [834, "rocha", ...] }
// e grava: pecas.json (só as peças usadas + as fichas resolvidas), tempos.json (o tempo de cada palavra),
// flov.js, index.html e a fonte.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = path.resolve(process.argv[2] || '');
if (!fs.existsSync(path.join(H, 'usa.json'))) { console.error('uso: node ferramentas/montar.mjs historias/<pasta> (com usa.json dentro)'); process.exit(2); }
const ler = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const usa = ler(path.join(H, 'usa.json'));
const catalogo = new Map(ler(path.join(RAIZ, 'referencia/catalogo.json')).map(p => [p.id, p]));
const derivadas = ler(path.join(RAIZ, 'pecas/derivadas.json'));

// Conjuntos de rosto: o nome da expressão escolhe um par (olhos, boca) no flov.js
const OLHOS = {
  padrao: { aberto: 266, fechado: 259, bravo: 258, choro: 260, desconfiado: 263, tedio: 252 },
  cilios: { aberto: 262, fechado: 259, bravo: 258, choro: 260, desconfiado: 263, tedio: 252 },
};
const BOCAS = { padrao: { sorriso: 442, feliz: 434, aberta: 437, triste: 429, grito: 440, dentes: 428 } };

const ANIMADA = /@keyframes|<animate/;
const avisos = [];

/** Peça derivada: troca cores e dá nomes próprios às classes e aos ids, para não brigar com a peça original na mesma página. */
function derivar(nome, d) {
  const base = catalogo.get(d.base); if (!base) throw new Error(`derivada ${nome}: não existe a peça ${d.base} no catálogo`);
  let svg = base.svg; const suf = '_' + nome.replace(/[^a-z0-9]/gi, '');
  for (const [de, para] of Object.entries(d.troca || {})) {
    const re = new RegExp(de.replace('#', '#') + '(?![0-9a-fA-F])', 'gi');
    if (!re.test(svg)) avisos.push(`derivada ${nome}: a cor ${de} não aparece na peça ${d.base}`);
    svg = svg.replace(re, para);
  }
  const classes = new Set(); for (const m of svg.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) if (c) classes.add(c);
  svg = svg.replace(/class="([^"]+)"/g, (_, cs) => `class="${cs.split(/\s+/).filter(Boolean).map(c => c + suf).join(' ')}"`);
  svg = svg.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => '<style>' + css.replace(/\.([A-Za-z_][\w-]*)/g, (m, c) => classes.has(c) ? '.' + c + suf : m) + '</style>');
  const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  svg = svg.replace(/\sid="([^"]+)"/g, (_, i) => ` id="${i}${suf}"`)
    .replace(/url\(#([^)]+)\)/g, (m, i) => ids.has(i) ? `url(#${i}${suf})` : m)
    .replace(/href="#([^"]+)"/g, (m, i) => ids.has(i) ? `href="#${i}${suf}"` : m);
  return svg;
}

const pecas = {};
/** Devolve a chave da peça no pecas.json: número = id do catálogo; texto = derivada ou arquivo de pecas/. */
function usar(ref) {
  const k = String(ref); if (pecas[k]) return k;
  if (typeof ref === 'number' || /^\d+$/.test(k)) {
    const p = catalogo.get(+k); if (!p) throw new Error(`não existe a peça ${k} no catálogo`);
    if (ANIMADA.test(p.svg)) avisos.push(`peça ${k} (${p.nome}) tem animação própria: o palco a prende ao tempo do vídeo`);
    pecas[k] = p.svg;
  } else if (derivadas[k]) pecas[k] = derivar(k, derivadas[k]);
  else {
    const f = path.join(RAIZ, 'pecas', k + '.svg'); if (!fs.existsSync(f)) throw new Error(`não achei a peça "${k}" (nem em pecas/derivadas.json nem em pecas/${k}.svg)`);
    pecas[k] = fs.readFileSync(f, 'utf8');
  }
  return k;
}

const personagens = {};
for (const nome of usa.personagens || []) {
  const f = ler(path.join(RAIZ, 'personagens', nome + '.json'));
  const mapa = (tab, v) => Object.fromEntries(Object.entries(typeof v === 'string' ? tab[v] : v).map(([e, ref]) => [e, usar(ref)]));
  personagens[nome] = {
    nome: f.nome, corpo: usar(f.corpo), roupa: f.roupa != null ? usar(f.roupa) : null, cabelo: f.cabelo != null ? usar(f.cabelo) : null,
    olhos: mapa(OLHOS, f.olhos || 'padrao'), nariz: usar(f.nariz), boca: mapa(BOCAS, f.boca || 'padrao'),
    barba: f.barba != null ? usar(f.barba) : null, chapeu: f.chapeu != null ? usar(f.chapeu) : null,
    acessorios: Object.fromEntries(Object.entries(f.acessorios || {}).map(([n, ref]) => [n, usar(ref)])),
  };
}
for (const ref of usa.pecas || []) usar(ref);

fs.writeFileSync(path.join(H, 'pecas.json'), JSON.stringify({ pecas, personagens }));
if (usa.audio) fs.copyFileSync(path.join(RAIZ, 'audio', usa.audio + '_timestamps.json'), path.join(H, 'tempos.json'));
for (const f of ['flov.js', 'index.html']) fs.copyFileSync(path.join(RAIZ, 'motor', f), path.join(H, f));
fs.copyFileSync(path.join(RAIZ, 'video-flovatar/lib/formato.js'), path.join(H, 'formato.js'));   // esta montagem antiga só faz vertical; o formato da cena é do video-flovatar/tools/montar.mjs
fs.copyFileSync(path.join(RAIZ, 'motor/fontes/Staatliches-Regular.ttf'), path.join(H, 'Staatliches-Regular.ttf'));
for (const a of avisos) console.log('aviso: ' + a);
console.log(`${path.basename(H)}: ${Object.keys(pecas).length} peças (${Math.round(fs.statSync(path.join(H, 'pecas.json')).size / 1024)} KB), ${Object.keys(personagens).length} personagens`);
