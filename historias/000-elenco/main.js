// Folha do elenco: t = 0 mostra a família; t = 1, os outros; t = 2, as expressões do Néfi.
import { carregar, Palco, etiqueta, letreiro, W } from './flov.js';
const dados = await carregar();
const palco = new Palco(document.getElementById('palco'), dados);
const Z = 1920 / 3000, tela = (x, y) => [(x - 1500) * Z + W / 2, (y - 1500) * Z + 960];
function folha(nome, ini, titulo, gente, exprs = null) {
  const c = palco.cena(nome, ini, ini + 1, 499); c.camera(1500, 1500, 3000);
  const itens = gente.map(([quem, x, y], i) => { const a = c.ator(quem); const tag = etiqueta(c.tela, exprs ? exprs[i] : dados.personagens[quem].nome, { tam: 64 }); return { a, x, y, tag, e: exprs ? exprs[i] : 'neutro' }; });
  const tit = letreiro(c.tela, titulo, { tam: 120 });
  return t => { tit({ x: W / 2, y: 170 }); for (const it of itens) { it.a.pose({ x: it.x, y: it.y, s: 0.31, e: it.e, pisca: false }, t); const [sx, sy] = tela(it.x + 55, it.y); it.tag({ x: sx, y: sy + 74 }); } };
}
const G = (nomes, ys) => nomes.map((n, i) => [n, [900, 1450, 2000][i % 3], ys[Math.floor(i / 3)]]);
const folhas = [
  folha('familia', 0, 'A FAMÍLIA DE LEÍ', G(['lei', 'saria', 'nefi', 'lama', 'lemuel', 'sam'], [1330, 2300])),
  folha('outros', 1, 'JERUSALÉM', G(['profeta', 'povo1', 'povo2', 'povo3'], [1330, 2300])),
  folha('rostos', 2, 'EXPRESSÕES', G(['nefi', 'nefi', 'nefi', 'nefi', 'nefi', 'nefi', 'nefi', 'nefi', 'nefi'], [1080, 1880, 2680]), ['feliz', 'surpreso', 'bravo', 'medo', 'ora', 'ri', 'desconfiado', 'triste', 'chora']),
];
window.DUR = 3;
window.render = t => { palco.mostrar(t); folhas[Math.min(2, Math.floor(t))](t); };
window.READY = true;
