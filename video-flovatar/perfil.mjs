// O perfil do Estúdio: o que muda de uma série para outra (o nome da página, a pasta da série, o formato da tela, as
// etapas com os seus rótulos e os pedidos que os botões levam ao chat). O código das etapas é um só, o deste motor.
//   perfil.json (ao lado)        o perfil dos vídeos curtos, verticais: é a base
//   ../perfil.json               o perfil do repositório que usa este motor (o dos vídeos longos traz o dele na raiz, e o
//                                motor vai para dentro dele numa versão marcada): só diz o que é diferente da base
//   FLOVATAR_PERFIL=<arquivo>    o mesmo, por variável de ambiente (vale mais que o arquivo da raiz)
// Numa lista de etapas do outro perfil, "audio" (só o nome) é a etapa da base tal como ela é; { "k": "audio", ... }
// é a da base com o que vier trocado; um k que a base não tem (versiculos, juntar, publicar) vem inteiro.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORMATOS } from './lib/formato.js';

/** Os arquivos de que a leitura da série (serie.mjs) precisa para rodar, a partir desta pasta: quem copia o leitor para outro lugar leva todos. */
export const ARQUIVOS_DO_LEITOR = ['serie.mjs', 'perfil.mjs', 'perfil.json', 'lib/formato.js', 'ui/preencher.js'];

const AQUI = path.dirname(fileURLToPath(import.meta.url));
/** Os tipos de etapa que o motor sabe ler. Por história (ou parte): tema, versiculos, texto, audio, video, short. Por capítulo: juntar, publicar. */
export const TIPOS = ['tema', 'versiculos', 'texto', 'audio', 'video', 'short', 'juntar', 'publicar'];
export const POR_CAPITULO = ['juntar', 'publicar'];
/** As telas de detalhe que a página tem (ui/app.js): a etapa que diz "tela" ganha no cartão o botão que abre a tela dela
 *  (o rótulo é o "abrir"), numa aba nova do app. O endereço é o nome: /temas. */
export const TELAS = ['temas'];
/** As vinhetas que uma série pode ter: vídeos prontos, guardados na pasta da série (nunca no repositório), que entram em todo vídeo.
 *  fecho: no fim de cada vídeo (tools/render.sh). abertura: no começo do vídeo juntado (o juntar dos vídeos longos). */
export const VINHETAS = ['abertura', 'fecho'];
export const PERFIL_BASE = Object.freeze(JSON.parse(fs.readFileSync(path.join(AQUI, 'perfil.json'), 'utf8')));

const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
const funde = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = objeto(v) && objeto(a?.[k]) ? funde(a[k], v) : v; return o; };
const texto = (x, max, oque) => { if (typeof x !== 'string' || !x.trim() || x.length > max) throw new Error(`perfil: ${oque} tem de ser um texto de até ${max} letras`); return x; };

