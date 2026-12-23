// A biblioteca do módulo sem navegador: a linha do tempo (lib/tempos.js) e as contas puras do motor (lib/flov.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linhaDoTempo, norm } from '../video-flovatar/lib/tempos.js';
import { lugares, kf, rampa, clamp, ajeitarTempos, pulinho, MED, PLANOS, EXPRESSOES, LEGENDA, W, H, FORMATO } from '../video-flovatar/lib/flov.js';
import { FORMATOS, NOME, F } from '../video-flovatar/lib/formato.js';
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

test('flov: os planos prontos cabem na tela e ficam acima da legenda, nos dois formatos', () => {
  for (const [fmt, F] of Object.entries(FORMATOS)) for (const [nome, p] of Object.entries(F.PLANOS)) { const [cx, cy, h] = p.cam, z = F.H / h, larg = F.W / z, onde = `${fmt}: ${nome}`;
    // a câmera não sai do cenário (o quadrado 3000 × 3000 das peças de fundo): fora dele não há desenho
    assert.ok(cx - larg / 2 >= 0 && cx + larg / 2 <= 3000 && cy - h / 2 >= 0 && cy + h / 2 <= 3000, `${onde}: a câmera mostra fora do cenário`);
    for (const [k, a] of Object.entries(p)) { if (k === 'cam') continue; const dir = a.dir || 1;
      const x0 = a.x - (dir === 1 ? MED.esq : MED.dir) * a.s, x1 = a.x + (dir === 1 ? MED.dir : MED.esq) * a.s;
      assert.ok(x0 >= cx - larg / 2 - 30 / z && x1 <= cx + larg / 2 + 30 / z, `${onde}.${k} cortado`);
      assert.ok((a.y - MED.queixo * a.s - cy) * z + F.H / 2 <= F.LEGENDA.topo, `${onde}.${k} com o queixo na legenda`);
      assert.ok((a.y - MED.alt * a.s - cy) * z + F.H / 2 >= 0, `${onde}.${k} com a cabeça cortada em cima`); } }
});

