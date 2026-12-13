// node ferramentas/amostra.mjs <saida.html> "50,196,266" "50,143,266" ...: uma célula por combinação (ids do catálogo, na ordem das camadas)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cat = JSON.parse(fs.readFileSync(path.join(RAIZ, 'referencia/catalogo.json'), 'utf8'));
const args = process.argv.slice(2); const VB = (args.find(a => a.startsWith('--vb=')) || '--vb=500 500 2300 2400').slice(5);
const [saida, ...combos] = args.filter(a => !a.startsWith('--vb='));
const cel = combos.map(c => { const ids = c.split(',').map(Number); const ps = ids.map(i => cat.find(p => p.id === i));
  return `<div class="c"><svg viewBox="${VB}">${ps.map(p => p.svg).join('')}</svg>${ps.slice(1).map(p => p.id + ' ' + p.nome).join(' + ').slice(0, 60)}</div>`; }).join('');
fs.writeFileSync(saida, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#fff;font:14px/1.2 -apple-system,sans-serif;width:1600px}.g{display:grid;grid-template-columns:repeat(6,266px)}.c{width:266px;height:300px;text-align:center;overflow:hidden}.c svg{width:266px;height:268px;background:#e9e6f3;display:block}</style><div class="g">${cel}</div>`);
