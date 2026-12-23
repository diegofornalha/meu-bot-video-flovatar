// node tools/montar.mjs <cena>            deixa a pasta da cena pronta para abrir (o renderizador só serve a pasta dela)
// node tools/montar.mjs --lista [saida]   a lista do que há para usar: catálogo (id, categoria, nome), peças e fichas do módulo
// Lê <cena>/usa.json:
//   { "personagens": ["benjamim", "guarda"],            fichas de personagens/ ou as de "fichas" (abaixo)
//     "pecas": [834, "trono", "tunica-vinho"],          número = id do catálogo; texto = derivada ou pecas/<nome>.svg
//     "fichas": { "guarda": { "nome": "Guarda", "corpo": 50, "roupa": "tunica-vinho", "cabelo": 322, "nariz": 455 } },   (opcional)
//     "derivadas": { "tunica-cinza": { "base": 143, "troca": { "#eaeaea": "#888" } } },                               (opcional)
//     "vale3d": "zaraenla",                             cenário 3D de lib/vales/ (um nome ou uma lista; opcional)
//     "formato": "horizontal" }                         a tela da cena (lib/formato.js); sem ele, vertical
// e grava na pasta: pecas.json (só as peças usadas + as fichas resolvidas), flov.js, formato.js (com o formato da cena), tempos.js, index.html e a fonte;
// com "vale3d", também fundo3d.js, vendor/ (o three.js), vales/<nome>.js, ceus/ (as fotos de céu) e, se o mundo pedido
// é feito com o kit de peças, pecas3d.js.
// O tempos.json (o tempo de cada palavra) já fica na pasta da cena; senão, "audio": "NNN_slug" busca nas narrações (as da série, ou audio/ do clone).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { RAIZ, catalogoCaminho, FALTA_CATALOGO, formatoPorNome } from './comum.mjs';
import { audiosDoMotor } from '../serie.mjs';

export class SemCatalogo extends Error {}
const ler = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const NOME = /^[a-z0-9][a-z0-9_-]{0,60}$/i;

// Conjuntos de rosto: o nome da expressão escolhe um par (olhos, boca) no flov.js
export const OLHOS = {
  padrao: { aberto: 266, fechado: 259, bravo: 258, choro: 260, desconfiado: 263, tedio: 252 },
  cilios: { aberto: 262, fechado: 259, bravo: 258, choro: 260, desconfiado: 263, tedio: 252 },
};
export const BOCAS = { padrao: { sorriso: 442, feliz: 434, aberta: 437, triste: 429, grito: 440, dentes: 428 } };
const ANIMADA = /@keyframes|<animate/;
/** Os mundos 3D que existem (lib/vales/<nome>.js: vales, salões, ruínas), com a primeira linha do comentário de cada um. */
export const vales = () => fs.readdirSync(path.join(RAIZ, 'lib/vales')).filter(f => f.endsWith('.js')).sort()
  .map(f => ({ nome: f.slice(0, -3), sobre: (fs.readFileSync(path.join(RAIZ, 'lib/vales', f), 'utf8').match(/^\/\/\s*(.+)/) || [, ''])[1] }));
