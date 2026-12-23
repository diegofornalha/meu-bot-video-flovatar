// As ferramentas sem navegador: as regras da auditoria (cada uma com o caso que PRECISA falhar), o montar com um
// catálogo de mentira, o conversor do catálogo e a conferência do MP4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { conferirCenas, conferirQuadros } from '../video-flovatar/tools/regras.mjs';
import { problemasDoVideo } from '../video-flovatar/tools/med.mjs';
import { lerBruto } from '../video-flovatar/tools/catalogo.mjs';
import { MODULO, tmp, catalogoFalso, temposDe } from './ajuda.mjs';

const P = temposDe('um dois tres quatro cinco seis').timestamps;   // palavras em 0–0,6 · 0,8–1,4 · 1,6–2,2 · …
const CENAS = [{ nome: 'a', ini: 0, fim: 1.5 }, { nome: 'b', ini: 1.5, fim: 9 }], DUR = 5.4;

test('regras: a cena certa passa', () => assert.deepEqual(conferirCenas({ cenas: CENAS, palavras: P, dur: DUR, durEsperada: 5.4 }), []));

test('regras: cada erro de cena PRECISA falhar', () => {
  const erra = (mudanca, re) => assert.match(conferirCenas({ cenas: CENAS, palavras: P, dur: DUR, ...mudanca }).join('\n'), re);
  erra({ cenas: [{ nome: 'a', ini: 0, fim: 1.0 }, { nome: 'b', ini: 1.0, fim: 9 }] }, /corte de b em 1 cai dentro de "dois"/);
  erra({ cenas: [{ nome: 'a', ini: 0, fim: 1.5 }, { nome: 'b', ini: 1.55, fim: 9 }] }, /começa em 1.55 mas a anterior/);
  erra({ cenas: [{ nome: 'a', ini: 0, fim: 0.7 }, { nome: 'b', ini: 0.7, fim: 9 }] }, /CENA CURTA: a/);
  erra({ cenas: [{ nome: 'a', ini: 0.5, fim: 9 }] }, /quadro zero fica sem cena/);
  erra({ cenas: [{ nome: 'a', ini: 0, fim: 3 }] }, /sobra tela sem cena/);
  erra({ durEsperada: 6 }, /DUR = 5.4, mas o áudio \+ 0,8 s = 6.00/);
  erra({ dur: 4 }, /acaba antes da última palavra/);
  erra({ conferir: true }, /palco.conferir está ligado/);
  erra({ cenas: [] }, /nenhuma cena/);
  erra({ planos: [{ cena: 'p1', fim: 3.1 }, { cena: 'p2', fim: 5.4 }] }, /plano aprovado 1 \("p1"\) termina em 3.10 s, mas nenhuma cena começa aí/);
  assert.deepEqual(conferirCenas({ cenas: CENAS, palavras: P, dur: DUR, planos: [{ cena: 'p1', fim: 1.52 }, { cena: 'p2', fim: 5.4 }] }), [], 'o corte do plano com 0,02 s de diferença passa');
  assert.deepEqual(conferirCenas({ cenas: [{ nome: 'a', ini: 0, fim: 0.83 }, { nome: 'b', ini: 0.83, fim: 9 }], palavras: P, dur: DUR }), [], 'até 0,04 s dentro da palavra ainda é entre palavras');
});

test('regras: quadro a quadro — cortado, rosto na legenda e foco ausente PRECISAM falhar; trechos seguidos saem juntos', () => {
  const q = (t, atores, cena = 'a') => ({ t, cena, atores });
  const ok = { nome: 'rei', cortado: null, legenda: false };
  assert.deepEqual(conferirQuadros([q(0, [ok]), q(0.1, [ok])]), { erros: [], quadros: 0 });
  const r = conferirQuadros([q(0, [ok]), q(0.1, [{ ...ok, cortado: 'direita' }]), q(0.2, [{ ...ok, cortado: 'direita' }]), q(0.3, [ok]), q(0.4, [{ ...ok, legenda: true }])]);
  assert.equal(r.quadros, 3); assert.equal(r.erros.length, 2);
  assert.match(r.erros[0], /^0\.10–0\.20 rei cortado na borda direita .*\(2 quadros\)$/); assert.match(r.erros[1], /^0\.40 rei com o rosto na faixa da legenda/);
  const planos = [{ cena: 'p1', fim: 1, foco: ['rei'] }, { cena: 'p2', fim: 2, foco: ['filho'] }];
  const f = conferirQuadros([q(0.5, [ok]), q(1.5, [ok])], { planos });
  assert.equal(f.quadros, 1); assert.match(f.erros[0], /filho é o foco do plano 2 \("p2"\) e não aparece/);
});

