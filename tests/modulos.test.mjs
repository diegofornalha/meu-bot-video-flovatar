// O contrato do repositório com o meu-bot: o manifesto (as mesmas regras do parseManifesto do app, em
// src/main/modulos/modulos-core.ts e modulos-pagina-core.ts), a versão, e uma instalação de verdade (instalar, página só
// com token, testar, desinstalar) numa pasta temporária com espaço no nome, numa porta livre (PORTA_DE_TESTE: nunca a
// 8884 de verdade), sem rede: o lemo-opuscar, o claude, o ffmpeg e o catálogo de peças são de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { catalogoFalso } from './ajuda.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifesto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'modulos.json'), 'utf8'));
const [m] = manifesto.modulos;
const PASTA = path.join(RAIZ, m.pasta || m.id);

test('modulos.json: o que o meu-bot exige (regras do parseManifesto)', () => {
  assert.match(manifesto.produto, /^meu-bot-[a-z0-9-]{1,30}$/, 'produto = meu-bot-<nome> (o add-on na licença)');
  assert.equal(manifesto.modulos.length, 1, 'repositório de um módulo só: uma entrada');
  assert.match(m.id, /^[a-z][a-z0-9-]{1,40}$/);
  assert.match(m.versao, /^\d+\.\d+\.\d+$/);
  assert.match(m.pasta, /^[a-z0-9][a-z0-9._-]{0,60}$/);
  for (const s of [m.instalar, m.desinstalar, m.testar]) { assert.match(s, /^[A-Za-z0-9_.-]{1,60}\.sh$/); assert.ok(fs.existsSync(path.join(PASTA, s)), `falta ${m.pasta}/${s}`); }
  assert.ok(m.rotulo.length <= 80 && m.descricao.length >= 20 && m.descricao.length <= 600, 'rotulo ≤ 80, descricao de 20 a 600');
  assert.ok(m.exemplos.length <= 6 && m.exemplos.every(e => e.length <= 200));
  for (const o of m.opcoes) { assert.match(o.chave, /^[a-zA-Z][A-Za-z0-9_]{0,40}$/); assert.ok(['texto', 'numero', 'booleano'].includes(o.tipo)); }
  assert.ok(m.opcoes.some(o => o.chave === 'REVISOES_MAX' && o.tipo === 'numero'));
  assert.ok(m.passos.length <= 10);
  for (const p of m.passos) { assert.match(p.id, /^[a-z][a-z0-9-]{0,40}$/); assert.match(p.conclui, /^(credenciais|ligado|testado|manual|opcao:[a-zA-Z][A-Za-z0-9_]{0,40})$/); }
  assert.ok(m.guia.paraQue.length <= 600 && m.guia.cuidados.length <= 8 && m.guia.cuidados.every(c => c.length <= 300));
  assert.ok(m.requisitos.length >= 3 && m.requisitos.every(r => r.length <= 200));
  assert.ok(m.pagina.rotulo.length > 0 && m.pagina.rotulo.length <= 30, 'pagina.rotulo até 30');
  assert.ok(Number.isInteger(m.pagina.porta) && m.pagina.porta >= 1024 && m.pagina.porta <= 65535);
  assert.match(m.pagina.caminho, /^\/[A-Za-z0-9._~/-]{0,200}$/);
  const cfg = fs.readFileSync(path.join(PASTA, 'config.sh'), 'utf8');
  assert.equal(/^ID=(.+)$/m.exec(cfg)?.[1], m.id, 'config.sh: o ID é o do modulos.json');
  assert.equal(Number(/^PORTA=\$\{PORTA_DE_TESTE:-(\d+)\}$/m.exec(cfg)?.[1]), m.pagina.porta, 'config.sh: a PORTA é a do modulos.json');
  assert.equal(/^## (\d+\.\d+\.\d+)/m.exec(fs.readFileSync(path.join(PASTA, 'CHANGELOG.md'), 'utf8'))?.[1], m.versao, 'CHANGELOG.md e modulos.json com a mesma versão');
});

test('a pasta do módulo se basta: nada nela aponta para fora (cópia por SSH)', () => {
  const fora = [];
  const anda = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isSymbolicLink()) { const alvo = path.resolve(d, fs.readlinkSync(p)); if (!alvo.startsWith(PASTA + path.sep)) fora.push(path.relative(RAIZ, p)); }
    else if (e.isDirectory() && !['node_modules', 'out'].includes(e.name)) anda(p); } };
  anda(PASTA);
  assert.deepEqual(fora, []);
  for (const f of ['server.mjs', 'lib/flov.js', 'lib/tempos.js', 'lib/index.html', 'lib/fontes/Staatliches-Regular.ttf', 'tools/montar.mjs', 'tools/audit.mjs', 'tools/folha.mjs', 'tools/render.sh', 'tools/med.mjs', 'modelo/main.js', 'modelo/usa.json', 'modelo/main-3d.js', 'modelo/usa-3d.json', 'lib/fundo3d.js', 'pecas/derivadas.json', 'personagens/benjamim.json', 'CONTRATO.md', 'REGRAS-CURTAS.md', 'MANUAL.md', 'package.json'])
    assert.ok(fs.existsSync(path.join(PASTA, f)), `falta ${f} na pasta do módulo`);
});

