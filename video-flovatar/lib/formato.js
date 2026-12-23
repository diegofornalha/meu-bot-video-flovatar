// formato.js: os formatos de tela da série. O motor inteiro (palco, legenda, mundo 3D, auditoria, render) lê daqui o tamanho,
// a faixa da legenda e os planos prontos: nenhum outro arquivo escreve 1080 ou 1920.
// A cena escolhe o formato no usa.json ("formato": "horizontal"); sem escolher, vale o vertical. Quem leva a escolha para a
// pasta da cena é o tools/montar.mjs: ao copiar este arquivo, ele troca a linha do NOME (não mude a forma dela).
// Aqui só há dados: nada toca no DOM, e os testes e as ferramentas importam este arquivo no Node.
//
// Em cada formato:
//   W, H        o tamanho da tela, em px.
//   legenda     como a legenda nasce: y (linha de base), tam (px da letra) e larg (largura máxima antes de encolher).
//   LEGENDA     a faixa da tela que a legenda ocupa: nenhum rosto pode cair nela.
//   PLANOS      câmera [cx, cy, h] no cenário 3000 × 3000 e os lugares já conferidos contra a legenda e as bordas.
//               A câmera mostra h unidades de altura e h × W / H de largura: no horizontal, h não passa de 1687.
//   PLANOS3D    o tamanho do personagem na tela (px) em cada plano do mundo 3D; QUEIXO3D: em que px cai o queixo dele.
export const FORMATOS = {
  // vídeo curto: Shorts, Reels, TikTok
  vertical: {
    W: 1080, H: 1920,
    legenda: { y: 1520, tam: 112, larg: 940 },
    LEGENDA: { topo: 1425, base: 1535, esq: 150, dir: 930 },
    PLANOS: {
      solo: { cam: [1500, 1900, 2200], a: { x: 1397, y: 2700, s: 0.5 } },
      dupla: { cam: [1500, 1800, 2400], a: { x: 1074, y: 2600, s: 0.36 }, b: { x: 1926, y: 2600, s: 0.36, dir: -1 } },
      trio: { cam: [1500, 1800, 2400], tras: { x: 1430, y: 2210, s: 0.34 }, a: { x: 1062, y: 2600, s: 0.34 }, b: { x: 1938, y: 2600, s: 0.34, dir: -1 } },
      umEtres: { cam: [1500, 1800, 2400], a: { x: 1040, y: 2570, s: 0.3 }, tras: { x: 1830, y: 2240, s: 0.25, dir: -1 }, b: { x: 1640, y: 2530, s: 0.25, dir: -1 }, c: { x: 2020, y: 2530, s: 0.25, dir: -1 } },
      aberto: { cam: [1500, 1500, 3000], a: { x: 1174, y: 2420, s: 0.3 }, b: { x: 1826, y: 2420, s: 0.3, dir: -1 } },
    },
    PLANOS3D: { rosto: 1400, solo: 900, dupla: 600, grupo: 480, aberto: 380, geral: 240 },
    QUEIXO3D: 1330,
  },
  // vídeo longo: a tela deitada. A legenda fica embaixo, no meio, com a mesma letra e o mesmo ritmo do curto
  horizontal: {
    W: 1920, H: 1080,
    legenda: { y: 985, tam: 84, larg: 1400 },
    LEGENDA: { topo: 910, base: 1000, esq: 400, dir: 1520 },
    PLANOS: {
      solo: { cam: [1500, 2010, 1500], a: { x: 1397, y: 2700, s: 0.5 } },
      dupla: { cam: [1500, 1960, 1400], a: { x: 880, y: 2600, s: 0.36 }, b: { x: 2120, y: 2600, s: 0.36, dir: -1 } },
      trio: { cam: [1500, 1960, 1400], tras: { x: 1430, y: 2300, s: 0.34 }, a: { x: 780, y: 2600, s: 0.34 }, b: { x: 2220, y: 2600, s: 0.34, dir: -1 } },
      umEtres: { cam: [1500, 1960, 1400], a: { x: 760, y: 2600, s: 0.32 }, tras: { x: 1990, y: 2330, s: 0.27, dir: -1 }, b: { x: 1740, y: 2580, s: 0.27, dir: -1 }, c: { x: 2260, y: 2580, s: 0.27, dir: -1 } },
      aberto: { cam: [1500, 2100, 1687], a: { x: 1000, y: 2760, s: 0.3 }, b: { x: 2000, y: 2760, s: 0.3, dir: -1 } },
    },
    PLANOS3D: { rosto: 1200, solo: 880, dupla: 600, grupo: 480, aberto: 380, geral: 240 },
    QUEIXO3D: 815,
  },
};
export const NOME = 'vertical';
export const F = FORMATOS[NOME];
