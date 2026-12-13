// node tools/catalogo.mjs <series1.js> [saida.json]
// Lê o arquivo de peças que o builder do flovatar.com serve (series1.js), SEM executar: recorta o vetor e usa JSON.parse.
// Grava o catalogo.json que o montar lê (padrão: <dados>/catalogo.json; veja catalogoCaminho em comum.mjs).
// As peças são do Flovatar: o arquivo fica nos dados deste computador, nunca no repositório.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { catalogoCaminho } from './comum.mjs';

export const DESENHO = ['body', 'eyes', 'nose', 'mouth', 'hair', 'facialHair', 'clothing', 'hat', 'eyeglasses', 'accessory', 'background'];
export function lerBruto(texto) {
  const a = texto.indexOf('['), b = texto.lastIndexOf(']');
  if (a < 0 || b <= a) throw new Error('não achei a lista de peças no arquivo (esperava um vetor [ … ])');
  const todas = JSON.parse(texto.slice(a, b + 1));
  return todas.filter(p => p && DESENHO.includes(p.category) && typeof p.svg === 'string').map(({ id, name, category, rarity, svg }) => ({ id, nome: String(name), categoria: category, raridade: rarity, svg }));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [entrada, saida = catalogoCaminho()] = process.argv.slice(2);
  if (!entrada || !fs.existsSync(entrada)) { console.error('uso: node tools/catalogo.mjs <series1.js> [saida.json]'); process.exit(2); }
  const pecas = lerBruto(fs.readFileSync(entrada, 'utf8'));
  if (!pecas.length) { console.error('nenhuma peça de desenho no arquivo'); process.exit(1); }
  fs.mkdirSync(path.dirname(saida), { recursive: true }); fs.writeFileSync(saida, JSON.stringify(pecas));
  const conta = {}; for (const p of pecas) conta[p.categoria] = (conta[p.categoria] || 0) + 1;
  console.log(`catálogo: ${pecas.length} peças de desenho em ${saida}`, conta);
}
