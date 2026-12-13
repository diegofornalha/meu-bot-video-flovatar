// node ferramentas/catalogo.mjs
// Lê referencia/bruto/series1.js (o arquivo que o flovatar.com serve ao builder) SEM executar: recorta o vetor e usa
// JSON.parse. Grava referencia/catalogo.json (as peças de desenho) e uma folha de contato em HTML por categoria.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bruto = fs.readFileSync(path.join(RAIZ, 'referencia/bruto/series1.js'), 'utf8');
const todas = JSON.parse(bruto.slice(bruto.indexOf('['), bruto.lastIndexOf(']') + 1));
const DESENHO = ['body', 'eyes', 'nose', 'mouth', 'hair', 'facialHair', 'clothing', 'hat', 'eyeglasses', 'accessory', 'background'];
const pecas = todas.filter(p => DESENHO.includes(p.category))
  .map(({ id, name, category, rarity, svg }) => ({ id, nome: name, categoria: category, raridade: rarity, svg }));
fs.writeFileSync(path.join(RAIZ, 'referencia/catalogo.json'), JSON.stringify(pecas));

const folhas = path.join(RAIZ, 'referencia/folhas'); fs.mkdirSync(folhas, { recursive: true });
const POR_FOLHA = 48;
for (const cat of DESENHO) {
  const lista = pecas.filter(p => p.categoria === cat);
  for (let i = 0, n = 1; i < lista.length; i += POR_FOLHA, n++) {
    const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff;font:15px/1.2 -apple-system,sans-serif;width:1600px}
.g{display:grid;grid-template-columns:repeat(8,200px)}
.c{width:200px;height:226px;text-align:center;overflow:hidden}
.c svg{width:200px;height:200px;background:#e9e6f3;display:block}
</style><div class="g">${lista.slice(i, i + POR_FOLHA).map(p =>
      `<div class="c"><svg viewBox="0 0 3000 3000">${p.svg}</svg>${p.id} ${p.nome.replace(/[<&]/g, '')}</div>`).join('')}</div>`;
    fs.writeFileSync(path.join(folhas, `${cat}-${n}.html`), html);
  }
}
const conta = {}; for (const p of pecas) conta[p.categoria] = (conta[p.categoria] || 0) + 1;
console.log(`${pecas.length} peças de desenho`, conta);
