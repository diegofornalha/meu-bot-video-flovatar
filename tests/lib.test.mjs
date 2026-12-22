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

test('fundo3d: projeta dá o tamanho pela distância e plano() põe quem pisa em (x, z) no quadro', async () => {
  const { Mundo, PLANOS3D, QUEIXO, W, H } = await import('../video-flovatar/lib/fundo3d.js');
  const m = new Mundo('teste').camera([0, 1.6, 9], [0, 1.6, -30], 40), f = H / 2 / Math.tan(20 * Math.PI / 180);
  const p = m.projeta(0, 0, 0), q = m.naTela(0, 0, 0);
  assert.ok(Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6 && Math.abs(p.fundo - 9) < 1e-9 && !p.atras, 'o pé cai no mesmo px do naTela, a 9 m');
  assert.ok(Math.abs(p.alt - 1.7 / 9 * f) < 1e-6, 'quem tem 1,7 m a 9 m ocupa 1,7 / 9 × f px');
  assert.ok(Math.abs(m.projeta(0, 0, -9).alt - p.alt / 2) < 1e-6, 'o dobro da distância, a metade do tamanho');
  assert.ok(m.projeta(0, 0, 20).atras, 'atrás da câmera não tem lugar na tela');
  for (const [nome, px] of Object.entries(PLANOS3D)) {
    const P = m.plano(3, -4, { plano: nome }); m.camera(P.de, P.para, P.fov);
    const pe = m.projeta(3, 0, -4), queixo = m.naTela(3, 1.7 * QUEIXO, -4);
    assert.ok(Math.abs(pe.alt - px) < px * 0.03, `plano ${nome}: ${pe.alt.toFixed(0)} px de altura, e o combinado é ${px}`);
    assert.ok(Math.abs(queixo.x - W / 2) < 0.5 && Math.abs(queixo.y - 1330) < 0.5, `plano ${nome}: o queixo cai em ${queixo.x.toFixed(1)}, ${queixo.y.toFixed(1)}`);
  }
  // em volta dele, a qualquer giro, ele continua no meio; `lado` o tira do meio; `queixo` sobe ou desce o enquadramento
  for (const giro of [-90, 35, 180]) { const P = m.plano(3, -4, { plano: 'dupla', giro }); m.camera(P.de, P.para, P.fov); const c = m.naTela(3, 1.7 * QUEIXO, -4); assert.ok(Math.abs(c.x - W / 2) < 0.5 && Math.abs(c.y - 1330) < 0.5, `giro ${giro}`); }
  const G = m.plano(0, 0, { plano: 'dupla', giro: 90 }); assert.ok(G.de[0] > 4 && Math.abs(G.de[2]) < 1e-9, 'giro 90: a câmera vai para o lado +x');
  const L = m.plano(0, 0, { plano: 'dupla', lado: 200 }); m.camera(L.de, L.para, L.fov); assert.ok(Math.abs(m.naTela(0, 1.7 * QUEIXO, 0).x - (W / 2 + 200)) < 8, 'lado: 200 px para a direita');
  const Q = m.plano(0, 0, { plano: 'aberto', queixo: 1500 }); m.camera(Q.de, Q.para, Q.fov); assert.ok(Math.abs(m.naTela(0, 1.7 * QUEIXO, 0).y - 1500) < 0.5);
  const D = m.plano(0, 0, { dist: 12 }); assert.ok(Math.abs(Math.hypot(D.de[0], D.de[2]) - 12) < 1e-9, 'dist em metros no lugar do nome do plano');
  m.altura = () => 2; assert.ok(Math.abs(m.plano(0, 0).de[1] - (2 + 1.7 * (QUEIXO + 1) / 2)) < 1e-9, 'a câmera sobe com o chão do mundo');
  assert.throws(() => m.plano(0, 0, { plano: 'zenital' }), /plano "zenital" não existe \(há: rosto, solo, dupla, grupo, aberto, geral\)/);
});

