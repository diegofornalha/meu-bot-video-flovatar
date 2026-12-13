// node ferramentas/grade.mjs <saida.html> <id|arquivo.svg> [...]: empilha peças (ids do catálogo ou arquivos de pecas/) com uma grade de 250 em 250
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cat = JSON.parse(fs.readFileSync(path.join(RAIZ, 'referencia/catalogo.json'), 'utf8'));
const [saida, ...itens] = process.argv.slice(2);
const svg = itens.map(i => /^\d+$/.test(i) ? cat.find(p => p.id === +i).svg : fs.readFileSync(path.resolve(i), 'utf8')).join('\n');
let g = '';
for (let v = 0; v <= 3000; v += 250) g += `<line x1="${v}" y1="0" x2="${v}" y2="3000" stroke="#f0f" stroke-width="${v % 500 ? 2 : 5}" opacity=".45"/><line x1="0" y1="${v}" x2="3000" y2="${v}" stroke="#f0f" stroke-width="${v % 500 ? 2 : 5}" opacity=".45"/>` +
  `<text x="${v + 8}" y="60" font-size="54" fill="#909">${v}</text><text x="8" y="${v - 8}" font-size="54" fill="#909">${v}</text>`;
fs.writeFileSync(saida, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><svg viewBox="0 0 3000 3000" width="1500" height="1500" style="font-family:sans-serif">${svg}${g}</svg>`);
