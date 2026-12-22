import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CABECALHO, aprovadoPara, lerPedido, linhaCsv, pastaDaRodada } from './veredito.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

test('o pedido: vídeo, rodada e veredito conferidos; APROVADO não leva bloqueante e REPROVADO diz quantos', () => {
  assert.deepEqual(lerPedido({ v: 'v191', rodada: '2', veredito: 'aprovado' }), { ok: true, v: 'v191', rodada: 2, veredito: 'APROVADO', bloqueantes: 0 });
  assert.deepEqual(lerPedido({ v: 'v191', rodada: 1, veredito: 'REPROVADO', bloqueantes: '3' }).bloqueantes, 3);
  assert.match(lerPedido({ v: 'v191', rodada: 1, veredito: 'REPROVADO' }).erro, /--bloqueantes/);
  assert.match(lerPedido({ v: 'v191', rodada: 1, veredito: 'REPROVADO', bloqueantes: 0 }).erro, /REPROVADO sem bloqueante/);
  assert.match(lerPedido({ v: 'v191', rodada: 1, veredito: 'APROVADO', bloqueantes: 1 }).erro, /APROVADO com bloqueante/);
  assert.match(lerPedido({ v: '191', rodada: 1, veredito: 'APROVADO' }).erro, /vNNN/);
  assert.equal(lerPedido({ v: 'v9', rodada: 1, veredito: 'APROVADO' }).v, 'v009', 'o vídeo sai sempre com três algarismos');
  assert.match(lerPedido({ v: 'v191', rodada: 0, veredito: 'APROVADO' }).erro, /rodada/);
  assert.match(lerPedido({ v: 'v191', rodada: 1, veredito: 'talvez' }).erro, /APROVADO ou REPROVADO/);
  assert.equal(pastaDaRodada('/c', 'v191', 2), '/c/rev191/r2');
  assert.equal(linhaCsv({ em: '2026-12-23T10:00:00.000Z', video: 'v191', rodada: 2, veredito: 'APROVADO', bloqueantes: 0, md5: 'abc' }), '2026-12-23T10:00:00.000Z,v191,2,APROVADO,0,abc');
  assert.equal(CABECALHO.split(',').length, 6);
});

test('o portão do commit: só passa o mp4 que a última rodada aprovou', () => {
  const r1 = { rodada: 1, veredito: 'REPROVADO', md5: 'aaa' }, r2 = { rodada: 2, veredito: 'APROVADO', md5: 'bbb' };
  assert.deepEqual(aprovadoPara('bbb', [r1, r2]), { ok: true, rodada: 2 });
  assert.match(aprovadoPara('bbb', []).motivo, /nenhum veredito registrado/);
  assert.match(aprovadoPara('aaa', [r1]).motivo, /a última rodada registrada \(1\) é REPROVADO/);
  // O construtor mexeu no vídeo depois do APROVADO: o commit não leva um arquivo que ninguém reviu.
  assert.match(aprovadoPara('ccc', [r1, r2]).motivo, /o mp4 da pasta mudou depois do APROVADO da rodada 2/);
  // Um REPROVADO posterior derruba a aprovação anterior, mesmo do mesmo arquivo.
  assert.equal(aprovadoPara('bbb', [r2, { rodada: 3, veredito: 'REPROVADO', md5: 'bbb' }]).ok, false);
});

