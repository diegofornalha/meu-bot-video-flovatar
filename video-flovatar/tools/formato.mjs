// node tools/formato.mjs <cena>            o tamanho da tela da cena, como o renderizador pede: 1080x1920 ou 1920x1080
// node tools/formato.mjs <cena> nome       só o nome do formato (vertical | horizontal)
// O formato é o "formato" do usa.json da cena (sem ele, vertical); a tabela é a de lib/formato.js.
import { formatoDe } from './comum.mjs';
const [dir, oque] = process.argv.slice(2);
if (!dir) { console.error('uso: node tools/formato.mjs <cena> [nome]'); process.exit(2); }
try { const f = formatoDe(dir); console.log(oque === 'nome' ? f.nome : f.tamanho); } catch (e) { console.error(e.message); process.exit(1); }