test('regras: cena com vale 3D sem palco.pintar() PRECISA falhar; com pintar() passa', () => {
  const q = (t, semPintar) => ({ t, cena: 'vale', semPintar, atores: [] });
  assert.deepEqual(conferirQuadros([q(0, false), q(0.1, false)]).erros, []);
  const r = conferirQuadros([q(0, true), q(0.1, true), q(0.2, false)]);
  assert.equal(r.quadros, 2); assert.match(r.erros[0], /^0\.00–0\.10 a cena vale tem vale 3D e o render\(t\) não chamou palco\.pintar\(\) .*\(2 quadros\)$/);
});

test('regras: mundo 3D sem palco.pronto() e personagem que não pisa no mundo PRECISAM falhar; solto de propósito passa', () => {
  const q = (t, semPronto, atores = []) => ({ t, cena: 'sala', semPintar: false, semPronto, atores });
  const rei = { nome: 'rei', cortado: null, legenda: false, foraDoMundo: false };
  assert.deepEqual(conferirQuadros([q(0, false, [rei]), q(0.1, false, [rei])]), { erros: [], quadros: 0 });
  const p = conferirQuadros([q(0, true, [rei]), q(0.1, true, [rei])]);
  assert.equal(p.quadros, 2); assert.equal(p.erros.length, 1); assert.match(p.erros[0], /^0\.00–0\.10 a cena sala tem mundo 3D e a história não chamou await palco\.pronto\(\) .*\(2 quadros\)$/);
  const f = conferirQuadros([q(0, false, [rei]), q(0.1, false, [{ ...rei, foraDoMundo: true }]), q(0.2, false, [rei])]);
  assert.equal(f.quadros, 1); assert.match(f.erros[0], /^0\.10 rei está na cena sala, que tem mundo 3D, sem pisar nele \(ponha \.\.\.c\.pe\(x, z\) na pose/);
});

test('montar: fichas prontas, ficha e derivada da própria cena, e as recusas', async () => {
  const d = tmp('montar-'), cat = catalogoFalso(path.join(d, 'catalogo.json')), cena = path.join(d, 'cena');
  process.env.FLOVATAR_CATALOGO = cat;
  const { montar, lista, SemCatalogo } = await import('../video-flovatar/tools/montar.mjs');
  fs.mkdirSync(cena); fs.copyFileSync(path.join(MODULO, 'modelo/main.js'), path.join(cena, 'main.js'));
  const usa = u => fs.writeFileSync(path.join(cena, 'usa.json'), JSON.stringify(u));
  usa({ personagens: ['benjamim', 'guarda'], pecas: [834, 'trono', 'tunica-cinza'], fichas: { guarda: { nome: 'Guarda', corpo: 50, nariz: 455, roupa: 'tunica-cinza', acessorios: { lanca: 4 } } }, derivadas: { 'tunica-cinza': { base: 143, troca: { '#eaeaea': '#888888' } } } });
  const r = montar(cena);
  assert.ok(r.personagens.guarda.acessorios.lanca === '4' && r.personagens.benjamim.chapeu === 'coroa-rei');
  assert.match(r.pecas['tunica-cinza'], /#888888/); assert.doesNotMatch(r.pecas['tunica-cinza'], /#eaeaea/);
  for (const f of ['pecas.json', 'flov.js', 'formato.js', 'tempos.js', 'index.html', 'Staatliches-Regular.ttf']) assert.ok(fs.existsSync(path.join(cena, f)), f);
  // o formato da cena: sem dizer, vertical; "horizontal" vai escrito no formato.js da pasta dela, e as ferramentas leem do usa.json
  const { formatoDe } = await import('../video-flovatar/tools/comum.mjs'), fmtDaPasta = async () => (await import(`${path.join(cena, 'formato.js')}?${Math.random()}`)).F;
  assert.equal(r.formato, 'vertical'); assert.equal((await fmtDaPasta()).W, 1080); assert.equal(formatoDe(cena).tamanho, '1080x1920');
  const base = { personagens: ['benjamim'], pecas: [834] };
  usa({ ...base, formato: 'horizontal' }); assert.equal(montar(cena).formato, 'horizontal'); assert.deepEqual([(await fmtDaPasta()).W, (await fmtDaPasta()).H], [1920, 1080]); assert.equal(formatoDe(cena).tamanho, '1920x1080');
  usa({ ...base, formato: 'quadrado' }); assert.throws(() => montar(cena), /formato: não existe "quadrado" \(há: vertical, horizontal\)/); assert.throws(() => formatoDe(cena), /não existe/);
  assert.equal((await fmtDaPasta()).W, 1920, 'formato que não existe não troca o que já estava na pasta');
  usa({ personagens: ['ninguem'] }); assert.throws(() => montar(cena), /não há ficha/);
  usa({ personagens: ['../../etc/passwd'] }); assert.throws(() => montar(cena), /nome de personagem inválido/);
  usa({ pecas: ['../segredo'] }); assert.throws(() => montar(cena), /nome de peça inválido/);
  usa({ pecas: [99999] }); assert.throws(() => montar(cena), /não existe a peça 99999/);
  usa({ pecas: ['nao-existe'] }); assert.throws(() => montar(cena), /não achei a peça/);
  usa({ personagens: ['x'], fichas: { x: { corpo: 50 } } }); assert.throws(() => montar(cena), /precisa de "nariz"/);
  // o cenário 3D: só com "vale3d" o motor 3D, o three.js e o vale pedido vão para a pasta; nome desconhecido ou estranho é recusado
  assert.ok(!fs.existsSync(path.join(cena, 'fundo3d.js')) && !fs.existsSync(path.join(cena, 'vendor')), 'cena sem vale não leva o 3D');
  usa({ personagens: ['benjamim'], vale3d: 'zaraenla' }); assert.deepEqual(montar(cena).vales, ['zaraenla']);
  for (const f of ['fundo3d.js', 'vendor/three.module.js', 'vendor/three.core.js', 'vales/zaraenla.js', 'ceus/dia-nublado.jpg']) assert.ok(fs.existsSync(path.join(cena, f)), f);
  for (const f of ['pecas3d.js', 'vales/palacio.js', 'vales/ruinas.js']) assert.ok(!fs.existsSync(path.join(cena, f)), `${f} não foi pedido: o zaraenla não usa o kit de peças`);
  usa({ vale3d: 'atlantida' }); assert.throws(() => montar(cena), /não existe o vale "atlantida" \(há: deserto, jerusalem, palacio, ruinas, zaraenla\)/);
  usa({ vale3d: ['../fundo3d'] }); assert.throws(() => montar(cena), /nome de vale inválido/);
  usa({ vale3d: 7 }); assert.throws(() => montar(cena), /nome de vale inválido/);
  usa({ pecas: ['t'], derivadas: { t: { base: 143, troca: { 'vermelho': '#fff' } } } }); assert.throws(() => montar(cena), /#hex/);
  fs.writeFileSync(path.join(cena, 'usa.json'), '{'); assert.throws(() => montar(cena), /não é um JSON válido/);
  assert.match(lista(), /benjamim · Rei Benjamim/); assert.match(lista(), /^zaraenla · Zaraenla/m); assert.match(lista(), /834 · background · peça de teste 834/);
  assert.match(lista(), /^palacio · Palácio do rei Lími/m); assert.match(lista(), /^ruinas · Ruínas \(Mosias 8\)/m);
  // sem catálogo: o montar diz como conseguir (código 2 pela linha de comando), e a lista continua saindo
  usa({ personagens: ['benjamim'] });
  const semCat = { ...process.env, FLOVATAR_CATALOGO: path.join(d, 'nao-existe.json') };
  const cli = spawnSync(process.execPath, [path.join(MODULO, 'tools/montar.mjs'), cena], { encoding: 'utf8', env: semCat });
  assert.equal(cli.status, 2); assert.match(cli.stderr, /falta o catálogo de peças do Flovatar/);
  assert.match(spawnSync(process.execPath, [path.join(MODULO, 'tools/montar.mjs'), '--lista'], { encoding: 'utf8', env: semCat }).stdout, /sem catálogo neste computador/);
  assert.equal(typeof SemCatalogo, 'function');
});

test('montar: o mundo feito com o kit leva o pecas3d.js junto, e só o mundo pedido vai para a pasta', async () => {
  const d = tmp('montar-kit-'), cena = path.join(d, 'cena'); process.env.FLOVATAR_CATALOGO = catalogoFalso(path.join(d, 'catalogo.json'));
  const { montar, vales, usaDoMundo } = await import('../video-flovatar/tools/montar.mjs');
  assert.deepEqual(vales().map(v => v.nome), ['deserto', 'jerusalem', 'palacio', 'ruinas', 'zaraenla']);
  for (const v of vales()) assert.ok(v.sobre.length > 20, `lib/vales/${v.nome}.js começa com uma linha que diz o que o mundo é`);
  assert.deepEqual(usaDoMundo('zaraenla'), []); assert.deepEqual(usaDoMundo('palacio'), ['pecas3d.js']); assert.deepEqual(usaDoMundo('ruinas'), ['pecas3d.js']);
  fs.mkdirSync(cena); fs.writeFileSync(path.join(cena, 'usa.json'), JSON.stringify({ vale3d: 'palacio' }));
  assert.deepEqual(montar(cena).vales, ['palacio']);
  for (const f of ['fundo3d.js', 'pecas3d.js', 'vendor/three.module.js', 'vales/palacio.js', 'ceus/dia-nublado.jpg']) assert.ok(fs.existsSync(path.join(cena, f)), f);
  assert.deepEqual(fs.readdirSync(path.join(cena, 'vales')), ['palacio.js'], 'só o mundo pedido');
  assert.equal(fs.readFileSync(path.join(cena, 'pecas3d.js'), 'utf8'), fs.readFileSync(path.join(MODULO, 'lib/pecas3d.js'), 'utf8'));
  fs.writeFileSync(path.join(cena, 'usa.json'), JSON.stringify({ vale3d: ['palacio', 'ruinas'] })); assert.deepEqual(montar(cena).vales, ['palacio', 'ruinas']);
  assert.deepEqual(fs.readdirSync(path.join(cena, 'vales')).sort(), ['palacio.js', 'ruinas.js']);
});

test('catalogo: lê o vetor sem executar o arquivo e fica só com as peças de desenho', () => {
  const bruto = 'export const pecas = [{"id":1,"name":"Corpo","category":"body","rarity":"common","svg":"<g/>"},{"id":2,"name":"Faísca","category":"spark","svg":"<g/>"},{"id":3,"name":"Sem desenho","category":"hat"}];\nprocess.exit(9);';
  assert.deepEqual(lerBruto(bruto), [{ id: 1, nome: 'Corpo', categoria: 'body', raridade: 'common', svg: '<g/>' }]);
  assert.throws(() => lerBruto('nada aqui'), /não achei a lista/);
});

test('med: o MP4 certo passa e cada defeito PRECISA falhar', () => {
  const bom = { video: { codec_name: 'h264', width: 1080, height: 1920, pix_fmt: 'yuv420p', r_frame_rate: '30/1' }, audio: {}, duracao: 8.8, lufs: -14.3, pico: -1.6, audioFonte: 8 };
  assert.deepEqual(problemasDoVideo(bom), []);
  const erra = (m, re) => assert.match(problemasDoVideo({ ...bom, ...m }).join('\n'), re);
  erra({ video: { ...bom.video, width: 1920, height: 1080 } }, /1920×1080 \(esperado 1080×1920\)/);
  // o vídeo longo é horizontal: o tamanho esperado vem do formato da cena
  const deitado = { ...bom, video: { ...bom.video, width: 1920, height: 1080 } }; assert.deepEqual(problemasDoVideo({ ...deitado, tamanho: [1920, 1080] }), []); assert.match(problemasDoVideo({ ...bom, tamanho: [1920, 1080] }).join(), /1080×1920 \(esperado 1920×1080\)/); erra({ video: { ...bom.video, pix_fmt: 'yuv444p' } }, /yuv444p/);
  erra({ audio: null }, /não tem faixa de áudio/); erra({ lufs: -22 }, /-22\.0 LUFS/); erra({ pico: -0.2 }, /pico/);
  erra({ duracao: 12 }, /duração 12\.00 s, mas o áudio \+ 0,8 s = 8\.80/); erra({ erros: 'Invalid data found' }, /não decodifica limpo/); erra({ video: null }, /não tem faixa de vídeo/);
});
