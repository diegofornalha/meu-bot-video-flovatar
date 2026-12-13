// Régua: no segundo i aparece só o personagem i, sem sombra, sobre fundo liso, pisando em (1500, 2690) com s = 0,5.
// ferramentas/medir.sh fotografa e mede quanto cada um ocupa para a esquerda, a direita e para cima do ponto onde pisa.
import { carregar, Palco, el } from './flov.js';
const dados = await carregar(), palco = new Palco(document.getElementById('palco'), dados);
const nomes = Object.keys(dados.personagens), c = palco.cena('regua', 0, 1e9);
el('rect', { x: -100, y: -100, width: 3200, height: 3200, fill: '#ff00ff' }, c.fundo);
const atores = nomes.map(n => c.ator(n));
window.DUR = nomes.length; window.NOMES = nomes;
window.render = t => {
  palco.mostrar(t); c.camera(1500, 1500, 3000);
  atores.forEach((a, i) => { a.pose({ x: 1500, y: 2690, s: 0.5, pisca: false, vis: i === Math.floor(t + 1e-6) }, t); a.sombra.setAttribute('display', 'none'); });
};
window.READY = true;
