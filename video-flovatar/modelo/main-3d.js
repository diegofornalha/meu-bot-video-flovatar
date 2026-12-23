// MODELO de cena com MUNDO 3D (ponto de partida; o contrato está em CONTRATO.md, parte "Mundo 3D").
// A cena são dois arquivos: este main.js e o usa.json, que pede o mundo ("vale3d": "zaraenla"). O resto o montar gera.
// Os personagens pisam no mundo: a pose recebe ...c.pe(x, z), em metros, DEPOIS de a câmera do mundo ser posta no quadro.
import { carregar, Palco, Legenda, etiqueta, letreiro, tinge, vinheta, rampa, respira, pulinho, W } from './flov.js';
import { linhaDoTempo } from './tempos.js';
import { mundo3d } from './fundo3d.js';

const dados = await carregar();
const TL = linhaDoTempo(await (await fetch('tempos.json')).json());
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (node folha.mjs --fiscais liga sozinho)
const DUR = TL.DUR;
const vale = await mundo3d('zaraenla', { ambiente: 'manha' });     // um mundo serve a várias cenas

const cenas = [];
const cena = (nome, ini, fim, mundo, montar) => { const c = palco.cena(nome, ini, fim, mundo); cenas.push({ c, desenhar: montar(c) }); };

// o corte cai no começo de uma frase: aqui, na palavra do meio da narração (troque pelos cortes dos planos aprovados)
const CORTE = TL.palavras[Math.floor(TL.palavras.length / 2)].a;

// 1 · gancho: dois na praça, de corpo inteiro, com o templo atrás; a câmera anda devagar em volta deles
cena('gancho', 0, CORTE, vale, c => {
  const rei = c.ator('benjamim'), filho = c.ator('mosias'), nome = etiqueta(c.tela, 'Rei Benjamim', { tam: 86 });
  const luz = tinge(c); vinheta(c.tela);
  const fala = TL.palavras[Math.min(2, TL.palavras.length - 1)].a;
  const A = vale.plano(0, 0, { plano: 'dupla' }), B = vale.plano(0, 0, { plano: 'dupla', giro: 10 });   // dois enquadramentos prontos
  return t => {
    vale.cameraMove(t, 0, CORTE, A.de, B.de, A.para, B.para);     // primeiro a câmera do mundo…
    luz(vale.ambiente('manha'), 0.4);                             // …e a luz do lugar, que também pinta os personagens
    rei.pose({ ...c.pe(-0.98, 0), e: 'feliz', fala: t < CORTE - 0.3, ...respira(t), pulo: pulinho(t, fala, 40) }, t);
    filho.pose({ ...c.pe(0.98, 0.2), dir: -1, e: t > fala ? 'surpreso' : 'neutro', ...respira(t, 2) }, t);
    nome({ x: 330, y: 300, k: rampa(t, fala, fala + 0.2, k => k), giro: -3 });
  };
});

// 2 · fecho: um só, mais perto, e o dia clareia
cena('fecho', CORTE, DUR + 5, vale, c => {
  const filho = c.ator('mosias'), titulo = letreiro(c.tela, 'FIM', { tam: 120, cor: '#ffe14d' });
  const luz = tinge(c); vinheta(c.tela);
  const ultima = TL.palavras[TL.palavras.length - 1].a, P = vale.plano(0, 0, { plano: 'solo', giro: -8 });
  return t => {
    vale.camera(P.de, P.para, P.fov);
    luz(vale.ambiente('manha', 'dia', rampa(t, CORTE, DUR)), 0.4);
    filho.pose({ ...c.pe(0, 0), e: t > ultima ? 'feliz' : 'neutro', ...respira(t), pulo: pulinho(t, ultima, 50) }, t);
    titulo({ x: W / 2, y: 320, k: rampa(t, ultima + 0.2, ultima + 0.45, k => k), giro: -2 });
  };
});

// —— por cima de tudo: legenda presa às palavras; ela não atravessa os cortes ——
const legenda = new Legenda(dados.palavras, palco.frente);   // a linha e o tamanho são os do formato da cena (formato.js)
legenda.cortes = cenas.map(x => x.c.ini);

window.DUR = DUR;
window.render = t => {
  const atual = palco.mostrar(t);
  for (const { c, desenhar } of cenas) if (c === atual) desenhar(t);
  palco.pintar();            // desenha o mundo, a sombra de cada um e o que passa na frente deles
  legenda.mostrar(t);
  palco.fiscal(atual);
};
await palco.pronto();        // tira a silhueta de cada personagem (a sombra e a máscara dependem dela)
window.READY = true;