/** Confere um perfil já inteiro. Devolve o próprio; o que está errado vira erro com o nome do campo. */
export function conferirPerfil(p) {
  if (!objeto(p)) throw new Error('perfil: o arquivo tem de ser um objeto JSON');
  if (typeof p.id !== 'string' || !/^[a-z][a-z0-9-]{1,30}$/.test(p.id)) throw new Error('perfil: "id" tem de ser um nome curto em minúsculas (curtos, longos)');
  for (const k of ['titulo', 'marca', 'serie', 'nomeDaSerie', 'caminho', 'contagem', 'completa']) texto(p[k], 160, `"${k}"`);
  // os rascunhos, os vereditos e as medidas da produção ficam fora do repositório, numa pasta de cada série: os números
  // vNNN se repetem de uma série para outra, e o veredito do v001 de uma não pode valer para o v001 da outra
  if (typeof p.cache !== 'string' || !/^~\/\.cache\/[a-z0-9][a-z0-9-]{1,60}$/.test(p.cache)) throw new Error('perfil: "cache" tem de ser a pasta dos rascunhos desta série, dentro de ~/.cache (como ~/.cache/videos-flovatar-chat)');
  if (!Object.hasOwn(FORMATOS, p.formato)) throw new Error(`perfil: "formato" tem de ser um destes: ${Object.keys(FORMATOS).join(', ')}`);
  if (!['item', 'capitulo'].includes(p.youtube)) throw new Error('perfil: "youtube" tem de ser "item" (cada vídeo ganha data) ou "capitulo" (só o vídeo juntado ganha data)');
  // vinheta: um caminho de mp4 dentro da pasta da série; null = esta série não tem (é como o perfil de outra série tira a da base)
  if (p.vinhetas !== undefined) {
    if (!objeto(p.vinhetas)) throw new Error('perfil: "vinhetas" tem de ser um objeto (abertura, fecho)');
    for (const [k, v] of Object.entries(p.vinhetas)) {
      if (!VINHETAS.includes(k)) throw new Error(`perfil: não existe a vinheta "${String(k).slice(0, 30)}" (há: ${VINHETAS.join(', ')})`);
      if (v !== null && (typeof v !== 'string' || !/^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*){0,3}\.mp4$/.test(v))) throw new Error(`perfil: a vinheta "${k}" tem de ser um mp4 dentro da pasta da série (como vinhetas/${k}.mp4), ou null`);
    }
  }
  if (!objeto(p.comandos)) throw new Error('perfil: faltam os "comandos"');
  for (const [k, v] of Object.entries(p.comandos)) texto(v, 300, `o comando "${k}"`);
  if (!Array.isArray(p.etapas) || !p.etapas.length || p.etapas.length > TIPOS.length) throw new Error('perfil: "etapas" tem de ser a lista das etapas, na ordem');
  const vistos = new Set();
  for (const e of p.etapas) {
    if (!objeto(e) || !TIPOS.includes(e.k)) throw new Error(`perfil: não existe a etapa "${String(e?.k).slice(0, 30)}" (há: ${TIPOS.join(', ')})`);
    if (vistos.has(e.k)) throw new Error(`perfil: a etapa "${e.k}" aparece duas vezes`); vistos.add(e.k);
    for (const k of ['nome', 'rotulo', 'motor', 'oque']) texto(e[k], 160, `"${k}" da etapa ${e.k}`);
    if (e.pasta !== undefined) { texto(e.pasta, 20, `"pasta" da etapa ${e.k}`); texto(e.abrir, 40, `"abrir" da etapa ${e.k}`); }
    if (e.tela !== undefined) {
      if (!TELAS.includes(e.tela)) throw new Error(`perfil: não existe a tela "${String(e.tela).slice(0, 30)}" (há: ${TELAS.join(', ')})`);
      if (e.pasta !== undefined) throw new Error(`perfil: a etapa ${e.k} tem "pasta" e "tela", e o cartão só tem um botão`);
      texto(e.abrir, 40, `"abrir" da etapa ${e.k}`);
    }
    for (const [nome, a] of Object.entries(e.acoes || {})) {
      const inteira = a.herda ? { ...e.acoes[a.herda], ...a } : a;
      if (a.herda && !e.acoes[a.herda]) throw new Error(`perfil: a ação "${nome}" da etapa ${e.k} herda de "${a.herda}", que não existe`);
      for (const k of ['botao', 'title', 'frase', 'pedido']) texto(inteira[k], k === 'pedido' ? 4000 : 300, `"${k}" da ação ${nome} da etapa ${e.k}`);
    }
  }
  // as etapas por capítulo vêm depois das etapas por parte, e só existem em série dividida por versículos
  const ks = p.etapas.map(e => e.k), primeira = ks.findIndex(k => POR_CAPITULO.includes(k));
  if (primeira >= 0 && (ks.slice(primeira).some(k => !POR_CAPITULO.includes(k)) || !ks.includes('versiculos'))) throw new Error('perfil: "juntar" e "publicar" são do capítulo: vêm no fim, numa série com a etapa "versiculos"');
  return p;
}
/** O perfil de outro módulo por cima da base. */
export function juntarPerfil(base, extra) {
  if (!objeto(extra)) throw new Error('perfil: o arquivo tem de ser um objeto JSON');
  const { etapas, ...resto } = extra, p = funde(base, resto);
  if (etapas !== undefined) {
    if (!Array.isArray(etapas)) throw new Error('perfil: "etapas" tem de ser uma lista');
    p.etapas = etapas.map(e => { const k = typeof e === 'string' ? e : e?.k, b = base.etapas.find(x => x.k === k);
      if (typeof e === 'string') { if (!b) throw new Error(`perfil: a base não tem a etapa "${e.slice(0, 30)}": escreva-a inteira`); return b; }
      return b ? funde(b, e) : e; });
  }
  // as vinhetas são de cada série (o fecho dos curtos não é o dos longos): as da base não passam para outra série
  if (p.id !== base.id) { if (extra.vinhetas === undefined) delete p.vinhetas; else p.vinhetas = extra.vinhetas; }
  // outra série tem a pasta dela e os rascunhos dela: herdar os da base misturaria as duas (os vNNN se repetem)
  if (p.id !== base.id) for (const k of ['serie', 'cache']) if (p[k] === base[k]) throw new Error(`perfil: a série "${String(p.id).slice(0, 30)}" precisa do "${k}" dela (o da base é o da série ${base.id})`);
  return conferirPerfil(p);
}
let guardado = { arquivo: null, quando: 0, perfil: null };
/** O perfil em vigor: o de FLOVATAR_PERFIL (ou o perfil.json da raiz do repositório) por cima da base, ou a base. Arquivo errado é erro (a página não sobe com um perfil pela metade). */
export function lerPerfil(env = process.env) {
  const daRaiz = path.join(AQUI, '..', 'perfil.json'), f = env.FLOVATAR_PERFIL || (fs.existsSync(daRaiz) ? daRaiz : null); if (!f) return PERFIL_BASE;
  let st; try { st = fs.statSync(f); } catch { throw new Error(`perfil: não achei o arquivo ${path.basename(f)} (FLOVATAR_PERFIL)`); }
  if (guardado.arquivo === f && guardado.quando === st.mtimeMs) return guardado.perfil;
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`perfil: ${path.basename(f)} não é um JSON válido (${e.message})`); }
  guardado = { arquivo: f, quando: st.mtimeMs, perfil: juntarPerfil(PERFIL_BASE, j) };
  return guardado.perfil;
}
export { preencher, valoresDoPedido, acaoDe } from './ui/preencher.js';
conferirPerfil(PERFIL_BASE);
