import test from 'node:test';
import assert from 'node:assert/strict';
import { ALT, LARG, QPS, TAM, cortes, difLocal, difMedia, instantes, instantesDoIsolado, instantesDoMexido, isolado, mexidos, oQueOlhar, planos, quadros, seg, seg2 } from './olhar-core.mjs';

// Uma assinatura de mentira: `partes` = [[segundos, tom]], cada parte um plano de um tom só.
const video = (partes) => Buffer.concat(partes.map(([s, tom]) => Buffer.alloc(Math.round(s * QPS) * TAM, tom)));
// Pinta um retângulo pequeno (uma "mão") num quadro.
const mancha = (buf, quadro, x0, y0, tom) => { for (let y = y0; y < y0 + 4; y++) for (let x = x0; x < x0 + 4; x++) buf[quadro * TAM + y * LARG + x] = tom; };

const q = (t) => Math.round(t * QPS); // o quadro de um instante

test('assinatura: quadros, diferença média e diferença local', () => {
  const a = video([[1, 100]]), b = video([[1, 100]]);
  assert.equal(quadros(a), QPS);
  assert.equal(difMedia(a, 0, b, 0), 0);
  mancha(b, 3, 8, 20, 220);
  // 16 pontos de 1824 mudam 120 tons: a média do quadro mal se mexe, o bloco acusa inteiro.
  assert.ok(difMedia(a, 3, b, 3) < 1.1);
  assert.equal(difLocal(a, 3, b, 3), 120);
  assert.equal(difLocal(a, 2, b, 2), 0);
  assert.equal(TAM, LARG * ALT);
});

test('cortes e planos: onde o quadro inteiro troca', () => {
  const v = video([[2, 40], [3, 160], [1.5, 90]]);
  assert.deepEqual(cortes(v), [2, 5]);
  assert.deepEqual(planos(cortes(v), 6.5), [{ n: 1, de: 0, ate: 2 }, { n: 2, de: 2, ate: 5 }, { n: 3, de: 5, ate: 6.5 }]);
  // Movimento lento de câmera (o tom sobe 2 por quadro) não é corte; clarão de um quadro conta um corte só.
  const lento = Buffer.concat(Array.from({ length: 60 }, (_, i) => Buffer.alloc(TAM, 50 + 2 * i)));
  assert.deepEqual(cortes(lento), []);
  const clarao = Buffer.concat([Buffer.alloc(q(1) * TAM, 40), Buffer.alloc(TAM, 250), Buffer.alloc(q(1) * TAM, 40)]);
  assert.deepEqual(cortes(clarao), [1]);
  assert.deepEqual(planos([], 4), [{ n: 1, de: 0, ate: 4 }]);
});

test('mexidos: só os trechos que mudaram, inclusive mudança pequena, quadro isolado e duração diferente', () => {
  const antes = video([[2, 40], [3, 160], [1.5, 90]]);
  assert.deepEqual(mexidos(antes, Buffer.from(antes)), []);
  // Uma mão que muda de lugar de 3,0 a 3,4 s.
  const depois = Buffer.from(antes);
  for (let i = q(3); i < q(3.4); i++) mancha(depois, i, 12, 30, 20);
  assert.deepEqual(mexidos(antes, depois), [{ de: 3, ate: 3.4 }]);
  assert.equal(isolado(mexidos(antes, depois)[0]), false);
  // Dois consertos a menos de meio segundo um do outro viram um trecho; longe, ficam dois.
  for (let i = q(3.8); i < q(4); i++) mancha(depois, i, 12, 30, 20);
  for (let i = q(6); i < q(6.2); i++) mancha(depois, i, 2, 2, 250);
  assert.deepEqual(mexidos(antes, depois), [{ de: 3, ate: 4 }, { de: 6, ate: 6.2 }]);
  // O clarão no primeiro quadro de um plano (v179, rodada 3): um quadro só, bem no corte.
  const semClarao = Buffer.from(antes); semClarao.fill(140, q(2) * TAM, (q(2) + 1) * TAM);
  const um = mexidos(antes, semClarao);
  assert.deepEqual(um, [{ de: 2, ate: 2.03 }]);
  assert.equal(isolado(um[0]), true);
  assert.deepEqual(instantesDoIsolado(um[0]), [1.967, 2, 2.03]);
  // O vídeo novo ficou 1 s mais longo: o que sobra conta como mudado.
  const longo = Buffer.concat([antes, Buffer.alloc(QPS * TAM, 90)]);
  assert.deepEqual(mexidos(antes, longo), [{ de: 6.5, ate: 7.5 }]);
  assert.deepEqual(mexidos(longo, antes), [{ de: 6.5, ate: 7.5 }]);
});

test('o que olhar: o plano mexido e os dois vizinhos, e mais nada', () => {
  const ps = planos([2, 5, 8, 11], 14);
  const olhar = oQueOlhar(ps, [{ de: 5.5, ate: 6 }]);
  assert.deepEqual(olhar.map((p) => [p.n, p.motivo]), [[2, 'vizinho'], [3, 'mudou'], [4, 'vizinho']]);
  assert.deepEqual(olhar[1].trechos, [{ de: 5.5, ate: 6 }]);
  // Os quadros de um plano mexido se concentram no que mudou; os de um vizinho, no plano inteiro.
  assert.deepEqual(instantesDoMexido(olhar[1]), [5.63, 5.88]);
  assert.deepEqual(instantes(olhar[0]), [2.25, 3.5, 4.75]);
  // Um trecho que atravessa um corte marca os dois planos, cada um com a sua parte.
  const dois = oQueOlhar(ps, [{ de: 7.5, ate: 8.5 }]);
  assert.deepEqual(dois.map((p) => [p.n, p.motivo]), [[2, 'vizinho'], [3, 'mudou'], [4, 'mudou'], [5, 'vizinho']]);
  assert.deepEqual([dois[1].trechos, dois[2].trechos], [[{ de: 7.5, ate: 8 }], [{ de: 8, ate: 8.5 }]]);
  // A ponta de um trecho que só encosta no corte (um quadro) não marca o plano seguinte: ele entra como vizinho.
  assert.deepEqual(oQueOlhar(ps, [{ de: 5.5, ate: 8.03 }]).map((p) => [p.n, p.motivo]), [[2, 'vizinho'], [3, 'mudou'], [4, 'vizinho']]);
  assert.deepEqual(oQueOlhar(ps, []), []);
});

test('instantes de um plano: começo, meio e fim, longe dos cortes', () => {
  assert.deepEqual(instantes({ de: 10, ate: 13 }), [10.25, 11.5, 12.75]);
  assert.deepEqual(instantes({ de: 0, ate: 1 }), [0.25, 0.75]);
  assert.equal(instantes({ de: 20, ate: 30 }).length, 4);
  assert.deepEqual(instantes({ de: 5, ate: 5.4 }), [5.1, 5.3]);
  assert.deepEqual([seg(43), seg2(7.5)], ['43,0', '7,50']);
});
