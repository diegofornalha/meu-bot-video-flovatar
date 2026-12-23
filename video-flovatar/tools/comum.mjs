// tools/comum.mjs — o que as ferramentas dividem: a pasta do módulo, o lemo-opuscar, o catálogo e a pasta da cena.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// RAIZ = a pasta do módulo (lib/, tools/, pecas/, personagens/, modelo/); no repositório ela é video-flovatar/
import { FORMATOS } from '../lib/formato.js';
export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const casa = p => String(p).replace(/^~/, os.homedir());

/** A pasta de dados do módulo: MODULO_DADOS, ou $MEU_BOT_VIDEO_DADOS/flovatar, ou ~/.local/share/meu-bot-video/flovatar. */
export const dadosDir = () => casa(process.env.MODULO_DADOS || (process.env.MEU_BOT_VIDEO_DADOS ? path.join(process.env.MEU_BOT_VIDEO_DADOS, 'flovatar') : '~/.local/share/meu-bot-video/flovatar'));

/** Onde está o catalogo.json (as peças do Flovatar: de terceiros, nunca dentro do repositório): FLOVATAR_CATALOGO, ou
 *  <dados>/catalogo.json, ou, num clone do repositório, referencia/catalogo.json (a pasta que o .gitignore deixa de fora). */
export function catalogoCaminho() {
  if (process.env.FLOVATAR_CATALOGO) return casa(process.env.FLOVATAR_CATALOGO);
  const nosDados = path.join(dadosDir(), 'catalogo.json'), noClone = path.join(RAIZ, '..', 'referencia', 'catalogo.json');
  return !fs.existsSync(nosDados) && fs.existsSync(noClone) ? noClone : nosDados;
}
export const FALTA_CATALOGO = f => `falta o catálogo de peças do Flovatar em ${f}.\n` +
  '  Ele não vem no repositório (as peças são do Flovatar, não deste projeto). Com o arquivo de peças que o builder do\n' +
  '  flovatar.com serve (series1.js) salvo neste computador, rode:  node tools/catalogo.mjs <series1.js>\n' +
  '  (ou aponte FLOVATAR_CATALOGO para um catalogo.json que já existe)';

// o renderizador lemo-opuscar: LEMO_DIR, ou o clone padrão em ~/.local/share/meu-bot-video/fontes/lemo-opuscar
export function lemoDir() {
  const d = casa(process.env.LEMO_DIR || '~/.local/share/meu-bot-video/fontes/lemo-opuscar');
  if (!fs.existsSync(path.join(d, 'core/render/page.mjs'))) {
    console.error(`lemo-opuscar não encontrado em ${d}.\n  rode: sh preparar-lemo.sh (na pasta do módulo), ou aponte LEMO_DIR para um clone que já existe`);
    process.exit(2);
  }
  return d;
}

// a pasta da cena: um caminho, ou o nome de uma pasta em cenas/ ou historias/ (do terminal, do módulo ou do repositório)
export function pastaDaCena(arg) {
  if (!arg) { console.error('falta a pasta da cena (a que tem main.js e usa.json)'); process.exit(2); }
  const bases = [process.cwd(), RAIZ, path.dirname(RAIZ)];
  for (const d of [arg, ...bases.flatMap(b => ['cenas', 'historias'].map(x => path.join(b, x, arg)))])
    if (fs.existsSync(path.join(d, 'main.js')) && fs.existsSync(path.join(d, 'usa.json'))) return path.resolve(d);
  console.error(`não achei main.js e usa.json em "${arg}" (nem em cenas/ ou historias/)`); process.exit(2);
}

/** O formato de tela de uma cena: o "formato" do usa.json dela (sem ele, vertical). Devolve { nome, W, H, tamanho: "1080x1920", ...o resto do lib/formato.js }.
 *  Nome que não existe é erro: uma cena horizontal renderizada em pé sairia toda cortada. */
export function formatoDe(dir) {
  let usa = {}; try { usa = JSON.parse(fs.readFileSync(path.join(dir, 'usa.json'), 'utf8')) || {}; } catch { /* sem usa.json: vertical */ }
  return formatoPorNome(usa.formato);
}
export function formatoPorNome(nome = 'vertical') {
  if (typeof nome !== 'string' || !Object.hasOwn(FORMATOS, nome)) throw new Error(`formato: não existe "${String(nome).slice(0, 40)}" (há: ${Object.keys(FORMATOS).join(', ')})`);
  const f = FORMATOS[nome]; return { nome, ...f, tamanho: `${f.W}x${f.H}` };
}

/** Os argumentos de uma ferramenta: --chave valor, --marca (as de `marcas`) e os posicionais. */
export function argumentos(args, marcas = []) {
  const opt = {}, pos = [];
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (marcas.includes(a)) opt[a.slice(2)] = true; else if (a.startsWith('--')) opt[a.slice(2)] = args[++i]; else pos.push(a); }
  return { opt, pos };
}
