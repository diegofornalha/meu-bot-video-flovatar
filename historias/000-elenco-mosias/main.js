// Folha de conferência do elenco e das peças de Mosias: t=0 a família do rei no palácio; t=1 o povo em Zaraenla; t=2 as peças.
import { carregar, Palco, etiqueta, W } from './flov.js';
const dados = await carregar(), palco = new Palco(document.getElementById('palco'), dados);
const a = palco.cena('rei', 0, 1, 'fundo-palacio'), b = palco.cena('povo', 1, 2, 'fundo-zaraenla'), c = palco.cena('pecas', 2, 3, 'fundo-palacio');
const fam = ['benjamim', 'mosias', 'helorum', 'helama'].map(n => a.ator(n)), pov = ['zar1', 'zar2', 'zar3', 'zar4'].map(n => b.ator(n));
const trono = c.peca('trono'), ped = c.peca('pedestal'), pl = c.peca('placas'), esp = c.peca('espada'), esf = c.peca('esfera'), cor = c.peca('coroa');
window.DUR = 3;
window.render = t => {
  const at = palco.mostrar(t); at.camera(1500, 1500, 3000);
  fam.forEach((p, i) => p.pose({ x: 760 + (i % 2) * 800, y: 2050 + Math.floor(i / 2) * 800, s: 0.42, pisca: false }, t));
  pov.forEach((p, i) => p.pose({ x: 760 + (i % 2) * 800, y: 2150 + Math.floor(i / 2) * 760, s: 0.4, pisca: false }, t));
  trono.pose({ x: 1100, y: 2300, s: 0.75 }); ped.pose({ x: 2050, y: 2300, s: 0.6 }); pl.pose({ x: 2050, y: 2300 - 370 * 0.6, s: 0.5 });
  esp.pose({ x: 950, y: 2950, s: 0.45 }); esf.pose({ x: 1500, y: 2950, s: 0.5 }); cor.pose({ x: 2080, y: 2950, s: 0.5 });
};
window.READY = true;
