// MODELO de cena (ponto de partida; o contrato está em CONTRATO.md e as lições em REGRAS-CURTAS.md).
// A cena são dois arquivos: este main.js e o usa.json (personagens e peças usados). O resto da pasta é gerado pelo montar.
// Os segundos vêm do tempos.json pela palavra (TL.palavra('reino')), nunca digitados à mão.
import { carregar, Palco, Legenda, PLANOS, etiqueta, letreiro, kf, rampa, respira, pulinho, W } from './flov.js';
import { linhaDoTempo } from './tempos.js';

const dados = await carregar();
const TL = linhaDoTempo(await (await fetch('tempos.json')).json());
const palco = new Palco(document.getElementById('palco'), dados);
palco.conferir = false;      // true só nas fotos de conferência (node folha.mjs --fiscais liga sozinho)
const DUR = TL.DUR;          // fim da última palavra + 0,8 s; se o áudio tiver silêncio no fim, a auditoria diz o valor certo

const cenas = [];
const cena = (nome, ini, fim, fundo, montar) => { const c = palco.cena(nome, ini, fim, fundo); cenas.push({ c, desenhar: montar(c) }); };

// o corte cai no começo de uma frase: aqui, na palavra do meio da narração (troque pelos cortes dos planos aprovados)
const CORTE = TL.palavras[Math.floor(TL.palavras.length / 2)].a;

// 1 · gancho: no quadro zero já tem gente em tamanho cheio
cena('gancho', 0, CORTE, 'fundo-zaraenla', c => {
  const rei = c.ator('benjamim'), filho = c.ator('mosias'), nome = etiqueta(c.tela, 'Rei Benjamim', { tam: 86 });
  const fala = TL.palavras[Math.min(2, TL.palavras.length - 1)].a;
  return t => {
    c.camera(...PLANOS.dupla.cam);
    rei.pose({ ...PLANOS.dupla.a, e: 'feliz', fala: t < CORTE - 0.3, ...respira(t), pulo: pulinho(t, fala, 40) }, t);
    filho.pose({ ...PLANOS.dupla.b, e: t > fala ? 'surpreso' : 'neutro', ...respira(t, 2) }, t);
    nome({ x: 330, y: 300, k: rampa(t, fala, fala + 0.2, k => k), giro: -3 });
  };
});

// 2 · fecho: o objeto da frase surge na palavra dele
cena('fecho', CORTE, DUR + 5, 'fundo-zaraenla', c => {
  const filho = c.ator('mosias'), coroa = c.peca('coroa', 'tela'), titulo = letreiro(c.tela, 'FIM', { tam: 120, cor: '#ffe14d' });
  const ultima = TL.palavras[TL.palavras.length - 1].a;
  return t => {
    c.camera(1500, 1900, kf(t, [[CORTE, 2300], [DUR, 2200]]));
    filho.pose({ ...PLANOS.solo.a, e: t > ultima ? 'feliz' : 'neutro', ...respira(t), pulo: pulinho(t, ultima, 50) }, t);
    coroa.pose({ x: 760, y: 620, s: 0.16, rot: 8, vis: t > CORTE + 0.3 });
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
  legenda.mostrar(t);
  palco.fiscal(atual);
};
window.READY = true;
