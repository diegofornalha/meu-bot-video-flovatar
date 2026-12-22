// A biblioteca do módulo sem navegador: a linha do tempo (lib/tempos.js) e as contas puras do motor (lib/flov.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linhaDoTempo, norm } from '../video-flovatar/lib/tempos.js';
import { lugares, kf, rampa, clamp, ajeitarTempos, pulinho, MED, PLANOS, EXPRESSOES, LEGENDA, W, H } from '../video-flovatar/lib/flov.js';
import { temposDe } from './ajuda.mjs';

test('tempos: palavra, ocorrência, fim, DUR e as recusas', () => {
  const TL = linhaDoTempo(temposDe('O rei Benjamim, e o filho Helamã!'));
  assert.equal(TL.palavra('benjamim'), 1.6); assert.equal(TL.palavra('o', 2), 3.2); assert.equal(TL.palavra(['o', 2]), 3.2);
  assert.equal(TL.fim('Helamã'), 5.4); assert.equal(TL.DUR, 6.2); assert.equal(norm('Helamã!'), 'helama');
  assert.equal(TL.perto(1.7).word, 'Benjamim,');
  assert.throws(() => TL.palavra('dinossauro'), /não está no JSON/);
  assert.throws(() => linhaDoTempo({}), /não tem a lista/);
  assert.throws(() => linhaDoTempo({ timestamps: [{ word: 'a', start: 2, end: 1 }] }), /fim antes do início/);
  assert.throws(() => linhaDoTempo({ timestamps: [{ word: 'a', start: 2, end: 3 }, { word: 'b', start: 1, end: 4 }] }), /começa antes da anterior/);
});

test('flov: curvas e quadros-chave são funções puras do tempo', () => {
  assert.equal(clamp(2), 1); assert.equal(rampa(1, 0, 2, k => k), 0.5);
  assert.equal(kf(0, [[1, 10], [2, 20]]), 10); assert.equal(kf(9, [[1, 10], [2, 20]]), 20); assert.deepEqual(kf(1.5, [[1, [0, 0]], [2, [10, 20]]], k => k), [5, 10]);
  assert.equal(pulinho(0, 1), 0); assert.ok(pulinho(1.21, 1) > 50);
});

test('flov: lugares não corta ninguém e avisa quando não cabe', () => {
  const s = 0.36, r = lugares(2, { de: 825, ate: 2175, s });
  assert.ok(r.xs[0] - MED.esq * s >= 825 - 1e-6 && r.xs[1] + MED.dir * s <= 2175 + 1e-6);
  assert.ok(lugares(5, { de: 825, ate: 2175, s }).folga < 0, 'cinco de 0,36 não cabem: a folga sai negativa');
});

test('flov: os planos prontos cabem na tela e ficam acima da legenda', () => {
  for (const [nome, p] of Object.entries(PLANOS)) { const [cx, cy, h] = p.cam, z = H / h, larg = W / z;
    for (const [k, a] of Object.entries(p)) { if (k === 'cam') continue; const dir = a.dir || 1;
      const x0 = a.x - (dir === 1 ? MED.esq : MED.dir) * a.s, x1 = a.x + (dir === 1 ? MED.dir : MED.esq) * a.s;
      assert.ok(x0 >= cx - larg / 2 - 30 / z && x1 <= cx + larg / 2 + 30 / z, `${nome}.${k} cortado`);
      assert.ok((a.y - MED.queixo * a.s - cy) * z + H / 2 <= LEGENDA.topo, `${nome}.${k} com o queixo na legenda`); } }
});

test('flov: ajeitarTempos reparte palavras empilhadas no mesmo instante; toda expressão tem olhos e boca', () => {
  const ps = ajeitarTempos([{ word: 'um', start: 1, end: 1.01 }, { word: 'dois', start: 1, end: 1.02 }, { word: 'fim', start: 3, end: 3.5 }]);
  assert.ok(ps[1].start > ps[0].start && ps[1].end <= 3);
  for (const par of Object.values(EXPRESSOES)) assert.equal(par.length, 2);
});