test('fundo3d: elenco põe o cartão da sombra, o da máscara e a mancha de cada personagem; sem silhueta, a sombra de antes', async () => {
  const { Mundo, SOL, THREE } = await import('../video-flovatar/lib/fundo3d.js');
  const m = new Mundo('teste').camera([0, 1.6, 9], [0, 1.6, -30], 40), sil = { tela: {}, u0: 0.4, v0: 0.03, k: 1.07 };
  const ator = (x, z, mais = {}) => ({ ...m.projeta(x, 0, z), cabeca: 0, m3: { x, y: 0, z, alt: 1.7 }, dir: 1, pulo: 0, inclina: 0, sx: 1, sy: 1, op: 1, sil, ...mais });
  const r = m.elenco([ator(0, 0), ator(1, -6, { dir: -1 }), { x: 540, y: 1500, alt: 500, cabeca: 540, m3: null, sil: null }]);
  assert.equal(r.cartoes, 2); assert.ok(Math.abs(r.fundos[0] - 9) < 1e-9 && Math.abs(r.fundos[1] - 15) < 1e-9 && r.fundos[2] > 5 && r.fundos[2] < 9, `as distâncias: ${r.fundos}`);
  assert.equal(r.perto, Math.min(...r.fundos)); assert.ok(m.vultos[0].g.visible && !m.vultos[1].g.visible, 'quem não tem silhueta fica com a sombra de formas');
  const [a, b] = m.cartoes; for (const c of [a, b]) assert.ok(c.gm.visible && c.gs.visible && c.chao.visible);
  assert.deepEqual(a.gm.position.toArray(), [0, 0, 0]); assert.deepEqual(b.gs.position.toArray(), [1, 0, -6]);
  assert.ok(Math.abs(a.masc.scale.x - 1.7 * 1.07) < 1e-9 && Math.abs(b.masc.scale.x + 1.7 * 1.07) < 1e-9, 'o cartão tem o tamanho do desenho, e vira com o dir');
  assert.ok(Math.abs(a.masc.position.x + 0.4 * 1.7 * 1.07) < 1e-9 && Math.abs(b.masc.position.x - 0.4 * 1.7 * 1.07) < 1e-9, 'o pé do desenho fica no ponto do mundo');
  assert.ok(a.gm.quaternion.angleTo(m.cam.quaternion) < 1e-9, 'a máscara fica de frente para a câmera');
  // a sombra: em pé (a normal não sobe), de frente para a luz e do lado da câmera
  const n = a.gs.getWorldDirection(new THREE.Vector3());
  assert.ok(Math.abs(n.y) < 1e-9, 'o cartão da sombra fica em pé'); assert.ok(n.z > 0, 'virado para o lado da câmera');
  assert.ok(Math.abs(Math.abs(n.x * SOL.z - n.z * SOL.x)) < 1e-9, 'alinhado com a direção do sol no chão');
  // pulo levanta o cartão e clareia a mancha; meio transparente não lança sombra; atrás da câmera não entra
  const op0 = a.chao.material.opacity; m.elenco([ator(0, 0, { pulo: 0.2 })]);
  assert.ok(Math.abs(a.gs.position.y - 0.2 * 1.7) < 1e-9 && a.chao.material.opacity < op0); assert.ok(!b.gm.visible && !b.gs.visible && !b.chao.visible, 'cartão que sobrou some');
  const t = m.elenco([ator(0, 0, { op: 0.4 }), ator(0, 20)]); assert.ok(a.gm.visible && !a.gs.visible); assert.equal(t.cartoes, 1); assert.equal(t.fundos[1], Infinity);
  // a luz de sombra do lugar (um holofote) manda no lado do cartão
  m.luzDeSombra = { position: new THREE.Vector3(6, 4, 3) }; m.elenco([ator(0, 0)]);
  const h = a.gs.getWorldDirection(new THREE.Vector3()); assert.ok(Math.abs(h.x * 3 - h.z * 6) < 1e-9 && h.z > 0, 'o cartão vira para o holofote');
  const vazio = m.elenco([]); assert.deepEqual(vazio, { perto: Infinity, fundos: [], cartoes: 0 }); assert.ok(!a.gm.visible && !m.vultos[0].g.visible);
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
