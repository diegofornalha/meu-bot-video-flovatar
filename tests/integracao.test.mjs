// node --test tests/integracao.test.mjs — abre a página de verdade (precisa do lemo-opuscar em LEMO_DIR e do navegador
// do playwright). Sem o lemo, os testes são pulados (não falham). O catálogo é de mentira (retângulos): nada do
// Flovatar é preciso. Cada regra da auditoria que depende da página entra aqui com um caso que PRECISA falhar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { MODULO, tmp, catalogoFalso, temposDe } from './ajuda.mjs';

const LEMO = process.env.LEMO_DIR || path.join(os.homedir(), '.local/share/meu-bot-video/fontes/lemo-opuscar');
const temLemo = fs.existsSync(path.join(LEMO, 'core/render/page.mjs')) && fs.existsSync(path.join(LEMO, 'node_modules/playwright-core'));
const opts = { skip: temLemo ? false : `lemo-opuscar não encontrado em ${LEMO}`, timeout: 300000 };
const d = tmp('integracao-'), env = { ...process.env, LEMO_DIR: LEMO, FLOVATAR_CATALOGO: catalogoFalso(path.join(d, 'catalogo.json')) };
const TEMPOS = temposDe('o rei benjamim chama o filho mosias e entrega a coroa do reino');   // 13 palavras: 10,2 + 0,8 s
const roda = (f, ...a) => spawnSync(process.execPath, [path.join(MODULO, 'tools', f), ...a], { encoding: 'utf8', env });
function cena(nome, mudar = s => s, usaExtra = {}) {
  const c = path.join(d, nome); fs.mkdirSync(c);
  fs.writeFileSync(path.join(c, 'main.js'), mudar(fs.readFileSync(path.join(MODULO, 'modelo/main.js'), 'utf8')));
  const usa = { ...JSON.parse(fs.readFileSync(path.join(MODULO, 'modelo/usa.json'), 'utf8')), ...usaExtra };
  fs.writeFileSync(path.join(c, 'usa.json'), JSON.stringify(usa)); fs.writeFileSync(path.join(c, 'tempos.json'), JSON.stringify(TEMPOS));
  return c;
}
const troca = (a, b) => s => { assert.ok(s.includes(a), `o modelo mudou: não achei "${a}"`); return s.replace(a, b); };
// a cena com mundo 3D sai do modelo/main-3d.js e do modelo/usa-3d.json (o mesmo caminho que o MANUAL ensina)
function cena3d(nome, mudar = s => s, usaMudar = u => u) {
  const c = path.join(d, nome); fs.mkdirSync(c);
  fs.writeFileSync(path.join(c, 'main.js'), mudar(fs.readFileSync(path.join(MODULO, 'modelo/main-3d.js'), 'utf8')));
  fs.writeFileSync(path.join(c, 'usa.json'), JSON.stringify(usaMudar(JSON.parse(fs.readFileSync(path.join(MODULO, 'modelo/usa-3d.json'), 'utf8')))));
  fs.writeFileSync(path.join(c, 'tempos.json'), JSON.stringify(TEMPOS));
  return c;
}
const PE_DO_FILHO = "filho.pose({ ...c.pe(0.98, 0.2), dir: -1,";

test('o modelo passa na auditoria e vira folha de quadros', opts, () => {
  const c = cena('modelo'), r = roda('audit.mjs', c, '--dur', '11');
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /^OK: 2 cenas/m);
  const f = roda('folha.mjs', c, '--n', '4', '--fiscais', '--saida', path.join(d, 'folha.jpg'));
  assert.equal(f.status, 0, f.stdout + f.stderr); assert.ok(fs.statSync(path.join(d, 'folha.jpg')).size > 5000);
});

for (const [nome, mudar, args, msg] of [
  ['cortado', troca('filho.pose({ ...PLANOS.dupla.b,', 'filho.pose({ ...PLANOS.dupla.b, x: 2300,'), [], /mosias cortado na borda direita/],
  ['legenda', troca('rei.pose({ ...PLANOS.dupla.a,', 'rei.pose({ ...PLANOS.dupla.a, y: 2950,'), [], /benjamim com o rosto na faixa da legenda/],
  ['corte', troca('const CORTE = TL.palavras[Math.floor(TL.palavras.length / 2)].a;', 'const CORTE = TL.palavras[6].a + 0.3;'), [], /cai dentro de "mosias"/],
  ['duracao', s => s, ['--dur', '12'], /DUR = 11, mas o áudio \+ 0,8 s = 12\.00/],
  ['conferir', troca('palco.conferir = false;', 'palco.conferir = true; '), [], /palco\.conferir está ligado/],
  ['erro-js', s => s + '\nthrow new Error("quebrou");\n', [], /a página da cena não abriu ou parou com erro/],
  ['sem-ficha', troca("c.ator('benjamim')", "c.ator('ninguem')"), [], /a página da cena não abriu ou parou com erro/],
]) test(`auditoria: o caso "${nome}" PRECISA falhar`, opts, () => {
  const r = roda('audit.mjs', cena(nome, mudar), ...args);
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, msg); assert.match(r.stdout, /TOTAL de quadros com problema: \d+/);
});

