// A rodada nova de ponta a ponta, numa série falsa com um motor git de verdade e um repositório remoto ao lado:
// pelo terminal (ferramentas/rodada.sh nova) e pelo botão do Estúdio (POST /api/rodada/nova).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), SERVER = path.join(RAIZ, 'video-flovatar', 'server.mjs');
const temGit = spawnSync('git', ['--version']).status === 0;
const livre = () => new Promise(r => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

/** Uma série com 3 narrações: `feitos` delas com commit "vN:" e data no YouTube. O motor é um clone com o remoto ao lado. */
function serieComGit(feitos = 3) {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rodada-'))), motor = path.join(d, 'motor'), remoto = path.join(d, 'remoto.git');
  const g = (...a) => { const r = spawnSync('git', ['-C', motor, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
  fs.mkdirSync(path.join(d, 'motor', 'audio'), { recursive: true }); fs.mkdirSync(path.join(motor, 'ferramentas'), { recursive: true }); fs.mkdirSync(path.join(motor, 'video-flovatar'));
  for (const n of [1, 2, 3]) fs.writeFileSync(path.join(d, 'motor', 'audio', `00${n}_hist${n}.mp3`), '');
  fs.writeFileSync(path.join(d, 'ESTADO-FILA.md'), '# a passagem da rodada 1');
  for (const f of ['ferramentas/rodada.sh', 'ferramentas/andamento.sh', 'video-flovatar/serie.mjs']) fs.copyFileSync(path.join(RAIZ, f), path.join(motor, f));
  spawnSync('git', ['init', '-q', '--bare', '-b', 'main', remoto]); spawnSync('git', ['init', '-q', '-b', 'main', motor]);
  g('add', '.'); g('commit', '-q', '-m', 'motor');
  for (const n of [1, 2, 3].slice(0, feitos)) g('commit', '-q', '--allow-empty', '-m', `v00${n}: História ${n} aprovada`);
  const postados = Object.fromEntries([1, 2, 3].slice(0, feitos).map(n => [`v00${n}`, { quando: `2030-01-0${n}T15:00:00.000Z`, estado: 'programado' }]));
  fs.mkdirSync(path.join(motor, 'serie')); fs.writeFileSync(path.join(motor, 'serie', 'postados.json'), JSON.stringify(postados, null, 1) + '\n');
  g('add', 'serie'); g('commit', '-q', '-m', 'andamento da série'); g('remote', 'add', 'origin', remoto); g('push', '-q', '-u', 'origin', 'main');
  const noRemoto = (...a) => spawnSync('git', ['-C', remoto, ...a], { encoding: 'utf8' }).stdout;
  return { d, motor, g, noRemoto, lerJson: f => JSON.parse(fs.readFileSync(path.join(motor, f), 'utf8')) };
}
const sh = (motor, d, ...a) => spawnSync('sh', [path.join(motor, 'ferramentas', 'rodada.sh'), ...a], { encoding: 'utf8', env: { ...process.env, VIDEOS_DIR: d } });

test('rodada.sh: mostra a rodada, recusa a incompleta e, com "nova", fecha, zera e publica num commit só', { skip: !temGit }, () => {
  const inc = serieComGit(2);
  try {
    const r = sh(inc.motor, inc.d, 'nova');
    assert.notEqual(r.status, 0); assert.match(r.stderr, /a rodada 1 ainda não acabou \(1 na fila; 1 sem data no YouTube\)/);
    assert.equal(fs.existsSync(path.join(inc.motor, 'serie', 'rodada.json')), false);
    assert.equal(sh(inc.motor, inc.d, 'outra').status, 2);
  } finally { fs.rmSync(inc.d, { recursive: true, force: true }); }
  const { d, motor, g, noRemoto, lerJson } = serieComGit(3);
  try {
    assert.match(sh(motor, d).stdout, /rodada 1: 3 de 3 vídeos feitos.*completa: pode começar a próxima/);
    const r = sh(motor, d, 'nova'); assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /rodada 1 fechada: 3 vídeos \(v001 a v003\), retrato em serie\/rodadas\/01\.json/); assert.match(r.stdout, /rodada 2 começou: as narrações entram a partir do áudio 004 \(vídeo v004\)/);
    // um commit só, já no remoto, com a rodada, o retrato e a cópia do andamento no zero
    assert.equal(g('status', '--porcelain').trim(), '', 'nada sobra fora do commit');
    assert.equal(noRemoto('log', '-1', '--format=%s', 'main').trim(), 'rodada 2 da série: começa');
    assert.deepEqual(noRemoto('show', '--name-only', '--format=', 'main').trim().split('\n').sort(), ['serie/andamento.json', 'serie/etapas.json', 'serie/rodada.json', 'serie/rodadas/01.json']);
    const c = lerJson('serie/andamento.json');
    assert.equal(c.resumo.total, 0); assert.equal(c.itens.length, 0); assert.equal(c.rodada.numero, 2); assert.equal(c.rodada.proximoAudio, 4);
    assert.deepEqual([c.anteriores[0].numero, c.anteriores[0].total, c.anteriores[0].youtube.programados], [1, 3, 3]);
    assert.match(c.fila, /rodada 2 da série/); assert.ok(!JSON.stringify(c).includes(d), 'sem caminho da máquina na cópia');
    assert.equal(fs.readFileSync(path.join(d, 'ESTADO-FILA-rodada-01.md'), 'utf8'), '# a passagem da rodada 1');
    // a rodada vazia não fecha de novo, e a narração nova já aparece na fila
    assert.match(sh(motor, d, 'nova').stderr, /a rodada 2 ainda não tem narrações/);
    fs.writeFileSync(path.join(d, 'motor', 'audio', '004_nova.mp3'), '');
    assert.match(sh(motor, d).stdout, /rodada 2: 0 de 1 vídeos feitos.*falta para fechar: 1 na fila; 1 sem data no YouTube[\s\S]*rodada 1: 3 vídeos/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('andamento.sh: o histórico das etapas vai no commit do andamento, e a rodada nova o publica com a passagem fechada', { skip: !temGit }, () => {
  const { d, motor, g, noRemoto, lerJson } = serieComGit(2), env = { ...process.env, VIDEOS_DIR: d };
  try {
    const marca = (...a) => spawnSync(process.execPath, [path.join(motor, 'video-flovatar', 'serie.mjs'), 'etapa', ...a], { encoding: 'utf8', env });
    assert.equal(marca('v003', 'planos', 'quem pegou').status, 0); assert.equal(marca('v003', 'construindo').status, 0);
    const r = spawnSync('sh', [path.join(motor, 'ferramentas', 'andamento.sh')], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(noRemoto('show', '--name-only', '--format=', 'main').trim().split('\n').sort(), ['serie/andamento.json', 'serie/etapas-historico.jsonl', 'serie/etapas.json']);
    assert.equal(g('status', '--porcelain').trim(), '', 'nada sobra fora do commit');
    const publicado = () => noRemoto('show', 'main:serie/etapas-historico.jsonl').trim().split('\n').map(l => JSON.parse(l));
    assert.deepEqual(publicado().map(l => [l.v, l.etapa]), [['v003', 'planos'], ['v003', 'construindo']]);
    assert.deepEqual(Object.keys(publicado()[0]), ['v', 'etapa', 'em'], 'só o vídeo, a etapa e a hora vão para o repositório');
    const c = lerJson('serie/andamento.json');
    assert.deepEqual(c.itens[2].producao.tempos.trechos.map(x => x.etapa), ['planos', 'construindo']); assert.equal(c.resumo.tempos.videos, 0);
    // a rodada fechada à força com o v003 no meio: a passagem dele fecha e o histórico vai junto, sem perder linha
    const n = sh(motor, d, 'nova', '--forcar'); assert.equal(n.status, 0, n.stdout + n.stderr);
    assert.deepEqual(noRemoto('show', '--name-only', '--format=', 'main').trim().split('\n').sort(), ['serie/andamento.json', 'serie/etapas-historico.jsonl', 'serie/etapas.json', 'serie/rodada.json', 'serie/rodadas/01.json']);
    assert.deepEqual(publicado().map(l => l.etapa), ['planos', 'construindo', 'fim']);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('serie.mjs rodada nova: uma cópia de trabalho ao lado não fecha a rodada da série de verdade', { skip: !temGit }, () => {
  const { d, motor } = serieComGit(3);
  try {
    const outro = path.join(d, 'motor-copia'); fs.mkdirSync(path.join(outro, 'video-flovatar'), { recursive: true }); fs.copyFileSync(path.join(RAIZ, 'video-flovatar', 'serie.mjs'), path.join(outro, 'video-flovatar', 'serie.mjs'));
    const r = spawnSync(process.execPath, [path.join(outro, 'video-flovatar', 'serie.mjs'), 'rodada', 'nova'], { encoding: 'utf8', env: { ...process.env, VIDEOS_DIR: '' } });
    assert.equal(r.status, 2); assert.match(r.stderr, /este não é o motor da pasta da série/);
    assert.equal(fs.existsSync(path.join(motor, 'serie', 'rodada.json')), false);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

async function comEstudio(opcoes, f) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rodada-estudio-')), arq = path.join(tmp, 'opcoes.json'), porta = await livre();
  fs.writeFileSync(arq, JSON.stringify(opcoes));
  const filho = spawn(process.execPath, [SERVER], { env: { ...process.env, PORTA: String(porta), MODULO_DADOS: path.join(tmp, 'dados'), MODULO_OPCOES: arq, MODULO_PAGINA_TOKEN: '' }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${porta}`;
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`${base}/api/saude`); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    await f(async (rota, corpo) => { const r = await fetch(base + rota, corpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }); return [r.status, await r.json()]; });
  } finally { filho.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

test('Estúdio na máquina da série: o botão fecha a rodada, publica e a página passa a ver o zero', { skip: !temGit }, async () => {
  const { d, noRemoto } = serieComGit(3);
  try {
    await comEstudio({ SERIE_DIR: d }, async pede => {
      const [, antes] = await pede('/api/serie'); assert.equal(antes.resumo.total, 3); assert.deepEqual(antes.rodada.pendencias, []);
      assert.deepEqual((await pede('/api/rodada/nova', {}))[0], 400, 'sem dizer qual rodada fecha: recusa');
      const [st, e] = await pede('/api/rodada/nova', { fecha: 3 }); assert.equal(st, 400); assert.match(e.erro, /a rodada atual é a 1, não a 3/);
      const [ok, r] = await pede('/api/rodada/nova', { fecha: 1 });
      assert.equal(ok, 201); assert.equal(r.rodada.numero, 2); assert.equal(r.fechada.total, 3); assert.equal(r.publicado, true, r.aviso);
      assert.equal(noRemoto('log', '-1', '--format=%s', 'main').trim(), 'rodada 2 da série: começa (a 1 fechou com 3 vídeos)');
      const [, s] = await pede('/api/serie'); assert.equal(s.resumo.total, 0); assert.equal(s.rodada.numero, 2); assert.equal(s.anteriores[0].total, 3);
      const [de, novo] = await pede('/api/rodada/nova', { fecha: 1 }); assert.equal(de, 400, 'o segundo clique não fecha outra rodada'); assert.match(novo.erro, /a rodada atual é a 2, não a 1/);
    });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('Estúdio que só vê a cópia: o servidor não fecha rodada, e /__meu-bot/acao fora do app explica', async () => {
  await comEstudio({ SERIE_DIR: path.join(os.tmpdir(), 'nao-existe-serie-xyz'), SERIE_URL: 'http://127.0.0.1:9/x.json' }, async pede => {
    const [st, e] = await pede('/api/rodada/nova', { fecha: 1 }); assert.equal(st, 409); assert.match(e.erro, /só vê a cópia.*rodada\.sh nova/);
    const [na, a] = await pede('/__meu-bot/acao?acao=chat&texto=oi'); assert.equal(na, 404); assert.match(a.erro, /dentro do app meu-bot/);
  });
});

test('abrir pasta: só textos, áudios e vídeos da série, e só onde a pasta existe', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pasta-')); fs.mkdirSync(path.join(d, 'LDM'));
  const cmd = path.join(d, 'abre.sh'), saida = path.join(d, 'saida'); fs.writeFileSync(cmd, `#!/bin/sh\nprintf %s "$1" > '${saida}'\n`, { mode: 0o755 }); process.env.ABRIR_PASTA = cmd;
  try {
    await comEstudio({ SERIE_DIR: d, SERIE_URL: 'http://127.0.0.1:9/x.json' }, async pede => {
      assert.equal((await pede('/api/pasta', { qual: 'videos' }))[0], 200); assert.equal(fs.readFileSync(saida, 'utf8'), path.join(d, 'LDM'));
      assert.equal((await pede('/api/pasta', { qual: 'textos' }))[0], 404);
      fs.mkdirSync(path.join(d, 'entregas', '3-videos'), { recursive: true });
      await pede('/api/pasta', { qual: 'videos' }); assert.equal(fs.readFileSync(saida, 'utf8'), path.join(d, 'entregas', '3-videos'), 'a pasta entregas vale primeiro');
      for (const qual of ['../', '/etc', 'constructor', undefined]) assert.equal((await pede('/api/pasta', { qual }))[0], 400);
    });
  } finally { delete process.env.ABRIR_PASTA; fs.rmSync(d, { recursive: true, force: true }); }
});

test('renomear a rodada: o nome fica nos dados da máquina, vazio volta ao número, e o registro da série não muda', async () => {
  await comEstudio({ SERIE_DIR: path.join(os.tmpdir(), 'nao-existe-serie-xyz'), SERIE_URL: 'http://127.0.0.1:9/x.json' }, async pede => {
    const nomes = async () => (await pede('/api/serie'))[1].nomes;
    assert.deepEqual(await nomes(), {});
    assert.deepEqual(await pede('/api/rodada/nome', { numero: 2, nome: '  Mosias \n e  Alma ' }), [200, { nomes: { 2: 'Mosias e Alma' } }]);
    assert.deepEqual(await nomes(), { 2: 'Mosias e Alma' });
    assert.equal((await pede('/api/rodada/nome', { numero: 3, nome: 'x'.repeat(200) }))[1].nomes[3].length, 60);
    assert.deepEqual((await pede('/api/rodada/nome', { numero: 2, nome: ' ' }))[1].nomes[2], undefined);
    for (const ruim of [{}, { numero: '2', nome: 'a' }, { numero: 0, nome: 'a' }, { numero: 2 }]) assert.equal((await pede('/api/rodada/nome', ruim))[0], 400);
  });
});

test('excluir por definitivo: apaga só o registro da rodada fechada e publica, pelo Estúdio e pelo terminal', { skip: !temGit }, async () => {
  for (const jeito of ['estudio', 'terminal']) {
    const { d, motor, g, noRemoto, lerJson } = serieComGit(3), audios = () => fs.readdirSync(path.join(motor, 'audio')).join();
    try {
      assert.equal(sh(motor, d, 'nova').status, 0); const antes = audios();
      if (jeito === 'estudio') await comEstudio({ SERIE_DIR: d }, async pede => {
        assert.match((await pede('/api/rodada/apagar', { numero: 2 }))[1].erro, /é a atual/);
        assert.equal((await pede('/api/rodada/apagar', { numero: 7 }))[0], 400); assert.equal((await pede('/api/rodada/apagar', { numero: '../1' }))[0], 400);
        const [st, r] = await pede('/api/rodada/apagar', { numero: 1 }); assert.equal(st, 200); assert.equal(r.publicado, true, r.aviso);
        assert.deepEqual((await pede('/api/serie'))[1].anteriores, []);
      });
      else { assert.equal(sh(motor, d, 'apagar').status, 2); assert.notEqual(sh(motor, d, 'apagar', '2').status, 0); const r = sh(motor, d, 'apagar', '1'); assert.equal(r.status, 0, r.stdout + r.stderr); }
      assert.equal(g('status', '--porcelain').trim(), ''); assert.equal(noRemoto('log', '-1', '--format=%s', 'main').trim(), 'rodada 1 da série: registro apagado');
      assert.equal(noRemoto('ls-tree', '-r', '--name-only', 'main', 'serie/rodadas').trim(), ''); assert.deepEqual(lerJson('serie/andamento.json').anteriores, []);
      assert.equal(lerJson('serie/rodada.json').numero, 2); assert.equal(audios(), antes);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }
});

test('excluir por definitivo numa máquina que só vê a cópia: o servidor recusa e diz onde', async () => {
  await comEstudio({ SERIE_DIR: path.join(os.tmpdir(), 'nao-existe-serie-xyz'), SERIE_URL: 'http://127.0.0.1:9/x.json' }, async pede => {
    const [st, e] = await pede('/api/rodada/apagar', { numero: 1 }); assert.equal(st, 409); assert.match(e.erro, /rodada\.sh apagar N/);
  });
});

test('do tema ao vídeo: a etapa de cada história sai dos arquivos, e a narração refeita volta a pedir aprovação', { skip: !temGit }, async () => {
  const { d, motor } = serieComGit(1);   // 001 feito; 002 e 003 só narrados
  try {
    const { lerSerie, marcarAudio, marcarEtapa, exportar } = await import('../video-flovatar/serie.mjs');
    const md5 = t => crypto.createHash('md5').update(t).digest('hex'), por = () => Object.fromEntries(lerSerie(d).conteudo.historias.map(h => [h.video, h.etapas]));
    const rot = path.join(motor, 'roteiros'), vir = path.join(d, 'roteiros-virais'); fs.mkdirSync(rot); fs.mkdirSync(path.join(vir, 'mosias'), { recursive: true }); fs.mkdirSync(path.join(vir, 'notas'));
    assert.deepEqual(por().v001, { texto: 'falta', audio: 'aprovado', video: 'pronto' });
    fs.writeFileSync(path.join(rot, '002_hist2.txt'), 'igual  ao novo\n'); fs.writeFileSync(path.join(vir, 'mosias', '002_mosias-01.txt'), 'igual ao novo');
    fs.writeFileSync(path.join(rot, '003_hist3.txt'), 'velho'); fs.writeFileSync(path.join(vir, 'mosias', '003_mosias-02.txt'), 'novo\ntexto\n'); fs.writeFileSync(path.join(vir, 'mosias', '004_mosias-03.txt'), 'tema sem narração');
    assert.deepEqual(por().v002, { texto: 'aprovado', audio: 'aprovar', video: 'espera' });
    assert.deepEqual(por().v003, { texto: 'aprovar', audio: 'antigo', video: 'espera' });
    assert.deepEqual(por().v004, { texto: 'aprovar', audio: 'falta', video: 'espera' });
    // aprovar o texto (como a página dos Roteiros virais grava) libera a narração; texto mudado depois derruba a aprovação
    fs.writeFileSync(path.join(vir, 'estado.json'), JSON.stringify({ '003': { aprovado: '2026-01-01', md5: md5('novo texto') }, '004': { aprovado: '2026-01-01', md5: 'outro' } }));
    assert.deepEqual(por().v003, { texto: 'aprovado', audio: 'narrar', video: 'espera' }); assert.equal(por().v004.texto, 'aprovar');
    // etapa de vídeo marcada sem o mp3 do texto atual não conta como produção; com o mp3 dele, conta
    marcarEtapa(motor, 'v003', 'planos'); assert.deepEqual(por().v003, { texto: 'aprovado', audio: 'narrar', video: 'espera' });
    marcarEtapa(motor, 'v002', 'planos'); assert.equal(por().v002.video, 'andamento'); marcarEtapa(motor, 'v002', 'limpar');
    marcarAudio(motor, 'v002'); assert.deepEqual(por().v002, { texto: 'aprovado', audio: 'aprovado', video: 'falta' });
    fs.writeFileSync(path.join(motor, 'audio', '002_hist2.mp3'), 'refeito'); assert.equal(por().v002.audio, 'aprovar');
    marcarAudio(motor, 'v002'); marcarAudio(motor, 'v002', false); assert.equal(por().v002.audio, 'aprovar');
    assert.throws(() => marcarAudio(motor, 'v009'), /não achei a narração/);
    const c = exportar(d).conteudo; assert.equal(c.total, 4); assert.deepEqual(c.historias.map(h => h.slug), [undefined, undefined, undefined, 'mosias-03'], 'o nome não se repete na cópia'); assert.deepEqual(c.texto, { falta: 1, aprovado: 2, aprovar: 1 });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