/** O que um mundo usa de lib/ além do motor (hoje, o kit de peças pecas3d.js): os arquivos que ele importa de "../". */
export const usaDoMundo = nome => [...new Set([...fs.readFileSync(path.join(RAIZ, 'lib/vales', nome + '.js'), 'utf8').matchAll(/from\s*['"]\.\.\/([\w.-]+\.js)['"]/g)].map(m => m[1]))].filter(f => f !== 'fundo3d.js');

let cache = null;
export function catalogo() {
  const f = catalogoCaminho();
  if (cache && cache.f === f) return cache.mapa;
  if (!fs.existsSync(f)) throw new SemCatalogo(FALTA_CATALOGO(f));
  const mapa = new Map(ler(f).map(p => [p.id, p])); cache = { f, mapa }; return mapa;
}

/** Peça derivada: troca cores e dá nomes próprios às classes e aos ids, para não brigar com a peça original na mesma página. */
export function derivar(nome, d, base, avisos = []) {
  let svg = base; const suf = '_' + nome.replace(/[^a-z0-9]/gi, '');
  for (const [de, para] of Object.entries(d.troca || {})) {
    if (!/^#[0-9a-f]{3,8}$/i.test(de) || !/^#[0-9a-f]{3,8}$/i.test(String(para))) throw new Error(`derivada ${nome}: as cores da troca são #hex ("${de}" → "${para}")`);
    const re = new RegExp(de + '(?![0-9a-fA-F])', 'gi');
    if (!re.test(svg)) avisos.push(`derivada ${nome}: a cor ${de} não aparece na peça ${d.base}`);
    svg = svg.replace(re, para);
  }
  const classes = new Set(); for (const m of svg.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) if (c) classes.add(c);
  svg = svg.replace(/class="([^"]+)"/g, (_, cs) => `class="${cs.split(/\s+/).filter(Boolean).map(c => c + suf).join(' ')}"`);
  svg = svg.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => '<style>' + css.replace(/\.([A-Za-z_][\w-]*)/g, (m, c) => classes.has(c) ? '.' + c + suf : m) + '</style>');
  const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  return svg.replace(/\sid="([^"]+)"/g, (_, i) => ` id="${i}${suf}"`)
    .replace(/url\(#([^)]+)\)/g, (m, i) => ids.has(i) ? `url(#${i}${suf})` : m)
    .replace(/href="#([^"]+)"/g, (m, i) => ids.has(i) ? `href="#${i}${suf}"` : m);
}

/** Monta a pasta da cena. Devolve { pecas, personagens, avisos }. Lança com a frase do problema (SemCatalogo quando falta o catálogo). */
export function montar(H) {
  H = path.resolve(H);
  if (!fs.existsSync(path.join(H, 'usa.json'))) throw new Error(`não achei usa.json em ${H}`);
  let usa; try { usa = ler(path.join(H, 'usa.json')); } catch (e) { throw new Error(`o usa.json não é um JSON válido (${e.message})`); }
  if (!usa || typeof usa !== 'object' || Array.isArray(usa)) throw new Error('o usa.json precisa ser um objeto { personagens, pecas }');
  const derivadas = { ...ler(path.join(RAIZ, 'pecas/derivadas.json')), ...(usa.derivadas || {}) }, avisos = [], pecas = {};
  let cat = null; const doCatalogo = id => { cat ||= catalogo(); return cat.get(id); };
  /** Devolve a chave da peça no pecas.json: número = id do catálogo; texto = derivada ou arquivo de pecas/. */
  function usar(ref, onde) {
    const k = String(ref); if (pecas[k]) return k;
    if (typeof ref === 'number' || /^\d+$/.test(k)) {
      const p = doCatalogo(+k); if (!p) throw new Error(`${onde}: não existe a peça ${k} no catálogo`);
      if (ANIMADA.test(p.svg)) avisos.push(`peça ${k} (${p.nome}) tem animação própria: o palco a prende ao tempo do vídeo`);
      pecas[k] = p.svg;
    } else if (!NOME.test(k)) throw new Error(`${onde}: nome de peça inválido "${k.slice(0, 40)}"`);
    else if (derivadas[k]) { const b = doCatalogo(derivadas[k].base); if (!b) throw new Error(`derivada ${k}: não existe a peça ${derivadas[k].base} no catálogo`); pecas[k] = derivar(k, derivadas[k], b.svg, avisos); }
    else {
      const f = path.join(RAIZ, 'pecas', k + '.svg'); if (!fs.existsSync(f)) throw new Error(`${onde}: não achei a peça "${k}" (nem nas derivadas nem em pecas/${k}.svg)`);
      pecas[k] = fs.readFileSync(f, 'utf8');
    }
    return k;
  }
  const personagens = {};
  for (const nome of usa.personagens || []) {
    if (!NOME.test(String(nome))) throw new Error(`nome de personagem inválido "${String(nome).slice(0, 40)}"`);
    const arq = path.join(RAIZ, 'personagens', nome + '.json'), f = usa.fichas?.[nome] || (fs.existsSync(arq) ? ler(arq) : null);
    if (!f) throw new Error(`personagem "${nome}": não há ficha em personagens/${nome}.json nem em "fichas" do usa.json`);
    for (const k of ['corpo', 'nariz']) if (f[k] == null) throw new Error(`personagem "${nome}": a ficha precisa de "${k}"`);
    const mapa = (tab, v, oQue) => { const t = typeof v === 'string' ? tab[v] : v; if (!t || typeof t !== 'object') throw new Error(`personagem "${nome}": ${oQue} "${v}" não existe`); return Object.fromEntries(Object.entries(t).map(([e, ref]) => [e, usar(ref, nome)])); };
    const op = k => f[k] != null ? usar(f[k], nome) : null;
    personagens[nome] = { nome: f.nome || nome, corpo: usar(f.corpo, nome), roupa: op('roupa'), cabelo: op('cabelo'),
      olhos: mapa(OLHOS, f.olhos || 'padrao', 'olhos'), nariz: usar(f.nariz, nome), boca: mapa(BOCAS, f.boca || 'padrao', 'boca'),
      barba: op('barba'), chapeu: op('chapeu'), acessorios: Object.fromEntries(Object.entries(f.acessorios || {}).map(([n, ref]) => [n, usar(ref, nome)])) };
  }
  for (const ref of usa.pecas || []) usar(ref, 'pecas');
  const v3 = usa.vale3d == null ? [] : [].concat(usa.vale3d), existem = vales().map(v => v.nome);
  for (const v of v3) {
    if (typeof v !== 'string' || !NOME.test(v)) throw new Error(`vale3d: nome de vale inválido "${String(v).slice(0, 40)}" (um nome ou uma lista de nomes)`);
    if (!existem.includes(v)) throw new Error(`vale3d: não existe o vale "${v}" (há: ${existem.join(', ')})`);
  }
  // sem "vale3d" o motor 3D não vai para a pasta: uma cena que o importa pararia com um 404 do renderizador, sem dizer por quê
  const main = path.join(H, 'main.js');
  if (!v3.length && fs.existsSync(main) && /from\s*['"]\.\/fundo3d\.js['"]/.test(fs.readFileSync(main, 'utf8')))
    throw new Error(`o main.js usa o fundo3d.js (vale 3D), mas o usa.json não pede nenhum vale: ponha "vale3d": "<nome>" (há: ${existem.join(', ')})`);

  const formato = formatoPorNome(usa.formato);   // antes de gravar qualquer coisa: formato que não existe não deixa a pasta pela metade
  fs.writeFileSync(path.join(H, 'pecas.json'), JSON.stringify({ pecas, personagens }));
  if (usa.audio && NOME.test(String(usa.audio))) { const t = path.join(audiosDoMotor(path.resolve(RAIZ, '..')), usa.audio + '_timestamps.json'); if (fs.existsSync(t)) fs.copyFileSync(t, path.join(H, 'tempos.json')); }
  for (const f of ['flov.js', 'tempos.js', 'index.html']) fs.copyFileSync(path.join(RAIZ, 'lib', f), path.join(H, f));
  // o formato da cena vai escrito no formato.js da pasta dela: o palco, a legenda e o 3D leem dele
  const fonte = fs.readFileSync(path.join(RAIZ, 'lib/formato.js'), 'utf8'), linha = "export const NOME = 'vertical';";
  if (!fonte.includes(linha)) throw new Error('lib/formato.js: não achei a linha do NOME (o montar troca essa linha pelo formato da cena)');
  fs.writeFileSync(path.join(H, 'formato.js'), fonte.replace(linha, `export const NOME = '${formato.nome}';`));
  fs.copyFileSync(path.join(RAIZ, 'lib/fontes/Staatliches-Regular.ttf'), path.join(H, 'Staatliches-Regular.ttf'));
  if (v3.length) {     // o cenário 3D: o motor dele, o three.js e só os vales pedidos
    fs.mkdirSync(path.join(H, 'vendor'), { recursive: true }); fs.mkdirSync(path.join(H, 'vales'), { recursive: true });
    fs.copyFileSync(path.join(RAIZ, 'lib/fundo3d.js'), path.join(H, 'fundo3d.js'));
    for (const f of ['three.module.js', 'three.core.js']) fs.copyFileSync(path.join(RAIZ, 'lib/vendor', f), path.join(H, 'vendor', f));
    for (const v of v3) fs.copyFileSync(path.join(RAIZ, 'lib/vales', v + '.js'), path.join(H, 'vales', v + '.js'));
    for (const f of new Set(v3.flatMap(usaDoMundo))) {      // o kit de peças, só quando um mundo pedido é feito com ele
      if (!fs.existsSync(path.join(RAIZ, 'lib', f))) throw new Error(`vale3d: o mundo importa lib/${f}, que não existe no módulo`);
      fs.copyFileSync(path.join(RAIZ, 'lib', f), path.join(H, f));
    }
    fs.mkdirSync(path.join(H, 'ceus'), { recursive: true });      // as fotos de céu (CC0), que também iluminam o vale
    for (const f of fs.readdirSync(path.join(RAIZ, 'lib/ceus')).filter(f => f.endsWith('.jpg'))) fs.copyFileSync(path.join(RAIZ, 'lib/ceus', f), path.join(H, 'ceus', f));
  }
  return { pecas, personagens, avisos, vales: v3, formato: formato.nome };
}

/** A lista do que a cena pode usar (texto): fichas e peças do módulo e, se houver catálogo, id · categoria · nome de cada peça. */
export function lista() {
  const l = ['# O que a cena pode usar (usa.json)', '', '## Fichas prontas (personagens/)'];
  for (const f of fs.readdirSync(path.join(RAIZ, 'personagens')).filter(f => f.endsWith('.json')).sort()) { const j = ler(path.join(RAIZ, 'personagens', f)); l.push(`${f.slice(0, -5)} · ${j.nome || ''} · ${JSON.stringify(j)}`); }
  l.push('', '## Peças do módulo (pecas/*.svg; "fundo-*" são cenários 3000×3000)');
  l.push(fs.readdirSync(path.join(RAIZ, 'pecas')).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4)).sort().join(', '));
  l.push('', '## Vales 3D (usa.json: "vale3d"; na cena: await mundo3d(nome) do fundo3d.js, como fundo de palco.cena)');
  l.push('(os mundos 3D: vale, salão, ruínas. Os lugares, as câmeras sugeridas e os ambientes de cada um estão no alto de lib/vales/<nome>.js)');
  for (const v of vales()) l.push(`${v.nome} · ${v.sobre}`);
  l.push('', '## Derivadas prontas (peça do catálogo com cores trocadas)');
  for (const [k, d] of Object.entries(ler(path.join(RAIZ, 'pecas/derivadas.json')))) l.push(`${k} · base ${d.base} · ${d.nota || ''}`);
  l.push('', '## Catálogo do Flovatar (id · categoria · nome)');
  try { for (const p of [...catalogo().values()].sort((a, b) => String(a.categoria).localeCompare(String(b.categoria)) || a.id - b.id)) l.push(`${p.id} · ${p.categoria} · ${p.nome}`); }
  catch (e) { if (!(e instanceof SemCatalogo)) throw e; l.push('(sem catálogo neste computador: só as peças do módulo podem ser usadas, e nenhum personagem)'); }
  return l.join('\n') + '\n';
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  try {
    if (a[0] === '--lista') { const t = lista(); if (a[1]) fs.writeFileSync(a[1], t); else process.stdout.write(t); }
    else if (!a[0]) { console.error('uso: node tools/montar.mjs <cena>  |  node tools/montar.mjs --lista [saida.txt]'); process.exit(2); }
    else { const r = montar(a[0]); for (const x of r.avisos) console.log('aviso: ' + x);
      console.log(`${path.basename(path.resolve(a[0]))}: ${Object.keys(r.pecas).length} peças (${Math.round(fs.statSync(path.join(a[0], 'pecas.json')).size / 1024)} KB), ${Object.keys(r.personagens).length} personagens${r.vales.length ? `, vale 3D: ${r.vales.join(', ')}` : ''}`); }
  } catch (e) { console.error(e.message); process.exit(e instanceof SemCatalogo ? 2 : 1); }
}