// —— o cenário 3D (lib/fundo3d.js e lib/vales/): as contas e a montagem do vale rodam sem navegador; o desenho, não ——
test('fundo3d: ruído e sorteio fixos pela semente; ambientes, misturas e as recusas', async () => {
  const { ruido, fbm, rnd, misturaCor, Mundo, AMB } = await import('../video-flovatar/lib/fundo3d.js');
  assert.equal(rnd(7), rnd(7)); assert.equal(fbm(3.3, -1.2, 5), fbm(3.3, -1.2, 5)); assert.notEqual(fbm(3.3, -1.2, 5), fbm(3.3, -1.2, 6));
  for (let i = 0; i < 200; i++) { const v = ruido(i * 0.37, -i * 0.61, i % 5); assert.ok(v >= 0 && v <= 1, `ruido fora de 0..1: ${v}`); }
  assert.equal(misturaCor('#000000', '#ffffff', 0), '#000000'); assert.equal(misturaCor('#000000', '#ffffff', 1), '#ffffff');
  const m = new Mundo('teste');     // sem DOM: o renderizador só nasce no mundo3d()/pintar()
  assert.equal(m.ambiente('dia'), AMB.dia.luz); assert.equal(m.ambiente('manha', 'dia', 1), AMB.dia.luz);
  assert.throws(() => m.ambiente('meia-noite'), /ambiente "meia-noite" não existe/);
});

test('fundo3d: câmera, ponto do mundo na tela e onde o raio de um px da tela toca o chão', async () => {
  const { Mundo, W, H } = await import('../video-flovatar/lib/fundo3d.js');
  const m = new Mundo('teste').camera([0, 1.6, 9], [0, 1.6, -30], 40);
  const meio = m.naTela(0, 1.6, -30); assert.ok(Math.abs(meio.x - W / 2) < 1e-6 && Math.abs(meio.y - H / 2) < 1e-6 && meio.frente);
  assert.equal(m.ondePisa(W / 2, H / 3), null, 'acima do horizonte o raio não toca o chão');
  const p = m.ondePisa(W / 2, 1565); const volta = m.naTela(...p);
  assert.ok(Math.abs(volta.y - 1565) < 1e-6 && Math.abs(p[1]) < 1e-9, 'ida e volta: o ponto do chão cai no mesmo px');
  assert.ok(9 - p[2] > 5 && 9 - p[2] < 9, `os pés do plano dupla ficam a ${(9 - p[2]).toFixed(2)} m da câmera`);
  const a = m.cameraMove(0, 1, 2, [0, 1, 0], [0, 3, 0], [0, 1, -9], [0, 3, -9]).cam.position.y, b = m.cameraMove(3, 1, 2, [0, 1, 0], [0, 3, 0], [0, 1, -9], [0, 3, -9]).cam.position.y;
  assert.equal(a, 1); assert.equal(b, 3);
});

test('vale zaraenla: monta sem navegador, sempre igual; praça plana, rio abaixo do chão, lugares no lugar', async () => {
  const { Mundo } = await import('../video-flovatar/lib/fundo3d.js');
  const { default: zaraenla, altura, TEMPLO } = await import('../video-flovatar/lib/vales/zaraenla.js');
  assert.ok(Math.abs(altura(0, 0)) < 0.05 && Math.abs(altura(4, -6)) < 0.05, 'a praça é plana (os pés dos personagens)');
  assert.ok(altura(-26 + 7 * Math.sin(0) + 3 * Math.sin(0), 0) < -1, 'o leito do rio fica abaixo da água');
  const conta = m => { let n = 0; m.scene.traverse(() => n++); return n; };
  const a = new Mundo('a'), b = new Mundo('b'), la = zaraenla(a), lb = zaraenla(b);
  assert.deepEqual(la, lb); assert.equal(conta(a), conta(b));
  assert.deepEqual(la.templo, [TEMPLO[0], 0, TEMPLO[1]]); assert.ok(la.topoTorre[1] > la.torre[1] + 5);
});
