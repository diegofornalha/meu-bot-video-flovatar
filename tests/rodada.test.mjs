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
import { copiarLeitor } from './ajuda.mjs';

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
  for (const f of ['ferramentas/rodada.sh', 'ferramentas/andamento.sh']) fs.copyFileSync(path.join(RAIZ, f), path.join(motor, f));
  copiarLeitor(path.join(motor, 'video-flovatar'));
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
    const outro = path.join(d, 'motor-copia'); copiarLeitor(path.join(outro, 'video-flovatar'));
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
    await f(async (rota, corpo) => { const r = await fetch(base + rota, corpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }); return [r.status, await r.json()]; }, base);
  } finally { filho.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

test('Estúdio na máquina da série: o botão fecha a rodada, publica e a página passa a ver o zero', { skip: !temGit }, async () => {
  const { d, noRemoto } = serieComGit(3);
  try {
    await comEstudio({ SERIE_DIR: d }, async pede => {
      const [, antes] = await pede('/api/serie'); assert.equal(antes.resumo.total, 3); assert.deepEqual(antes.rodada.pendencias, []);
      // a página recebe o perfil da série junto com o andamento: as etapas, na ordem, e as pastas das entregas
      assert.equal(antes.perfil.id, 'curtos'); assert.deepEqual(antes.perfil.etapas.map(e => e.k), ['tema', 'texto', 'audio', 'video', 'short']); assert.equal(antes.perfil.pastas.videos, 'entregas/3-videos'); assert.equal(antes.tipo, 'curtos');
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

test('do tema ao vídeo: a aprovação vem depois do áudio (a pessoa ouve o mp3 e aprova), e só então a história conta', { skip: !temGit }, async () => {
  const { d, motor } = serieComGit(1);   // 001 feito; 002 e 003 só narrados
  try {
    const { lerSerie, marcarAudio, aprovarAudio, audioParaOuvir, marcarEtapa, exportar, narra } = await import('../video-flovatar/serie.mjs');
    const md5 = t => crypto.createHash('md5').update(t).digest('hex'), por = () => Object.fromEntries(lerSerie(d).conteudo.historias.map(({ video, etapas: { tema, short, ...e } }) => [video, e]));
    const rot = path.join(motor, 'roteiros'), vir = path.join(d, 'roteiros-virais'); fs.mkdirSync(rot); fs.mkdirSync(path.join(vir, 'mosias'), { recursive: true }); fs.mkdirSync(path.join(vir, 'notas'));
    const aud = (n, nome) => path.join(motor, 'audio', `${n}_${nome}`), estado = o => fs.writeFileSync(path.join(vir, 'estado.json'), JSON.stringify(o));
    const fala = (n, slug, texto) => fs.writeFileSync(aud(n, `${slug}_timestamps.json`), JSON.stringify({ timestamps: texto.split(' ').map((word, k) => ({ word, start: k, end: k + 1 })) }));
    assert.deepEqual(por().v001, { texto: 'gerar', audio: 'aprovado', video: 'pronto' });
    fs.writeFileSync(path.join(rot, '002_hist2.txt'), 'igual  ao novo\n'); fs.writeFileSync(path.join(vir, 'mosias', '002_mosias-01.txt'), 'igual ao novo');
    fs.writeFileSync(path.join(rot, '003_hist3.txt'), 'velho'); fs.writeFileSync(path.join(vir, 'mosias', '003_mosias-02.txt'), 'novo\ntexto\n'); fs.writeFileSync(path.join(vir, 'mosias', '004_mosias-03.txt'), 'tema sem narração');
    // texto na pasta não espera ninguém: quem espera a pessoa é o mp3
    assert.deepEqual(por().v002, { texto: 'gerado', audio: 'aprovar', video: 'espera' });
    assert.deepEqual(por().v003, { texto: 'gerado', audio: 'antigo', video: 'espera' }, 'o mp3 é do texto de antes: narrar de novo');
    assert.deepEqual(por().v004, { texto: 'gerado', audio: 'narrar', video: 'espera' });
    // aprovação só do texto (sem ter ouvido o mp3) não conta, nem libera o vídeo
    estado({ '002': { aprovado: '2026-01-01', md5: md5('igual ao novo') }, '003': { aprovado: '2026-01-01', md5: md5('novo texto') }, '004': { aprovado: '2026-01-01', md5: md5('tema sem narração') } });
    assert.equal(por().v002.audio, 'aprovar'); assert.equal(por().v003.audio, 'antigo'); assert.equal(por().v004.audio, 'narrar');
    // ouviu e aprovou na página dos Roteiros virais (ela grava o md5 do texto e o do mp3): conta, e o vídeo entra na fila
    const mp3 = n => md5(fs.readFileSync(aud(n, `hist${Number(n)}.mp3`)));
    estado({ '002': { aprovado: '2026-01-01', md5: md5('igual ao novo'), audio: mp3('002') } });
    assert.deepEqual(por().v002, { texto: 'gerado', audio: 'aprovado', video: 'falta' });
    // narração refeita, ou texto mudado, volta a pedir a aprovação
    fs.writeFileSync(aud('002', 'hist2.mp3'), 'refeito'); assert.equal(por().v002.audio, 'aprovar');
    estado({ '002': { aprovado: '2026-01-01', md5: md5('outro texto'), audio: mp3('002') } }); assert.equal(por().v002.audio, 'aprovar');
    // de qual texto é o mp3: pelas palavras que a narração fala (o _timestamps.json ao lado), não pelo roteiro em uso
    fala('003', 'hist3', 'Novo, texto!'); assert.equal(por().v003.audio, 'aprovar', 'a narração fala o texto novo');
    fala('002', 'hist2', 'isto aqui é de um roteiro antigo'); assert.equal(por().v002.audio, 'antigo', 'o roteiro em uso é igual, mas a narração fala outra coisa');
    fs.rmSync(aud('002', 'hist2_timestamps.json'));
    assert.equal(narra('Ele achou 24 placas de ouro, e ninguém sabia ler.', ['Ele', 'achou', '24', 'placas', 'de', 'ouro,', 'e', 'ninguém', 'sabia', 'ler.']), true);
    assert.equal(narra('um texto inteiro reescrito do começo ao fim', 'outra história que não tem nada em comum'), false); assert.equal(narra('', 'a'), false);
    // etapa de vídeo marcada sem o mp3 do texto atual não conta como produção; com o mp3 dele, conta
    marcarEtapa(motor, 'v004', 'planos'); assert.deepEqual(por().v004, { texto: 'gerado', audio: 'narrar', video: 'espera' });
    marcarEtapa(motor, 'v002', 'planos'); assert.equal(por().v002.video, 'andamento'); marcarEtapa(motor, 'v002', 'limpar');
    // a aprovação pela linha de comando continua valendo (história sem texto viral, ou sem a página)
    marcarAudio(motor, 'v002'); assert.deepEqual(por().v002, { texto: 'gerado', audio: 'aprovado', video: 'falta' });
    fs.writeFileSync(aud('002', 'hist2.mp3'), 'refeito outra vez'); assert.equal(por().v002.audio, 'aprovar');
    marcarAudio(motor, 'v002'); marcarAudio(motor, 'v002', false); assert.equal(por().v002.audio, 'aprovar');
    assert.throws(() => marcarAudio(motor, 'v009'), /não achei a narração/);
    // o botão "Aprovado" da página: a mesma marca, a partir da pasta da série; máquina sem a série não aprova nada
    assert.deepEqual(aprovarAudio(d, 'v002'), { video: 'v002', aprovado: true }); assert.equal(por().v002.audio, 'aprovado'); assert.equal(por().v002.video, 'falta');
    fs.writeFileSync(aud('002', 'hist2.mp3'), 'refeito de novo'); assert.equal(por().v002.audio, 'aprovar', 'narração refeita volta a pedir a aprovação');
    assert.throws(() => aprovarAudio(d, 'v009'), /não achei a narração/); assert.throws(() => aprovarAudio(d, 'abc'), /diga o vídeo/);
    assert.throws(() => aprovarAudio(path.join(d, 'nao-existe'), 'v002'), /só vê a cópia do andamento/);
    // o botão "Ouvir": o mp3 que a página toca, e o nome dele na história que espera a pessoa (é o que a cópia mostra)
    assert.equal(audioParaOuvir(d, 'v002'), aud('002', 'hist2.mp3')); assert.equal(audioParaOuvir(d, '2'), aud('002', 'hist2.mp3'));
    assert.throws(() => audioParaOuvir(d, 'v009'), e => e.status === 404 && /não está neste computador/.test(e.message)); assert.throws(() => audioParaOuvir(d, '../x'), /diga o vídeo/);
    assert.equal(exportar(d).conteudo.historias.find(h => h.video === 'v002').mp3, path.basename(aud('002', 'hist2.mp3')), 'o nome do mp3 vai só enquanto ele espera a pessoa');
    assert.ok(exportar(d).conteudo.historias.filter(h => h.etapas.audio !== 'aprovar').every(h => !('mp3' in h)));
    const c = exportar(d).conteudo; assert.equal(c.total, 4); assert.deepEqual(c.historias.map(h => h.slug), [undefined, undefined, undefined, 'mosias-03'], 'o nome não se repete na cópia'); assert.deepEqual(c.texto, { gerar: 1, gerado: 3 });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('a primeira etapa, o tema: sai da nota do capítulo no motor dos roteiros, com o link do texto completo; sem nota e sem texto, espera', { skip: !temGit }, async () => {
  const { d, motor } = serieComGit(1);   // 001 feito; 002 e 003 só narrados
  try {
    const { lerSerie, exportar } = await import('../video-flovatar/serie.mjs');
    const trab = path.join(d, 'roteiros-virais'), hist = () => Object.fromEntries(lerSerie(d).conteudo.historias.map(h => [h.video, h]));
    fs.mkdirSync(path.join(trab, 'mosias'), { recursive: true }); fs.mkdirSync(path.join(trab, 'notas'));
    for (const n of ['002', '004']) fs.writeFileSync(path.join(trab, 'mosias', `${n}_mosias-0${Number(n) - 1}.txt`), 'texto');
    fs.mkdirSync(path.join(motor, 'roteiros')); fs.writeFileSync(path.join(motor, 'roteiros', '005_mosias-04-o-mendigo.txt'), 'só o roteiro antigo');
    fs.writeFileSync(path.join(trab, 'notas', '004.md'), 'título: Por que um anjo acordou o rei | Mosias 3\nforma: por que\ngancho: versículo 2\nfecho: versículo 3\n');
    assert.equal(hist().v001.etapas.tema, 'definido', 'história feita tinha tema, mesmo sem a nota'); assert.equal(hist().v001.tema, undefined);
    assert.equal(hist().v004.etapas.tema, 'definido'); assert.equal(hist().v004.tema, 'Por que um anjo acordou o rei', 'o título vai sem o rótulo do fim');
    assert.equal(hist().v005.etapas.tema, 'criar', 'sem nota, sem texto gerado e sem narração: falta o tema'); assert.equal(hist().v005.fonte, undefined, 'sem "fontes", não há link');
    fs.writeFileSync(path.join(trab, 'serie.json'), JSON.stringify({ fontes: { mosias: 'https://exemplo.org/mosias/{cap}?lang=por', hist2: 'http://sem-https.org/{cap}' } }));
    assert.equal(hist().v004.fonte, 'https://exemplo.org/mosias/3?lang=por'); assert.equal(hist().v005.fonte, 'https://exemplo.org/mosias/4?lang=por');
    assert.equal(hist().v003.fonte, undefined, 'livro sem endereço não ganha link');
    fs.writeFileSync(path.join(trab, 'serie.json'), JSON.stringify({ fontes: { mosias: 'javascript:alert(1)//{cap}' } })); assert.equal(hist().v004.fonte, undefined, 'só https vira link');
    const c = exportar(d).conteudo; assert.deepEqual(c.tema, { definido: 4, criar: 1 }, 'a cópia leva a contagem da etapa'); assert.equal(c.historias[3].tema, 'Por que um anjo acordou o rei');
    // a tela dos temas mostra a nota inteira: o capítulo (o rótulo do fim do título), a forma, o gancho e o fecho
    assert.deepEqual(hist().v004.nota, { origem: 'Mosias 3', forma: 'por que', gancho: 'versículo 2', fecho: 'versículo 3' }); assert.deepEqual(c.historias[3].nota, hist().v004.nota, 'a cópia leva a nota');
    assert.equal(hist().v001.nota, undefined, 'sem a nota, nada'); assert.equal(hist().v005.nota, undefined);
    fs.writeFileSync(path.join(trab, 'notas', '004.md'), 'título: Só o título\n'); assert.equal(hist().v004.tema, 'Só o título'); assert.equal(hist().v004.nota, undefined, 'nota só com o título: não há o que detalhar');
    fs.writeFileSync(path.join(trab, 'notas', '004.md'), `título: Um título | Mosias 3\ngancho: ${'g'.repeat(900)}\n`); assert.equal(hist().v004.nota.gancho.length, 400, 'linha comprida é cortada'); assert.equal(hist().v004.nota.forma, undefined);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('a quinta etapa, o Short: vídeo pronto sem data espera o agendamento; com data conta; removido do canal volta a esperar', { skip: !temGit }, async () => {
  const { d, motor } = serieComGit(2);   // 001 e 002 feitos e programados para 2030; 003 só narrado
  try {
    const { lerSerie, marcarPostado, exportar } = await import('../video-flovatar/serie.mjs');
    const shorts = (deps = {}) => Object.fromEntries(lerSerie(d, deps).conteudo.historias.map(h => [h.video, h.etapas.short]));
    assert.deepEqual(shorts(), { v001: 'programado', v002: 'programado', v003: 'espera' }, 'vídeo que não está pronto não tem o que agendar');
    assert.equal(shorts({ agora: new Date('2030-01-01T16:00:00Z') }).v001, 'publicado', 'a data passou: saiu');
    marcarPostado(motor, 'v002', null, 'desmarcar'); assert.equal(shorts().v002, 'agendar', 'pronto e sem data: é a vez de agendar');
    marcarPostado(motor, 'v001', null, 'removido'); assert.equal(shorts().v001, 'agendar', 'saiu do canal: espera data nova');
    marcarPostado(motor, 'v001', '2031-02-03 12:00'); assert.equal(shorts().v001, 'programado');
    assert.deepEqual(exportar(d).conteudo.short, { programado: 1, agendar: 1, espera: 1 }, 'a cópia leva a contagem da etapa');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('um por vez: o Gerar põe o rascunho do roteiro em entregas/1-textos, e o painel só conta o que está nas pastas', { skip: !temGit }, async () => {
  const { d, motor } = serieComGit(0);
  try {
    const { lerSerie, gerarTexto, pastaDe } = await import('../video-flovatar/serie.mjs');
    for (const f of fs.readdirSync(path.join(motor, 'audio'))) fs.rmSync(path.join(motor, 'audio', f));   // a série começa do zero: nenhum mp3
    fs.mkdirSync(path.join(d, 'entregas', '2-audios'), { recursive: true }); fs.mkdirSync(path.join(d, 'entregas', '3-videos'));
    const trab = path.join(d, 'roteiros-virais'), textos = path.join(d, 'entregas', '1-textos'), por = () => Object.fromEntries(lerSerie(d).conteudo.historias.map(({ video, etapas: { tema, short, ...e } }) => [video, e]));
    assert.throws(() => gerarTexto(d, 'v002'), /não achei a pasta de trabalho/);
    fs.mkdirSync(path.join(trab, 'mosias'), { recursive: true }); fs.mkdirSync(path.join(trab, 'revisoes')); fs.mkdirSync(path.join(trab, 'notas'));
    fs.writeFileSync(path.join(trab, 'mosias', '002_mosias-01.txt'), 'o rei passa o reino'); fs.writeFileSync(path.join(trab, 'mosias', '003_mosias-02.txt'), 'o discurso da torre');
    fs.writeFileSync(path.join(trab, 'revisoes', '002.md'), 'VEREDITO: APROVADO\nBLOQUEANTES:\nOBSERVAÇÕES:\n'); fs.writeFileSync(path.join(trab, 'revisoes', '003.md'), 'VEREDITO: REPROVADO\nBLOQUEANTES:\n- x\n');
    // nada nas pastas: nada conta (o rascunho do motor não é texto gerado)
    assert.equal(pastaDe(d, 'audios'), path.join(d, 'entregas', '2-audios'));
    assert.deepEqual(por(), { v002: { texto: 'gerar', audio: 'falta', video: 'espera' }, v003: { texto: 'gerar', audio: 'falta', video: 'espera' } });
    // gerar: só o aprovado pelo revisor; o arquivo vai para a pasta, sozinho, e não é gerado duas vezes
    assert.throws(() => gerarTexto(d, 'v003'), /parecer APROVADO do revisor/); assert.throws(() => gerarTexto(d, 'v009'), /ainda não foi escrito/); assert.throws(() => gerarTexto(d, 'x'), /diga o vídeo/);
    assert.deepEqual(gerarTexto(d, 'v2'), { video: 'v002', arquivo: path.join('entregas', '1-textos', '002_mosias-01.txt') });
    assert.deepEqual(fs.readdirSync(textos), ['002_mosias-01.txt']); assert.throws(() => gerarTexto(d, 'v002'), /já está em/);
    assert.deepEqual(por().v002, { texto: 'gerado', audio: 'narrar', video: 'espera' }); assert.equal(por().v003.texto, 'gerar');
    // o mp3 chega em entregas/2-audios: espera a pessoa ouvir; ouvido e aprovado (estado.json na pasta de trabalho), conta
    const mp3 = path.join(d, 'entregas', '2-audios', '002_mosias-01-o-rei.mp3'); fs.writeFileSync(mp3, 'som');
    fs.writeFileSync(mp3.replace(/\.mp3$/, '_timestamps.json'), JSON.stringify({ timestamps: 'o rei passa o reino'.split(' ').map(word => ({ word })) }));
    assert.equal(por().v002.audio, 'aprovar'); assert.equal(lerSerie(d).itens[0].video, 'v002');
    fs.writeFileSync(path.join(trab, 'estado.json'), JSON.stringify({ '002': { aprovado: '2026-01-01', md5: crypto.createHash('md5').update('o rei passa o reino').digest('hex'), audio: crypto.createHash('md5').update('som').digest('hex') } }));
    assert.deepEqual(por().v002, { texto: 'gerado', audio: 'aprovado', video: 'falta' });
    // pelo Estúdio no computador da série e pela linha de comando
    fs.writeFileSync(path.join(trab, 'revisoes', '003.md'), 'VEREDITO: APROVADO\n');
    await comEstudio({ SERIE_DIR: d }, async pede => {
      const [st, r] = await pede('/api/texto/gerar', { video: 'v003' }); assert.equal(st, 200); assert.equal(r.video, 'v003'); assert.ok(fs.existsSync(path.join(textos, '003_mosias-02.txt')));
      const [st2, e] = await pede('/api/texto/gerar', { video: 'v003' }); assert.equal(st2, 409); assert.match(e.erro, /já está em/);
    });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('a tela dos temas: /temas é a mesma página do Estúdio, e outro caminho não existe', async () => {
  await comEstudio({ SERIE_DIR: path.join(os.tmpdir(), 'nao-existe-serie-xyz') }, async (pede, base) => {
    const inicio = await fetch(`${base}/`), temas = await fetch(`${base}/temas`);
    assert.equal(temas.status, 200); assert.match(temas.headers.get('content-type') || '', /text\/html/); assert.equal(await temas.text(), await inicio.text(), 'a mesma página: o app.js vê o endereço');
    assert.match(temas.headers.get('content-security-policy') || '', /default-src 'none'/, 'com a mesma política da página');
    for (const rota of ['/temas/', '/temas/x', '/outra', '/Temas']) assert.equal((await fetch(base + rota)).status, 404, rota);
    const [, s] = await pede('/api/serie'); const tema = s.perfil.etapas.find(e => e.k === 'tema'); assert.equal(tema.tela, 'temas'); assert.equal(tema.abrir, 'Abrir temas');
  });
});