test('formato: o vertical é o de sempre, o horizontal é a tela deitada, e o motor lê os dois da mesma tabela', () => {
  const v = FORMATOS.vertical, h = FORMATOS.horizontal;
  // os números do vertical não mudam: toda cena já feita depende deles
  assert.deepEqual([v.W, v.H, v.legenda, v.LEGENDA, v.QUEIXO3D], [1080, 1920, { y: 1520, tam: 112, larg: 940 }, { topo: 1425, base: 1535, esq: 150, dir: 930 }, 1330]);
  assert.deepEqual(v.PLANOS.dupla, { cam: [1500, 1800, 2400], a: { x: 1074, y: 2600, s: 0.36 }, b: { x: 1926, y: 2600, s: 0.36, dir: -1 } });
  assert.deepEqual(v.PLANOS3D, { rosto: 1400, solo: 900, dupla: 600, grupo: 480, aberto: 380, geral: 240 });
  assert.deepEqual([h.W, h.H], [1920, 1080]);
  assert.deepEqual(Object.keys(h.PLANOS), Object.keys(v.PLANOS), 'os mesmos planos prontos nos dois: a cena troca de formato sem trocar de nome'); assert.deepEqual(Object.keys(h.PLANOS3D), Object.keys(v.PLANOS3D));
  for (const [nome, f] of Object.entries(FORMATOS)) { const L = f.LEGENDA;
    assert.ok(L.topo < L.base && L.base < f.H && L.esq >= 0 && L.dir <= f.W && Math.abs((L.esq + L.dir) / 2 - f.W / 2) < 1, `${nome}: a faixa da legenda fica dentro da tela, no meio`);
    assert.ok(f.legenda.y > L.topo && f.legenda.y <= L.base && f.legenda.larg <= f.W - 100, `${nome}: a linha da legenda cai na faixa dela`);
    assert.ok(f.QUEIXO3D < L.topo, `${nome}: o queixo do plano 3D fica acima da legenda`); }
  // sem escolha, o motor está no vertical (o montar troca a linha do NOME na pasta da cena)
  assert.equal(NOME, 'vertical'); assert.equal(F, FORMATOS.vertical); assert.deepEqual([W, H, FORMATO], [1080, 1920, 'vertical']); assert.equal(PLANOS, v.PLANOS); assert.equal(LEGENDA, v.LEGENDA);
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

// —— as luzes do lugar, o kit de peças (lib/pecas3d.js) e os mundos feitos com ele: tudo monta sem navegador ——
const quadro = (m, t) => { for (const f of m.aCadaQuadro) f(t); };

test('fundo3d: ambientes do próprio mundo, chaves opcionais do preset e a direção do sol', async () => {
  const { Mundo, AMB, SOL } = await import('../video-flovatar/lib/fundo3d.js');
  const m = new Mundo('luzes');
  m.ambientes = { salao: { ...AMB.dia, foto: false, exp: 1.5, dens: 0.004, fogo: 0.4, raios: 0.8, luz: '#ffe8cc' }, dia: { ...AMB.dia, luz: '#123456' } };
  assert.equal(m.ambiente('salao'), '#ffe8cc'); assert.equal(m.expo, 1.5); assert.equal(m.scene.fog.density, 0.004); assert.equal(m.fogo, 0.4); assert.equal(m.raios, 0.8);
  assert.equal(m.ambiente('dia'), '#123456', 'o preset do mundo ganha do geral de mesmo nome');
  assert.equal(m.expo, 1); assert.equal(m.scene.fog.density, m.dens0); assert.equal(m.fogo, 1); assert.equal(m.ceuMat.uniforms.estrelas.value, 0);
  m.ambiente('salao', 'estrelada', 0.5);      // na mistura, cada chave opcional anda de um valor ao outro
  assert.equal(m.expo, (1.5 + AMB.estrelada.exp) / 2); assert.equal(m.ceuMat.uniforms.estrelas.value, 0.5); assert.ok(Math.abs(m.fogo - 0.7) < 1e-9);
  assert.equal(m.ceuMat.uniforms.usaFoto.value, 0, 'sem a foto carregada o céu é o degradê');
  m.nevoa(0.003); assert.equal(m.ambiente('dia') && m.scene.fog.density, 0.003, 'a névoa de sempre do mundo vale para o preset sem `dens`');
  assert.throws(() => m.ambiente('meia-noite'), /ambiente "meia-noite" não existe \(há: salao, dia, manha, tarde, porDoSol, crepusculo, noite, estrelada\)/);
  // o sol: nasce como o da foto; solDe(azimute, altura) o muda, e a área de sombra o acompanha
  assert.ok(m.dirSol.distanceTo(SOL) < 1e-9); m.sombraEm(3, -4, 20); m.solDe(90, 30);
  assert.ok(Math.abs(m.dirSol.x - Math.cos(Math.PI / 6)) < 1e-9 && Math.abs(m.dirSol.y - 0.5) < 1e-9 && Math.abs(m.dirSol.z) < 1e-9);
  assert.ok(Math.abs(m.sol.position.x - (3 + 260 * m.dirSol.x)) < 1e-6 && Math.abs(m.sol.position.y - 130) < 1e-6 && m.sol.target.position.z === -4);
  m.solDe(0, 0); assert.ok(m.dirSol.distanceTo({ x: 0, y: 0, z: -1 }) < 1e-9, 'azimute 0 = do fundo (-z)');
  assert.equal(m.altura(3, 4), 0, 'o mundo plano tem o chão em zero');
});

test('fundo3d: luz, tocha, braseiro, holofote e facho são função do tempo e dos presets `fogo` e `raios`', async () => {
  const { Mundo, AMB, tremeluz } = await import('../video-flovatar/lib/fundo3d.js');
  const m = new Mundo('fogo');
  m.ambientes = { aceso: { ...AMB.estrelada, fogo: 1, raios: 0 }, apagado: { ...AMB.dia, fogo: 0, raios: 1 } };
  const firme = m.luz(1, 2, 3, { forca: 8 }), tocha = m.tocha(0, 2.5, -4, { forca: 7 }), soChama = m.tocha(2, 2.5, -4, { luz: false }), br = m.braseiro(3, 0, 0), janela = m.luz(0, 2, 6, { forca: 20, raio: true });
  assert.ok(tocha.luz.isPointLight && br.luz.isPointLight && soChama.luz === null); assert.equal(m.luzes.length, 4);
  assert.ok(Math.abs(tocha.luz.position.z - (-4 + 0.75)) < 1e-9, 'a luz da tocha fica afastada da parede'); assert.deepEqual(br.fogo.map(v => +v.toFixed(3)), [3, 0.744, 0]);
  assert.equal(m.luzDeSombra, null);
  const h = m.holofote([4, 4, 4], [0, 0, 0], { forca: 50 }), h2 = m.holofote([1, 5, 1], [0, 0, 0], { sombra: false });
  assert.equal(m.luzDeSombra, h, 'o primeiro holofote com sombra é a luz de sombra do mundo'); assert.ok(h.isSpotLight && h.castShadow && !h2.castShadow);
  const facho = m.facho3d([0, 4, 0], [2, 0, 0], { forca: 0.3 }), visao = m.facho3d([0, 9, 0], [0, 0, 0], { forca: 0.6, raio: false });
  m.ambiente('aceso'); quadro(m, 1.23);
  const a = [firme.intensity, tocha.luz.intensity, br.luz.intensity, h.intensity]; quadro(m, 1.23);
  assert.deepEqual([firme.intensity, tocha.luz.intensity, br.luz.intensity, h.intensity], a, 'o mesmo t dá o mesmo quadro');
  assert.equal(firme.intensity, 8); assert.equal(h.intensity, 50); assert.ok(Math.abs(tocha.luz.intensity - 7 * (1 + 0.12 * tremeluz(1.23, m.luzes[1].fase))) < 1e-9);
  quadro(m, 2.34); assert.notEqual(tocha.luz.intensity, a[1], 'o fogo treme com o tempo');
  assert.equal(janela.intensity, 0, 'de noite (raios 0) a luz do dia não entra'); assert.equal(m.fachos[0].u.forca.value, 0); assert.equal(m.fachos[1].u.forca.value, 0.6, 'o facho que não é do dia fica');
  m.ambiente('apagado'); quadro(m, 2.34);
  assert.equal(tocha.luz.intensity, 0); assert.equal(br.luz.intensity, 0); assert.equal(firme.intensity, 0, 'luz de fogo (o padrão) apaga com o preset'); assert.equal(janela.intensity, 20); assert.equal(m.fachos[0].u.forca.value, 0.3);
  facho.forca = 0.9; tocha.luz.userData.forca = 3; m.ambiente('aceso', 'apagado', 0.5); quadro(m, 0);
  assert.ok(Math.abs(m.fachos[0].u.forca.value - 0.45) < 1e-9, 'a cena anima facho.forca; o preset entra por cima'); assert.ok(Math.abs(tocha.luz.intensity - 1.5 * (1 + 0.12 * tremeluz(0, m.luzes[1].fase))) < 1e-9);
});

test('fundo3d: dramatico escurece sem mexer no preset; destaque nasce apagado; trilha passa pelos pontos; marcador monta sem DOM', async () => {
  const { Mundo, AMB, dramatico, trilha } = await import('../video-flovatar/lib/fundo3d.js');
  const antes = JSON.stringify(AMB.tarde), d = dramatico(AMB.tarde);
  assert.equal(JSON.stringify(AMB.tarde), antes); assert.ok(d.amb < AMB.tarde.amb && d.ceu < AMB.tarde.ceu); assert.equal(dramatico(AMB.tarde, 0).amb, AMB.tarde.amb);
  const m = new Mundo('drama'); m.ambiente('tarde', d, 0.5);
  const q = m.destaque(0, 1, -7); quadro(m, 1); assert.equal(q.luz.intensity, 0); assert.equal(m.fachos[0].u.forca.value, 0);
  q.forca = 2; quadro(m, 1); assert.equal(q.forca, 1); assert.equal(q.luz.intensity, 5); assert.equal(m.fachos[0].u.forca.value, 0.8); quadro(m, 1); assert.equal(q.luz.intensity, 5, 'o mesmo t repete o quadro');
  const ks = [{ t: 0, de: [0, 9, -30], para: [0, 1, 0], fov: 50 }, { t: 0.7, de: [0, 2, -20], para: [0, 1, 0] }, { t: 2, de: [3, 1.6, -9], para: [0, 1, -5], fov: 36 }], T = trilha(ks);
  for (const k of ks) assert.deepEqual(T(k.t).de.map(v => +v.toFixed(6)), k.de);
  assert.deepEqual(T(-1), T(0)); assert.deepEqual(T(9), T(2));
  let velho = T(0).de; for (let t = 1 / 60; t < 2; t += 1 / 60) { const de = T(t).de; assert.ok(Math.hypot(...de.map((v, i) => v - velho[i])) < 0.6, 'sem salto'); velho = de; }
  assert.throws(() => trilha([ks[0]]), /2 pontos/); assert.throws(() => trilha([ks[1], ks[0]]), /depois/);
  const n = m.marcador('24', 0, 1, -6.5, { giro: Math.PI / 2 }); assert.ok(n.receiveShadow && n.material.transparent); assert.ok(Math.abs(n.position.x - 0.004) < 1e-9);
  assert.throws(() => m.marcador('24', 0, 0, 0, { estilo: 'neon' }), /neon/);
});

test('pecas3d: o kit monta sem navegador; superfícies, formas e peças sem número quebrado', async () => {
  const K = await import('../video-flovatar/lib/pecas3d.js'), { THREE } = await import('../video-flovatar/lib/fundo3d.js');
  assert.deepEqual(Object.keys(K.superficiesDoKit()), ['reboco', 'cantaria', 'laje', 'palha', 'esteira', 'ferrugem', 'azinhavre', 'ouro']);
  assert.equal(K.superficieDoKit('laje'), K.superficieDoKit('laje'), 'cada superfície é feita uma vez'); assert.equal(K.superficieDoKit('pedra'), null);
  assert.ok(K.matKit('laje').map && K.matKit('pedra').map, 'matKit serve as superfícies do kit e as do motor'); assert.throws(() => K.matKit('marmore'), /superfície "marmore" não existe \(do kit: reboco/);
  const caixaDe = g => { g.computeBoundingBox(); return [g.boundingBox.min, g.boundingBox.max].map(v => v.toArray().map(x => +x.toFixed(2))); };
  const formas = { tufo: K.tufo(1, 7, 0.34, 0.14), peDeMilho: K.peDeMilho(1), flores: K.flores(1, '#ffffff'), copa: K.copa(1, 100, K.ARVORES[0].bolas), tronco: K.tronco(K.ARVORES[0].bolas, 3), palmas: K.palmeiraGeo(1).palmas,
    arbustoSeco: K.arbustoSecoGeo(1), arvoreSeca: K.arvoreSecaGeo(1), tenda: K.tendaGeo(), pedra: K.pedraGeo(1), empena: K.empenaGeo(13, 2.4, 0.6), agua: K.aguaDePalhaGeo(7, 18), tambor: K.tamborQuebradoGeo(0.3, 0.8, 1),
    pote: K.poteGeo('jarro'), tigela: K.poteGeo('tigela'), cesto: K.cestoGeo(), pano: K.panoGeo(2.4, 3), muro: K.muroEmRuinaGeo(6, 2.4, 0.6, 3), espada: K.espadaGeo(), peitoral: K.peitoralGeo(),
    parede: K.paredeGeo(12, 4.6, 0.6, [{ x: 0, w: 2.8, h: 3.2 }, { x: -4, y: 2.9, w: 0.9, h: 1.3 }, { x: 4, y: 2.9, w: 0.9, h: 1.3 }]) };
  for (const [nome, g] of Object.entries(formas)) { const p = g.attributes.position; assert.ok(p.count > 20, nome); assert.ok(p.array.every(Number.isFinite), `${nome}: posição com número quebrado`); assert.ok(g.attributes.normal && g.attributes.uv, `${nome}: sem normal ou uv`); }
  assert.deepEqual(caixaDe(formas.parede), [[-6, 0, -0.3], [6, 4.6, 0.3]], 'a parede com porta e janelas tem a medida pedida');
  const [e0, e1] = caixaDe(formas.espada), [p0, p1] = caixaDe(formas.peitoral);
  assert.ok(e0[1] === -0.9 && e1[1] > 0.2 && e1[0] - e0[0] < 0.3, 'a espada: a guarda em y = 0, a lâmina desce 0,9 m');
  assert.ok(p1[1] > 0.6 && p1[1] < 0.7 && p1[0] - p0[0] > 0.45 && p1[0] - p0[0] < 0.6 && p0[2] > 0, 'o peitoral: uns 0,64 m de altura e 0,5 de largura, a frente para +z');
  // as peças prontas entram no grupo dado; as 24 placas são 24; o abrigo emenda todo material da peça
  const g = new THREE.Group(), conta = o => { let n = 0; o.traverse(x => { if (x.isMesh) n++; }); return n; };
  const pecas = { parede: K.parede(g, 0, 0, 0, { larg: 12, alt: 4.6, vaos: [{ x: 0, w: 2.8, h: 3.2 }, { x: -4, y: 2.9, w: 0.9, h: 1.3 }], friso: { y: 2.3, alt: 0.22 } }), colunaDeMadeira: K.colunaDeMadeira(g, 0, 0, 0), colunaDePedra: K.colunaDePedra(g, 0, 0, 0),
    toco: K.tocoDeColuna(g, 0, 0, 0), colunaCaida: K.colunaCaida(g, 0, 0, 0), telhado: K.telhadoDePalha(g, 0, 4.6, 0, { larg: 13.2, comp: 18.6 }), degraus: K.degraus(g, 0, 0, 0), estrado: K.estrado(g, 0, 0, 0), trono: K.trono(g, 0, 0, 0),
    esteira: K.esteira(g, 0, 0, 0), banco: K.banco(g, 0, 0, 0), mesa: K.mesaBaixa(g, 0, 0, 0), pote: K.pote(g, 0, 0, 0), cesto: K.cesto(g, 0, 0, 0, { cheio: 'milho' }), pano: K.pano(g, 0, 3, 0), casa: K.casaDeAdobe(g, 0, 0, 0), muro: K.muroEmRuina(g, 0, 0, 0), placas: K.placasDeOuro(g, 0, 1, 0) };
  for (const [nome, o] of Object.entries(pecas)) { assert.ok(o.parent === g, `${nome} não entrou no grupo`); assert.ok(conta(o) >= 1, `${nome} sem malha`); }
  assert.equal(pecas.placas.children[0].count, 24, 'vinte e quatro placas'); assert.ok(pecas.placas.userData.alto > 0.1);
  const emPe = K.viga(g, [1, 2, 3], [1, 5, 3], { larg: 0.2, alt: 0.2 }), escora = K.viga(g, [0, 4, 0], [3, 8, 0], { rolica: true, larg: 0.1 }); g.updateMatrixWorld(true);
  const c1 = new THREE.Box3().setFromObject(emPe), c2 = new THREE.Box3().setFromObject(escora);
  assert.ok(Math.abs(c1.min.y - 2) < 1e-6 && Math.abs(c1.max.y - 5) < 1e-6 && Math.abs(c1.max.x - c1.min.x - 0.2) < 1e-6, 'a viga em pé vai de um ponto ao outro');
  assert.ok(Math.abs(c2.min.x + 0.04) < 0.02 && Math.abs(c2.max.x - 3.04) < 0.02 && Math.abs(c2.max.y - 8.03) < 0.02, 'a escora roliça segue a direção pedida');
  assert.equal(K.placasDeOuro(g, 0, 0, 0, { n: 10, soltas: 2 }).children[0].count, 10);
  K.abrigar(g, { caixa: [-6, 6, -8, 8], teto: 7 }); let emendados = 0;
  g.traverse(o => { for (const mt of [].concat(o.material || [])) if (mt.isMeshStandardMaterial) { assert.match(mt.customProgramCacheKey(), /abrigo:-6,6,-8,8:7:/); emendados++; } });
  assert.ok(emendados > 30);
});

test('pecas3d: as peças do deserto e do acampamento (acácia, tenda listrada com estais, fogueira, trouxa, rolo, água) e a malha de chão com dois lugares finos', async () => {
  const K = await import('../video-flovatar/lib/pecas3d.js'), { THREE } = await import('../video-flovatar/lib/fundo3d.js');
  const caixaDe = g => { g.computeBoundingBox(); return [g.boundingBox.min, g.boundingBox.max].map(v => v.toArray().map(x => +x.toFixed(2))); };
  const acacia = K.acaciaGeo(3, 4.5), lisa = K.tendaGeo(), listrada = K.tendaGeo({ listras: 2, cordas: true });
  const formas = { tronco: acacia.tronco, copa: acacia.copa, tenda: lisa, listrada, fogueira: K.fogueiraGeo(1), trouxa: K.trouxaGeo(1), rolo: K.roloGeo() };
  for (const [nome, g] of Object.entries(formas)) { const p = g.attributes.position; assert.ok(p.count > 20, nome); assert.ok(p.array.every(Number.isFinite), `${nome}: posição com número quebrado`); assert.ok(g.attributes.normal && g.attributes.uv && g.attributes.color, `${nome}: sem normal, uv ou cor`); }
  assert.deepEqual(K.acaciaGeo(3, 4.5).copa.attributes.position.array, acacia.copa.attributes.position.array, 'a mesma semente dá a mesma árvore');
  const [c0, c1] = caixaDe(acacia.copa), [t0, t1] = caixaDe(acacia.tronco);
  assert.ok(c1[1] - c0[1] < 1.2 && c1[0] - c0[0] > 4.5 && c0[1] > 3.2 && c1[1] < 4.8, 'a copa da acácia é chata e larga, no alto');
  assert.ok(t0[1] < 0 && t1[1] > 3.5 && t1[1] < c1[1], 'o tronco nasce abaixo do chão e os galhos entram na copa');
  // a tenda sem opções é a de sempre; listrada tem duas cores de pano; os estais passam das pontas e as estacas entram no chão
  assert.deepEqual(caixaDe(lisa), [[-1.66, -0, -1.8], [1.66, 2.35, 1.82]]); assert.equal(lisa.attributes.position.count, 489);
  const [l0, l1] = caixaDe(listrada); assert.ok(l1[2] > 3.4 && l0[2] < -3.4 && l0[1] < 0 && l0[1] > -0.15 && l1[1] === 2.35);
  const tons = g => new Set(Array.from({ length: g.attributes.color.count }, (_, i) => g.attributes.color.getX(i).toFixed(2)));
  assert.ok(tons(K.tendaGeo({ listras: 2 })).size > tons(lisa).size, 'a faixa escura do pano listrado');
  const [f0, f1] = caixaDe(formas.fogueira), [x0, x1] = caixaDe(formas.trouxa), [r0, r1] = caixaDe(formas.rolo);
  assert.ok(f1[0] - f0[0] > 1.2 && f1[0] - f0[0] < 1.6 && f1[1] < 0.3, 'a fogueira apagada: uma roda baixa de 1,3 m');
  assert.ok(x0[1] === 0 && x1[1] > 0.4 && x1[1] < 0.6 && x1[0] - x0[0] > 0.45 && x1[0] - x0[0] < 0.65, 'a trouxa assenta no chão');
  assert.ok(Math.abs(r1[0] - r0[0] - 0.9) < 0.01 && r0[1] > -0.02 && r1[1] < 0.3, 'o rolo deitado ao longo de x');
  // a água: plana, na altura pedida, e corre com o tempo do vídeo (o mesmo t, a mesma onda)
  const g = new THREE.Group(), rio = K.agua(g, 10, -2, 5, { larg: 40, comp: 300, onda: 5 }); rio.updateMatrixWorld(true);
  const cx = new THREE.Box3().setFromObject(rio); assert.deepEqual([cx.min.x, cx.max.x, cx.min.z, cx.max.z], [-10, 30, -145, 155]); assert.ok(Math.abs(cx.min.y + 2) < 1e-9 && Math.abs(cx.max.y + 2) < 1e-9);
  assert.equal(rio.parent, g); assert.deepEqual(rio.material.normalMap.repeat.toArray(), [8, 60]);
  rio.userData.corre(2); const a = rio.material.normalMap.offset.toArray(); rio.userData.corre(5); assert.notDeepEqual(rio.material.normalMap.offset.toArray(), a); rio.userData.corre(2); assert.deepEqual(rio.material.normalMap.offset.toArray(), a);
  // as linhas: juntas nos trechos finos, afastadas longe deles, sempre crescentes e de ponta a ponta
  const xs = K.linhas(-500, 600, [[-40, 20], [210, 260]], { passo: 0.7, largo: 14 }), passos = xs.slice(1).map((x, i) => x - xs[i]);
  assert.equal(xs[0], -500); assert.equal(xs.at(-1), 600); assert.ok(passos.every(p => p > 0.34 && p < 21.01), 'crescentes, sem linha colada nem buraco');
  const passoEm = x => { const i = xs.findIndex(v => v > x); return xs[i] - xs[i - 1]; };
  assert.ok(passoEm(0) < 0.71 && passoEm(235) < 0.71 && passoEm(115) > 5 && passoEm(-400) > 13.9);
  assert.deepEqual(K.linhas(0, 10, [], { passo: 2.5 }), [0, 2.5, 5, 7.5, 10]); assert.deepEqual(K.linhas(0, 8.5, [], { passo: 2.5 }), [0, 2.5, 5, 8.5], "a última linha não fica colada na ponta");
  const chao = K.chao(g, { xs, zs: K.linhas(-30, 30, [[-5, 5]]), altura: (x, z) => x / 100, solo: (x, z, h) => ({ terra: 1, tom: [1, 1, 1] }) }), p = chao.geometry.attributes.position; chao.geometry.computeBoundingBox();
  assert.equal(p.count, xs.length * K.linhas(-30, 30, [[-5, 5]]).length); assert.deepEqual([chao.geometry.boundingBox.min.x, chao.geometry.boundingBox.max.x, chao.geometry.boundingBox.min.z, chao.geometry.boundingBox.max.z], [-500, 600, -30, 30]);
  assert.ok(Math.abs(chao.geometry.boundingBox.max.y - 6) < 1e-6 && chao.geometry.attributes.normal.getY(0) > 0.99, 'a malha segue a altura e olha para cima');
});

test('mundo palacio: monta sem navegador, sempre igual; o chão, os lugares, os cinco ambientes e as luzes', async () => {
  const { Mundo } = await import('../video-flovatar/lib/fundo3d.js');
  const { default: palacio, altura } = await import('../video-flovatar/lib/vales/palacio.js');
  assert.equal(altura(0, 0), 0); assert.equal(altura(0, -6.9), 0.43, 'o estrado do trono'); assert.equal(altura(0, -4.9), 0.2, 'o degrau do estrado'); assert.equal(altura(0, 10.2), 0, 'o patamar');
  assert.equal(altura(0, 12), -0.15); assert.equal(altura(0, 12.3), -0.3); assert.ok(Math.abs(altura(0, 18) + 0.45) < 1e-9 && Math.abs(altura(-8, 25) + 0.45) < 1e-9, 'o pátio é plano');
  const conta = m => { let n = 0; m.scene.traverse(() => n++); return n; };
  const a = new Mundo('a'), b = new Mundo('b'), la = palacio(a), lb = palacio(b);
  assert.deepEqual(la, lb); assert.equal(conta(a), conta(b)); assert.equal(a.altura, altura);
  assert.deepEqual(Object.keys(la), ['trono', 'estrado', 'meio', 'naveEsquerda', 'naveDireita', 'porta', 'patamar', 'patio', 'portao', 'fogoEsquerdo', 'fogoDireito']);
  for (const k of ['trono', 'estrado', 'meio', 'naveEsquerda', 'naveDireita', 'porta', 'patamar', 'patio', 'portao']) assert.ok(Math.abs(la[k][1] - altura(la[k][0], la[k][2])) < 1e-9, `o lugar ${k} fica no chão`);
  assert.deepEqual(Object.keys(a.ambientes), ['dia', 'tarde', 'noite', 'salao', 'tochas']);
  for (const amb of Object.keys(a.ambientes)) assert.match(a.ambiente(amb), /^#[0-9a-f]{6}$/);
  assert.ok(a.luzes.length <= 10, `${a.luzes.length} luzes pontuais (no máximo 10)`); assert.ok(a.luzDeSombra?.isSpotLight && a.luzDeSombra.castShadow, 'a luz principal do salão faz sombra');
  // de dia a luz principal vem das janelas do nascente; de noite desce para a tocha desse lado, e os fachos do dia somem
  a.ambiente('salao'); quadro(a, 2); const dia = a.luzDeSombra.position.toArray(), forcaDia = a.luzDeSombra.intensity, tochaDia = a.luzes.find(l => l.fogo && l.treme > 0).luz.intensity;
  a.ambiente('tochas'); quadro(a, 2); const noite = a.luzDeSombra.position.toArray();
  assert.deepEqual(dia, [4.4, 4.2, 4.2]); assert.deepEqual(noite, [5.3, 3.3, 2.3]); assert.ok(forcaDia > a.luzDeSombra.intensity && a.luzDeSombra.intensity > 10);
  assert.ok(a.luzes.find(l => l.fogo && l.treme > 0).luz.intensity > tochaDia * 1.5, 'de noite as tochas ardem mais');
  assert.ok(a.fachos.filter(f => f.raio).every(f => f.u.forca.value === 0) && a.fachos.some(f => !f.raio && f.u.forca.value > 0), 'somem os fachos do sol, entram os do luar');
  b.ambiente('tochas'); quadro(b, 2); assert.deepEqual(b.luzDeSombra.position.toArray(), noite); assert.equal(b.luzDeSombra.intensity, a.luzDeSombra.intensity);
});

for (const [nome, ambs, luzes, chao] of [['jerusalem', ['dia', 'tarde', 'noite', 'sombrio', 'casa', 'lamparina'], ['colunaDeFogo', 'luzDaVisao'], ['largo', 'casa', 'mirante', 'monte']], ['deserto', ['aurora', 'dia', 'tarde', 'noite'], ['fachoDaResposta'], ['trilha', 'rocha', 'acampamento']]])
  test(`mundo ${nome}: monta sem navegador, sempre igual; os lugares no chão, os ambientes e a luz que a cena acende`, async () => {
    const { Mundo } = await import('../video-flovatar/lib/fundo3d.js');
    const { default: faz, altura } = await import(`../video-flovatar/lib/vales/${nome}.js`);
    const a = new Mundo('a'), b = new Mundo('b'), la = faz(a), lb = faz(b);
    assert.deepEqual(la, lb); assert.deepEqual(a.contagem, b.contagem); assert.deepEqual(Object.keys(a.ambientes), ambs);
    for (const k of Object.keys(la)) assert.ok(la[k].length === 3 && la[k].every(Number.isFinite), `o lugar ${k}`);
    for (const k of chao) assert.ok(Math.abs(la[k][1] - altura(la[k][0], la[k][2])) < 0.05, `o lugar ${k} fica no chão`);
    for (const amb of ambs) { assert.match(a.ambiente(amb), /^#[0-9a-f]{6}$/); quadro(a, 1); }
    const soma = () => a.luzes.reduce((n, l) => n + l.luz.intensity, 0); a.ambiente(ambs[1]); quadro(a, 1);
    for (const l of luzes) { const antes = soma(); assert.equal(a[l].forca, 0, `${l} nasce apagada`); a[l].forca = 1; quadro(a, 1); assert.ok(soma() > antes, `${l} acende`); a[l].forca = 0; quadro(a, 1); }
  });

test('mundo ruinas: monta sem navegador, sempre igual; o altar, as 24 placas, as armas e os quatro ambientes', async () => {
  const { Mundo } = await import('../video-flovatar/lib/fundo3d.js');
  const { default: ruinas, altura } = await import('../video-flovatar/lib/vales/ruinas.js');
  assert.equal(altura(0, -7), 0.6, 'o alto do altar'); assert.equal(altura(0, -5.5), 0.4); assert.equal(altura(0, -4.9), 0.2); assert.equal(altura(0, 3.5), 0, 'a chegada é plana'); assert.ok(Math.abs(altura(-2.5, 2.7)) < 1e-9);
  const conta = m => { let n = 0; m.scene.traverse(() => n++); return n; };
  const a = new Mundo('a'), b = new Mundo('b'), la = ruinas(a), lb = ruinas(b);
  assert.deepEqual(la, lb); assert.equal(conta(a), conta(b)); assert.deepEqual(a.contagem, b.contagem);
  assert.deepEqual(Object.keys(la), ['placas', 'altar', 'peDoAltar', 'chegada', 'colunas', 'portal', 'muro', 'armas', 'colunaCaida']);
  assert.deepEqual(la.placas, [0, 1.4, -7]); for (const k of ['altar', 'peDoAltar', 'chegada', 'armas']) assert.ok(Math.abs(la[k][1] - altura(la[k][0], la[k][2])) < 1e-9, `o lugar ${k} fica no chão`);
  let placas = 0; a.scene.traverse(o => { if (o.isInstancedMesh && o.material.metalness === 1 && o.geometry.type === 'BoxGeometry') placas += o.count; }); assert.equal(placas, 24, 'as 24 placas de ouro');
  assert.equal(a.contagem.espadas, 16); assert.equal(a.contagem.peitorais, 7); assert.ok(a.luzes.length <= 10);
  assert.ok(Math.abs(a.dirSol.y - Math.sin(17 * Math.PI / 180)) < 1e-9 && a.dirSol.x < -0.9, 'o sol baixo, da esquerda');
  assert.deepEqual(Object.keys(a.ambientes), ['tarde', 'dia', 'porDoSol', 'crepusculo']);
  for (const amb of Object.keys(a.ambientes)) assert.match(a.ambiente(amb), /^#[0-9a-f]{6}$/);
  a.ambiente('tarde'); quadro(a, 1); const tarde = a.fachos.find(f => f.malha === a.fachoDasPlacas).u.forca.value;
  a.ambiente('crepusculo'); quadro(a, 1);
  assert.equal(tarde, 0.2); assert.equal(a.fachos.find(f => f.malha === a.fachoDasPlacas).u.forca.value, 0.05, 'no crepúsculo o facho quase some');
  assert.equal(a.ceuMat.uniforms.estrelas.value, 0.7); assert.equal(a.luzDasPlacas.intensity, 1.5, 'o brilho das placas não depende da hora');
});