const portaLivre = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

test('instalar → Estúdio só com token → testar → desinstalar, numa pasta com espaço e numa porta de teste', { timeout: 120000 }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'modulo com espaco '));
  const porta = await portaLivre();
  assert.ok(![8881, 8883, 8884].includes(porta));
  const dir = path.join(tmp, 'modulos', m.id), token = 'tokenDeTeste1234567890abcdefABCDEF', bin = path.join(tmp, '.local', 'bin'), lemo = path.join(tmp, 'lemo');
  fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(dir, 'pagina.token'), token, { mode: 0o600 });
  for (const c of ['claude', 'ffmpeg']) fs.writeFileSync(path.join(bin, c), '#!/bin/sh\nexit 0\n', { mode: 0o755 });   // de mentira: o teste não chama
  fs.mkdirSync(path.join(lemo, 'core', 'render'), { recursive: true }); fs.writeFileSync(path.join(lemo, 'core', 'render', 'page.mjs'), ''); fs.mkdirSync(path.join(lemo, 'node_modules', 'playwright-core'), { recursive: true });
  const env = { ...process.env, HOME: tmp, PORTA_DE_TESTE: String(porta), LEMO_DIR: lemo, MODULO_ID: m.id, MODULO_PRODUTO: manifesto.produto, MODULO_VERSAO: m.versao, MODULO_DIR: dir, MODULO_OPCOES: path.join(dir, 'opcoes.json'), MODULO_PAGINA_TOKEN: path.join(dir, 'pagina.token'), MODULO_DADOS: path.join(tmp, 'dados'), FLOVATAR_CATALOGO: '' };
  const sh = s => spawnSync('sh', [path.join(PASTA, s)], { cwd: PASTA, env, encoding: 'utf8', timeout: 60000 });
  const base = `http://127.0.0.1:${porta}`;
  try {
    assert.notEqual(spawnSync('sh', [path.join(PASTA, m.instalar)], { cwd: PASTA, env: { ...env, MODULO_DIR: '' }, encoding: 'utf8' }).status, 0, 'sem MODULO_DIR o instalador recusa');
    const i = sh(m.instalar);
    assert.equal(i.status, 0, i.stdout + i.stderr);
    assert.match(i.stdout, new RegExp(`${m.id}=no-ar porta=${porta}`));
    assert.ok(fs.existsSync(path.join(dir, 'app', 'lib', 'flov.js')) && fs.existsSync(path.join(dir, 'app', 'personagens', 'benjamim.json')), 'o motor foi copiado para a pasta do módulo');

    assert.equal((await fetch(`${base}/`)).status, 403, 'sem token: recusado');
    assert.equal((await fetch(`${base}/api/saude`, { headers: { authorization: 'Bearer errado' } })).status, 403);
    const primeira = await fetch(`${base}${m.pagina.caminho}?token=${token}`, { redirect: 'manual' });
    assert.equal(primeira.status, 303); assert.equal(primeira.headers.get('location'), m.pagina.caminho);
    const cookie = primeira.headers.get('set-cookie'); assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Strict/);
    const pagina = await fetch(`${base}/`, { headers: { cookie: cookie.split(';')[0] } });
    assert.equal(pagina.status, 200); assert.match(pagina.headers.get('content-security-policy'), /default-src 'none'/);
    assert.equal((await fetch(`${base}/../../etc/passwd`, { headers: { cookie: cookie.split(';')[0] } })).status, 404);
    const bearer = { headers: { authorization: `Bearer ${token}` } };
    assert.deepEqual(await (await fetch(`${base}/api/saude`, bearer)).json(), { ok: true, versao: m.versao });
    const est = await (await fetch(`${base}/api/estado`, bearer)).json();
    assert.equal(est.opcoes.REVISOES_MAX, 3, 'sem opções: o padrão');
    // a página é só o andamento da série: o "Vídeo novo" fica desligado e o servidor recusa criar (a chave só vale escrita à mão)
    assert.equal(est.opcoes.VIDEO_NOVO, false, 'sem opções: o Vídeo novo fica desligado');
    assert.ok(!m.opcoes.some(o => o.chave === 'VIDEO_NOVO'), 'o Vídeo novo não é opção do app');
    const cria = () => fetch(`${base}/api/projeto/novo`, { method: 'POST', headers: { ...bearer.headers, 'content-type': 'application/json' }, body: JSON.stringify({ titulo: 'Avulso de teste' }) });
    const recusa = await cria(); assert.equal(recusa.status, 403, 'Vídeo novo desligado: o servidor recusa criar'); assert.match((await recusa.json()).erro, /Vídeo novo/);
    fs.writeFileSync(path.join(dir, 'opcoes.json'), JSON.stringify({ REVISOES_MAX: 1, VIDEO_NOVO: true }));
    const est2 = await (await fetch(`${base}/api/estado`, bearer)).json();
    assert.equal(est2.opcoes.REVISOES_MAX, 1, 'opção salva vale sem reiniciar'); assert.equal(est2.opcoes.VIDEO_NOVO, true);
    assert.equal((await cria()).status, 201, 'Vídeo novo ligado à mão: cria');
    // o andamento da série: sem a pasta nesta máquina e sem a cópia, a página recebe o motivo (não um erro do servidor)
    const semSerie = await (await fetch(`${base}/api/serie`, bearer)).json(); assert.equal(semSerie.ok, false); assert.match(semSerie.erro, /não achei/);
    assert.ok(fs.existsSync(path.join(tmp, 'dados', 'REGRAS-CURTAS.md')), 'as regras do módulo ficam nos dados');
    assert.equal(est.dados, path.join(tmp, 'dados'), 'MODULO_DADOS manda nos dados');

    // sem o catálogo de peças (ele nunca vem no repositório) o teste passa e diz o que falta e onde pôr: a página é o
    // andamento da série, e o catálogo só faz falta para construir cenas nesta máquina
    assert.equal(est.ferramentas.catalogo, false);
    const sem = sh(m.testar).stdout;
    assert.match(sem, /^ferramenta\tcatalogo\tFalta o catálogo de peças do Flovatar em .*dados\/catalogo\.json/m); assert.match(sem.trim().split('\n').at(-1), /^teste=ok$/, sem);
    catalogoFalso(path.join(tmp, 'dados', 'catalogo.json'));
    assert.match(sh(m.testar).stdout, /^ferramenta\tcatalogo\tCatálogo de peças do Flovatar em /m);

    const t = sh(m.testar);
    assert.match(t.stdout, /^ferramenta\t[A-Za-z0-9_.:-]+\t.+$/m);
    assert.match(t.stdout.trim().split('\n').at(-1), /^teste=ok$/, t.stdout);
    assert.equal(sh(m.instalar).status, 0, 'instalar de novo funciona');
    const d = sh(m.desinstalar);
    assert.equal(d.status, 0, d.stdout + d.stderr);
    await assert.rejects(fetch(`${base}/api/saude`, bearer), 'depois de desligar a página sai do ar');
    assert.ok(fs.existsSync(path.join(tmp, 'dados')), 'desligar não apaga os dados');
    assert.match(sh(m.testar).stdout.trim().split('\n').at(-1), /^teste=erro /);
  } finally { sh(m.desinstalar); fs.rmSync(tmp, { recursive: true, force: true }); }
});