test('mundo 3D: o modelo com os personagens dentro do mundo passa na auditoria e vira folha', opts, () => {
  const c = cena3d('mundo'), r = roda('audit.mjs', c, '--dur', '11');
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /^OK: 2 cenas/m);
  const f = roda('folha.mjs', c, '--tempos', '1,3,8', '--saida', path.join(d, 'folha-mundo.jpg'));
  assert.equal(f.status, 0, f.stdout + f.stderr); assert.ok(fs.statSync(path.join(d, 'folha-mundo.jpg')).size > 5000);
});

for (const [nome, mudar, usaMudar, msg] of [
  ['sem-pintar', troca('  palco.pintar();', '  //'), u => u, /a cena gancho tem vale 3D e o render\(t\) não chamou palco\.pintar\(\)/],
  ['sem-pronto', troca('await palco.pronto();', '//'), u => u, /a cena gancho tem mundo 3D e a história não chamou await palco\.pronto\(\) antes do window\.READY = true/],
  ['fora-do-mundo', troca(PE_DO_FILHO, 'filho.pose({ x: 1900, y: 2300, s: 0.36, dir: -1,'), u => u, /mosias está na cena gancho, que tem mundo 3D, sem pisar nele \(ponha \.\.\.c\.pe\(x, z\) na pose/],
  ['fora-do-usa', s => s, u => ({ ...u, vale3d: undefined }), /montagem \(usa\.json\): o main\.js usa o fundo3d\.js \(vale 3D\), mas o usa\.json não pede nenhum vale/],
]) test(`mundo 3D: o caso "${nome}" PRECISA falhar`, opts, () => {
  const r = roda('audit.mjs', cena3d(`mundo-${nome}`, mudar, usaMudar), '--dur', '11');
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, msg);
});

test('mundo 3D: quem fica preso à tela de propósito leva solto: true e passa', opts, () => {
  const r = roda('audit.mjs', cena3d('mundo-solto', troca(PE_DO_FILHO, 'filho.pose({ x: 1900, y: 2300, s: 0.36, solto: true, dir: -1,')), '--dur', '11');
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /^OK: 2 cenas/m);
});

// os mundos feitos com o kit de peças (lib/pecas3d.js): o mundo atrás da primeira cena, na câmera geral que o alto do
// arquivo dele sugere, com a luz passando de um ambiente dele ao outro (as tochas, os fachos e o céu andam com o tempo)
const comMundo = (nome, de, para, a, b) => em(
  troca("import { linhaDoTempo } from './tempos.js';", "import { linhaDoTempo } from './tempos.js';\nimport { mundo3d } from './fundo3d.js';"),
  troca('const DUR = TL.DUR;', `const DUR = TL.DUR; const vale = await mundo3d('${nome}', { ambiente: '${a}' });`),
  troca("cena('gancho', 0, CORTE, 'fundo-zaraenla', c => {", "cena('gancho', 0, CORTE, vale, c => {"),
  troca('    c.camera(...PLANOS.dupla.cam);', `    c.camera(...PLANOS.dupla.cam); vale.camera(${JSON.stringify(de)}, ${JSON.stringify(para)}, 48); vale.ambiente('${a}', '${b}', t / CORTE);`),
  troca('  legenda.mostrar(t);', '  palco.pintar();\n  legenda.mostrar(t);'));

for (const [nome, de, para, a, b] of [['palacio', [0, 1.7, 7.2], [0, 2.3, -7], 'salao', 'tochas'], ['ruinas', [0, 1.7, 10], [0, 2.4, -8], 'tarde', 'crepusculo']])
  test(`mundo ${nome}: a cena com ele atrás passa na auditoria e vira folha (o montar leva o kit de peças)`, opts, () => {
    const c = cena(`mundo-${nome}`, comMundo(nome, de, para, a, b), { vale3d: nome }), r = roda('audit.mjs', c, '--dur', '11');
    assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /^OK: 2 cenas/m);
    for (const f of ['fundo3d.js', 'pecas3d.js', `vales/${nome}.js`]) assert.ok(fs.existsSync(path.join(c, f)), f);
    const folha = path.join(d, `folha-${nome}.jpg`), f = roda('folha.mjs', c, '--tempos', '0.5,2.5,4.5', '--saida', folha);
    assert.equal(f.status, 0, f.stdout + f.stderr); assert.ok(fs.statSync(folha).size > 20000, 'a folha tem desenho (não é um quadro vazio)');
  });

test('auditoria: quem sai andando com sai: true não é erro', opts, () => {
  const r = roda('audit.mjs', cena('sai', troca('filho.pose({ ...PLANOS.dupla.b,', 'filho.pose({ ...PLANOS.dupla.b, x: 2300, sai: true,')));
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('sem o catálogo a auditoria não roda (código 2) e diz como conseguir', opts, () => {
  const r = spawnSync(process.execPath, [path.join(MODULO, 'tools/audit.mjs'), cena('sem-catalogo')], { encoding: 'utf8', env: { ...env, FLOVATAR_CATALOGO: path.join(d, 'nada.json') } });
  assert.equal(r.status, 2); assert.match(r.stderr, /falta o catálogo de peças do Flovatar/);
});