test('de ponta a ponta numa pasta de mentira: registrar, conferir, e o commit recusado quando o mp4 muda', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'veredito '));
  try {
    const videos = path.join(tmp, 'série'), cache = path.join(tmp, 'cache');
    fs.mkdirSync(path.join(videos, 'motor', 'audio'), { recursive: true });
    fs.writeFileSync(path.join(videos, 'motor', 'audio', '191_mosias-08-teste.mp3'), '');
    fs.mkdirSync(path.join(videos, 'LDM', 'mosias', 'cap-08'), { recursive: true });
    const mp4 = path.join(videos, 'LDM', 'mosias', 'cap-08', 'mosias-08-teste.mp4');
    fs.writeFileSync(mp4, 'não é um vídeo de verdade');
    const env = { ...process.env, SERIE_DIR: videos, SERIE_CACHE: cache };
    const roda = (...a) => spawnSync(process.execPath, [path.join(AQUI, 'veredito.mjs'), ...a], { env, encoding: 'utf8' });
    assert.equal(roda('--confere', 'v191').status, 1, 'sem veredito o commit não passa');
    assert.equal(roda('v191', '1', 'REPROVADO').status, 2, 'REPROVADO sem dizer quantos bloqueantes: recusa');
    const r1 = roda('v191', '1', 'REPROVADO', '--bloqueantes', '2', '--parecer', 'rev191/r1/parecer.md');
    assert.equal(r1.status, 0, r1.stderr);
    assert.match(r1.stdout, /v191 rodada 1: REPROVADO \(2 bloqueante\(s\)\)/);
    assert.match(roda('--confere', 'v191').stdout, /a última rodada registrada \(1\) é REPROVADO/);
    assert.equal(roda('v191', '2', 'APROVADO').status, 0);
    const c = roda('--confere', 'v191');
    assert.deepEqual([c.status, c.stdout.trim()], [0, '2']);
    const reg = JSON.parse(fs.readFileSync(path.join(cache, 'rev191', 'r2', 'VEREDITO.json'), 'utf8'));
    assert.deepEqual([reg.video, reg.rodada, reg.veredito, reg.bloqueantes, reg.mp4], ['v191', 2, 'APROVADO', 0, 'mosias-08-teste.mp4']);
    assert.match(reg.md5, /^[0-9a-f]{32}$/);
    const linhas = fs.readFileSync(path.join(cache, 'rodadas.csv'), 'utf8').trim().split('\n');
    assert.equal(linhas[0], CABECALHO);
    assert.deepEqual(linhas.slice(1).map((l) => l.split(',').slice(1, 5).join(' ')), ['v191 1 REPROVADO 2', 'v191 2 APROVADO 0']);
    // O arquivo mudou depois do APROVADO: recusa, e diz o que fazer.
    fs.writeFileSync(mp4, 'outra versão');
    const mudou = roda('--confere', 'v191');
    assert.equal(mudou.status, 1);
    assert.match(mudou.stdout, /o mp4 da pasta mudou depois do APROVADO da rodada 2/);
    assert.equal(roda('--confere', 'v999').status, 1, 'vídeo sem mp4');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('pronto.sh commit: recusa sem APROVADO do mp4 da pasta e escreve a rodada do veredito no assunto', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pronto '));
  try {
    const videos = path.join(tmp, 'série'), motor = path.join(videos, 'motor'), cache = path.join(tmp, 'cache'), bin = path.join(tmp, 'bin');
    fs.mkdirSync(path.join(motor, 'ferramentas'), { recursive: true });
    fs.mkdirSync(path.join(motor, 'video-flovatar'), { recursive: true });
    fs.mkdirSync(path.join(motor, 'audio'), { recursive: true });
    fs.writeFileSync(path.join(motor, 'audio', '900_mosias-30-teste.mp3'), '');
    fs.writeFileSync(path.join(motor, '.gitignore'), '*.mp3\n');
    fs.mkdirSync(path.join(videos, 'LDM', 'mosias', 'cap-30'), { recursive: true });
    fs.mkdirSync(bin);
    // `open` de mentira: o teste não abre nada na tela de quem roda.
    fs.writeFileSync(path.join(bin, 'open'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    for (const f of ['pronto.sh', 'veredito.mjs', 'olhar.mjs', 'olhar-core.mjs', 'onde.mjs']) fs.copyFileSync(path.join(AQUI, f), path.join(motor, 'ferramentas', f));
    fs.copyFileSync(path.join(AQUI, '..', 'video-flovatar', 'serie.mjs'), path.join(motor, 'video-flovatar', 'serie.mjs'));
    const mp4 = path.join(videos, 'LDM', 'mosias', 'cap-30', 'mosias-30-teste.mp4');
    fs.writeFileSync(mp4, 'versão um');
    const env = { ...process.env, SERIE_DIR: videos, SERIE_CACHE: cache, PATH: `${bin}:${process.env.PATH}`, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
    delete env.PRONTO_SEM_VEREDITO;
    const git = (...a) => spawnSync('git', a, { cwd: motor, env, encoding: 'utf8' });
    spawnSync('git', ['init', '-q', '--bare', path.join(tmp, 'origem.git')], { env });
    git('init', '-q', '-b', 'main'); git('remote', 'add', 'origin', path.join(tmp, 'origem.git'));
    fs.writeFileSync(path.join(motor, 'LEIAME'), 'motor de mentira\n');
    git('add', 'LEIAME', '.gitignore'); git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'início'); git('push', '-q', '-u', 'origin', 'main');
    const assunto = () => git('log', '-1', '--format=%s').stdout.trim();
    const pronto = (titulo, extra = {}) => spawnSync('sh', [path.join(motor, 'ferramentas', 'pronto.sh'), 'commit', 'v900', titulo], { env: { ...env, ...extra }, encoding: 'utf8' });
    const veredito = (...a) => spawnSync(process.execPath, [path.join(motor, 'ferramentas', 'veredito.mjs'), 'v900', ...a], { env, encoding: 'utf8' });
    const mexe = (n) => { fs.mkdirSync(path.join(motor, 'historias', '900-teste'), { recursive: true }); fs.writeFileSync(path.join(motor, 'historias', '900-teste', 'main.js'), `// ${n}\n`); git('add', 'historias'); };

    mexe(1);
    let r = pronto('Teste');
    assert.equal(r.status, 1); assert.match(r.stdout, /PARADO: nenhum veredito registrado/);
    veredito('1', 'REPROVADO', '--bloqueantes', '1');
    r = pronto('Teste');
    assert.equal(r.status, 1); assert.match(r.stdout, /PARADO: a última rodada registrada \(1\) é REPROVADO/);
    veredito('2', 'APROVADO');
    fs.writeFileSync(mp4, 'versão dois, mexida depois do aprovado');
    r = pronto('Teste');
    assert.equal(r.status, 1); assert.match(r.stdout, /PARADO: o mp4 da pasta mudou depois do APROVADO da rodada 2/);
    assert.equal(assunto(), 'início', 'nenhuma recusa virou commit');
    veredito('3', 'APROVADO');
    // A rodada do assunto é a do veredito, não a que quem fecha escreveu no título.
    r = pronto('Teste do portão, aprovado na rodada 7.');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(assunto(), 'v900: Teste do portão (aprovado na rodada 3)');
    assert.equal(spawnSync('git', ['--git-dir', path.join(tmp, 'origem.git'), 'log', '-1', '--format=%s', 'main'], { env, encoding: 'utf8' }).stdout.trim(), assunto(), 'o commit foi publicado');
    // A saída da pessoa, para história antiga sem veredito: passa, avisa e não inventa rodada.
    mexe(2); fs.writeFileSync(mp4, 'versão três');
    r = pronto('Teste antigo', { PRONTO_SEM_VEREDITO: 'história de antes do portão' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /aviso: commit sem veredito registrado/);
    assert.equal(assunto(), 'v900: Teste antigo');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
