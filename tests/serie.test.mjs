// O andamento da série (video-flovatar/serie.mjs) numa pasta falsa: narrações no motor, entregas em LDM/, commits "vNNN:" e passagens (ESTADO-HANDOFF.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { copiarLeitor } from './ajuda.mjs';
import { vDe, pastaDoVideo, pastaDe, lerRodada, lerRodadasFechadas, novaRodada, linhaDoQueFalta, lerSerie, prontosDoGit, andamentos, exportar, limpar, urlDaCopia, copiaNoGit, shaDoRamo, historicoDoGit, ritmo, marcarPostado, lerPostados, horariosLivres, dataPostagem, marcarEtapa, lerEtapas, etapaDosArquivos, ETAPAS, lerHistorico, passagens, resumoTempos, duracoesDasNarracoes, duracaoTxt, relatorioDosTempos } from '../video-flovatar/serie.mjs';

/** A medida do tempo por etapa de uma série sem nenhuma etapa registrada. */
const SEM_TEMPOS = { videos: 0, ms: { mediana: null, media: null, soma: 0 }, revisoes: null, porMinuto: null, etapas: {}, lista: [] };
/** A pasta de entrega do vídeo na série falsa: a narração 0NN_mosias-NN-hist.mp3 vai para LDM/mosias/cap-NN. */
const pv = (d, v) => path.join(d, 'LDM', 'mosias', `cap-${v.slice(2)}`);

function serieFalsa() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'serie-')), motor = path.join(d, 'motor'), a = path.join(motor, 'audio');
  fs.mkdirSync(a, { recursive: true }); fs.mkdirSync(path.join(motor, 'historias', '012-davi'), { recursive: true });
  for (const n of [10, 11, 12, 13, 14]) fs.writeFileSync(path.join(a, `0${n}_mosias-${n}-hist.mp3`), '');
  fs.writeFileSync(path.join(a, 'nota.txt'), '');
  for (const v of ['v010', 'v014']) { fs.mkdirSync(pv(d, v), { recursive: true }); fs.writeFileSync(path.join(pv(d, v), 'x.mp4'), ''); }
  fs.writeFileSync(path.join(motor, 'historias', '012-davi', 'ESTADO-HANDOFF.md'), '# v012 — Davi\nreprovado na r1');
  fs.writeFileSync(path.join(d, 'ESTADO-FILA.md'), '# fila');
  return { d, motor };
}

test('lerSerie: estados, resumo, último pronto e buracos', () => {
  const { d } = serieFalsa();
  const agora = new Date('2026-01-10T12:00:00Z'), historico = { inicio: '2026-01-01T00:00:00Z', datas: new Map([['v013', '2026-01-09T00:00:00Z'], ['v011', '2025-12-20T00:00:00Z']]) };
  for (const v of ['v010', 'v014']) fs.utimesSync(path.join(pv(d, v), 'x.mp4'), new Date('2026-01-05T00:00:00Z'), new Date('2026-01-05T00:00:00Z'));
  const s = lerSerie(d, { prontos: new Map([['v011', 'Um'], ['v013', 'Três']]), historico, agora });
  assert.equal(s.ok, true);
  assert.deepEqual(s.itens.map(i => [i.audio, i.video, i.estado]), [[10, 'v010', 'com-video'], [11, 'v011', 'pronto'], [12, 'v012', 'andamento'], [13, 'v013', 'pronto'], [14, 'v014', 'com-video']]);
  assert.equal(s.itens[2].historia, '012-davi'); assert.match(s.itens[2].handoff, /reprovado/);
  assert.deepEqual(s.resumo, { total: 5, prontos: 2, andamento: 1, comVideo: 2, fila: 0, ultimoPronto: 'v013', buracos: ['v012'],
    feitos: 4, porcento: 80, inicio: '2026-01-01T00:00:00.000Z', ritmo: { ultimos7: 1, porDia: 0.1, diasParaAcabar: 10 },
    youtube: { total: 0, publicados: 0, programados: 0, removidos: [], proximo: null, ate: null, livres: horariosLivres(new Map(), 2, agora), faltam: 5, aProgramar: ['v010', 'v011', 'v013', 'v014'] }, tempos: SEM_TEMPOS });
  fs.utimesSync(path.join(pv(d, 'v010'), 'x.mp4'), new Date('2025-12-01T00:00:00Z'), new Date('2025-12-01T00:00:00Z'));
  assert.equal(lerSerie(d, { prontos: new Map(), historico, agora }).resumo.inicio, '2025-12-01T00:00:00.000Z', 'o mp4 mais antigo vem antes do 1º commit');
  assert.equal(s.fila, '# fila');
});

test('lerSerie sem a pasta: ok false com o motivo', () => {
  const s = lerSerie(path.join(os.tmpdir(), 'nao-existe-serie-xyz'));
  assert.equal(s.ok, false); assert.match(s.erro, /não achei/);
});

test('prontosDoGit lê "vN: título" (o mais recente vence) e andamentos lê o primeiro vNNN da passagem', () => {
  const { motor } = serieFalsa(), g = (...a) => spawnSync('git', ['-C', motor, ...a], { encoding: 'utf8' });
  if (g('init', '-q').status !== 0) return;
  for (const msg of ['v011: antigo', 'outra coisa', 'v011: Um aprovado', 'v013: Três']) g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', msg);
  assert.deepEqual([...prontosDoGit(motor)], [['v013', 'Três'], ['v011', 'Um aprovado']]);
  assert.deepEqual([...andamentos(motor).keys()], ['v012']);
  assert.equal(prontosDoGit(path.join(motor, 'nada')).size, 0);
  const h = historicoDoGit(motor); assert.ok(h.inicio); assert.deepEqual([...h.datas.keys()], ['v013', 'v011']);
});

test('exportar: a cópia pública sai sem caminhos da máquina e com a hora', () => {
  const { d, motor } = serieFalsa();
  fs.writeFileSync(path.join(motor, 'historias', '012-davi', 'ESTADO-HANDOFF.md'), `# v012\nlogs em ${os.homedir()}/Desktop/x e /private/tmp/claude-1/abc/rev`);
  const c = exportar(d, { prontos: new Map([['v011', 'Um']]), agora: new Date('2026-01-02T03:04:05Z') });
  assert.equal(c.fonte, 'copia'); assert.equal(c.geradoEm, '2026-01-02T03:04:05.000Z'); assert.equal(c.dir, '~/Desktop/vídeos/flovatar');
  const t = JSON.stringify(c); assert.ok(!t.includes(os.homedir()), 'caminho da casa na cópia'); assert.ok(!t.includes('/private/tmp'), 'rascunho na cópia');
  assert.match(c.itens[2].handoff, /~\/Desktop\/x e <rascunho>/);
  assert.equal(limpar('/Us' + 'ers/fulano/a /home/beltrano/b'), '~/a ~/b');
});

test('urlDaCopia: do endereço do repositório à URL crua do serie/andamento.json', () => {
  assert.equal(urlDaCopia('https://github.com/dono/repo.git'), 'https://raw.githubusercontent.com/dono/repo/main/serie/andamento.json');
  assert.equal(urlDaCopia('git@github.com:dono/repo'), 'https://raw.githubusercontent.com/dono/repo/main/serie/andamento.json');
  assert.equal(urlDaCopia('https://exemplo.com/x'), null); assert.equal(urlDaCopia(null), null);
});
test('copiaNoGit: a cópia crua do GitHub é lida pelo commit do ramo, que não tem cópia velha no caminho', () => {
  const g = copiaNoGit('https://raw.githubusercontent.com/dono/repo/main/serie/andamento.json');
  assert.equal(g.ramo, 'main');
  assert.equal(g.refs, 'https://github.com/dono/repo.git/info/refs?service=git-upload-pack');
  const sha = 'a'.repeat(40);
  assert.equal(g.noCommit(sha), `https://raw.githubusercontent.com/dono/repo/${sha}/serie/andamento.json`);
  // outra origem (o servidor de teste, a opção SERIE_URL de outro lugar) ou uma URL já presa a um commit: lê como antes
  assert.equal(copiaNoGit('http://127.0.0.1:8897/andamento.json'), null);
  assert.equal(copiaNoGit(`https://raw.githubusercontent.com/dono/repo/${sha}/serie/andamento.json`), null);
  assert.equal(copiaNoGit('https://raw.githubusercontent.com/dono/repo/main/serie/andamento.json?t=1'), null);
  assert.equal(copiaNoGit(''), null); assert.equal(copiaNoGit(null), null);
});
test('shaDoRamo: acha o commit do ramo no anúncio de referências do git', () => {
  const a = 'a'.repeat(40), b = 'b'.repeat(40), c = 'c'.repeat(40);
  const anuncio = `001e# service=git-upload-pack\n0000015a${a} HEAD\0multi_ack thin-pack symref=HEAD:refs/heads/main agent=git/x\n0040${c} refs/heads/main-antigo\n003d${b} refs/heads/main\n003e${c} refs/tags/v1\n0000`;
  assert.equal(shaDoRamo(anuncio, 'main'), b);
  assert.equal(shaDoRamo(anuncio, 'main-antigo'), c);
  assert.equal(shaDoRamo(anuncio, 'outro'), null);
  // o ramo é a primeira referência (repositório sem HEAD no anúncio): a linha traz as capacidades depois do nome
  assert.equal(shaDoRamo(`0000009f${a} refs/heads/main\0multi_ack\n0000`, 'main'), a);
  assert.equal(shaDoRamo('', 'main'), null); assert.equal(shaDoRamo(null, 'main'), null);
});

test('ritmo: sem pronto na semana não há previsão', () => {
  assert.deepEqual(ritmo(new Map(), 5, new Date('2026-01-10T00:00:00Z')), { ultimos7: 0, porDia: 0, diasParaAcabar: null });
  const ds = new Map(Array.from({ length: 14 }, (_, i) => [`v${i}`, new Date(Date.parse('2026-01-09T00:00:00Z') - i * 0.5 * 864e5).toISOString()]));
  assert.deepEqual(ritmo(ds, 20, new Date('2026-01-10T00:00:00Z')), { ultimos7: 13, porDia: 1.9, diasParaAcabar: 11 });
});

test('postado é feito: sem o mp4 na pasta, o vídeo que já foi para o YouTube não volta para a fila', () => {
  const { d } = serieFalsa();
  fs.rmSync(pv(d, 'v010'), { recursive: true });
  const historico = { inicio: '2026-01-01T00:00:00Z', datas: new Map() }, agora = new Date('2026-01-10T12:00:00Z');
  const sem = lerSerie(d, { prontos: new Map(), historico, agora });
  assert.equal(sem.itens[0].estado, 'fila', 'sem mp4 e sem registro: fila');
  const postados = new Map([['v010', { quando: '2026-01-08T15:00:00.000Z', estado: 'publicado', historico: [] }], ['v013', { quando: '2026-02-01T15:00:00.000Z', estado: 'removido', historico: [] }]]);
  const com = lerSerie(d, { prontos: new Map(), historico, agora, postados });
  assert.deepEqual(com.itens.map(i => [i.video, i.estado, i.mp4]), [['v010', 'com-video', false], ['v011', 'fila', false], ['v012', 'andamento', false], ['v013', 'com-video', false], ['v014', 'com-video', true]]);
  assert.equal(com.resumo.feitos, 3);
});

test('postados: programar, publicar sozinho na data, remover e programar de novo (com histórico)', () => {
  const { d, motor } = serieFalsa(), agora = new Date(2026, 0, 10, 15, 0);
  marcarPostado(motor, 'v011', '2026-01-08 12:00', 'programado', agora);   // já passou: conta como publicado
  marcarPostado(motor, 'v013', '2026-01-11 12:00', 'programado', agora);
  marcarPostado(motor, 'v010', '2026-01-09 19:00', 'publicado', agora);
  let r = lerSerie(d, { prontos: new Map([['v011', 'Um'], ['v013', 'Três']]), agora }).resumo.youtube;
  assert.equal(r.total, 3); assert.equal(r.publicados, 2); assert.equal(r.programados, 1); assert.deepEqual(r.proximo, { video: 'v013', quando: dataPostagem('2026-01-11 12:00') });
  assert.deepEqual(r.livres, [new Date(2026, 0, 10, 19, 0).toISOString(), new Date(2026, 0, 11, 19, 0).toISOString()], 'o 11 às 12:00 já está ocupado');
  marcarPostado(motor, 'v011', null, 'removido', agora);
  r = lerSerie(d, { prontos: new Map(), agora }).resumo.youtube;
  assert.deepEqual(r.removidos, ['v011']); assert.equal(r.total, 2);
  // falta programar: os sem registro e o removido; prontos para programar são só os feitos (o v012 ainda está em produção)
  assert.equal(r.faltam, 3); assert.deepEqual(r.aProgramar, ['v011', 'v014']);
  assert.equal(linhaDoQueFalta(d, { prontos: new Map(), agora }), 'faltam programar: 3 de 5 (no YouTube: 2) · prontos para programar (2): v011, v014 · ainda em produção ou na fila: 1');
  assert.equal(linhaDoQueFalta(path.join(d, 'nao-existe')), null);
  marcarPostado(motor, 'v011', '2026-01-10 19:00', 'programado', agora);
  const v011 = lerPostados(motor).get('v011');
  assert.equal(v011.estado, 'programado'); assert.deepEqual(v011.historico.map(h => h.estado), ['programado', 'removido']);
  const it = lerSerie(d, { prontos: new Map(), agora }).itens.find(i => i.video === 'v011');
  assert.equal(it.youtube.vezes, 2); assert.deepEqual(lerSerie(d, { prontos: new Map(), agora }).resumo.youtube.removidos, []);
  marcarPostado(motor, 'v010', null, 'desmarcar', agora); assert.equal(lerPostados(motor).has('v010'), false);
  assert.throws(() => marcarPostado(motor, 'x1', '2026-01-01 12:00'), /vídeo inválido/);
  assert.throws(() => marcarPostado(motor, 'v1', 'amanhã'), /data inválida/);
  assert.throws(() => marcarPostado(motor, 'v1', '2026-01-01 12:00', 'apagado'), /estado inválido/);
});

test('etapas: marcada vale; sem marcação sai dos arquivos; pronto some da produção', () => {
  const { d, motor } = serieFalsa(), agora = new Date('2026-01-10T12:00:00Z');
  marcarEtapa(motor, 'v012', 'revisao', `rodada 1 em ${os.homedir()}/x`, agora);
  marcarEtapa(motor, 'v014', 'auditoria', '', agora);   // sem passagem: entra em produção pela marcação
  const s = lerSerie(d, { prontos: new Map([['v011', 'Um']]), agora });
  const p = v => s.itens.find(i => i.video === v);
  assert.deepEqual([p('v012').producao.etapa, p('v012').producao.porcento, p('v012').producao.marcada], ['revisao', 80, true]);
  assert.ok(!p('v012').producao.nota.includes(os.homedir()), 'a nota sai sem caminho da máquina');
  assert.equal(p('v014').estado, 'andamento'); assert.equal(p('v014').producao.porcento, 40);
  assert.equal(p('v011').producao, null);
  marcarEtapa(motor, 'v012', 'limpar'); assert.equal(lerEtapas(motor).has('v012'), false);
  assert.throws(() => marcarEtapa(motor, 'v012', 'pronta'), /etapa inválida/);
  assert.throws(() => marcarEtapa(motor, 'v012', 'constructor'), /etapa inválida/, 'nome que todo objeto herda não é etapa');
  assert.equal(etapaDosArquivos({ handoff: 'REPROVADO r1' }), 'correcao');
  assert.equal(etapaDosArquivos({ handoff: 'APROVADO' }), 'aprovado');
  assert.equal(etapaDosArquivos({ temMain: true, mainMs: 2, mp4Ms: 3 }), 'render');
  assert.equal(etapaDosArquivos({ temMain: true, mainMs: 3, mp4Ms: 2 }), 'construindo');
  assert.deepEqual(Object.values(ETAPAS), [...Object.values(ETAPAS)].sort((a, b) => a - b), 'as porcentagens crescem com as etapas');
});

// ——— as rodadas da série ———
/** A série falsa com tudo feito e com data no YouTube (a rodada completa). */
function serieCompleta() {
  const { d, motor } = serieFalsa(), prontos = new Map([10, 11, 12, 13, 14].map(n => [`v0${n}`, `Título ${n}`]));
  fs.rmSync(path.join(motor, 'historias', '012-davi', 'ESTADO-HANDOFF.md'));
  for (const [i, n] of [10, 11, 12, 13, 14].entries()) marcarPostado(motor, `v0${n}`, `2026-01-${10 + i} 12:00`);
  return { d, motor, deps: { prontos, historico: { inicio: '2026-01-01T00:00:00Z', datas: new Map([...prontos.keys()].map(v => [v, '2026-01-09T00:00:00Z'])) } } };
}

test('rodada: sem serie/rodada.json é a rodada 1 desde o áudio 0, e arquivo estragado não derruba', () => {
  const { d, motor } = serieFalsa();
  assert.deepEqual(lerRodada(motor), { numero: 1, inicio: null, deAudio: 0, producaoDesde: null });
  const s = lerSerie(d, { prontos: new Map(), historico: { inicio: null, datas: new Map() } });
  assert.deepEqual({ numero: s.rodada.numero, deAudio: s.rodada.deAudio, proximoAudio: s.rodada.proximoAudio }, { numero: 1, deAudio: 0, proximoAudio: 15 });
  assert.deepEqual(s.anteriores, []);
  fs.mkdirSync(path.join(motor, 'serie', 'rodadas'), { recursive: true });
  fs.writeFileSync(path.join(motor, 'serie', 'rodada.json'), '{ quebrado'); fs.writeFileSync(path.join(motor, 'serie', 'rodadas', '01.json'), 'x'); fs.writeFileSync(path.join(motor, 'serie', 'rodadas', 'nota.txt'), '');
  assert.equal(lerRodada(motor).numero, 1); assert.deepEqual(lerRodadasFechadas(motor), []);
  fs.writeFileSync(path.join(motor, 'serie', 'rodada.json'), JSON.stringify({ numero: 2, inicio: 'ontem', deAudio: -1 }));
  assert.equal(lerRodada(motor).numero, 1, 'deAudio inválido: vale a rodada 1');
});

test('rodada: o andamento mostra só os áudios da rodada atual, com o início e o ritmo dela', () => {
  const { d, motor } = serieFalsa(), agora = new Date('2026-01-10T12:00:00Z');
  fs.mkdirSync(path.join(motor, 'serie'), { recursive: true });
  fs.writeFileSync(path.join(motor, 'serie', 'rodada.json'), JSON.stringify({ numero: 2, inicio: '2026-01-08T00:00:00Z', deAudio: 13 }));
  const s = lerSerie(d, { prontos: new Map([['v011', 'Um'], ['v013', 'Três']]), historico: { inicio: '2026-01-01T00:00:00Z', datas: new Map([['v013', '2026-01-09T00:00:00Z'], ['v011', '2026-01-09T00:00:00Z']]) }, agora });
  assert.deepEqual(s.itens.map(i => [i.audio, i.video, i.estado]), [[13, 'v013', 'pronto'], [14, 'v014', 'com-video']]);
  assert.equal(s.resumo.total, 2); assert.equal(s.resumo.inicio, '2026-01-09T00:00:00.000Z', 'o tempo conta do primeiro sinal de produção da rodada (o commit do v013), não do 1º commit do motor');
  assert.equal(s.resumo.ritmo.ultimos7, 1, 'o pronto da rodada anterior (v011) não entra no ritmo');
  assert.deepEqual(s.rodada, { numero: 2, inicio: '2026-01-08T00:00:00.000Z', deAudio: 13, proximoAudio: 15, pendencias: ['2 sem data no YouTube'] });
  fs.writeFileSync(path.join(motor, 'serie', 'rodada.json'), JSON.stringify({ numero: 3, inicio: '2026-01-09T00:00:00Z', deAudio: 15 }));
  const z = lerSerie(d, { prontos: new Map([['v011', 'Um']]), historico: { inicio: '2026-01-01T00:00:00Z', datas: new Map() }, agora });
  assert.equal(z.itens.length, 0);
  assert.deepEqual({ ...z.resumo, youtube: null, ritmo: null }, { total: 0, prontos: 0, andamento: 0, comVideo: 0, fila: 0, ultimoPronto: null, buracos: [], feitos: 0, porcento: 0, inicio: null, youtube: null, ritmo: null, tempos: SEM_TEMPOS });
  assert.equal(z.rodada.inicio, '2026-01-09T00:00:00.000Z', 'a rodada sabe quando foi aberta, mas sem vídeo em produção o tempo não conta');
  assert.deepEqual(z.resumo.youtube.aProgramar, []); assert.equal(z.resumo.youtube.faltam, 0);
  assert.deepEqual(z.rodada.pendencias, ['ainda não tem narrações']); assert.equal(z.rodada.proximoAudio, 15);
});

test('rodada nova: recusa a que não acabou; --forcar fecha assim mesmo', () => {
  const { d, motor } = serieFalsa(), deps = { prontos: new Map([['v011', 'Um']]), historico: { inicio: null, datas: new Map() } };
  assert.throws(() => novaRodada(d, deps), /ainda não acabou \(1 em andamento; 1 na fila; 5 sem data no YouTube\)/);
  assert.equal(fs.existsSync(path.join(motor, 'serie', 'rodada.json')), false, 'a recusa não escreve nada');
  assert.equal(fs.readFileSync(path.join(d, 'ESTADO-FILA.md'), 'utf8'), '# fila');
  const r = novaRodada(d, { ...deps, forcar: true });
  assert.equal(r.rodada.numero, 2); assert.deepEqual(lerRodadasFechadas(motor)[0].resumo, { total: 5, prontos: 1, comVideo: 2, andamento: 1, fila: 1, feitos: 3 });
  assert.throws(() => novaRodada(path.join(os.tmpdir(), 'nao-existe-serie-xyz')), /não achei/);
});

test('rodada nova: guarda o retrato, zera o andamento, continua a numeração e não apaga nada', () => {
  const { d, motor, deps } = serieCompleta(), agora = new Date('2026-01-12T15:00:00Z');   // v010 e v011 já saíram; v012 sai às 12:00 locais deste dia
  marcarEtapa(motor, 'v012', 'revisao', 'sobrou');
  const antes = lerSerie(d, { ...deps, agora, etapas: new Map() }); assert.deepEqual(antes.rodada.pendencias, []); assert.equal(antes.resumo.total, 5);
  assert.throws(() => novaRodada(d, { ...deps, agora, etapas: new Map(), fecha: 7 }), /a rodada atual é a 1, não a 7/);
  const postadosAntes = fs.readFileSync(path.join(motor, 'serie', 'postados.json'), 'utf8'), arquivos = fs.readdirSync(path.join(d, 'motor', 'audio')).length;
  const r = novaRodada(d, { ...deps, agora, etapas: new Map(), fecha: 1 });
  assert.deepEqual(r, { fechada: { numero: 1, total: 5, de: 'v010', ate: 'v014', arquivo: 'serie/rodadas/01.json' }, rodada: { numero: 2, inicio: agora.toISOString(), deAudio: 15 } });
  // o que ficou no disco
  const f = JSON.parse(fs.readFileSync(path.join(motor, 'serie', 'rodadas', '01.json'), 'utf8'));
  assert.deepEqual({ numero: f.numero, inicio: f.inicio, fim: f.fim, deAudio: f.deAudio, ateAudio: f.ateAudio, resumo: f.resumo }, { numero: 1, inicio: '2026-01-01T00:00:00.000Z', fim: agora.toISOString(), deAudio: 10, ateAudio: 14, resumo: { total: 5, prontos: 5, comVideo: 0, andamento: 0, fila: 0, feitos: 5 } });
  assert.deepEqual(f.itens[0], { audio: 10, video: 'v010', slug: 'mosias-10-hist', titulo: 'Título 10', estado: 'pronto' });
  assert.deepEqual(lerRodada(motor), { numero: 2, inicio: agora.toISOString(), deAudio: 15, producaoDesde: null });
  assert.equal(fs.readFileSync(path.join(motor, 'serie', 'etapas.json'), 'utf8'), '{}\n', 'as etapas da rodada fechada saem');
  assert.equal(fs.readFileSync(path.join(motor, 'serie', 'postados.json'), 'utf8'), postadosAntes, 'o registro do YouTube não muda');
  assert.equal(fs.readdirSync(path.join(d, 'motor', 'audio')).length, arquivos, 'nenhum áudio é apagado');
  assert.equal(fs.readFileSync(path.join(d, 'ESTADO-FILA-rodada-01.md'), 'utf8'), '# fila', 'a passagem antiga fica guardada');
  const passagem = fs.readFileSync(path.join(d, 'ESTADO-FILA.md'), 'utf8');
  assert.match(passagem, /^# Estado da fila: rodada 2 da série/); assert.match(passagem, /a partir do número 015/); assert.match(passagem, /primeiro vídeo desta rodada é o v015/);
  assert.match(passagem, /fechou com 5 vídeos \(v010 a v014\)/); assert.ok(!passagem.includes(os.homedir()), 'sem caminho da máquina');
  // o andamento depois: zero, com a rodada 1 em "anteriores" e o YouTube dela de agora
  const s = lerSerie(d, { ...deps, agora });
  assert.equal(s.itens.length, 0); assert.equal(s.resumo.total, 0); assert.equal(s.resumo.porcento, 0); assert.equal(s.resumo.inicio, null, 'rodada vazia: o tempo fica parado');
  assert.deepEqual(s.rodada, { numero: 2, inicio: agora.toISOString(), deAudio: 15, proximoAudio: 15, pendencias: ['ainda não tem narrações'] });
  assert.equal(s.anteriores.length, 1);
  const a = s.anteriores[0], prog = a.itens.filter(i => i.youtube.estado === 'programado').map(i => i.video);
  assert.deepEqual({ numero: a.numero, total: a.total, feitos: a.feitos, publicados: a.youtube.publicados, programados: a.youtube.programados, removidos: a.youtube.removidos }, { numero: 1, total: 5, feitos: 5, publicados: 5 - prog.length, programados: prog.length, removidos: [] });
  assert.ok(prog.includes('v014') && !prog.includes('v010'), 'a agenda da rodada fechada continua saindo');
  assert.equal(a.youtube.proximo.video, prog[0]); assert.equal(a.youtube.ate, a.itens[4].youtube.quando);
  // os horários livres pulam o que a rodada fechada já ocupou
  assert.ok(!s.resumo.youtube.livres.includes(a.youtube.ate));
  // a rodada vazia não fecha; com narração nova, ela entra sozinha na fila com o número seguinte
  assert.throws(() => novaRodada(d, { ...deps, agora }), /a rodada 2 ainda não tem narrações/);
  fs.writeFileSync(path.join(d, 'motor', 'audio', '015_nova.mp3'), '');
  const n = lerSerie(d, { ...deps, agora });
  assert.deepEqual(n.itens.map(i => [i.audio, i.video, i.estado]), [[15, 'v015', 'fila']]); assert.equal(n.rodada.proximoAudio, 16);
  // a cópia pública leva a rodada e as anteriores
  const c = exportar(d, { ...deps, agora }); assert.equal(c.rodada.numero, 2); assert.equal(c.anteriores[0].itens.length, 5);
});

test('rodada nova: o tempo só conta quando o primeiro vídeo entra em produção, e a hora fica gravada uma vez', () => {
  const { d, motor, deps } = serieCompleta(), aberta = new Date('2026-01-12T15:00:00Z'), le = () => JSON.parse(fs.readFileSync(path.join(motor, 'serie', 'rodada.json'), 'utf8'));
  // rodada 1 (sem rodada.json): marcar etapa não cria o arquivo
  marcarEtapa(motor, 'v012', 'revisao', '', aberta); assert.equal(fs.existsSync(path.join(motor, 'serie', 'rodada.json')), false);
  novaRodada(d, { ...deps, agora: aberta, etapas: new Map() });
  for (const n of [15, 16]) fs.writeFileSync(path.join(d, 'motor', 'audio', `0${n}_mosias-${n}-nova.mp3`), '');
  const parado = lerSerie(d, { ...deps, agora: new Date('2026-01-20T00:00:00Z') });
  assert.equal(parado.resumo.total, 2); assert.equal(parado.resumo.inicio, null, 'narrações na fila ainda não são produção'); assert.equal(parado.rodada.inicio, aberta.toISOString());
  // etapa de um vídeo da rodada anterior não liga o contador; "limpar" também não
  marcarEtapa(motor, 'v014', 'correcao', 'refazendo um antigo', new Date('2026-01-20T01:00:00Z')); marcarEtapa(motor, 'v015', 'limpar', '', new Date('2026-01-20T02:00:00Z'));
  assert.equal(le().producaoDesde, undefined);
  // a primeira etapa de um vídeo desta rodada liga (escrito "v15" ou "v015"), e as seguintes não mexem na hora
  marcarEtapa(motor, 'v15', 'planos', 'maestro', new Date('2026-01-21T10:00:00Z')); marcarEtapa(motor, 'v016', 'planos', '', new Date('2026-01-22T10:00:00Z')); marcarEtapa(motor, 'v015', 'render', '', new Date('2026-01-23T10:00:00Z'));
  assert.deepEqual(le(), { numero: 2, inicio: aberta.toISOString(), deAudio: 15, producaoDesde: '2026-01-21T10:00:00.000Z' });
  const s = lerSerie(d, { ...deps, agora: new Date('2026-01-24T00:00:00Z') });
  assert.equal(s.resumo.inicio, '2026-01-21T10:00:00.000Z'); assert.equal(s.rodada.inicio, aberta.toISOString()); assert.equal(s.resumo.andamento, 2);
  // sem a hora gravada (etapas marcadas por um motor antigo), vale a etapa marcada mais antiga dos vídeos da rodada
  fs.writeFileSync(path.join(motor, 'serie', 'rodada.json'), JSON.stringify({ numero: 2, inicio: aberta.toISOString(), deAudio: 15 }));
  assert.equal(lerSerie(d, { ...deps, agora: new Date('2026-01-24T00:00:00Z') }).resumo.inicio, '2026-01-22T10:00:00.000Z');
  // e a rodada fechada guarda quando foi aberta
  marcarEtapa(motor, 'v015', 'limpar'); marcarEtapa(motor, 'v016', 'limpar');
  for (const n of [15, 16]) marcarPostado(motor, `v0${n}`, `2026-02-${n} 12:00`);
  const r3 = novaRodada(d, { ...deps, prontos: new Map([...deps.prontos, ['v015', 'A'], ['v016', 'B']]), agora: new Date('2026-01-25T00:00:00Z') });
  assert.equal(r3.rodada.numero, 3); assert.equal(lerRodadasFechadas(motor)[1].inicio, aberta.toISOString());
});

test('vDe e pastaDoVideo: o vídeo leva o número da narração com três algarismos e a entrega sai do slug', () => {
  assert.deepEqual([vDe(9), vDe('v9'), vDe('v012'), vDe(123)], ['v009', 'v009', 'v012', 'v123']);
  assert.equal(pastaDoVideo('/s', 'mosias-08-as-placas-de-ouro'), path.join('/s', 'entregas', '3-videos', 'mosias', 'cap-08'));
  assert.equal(pastaDoVideo('/s', '1-nefi-01-02-lei-sai-de-jerusalem'), path.join('/s', 'entregas', '3-videos', '1-nefi', 'cap-01-02'));
  assert.equal(pastaDoVideo('/s', 'mosias-10-vinte-22-anos'), path.join('/s', 'entregas', '3-videos', 'mosias', 'cap-10'), 'vale o primeiro número de dois algarismos');
  assert.equal(pastaDoVideo('/s', 'alma-05'), path.join('/s', 'entregas', '3-videos', 'alma', 'cap-05'));
  assert.equal(pastaDoVideo('/s', 'lei-sai-de-jerusalem'), path.join('/s', 'entregas', '3-videos', 'lei-sai-de-jerusalem'), 'sem capítulo no nome: uma pasta com o nome inteiro');
  // série ainda no arranjo de antes (LDM/ solto, sem entregas/3-videos): continua entregando lá; com a pasta nova, vale a nova
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'arranjo-'));
  try {
    fs.mkdirSync(path.join(d, 'LDM')); fs.mkdirSync(path.join(d, 'roteiros-virais'));
    assert.equal(pastaDoVideo(d, 'alma-05'), path.join(d, 'LDM', 'alma', 'cap-05')); assert.equal(pastaDe(d, 'textos'), path.join(d, 'roteiros-virais'));
    fs.mkdirSync(path.join(d, 'entregas', '3-videos'), { recursive: true }); fs.mkdirSync(path.join(d, 'entregas', '1-textos'));
    assert.equal(pastaDoVideo(d, 'alma-05'), path.join(d, 'entregas', '3-videos', 'alma', 'cap-05')); assert.equal(pastaDe(d, 'textos'), path.join(d, 'entregas', '1-textos'));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('commit "v9:" e "v009:" são o mesmo vídeo, e marcar aceita as duas formas', () => {
  const { d, motor } = serieFalsa(), g = (...a) => spawnSync('git', ['-C', motor, ...a], { encoding: 'utf8' });
  marcarEtapa(motor, 'v12', 'render', ''); assert.deepEqual([...lerEtapas(motor).keys()], ['v012']);
  marcarPostado(motor, 'v11', '2026-01-10 12:00'); assert.deepEqual([...lerPostados(motor).keys()], ['v011']);
  if (g('init', '-q').status !== 0) return;
  for (const msg of ['v10: Dez', 'v011: Onze (aprovado na rodada 2)']) g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', msg);
  assert.deepEqual([...prontosDoGit(motor)], [['v011', 'Onze (aprovado na rodada 2)'], ['v010', 'Dez']]);
  assert.deepEqual(lerSerie(d).itens.slice(0, 3).map(i => [i.video, i.estado]), [['v010', 'pronto'], ['v011', 'pronto'], ['v012', 'andamento']]);
});

// ——— o tempo de cada etapa (serie/etapas-historico.jsonl) ———
const MIN = 60000, T0 = Date.parse('2026-12-23T10:00:00Z'), aos = min => new Date(T0 + min * MIN);
const arqHist = motor => path.join(motor, 'serie', 'etapas-historico.jsonl'), linhasDe = motor => fs.readFileSync(arqHist(motor), 'utf8').trim().split('\n').map(l => JSON.parse(l));
/** Marca o caminho [[etapa, minuto], …] de um vídeo. */
const caminha = (motor, v, passos) => { for (const [e, m] of passos) marcarEtapa(motor, v, e, 'nota que não vai para o histórico', aos(m)); };
/** Um vídeo do começo ao commit: 119 min, duas idas à revisão. */
const INTEIRO = [['planos', 0], ['construindo', 4], ['auditoria', 44], ['render', 50], ['conferencias', 59], ['revisao', 70], ['correcao', 84], ['revisao', 106], ['aprovado', 116], ['limpar', 119]];

test('histórico das etapas: uma linha por mudança, a mesma etapa não repete, "limpar" fecha com fim e nada é reescrito', () => {
  const { motor } = serieFalsa();
  assert.equal(lerHistorico(motor).size, 0, 'sem o arquivo: vazio');
  marcarEtapa(motor, 'v015', 'limpar', '', aos(0)); assert.equal(fs.existsSync(arqHist(motor)), false, 'limpar quem nunca foi marcado não escreve nada');
  caminha(motor, 'v12', [['planos', 0], ['construindo', 4], ['construindo', 20]]);   // a nota mudou, a etapa não
  assert.deepEqual(linhasDe(motor), [{ v: 'v012', etapa: 'planos', em: aos(0).toISOString() }, { v: 'v012', etapa: 'construindo', em: aos(4).toISOString() }], 'só o nome, a etapa e a hora');
  assert.equal(lerEtapas(motor).get('v012').em, aos(20).toISOString(), 'o etapas.json continua guardando a hora da última marcação (o maestro lê)');
  const antes = fs.readFileSync(arqHist(motor), 'utf8');
  caminha(motor, 'v013', [['planos', 21]]); caminha(motor, 'v012', [['auditoria', 44], ['limpar', 50], ['limpar', 55]]);
  const depois = fs.readFileSync(arqHist(motor), 'utf8');
  assert.ok(depois.startsWith(antes), 'as linhas antigas ficam como estavam: o arquivo só cresce');
  assert.deepEqual(lerHistorico(motor).get('v012').map(l => l.etapa), ['planos', 'construindo', 'auditoria', 'fim'], 'limpar duas vezes fecha uma vez só');
  assert.deepEqual(lerHistorico(motor).get('v013'), [{ etapa: 'planos', em: aos(21).toISOString() }]);
  // o vídeo volta à produção: outra passagem, depois do fim
  caminha(motor, 'v012', [['correcao', 90]]);
  assert.deepEqual(lerHistorico(motor).get('v012').map(l => l.etapa), ['planos', 'construindo', 'auditoria', 'fim', 'correcao']);
  // linha estragada, etapa que não existe, vídeo torto e hora que não é hora ficam de fora, sem derrubar a leitura
  fs.appendFileSync(arqHist(motor), 'lixo\n{"v":"v012","etapa":"toString","em":"2026-12-23T12:00:00Z"}\n{"v":"x12","etapa":"render","em":"2026-12-23T12:00:00Z"}\n{"v":"v012","etapa":"render","em":"amanhã"}\n{"v":"v12","etapa":"render","em":"2026-12-23T12:00:00Z"}\n');
  assert.deepEqual(lerHistorico(motor).get('v012').map(l => l.etapa), ['planos', 'construindo', 'auditoria', 'fim', 'correcao', 'render'], '"v12" e "v012" são o mesmo vídeo');
});

test('histórico das etapas: a marcação feita antes de ele existir entra com a hora dela, e a passagem órfã fecha onde parou', () => {
  const { motor } = serieFalsa(), arqEtapas = path.join(motor, 'serie', 'etapas.json');
  fs.mkdirSync(path.join(motor, 'serie'), { recursive: true });
  // um motor antigo marcou "construindo" às 10:05 e não escreveu o histórico
  fs.writeFileSync(arqEtapas, JSON.stringify({ v012: { etapa: 'construindo', nota: '', em: aos(5).toISOString() }, v013: { etapa: 'render', nota: '', em: aos(7).toISOString() }, v014: { etapa: 'revisao', nota: '', em: aos(999).toISOString() } }));
  marcarEtapa(motor, 'v012', 'auditoria', '', aos(45));
  assert.deepEqual(lerHistorico(motor).get('v012'), [{ etapa: 'construindo', em: aos(5).toISOString() }, { etapa: 'auditoria', em: aos(45).toISOString() }]);
  assert.equal(passagens(lerHistorico(motor).get('v012'), aos(50))[0].etapas.construindo.ms, 40 * MIN, 'os 40 min de antes do histórico não se perdem');
  marcarEtapa(motor, 'v013', 'limpar', '', aos(60));   // fechado sem nenhuma marcação nova: a passagem inteira vem da marcação antiga
  assert.deepEqual(lerHistorico(motor).get('v013'), [{ etapa: 'render', em: aos(7).toISOString() }, { etapa: 'fim', em: aos(60).toISOString() }]);
  marcarEtapa(motor, 'v014', 'correcao', '', aos(70));   // marcação antiga com a hora no futuro: não entra
  assert.deepEqual(lerHistorico(motor).get('v014'), [{ etapa: 'correcao', em: aos(70).toISOString() }]);
  // o etapas.json foi esvaziado por fora com o v012 no meio da auditoria: dias depois ele volta, e o tempo parado não conta
  fs.writeFileSync(arqEtapas, '{}\n');
  marcarEtapa(motor, 'v012', 'planos', '', aos(5000));
  assert.deepEqual(lerHistorico(motor).get('v012').slice(1), [{ etapa: 'auditoria', em: aos(45).toISOString() }, { etapa: 'fim', em: aos(45).toISOString() }, { etapa: 'planos', em: aos(5000).toISOString() }]);
  const ps = passagens(lerHistorico(motor).get('v012'), aos(5010));
  assert.deepEqual(ps.map(p => [p.aberta, p.aprovado, p.ms / MIN]), [[false, false, 40], [true, false, 10]]);
});

test('histórico das etapas: se o arquivo não pode ser escrito, a etapa fica marcada do mesmo jeito (e a rodada nova fecha)', t => {
  const { d, motor, deps } = serieCompleta(), avisos = []; t.mock.method(console, 'error', m => avisos.push(String(m)));
  fs.mkdirSync(arqHist(motor), { recursive: true });   // uma pasta no lugar do arquivo: ler e escrever falham
  const r = marcarEtapa(motor, 'v012', 'render', '', aos(0));
  assert.equal(r.etapa, 'render'); assert.equal(lerEtapas(motor).get('v012').etapa, 'render'); assert.equal(lerHistorico(motor).size, 0);
  assert.equal(avisos.length, 1); assert.match(avisos[0], /^aviso: a etapa de v012 ficou marcada, mas a hora dela não entrou no histórico/);
  assert.equal(novaRodada(d, { ...deps, agora: aos(10), etapas: new Map() }).rodada.numero, 2, 'a rodada fecha mesmo sem conseguir anotar o fim de quem ficou no meio');
  assert.equal(fs.readFileSync(path.join(motor, 'serie', 'etapas.json'), 'utf8'), '{}\n'); assert.equal(avisos.length, 2);
  assert.equal(lerSerie(d, { ...deps, agora: aos(20) }).resumo.tempos.videos, 0, 'e o painel segue de pé');
});

test('passagens: o tempo de cada etapa, as idas à revisão, a etapa aberta conta até agora e relógio para trás não dá tempo negativo', () => {
  const { motor } = serieFalsa(); caminha(motor, 'v012', INTEIRO); caminha(motor, 'v013', [['planos', 100], ['construindo', 103]]);
  const [p] = passagens(lerHistorico(motor).get('v012'), aos(500));
  assert.deepEqual({ inicio: p.inicio, fim: p.fim, aberta: p.aberta, aprovado: p.aprovado, min: p.ms / MIN, revisoes: p.revisoes }, { inicio: aos(0).toISOString(), fim: aos(119).toISOString(), aberta: false, aprovado: true, min: 119, revisoes: 2 });
  assert.deepEqual(Object.fromEntries(Object.entries(p.etapas).map(([e, x]) => [e, [x.ms / MIN, x.vezes]])), { planos: [4, 1], construindo: [40, 1], auditoria: [6, 1], render: [9, 1], conferencias: [11, 1], revisao: [24, 2], correcao: [22, 1], aprovado: [3, 1] });
  assert.deepEqual(p.trechos.map(x => [x.etapa, x.ms / MIN]), [['planos', 4], ['construindo', 40], ['auditoria', 6], ['render', 9], ['conferencias', 11], ['revisao', 14], ['correcao', 22], ['revisao', 10], ['aprovado', 3]]);
  assert.equal(Object.values(p.etapas).reduce((s, x) => s + x.ms, 0), p.ms, 'as etapas somam o total');
  const [a] = passagens(lerHistorico(motor).get('v013'), aos(130));
  assert.deepEqual([a.aberta, a.fim, a.ms / MIN, a.etapas.construindo.ms / MIN, a.trechos[1].ate], [true, null, 30, 27, null]);
  assert.equal(passagens(lerHistorico(motor).get('v013'), aos(160))[0].etapas.construindo.ms / MIN, 57, 'a etapa aberta cresce com o agora');
  assert.deepEqual(passagens(undefined), []); assert.deepEqual(passagens([{ etapa: 'fim', em: aos(1).toISOString() }]), [], 'fim sem começo não é passagem');
  const torto = passagens([{ etapa: 'planos', em: aos(10).toISOString() }, { etapa: 'render', em: aos(5).toISOString() }, { etapa: 'fim', em: aos(8).toISOString() }], aos(20))[0];
  assert.deepEqual(torto.trechos.map(x => x.ms / MIN), [0, 3]);
  // duas conversas marcaram a mesma etapa no mesmo instante e as duas linhas entraram: é um trecho só
  const dobrado = passagens([['planos', 0], ['planos', 5], ['construindo', 10], ['fim', 20]].map(([etapa, m]) => ({ etapa, em: aos(m).toISOString() })))[0];
  assert.deepEqual([dobrado.trechos.map(x => [x.etapa, x.ms / MIN]), dobrado.etapas.planos.vezes], [[['planos', 10], ['construindo', 10]], 1]);
});

test('resumoTempos: mediana e parte de cada etapa entre os fechados e aprovados; aberto, interrompido e fora do período não entram', () => {
  const { motor } = serieFalsa();
  caminha(motor, 'v010', INTEIRO);                                                                                                        // 119 min, fecha às 11:59
  caminha(motor, 'v011', [['planos', 200], ['construindo', 210], ['revisao', 260], ['aprovado', 270], ['limpar', 272]]);                    // 72 min, aprovado de primeira
  caminha(motor, 'v012', [['planos', 300], ['construindo', 302], ['limpar', 330]]);                                                        // interrompido (sem "aprovado")
  caminha(motor, 'v013', [['planos', 340], ['construindo', 345]]);                                                                        // ainda em produção
  caminha(motor, 'v014', [['planos', 400], ['construindo', 420], ['revisao', 440], ['aprovado', 450], ['limpar', 460]]);                    // 60 min
  caminha(motor, 'v014', [['correcao', 600], ['revisao', 630], ['aprovado', 640], ['limpar', 644]]);                                       // refeito depois: 44 min, e é esta que vale
  caminha(motor, 'v016', [['planos', 650], ['revisao', 660], ['aprovado', 670]]);                                                         // aprovado e ainda sem o commit: aberto, não entra
  const h = lerHistorico(motor), r = resumoTempos(h, { agora: aos(700), duracoes: new Map([['v010', 60], ['v011', 120]]) });
  assert.deepEqual(r.lista.map(x => [x.v, x.ms / MIN, x.revisoes]), [['v010', 119, 2], ['v011', 72, 1], ['v014', 44, 1]], 'na ordem em que fecharam; do v014, a última passagem aprovada');
  assert.equal(r.videos, 3); assert.deepEqual([r.ms.mediana / MIN, r.ms.soma / MIN, Math.round(r.ms.media / MIN * 10) / 10], [72, 235, 78.3]);
  assert.equal(Math.round(r.revisoes * 100) / 100, 1.33);
  assert.deepEqual(Object.keys(r.etapas), ['planos', 'construindo', 'auditoria', 'render', 'conferencias', 'correcao', 'revisao', 'aprovado'], 'na ordem das etapas');
  assert.deepEqual([r.etapas.planos.mediana / MIN, r.etapas.planos.videos], [7, 2], 'a mediana é entre os vídeos que passaram pela etapa (o v014 refeito não passou por planos)');
  assert.deepEqual([r.etapas.correcao.mediana / MIN, r.etapas.correcao.soma / MIN, r.etapas.correcao.videos], [26, 52, 2]);
  assert.deepEqual([r.etapas.revisao.mediana / MIN, r.etapas.revisao.videos, r.etapas.auditoria.videos], [10, 3, 1]);
  assert.equal(r.etapas.construindo.parte, 38.3, 'a parte de cada etapa no tempo de todos, em % com uma casa'); assert.equal(Math.round(Object.values(r.etapas).reduce((s, x) => s + x.parte, 0)), 100);
  assert.equal(r.porMinuto, (119 + 36) / 2, 'minutos de produção por minuto de narração (mediana dos que têm a duração): 119/1 e 72/2');
  // o período é o do fechamento, em ISO ou em ms
  assert.deepEqual(resumoTempos(h, { desde: aos(200).toISOString(), agora: aos(700) }).lista.map(x => x.v), ['v011', 'v014']);
  assert.deepEqual(resumoTempos(h, { ate: aos(500).getTime(), agora: aos(700) }).lista.map(x => [x.v, x.ms / MIN]), [['v010', 119], ['v011', 72], ['v014', 60]], 'até as 18:20 a passagem que vale do v014 é a primeira');
  assert.deepEqual(resumoTempos(h, { desde: aos(273).getTime(), ate: aos(459).getTime(), agora: aos(700) }).lista, []);
  assert.deepEqual(resumoTempos(new Map()), SEM_TEMPOS);
  assert.equal(resumoTempos(h, { agora: aos(700) }).porMinuto, null, 'sem a duração das narrações não há a conta por minuto');
});

test('duracoesDasNarracoes e duracaoTxt: os segundos saem dos tempos ao lado do mp3, e a duração se lê', () => {
  const { motor } = serieFalsa(), a = path.join(motor, 'audio'), grava = (f, j) => fs.writeFileSync(path.join(a, f), typeof j === 'string' ? j : JSON.stringify(j));
  grava('010_mosias-10-hist_timestamps.json', { timestamps: [{ word: 'a', start: 0, end: 0.5 }, { word: 'b', start: 52.6, end: 52.9 }] });
  grava('010_mosias-10-hist_trechos.json', [{ text: 'a b', start: 0, end: 53.15 }]);
  grava('011_mosias-11-hist_timestamps.json', { timestamps: [{ word: 'a', start: 0, end: 91.2 }] });
  grava('012_mosias-12-hist_trechos.json', '{ estragado'); grava('013_mosias-13-hist_trechos.json', []); grava('014_mosias-14-hist_trechos.json', [{ text: 'x', start: 0 }]);
  assert.deepEqual([...duracoesDasNarracoes(a)], [['v010', 53.15], ['v011', 91.2]], 'vale o fim do último trecho; sem trechos, o da última palavra; arquivo torto fica de fora');
  assert.deepEqual([...duracoesDasNarracoes(a, new Set(['v011']))], [['v011', 91.2]]);
  assert.deepEqual([...duracoesDasNarracoes(path.join(motor, 'nao-existe'))], []);
  assert.deepEqual([0, 59_400, 61_000, 59 * MIN, 60 * MIN, 90 * MIN, 1440 * MIN, 200_000_000, -5, NaN, null, undefined].map(duracaoTxt), ['0 s', '59 s', '1 min', '59 min', '1 h 00 min', '1 h 30 min', '1 d 00 h', '2 d 08 h', '0 s', 'sem dado', 'sem dado', 'sem dado']);
});

test('lerSerie: o caminho de quem está em produção e a medida dos que fecharam na rodada vão para o painel e para a cópia', () => {
  const { d, motor } = serieFalsa(), agora = aos(130);
  fs.writeFileSync(path.join(motor, 'audio', '013_mosias-13-hist_trechos.json'), JSON.stringify([{ text: 'x', start: 0, end: 60 }]));
  caminha(motor, 'v013', INTEIRO); caminha(motor, 'v014', [['planos', 100], ['construindo', 103], ['revisao', 110], ['correcao', 115], ['revisao', 120]]);
  const s = lerSerie(d, { prontos: new Map([['v013', 'Treze']]), agora }), p = v => s.itens.find(i => i.video === v);
  assert.deepEqual(p('v014').producao.tempos, { inicio: aos(100).toISOString(), revisoes: 2, trechos: [['planos', 100, 103], ['construindo', 103, 110], ['revisao', 110, 115], ['correcao', 115, 120], ['revisao', 120, null]].map(([etapa, de, ate]) => ({ etapa, de: aos(de).toISOString(), ate: ate === null ? null : aos(ate).toISOString() })) });
  assert.equal(p('v012').producao.tempos, null, 'em andamento só pela passagem (sem etapa marcada): sem caminho');
  assert.equal(p('v013').producao, null);
  const t = s.resumo.tempos;
  assert.deepEqual([t.videos, t.ms.mediana / MIN, t.revisoes, t.porMinuto, t.etapas.construindo.mediana / MIN, t.etapas.construindo.parte], [1, 119, 2, 119, 40, 33.6]);
  assert.deepEqual(t.lista, [{ v: 'v013', inicio: aos(0).toISOString(), fim: aos(119).toISOString(), ms: 119 * MIN, revisoes: 2, etapas: { planos: 4 * MIN, construindo: 40 * MIN, auditoria: 6 * MIN, render: 9 * MIN, conferencias: 11 * MIN, revisao: 24 * MIN, correcao: 22 * MIN, aprovado: 3 * MIN } }]);
  const c = exportar(d, { prontos: new Map([['v013', 'Treze']]), agora });
  assert.deepEqual(c.resumo.tempos, t); assert.deepEqual(c.itens.find(i => i.video === 'v014').producao.tempos, p('v014').producao.tempos);
  assert.ok(!JSON.stringify(c.resumo.tempos).includes('nota'), 'a nota da etapa não vai para o histórico');
  // série sem nenhuma etapa registrada: a medida vem vazia, sem derrubar o painel
  const limpa = serieFalsa(); assert.equal(lerSerie(limpa.d, { prontos: new Map(), agora }).resumo.tempos.videos, 0);
});

test('rodada nova: quem ficou no meio fecha como interrompido, o histórico fica e a medida da rodada nova começa do zero', () => {
  const { d, motor, deps } = serieCompleta(), fecha = aos(200);
  caminha(motor, 'v010', INTEIRO); caminha(motor, 'v011', [['planos', 150], ['construindo', 160]]);
  assert.equal(lerSerie(d, { ...deps, agora: aos(199), etapas: new Map() }).resumo.tempos.videos, 1);
  const antes = fs.readFileSync(arqHist(motor), 'utf8');
  novaRodada(d, { ...deps, agora: fecha, etapas: new Map() });
  const depois = fs.readFileSync(arqHist(motor), 'utf8');
  assert.equal(depois, antes + JSON.stringify({ v: 'v011', etapa: 'fim', em: fecha.toISOString() }) + '\n', 'a rodada nova não apaga o histórico: só fecha a passagem aberta');
  assert.deepEqual(passagens(lerHistorico(motor).get('v011'), aos(999)).map(p => [p.aberta, p.aprovado, p.ms / MIN]), [[false, false, 50]]);
  for (const n of [15, 16]) fs.writeFileSync(path.join(d, 'motor', 'audio', `0${n}_mosias-${n}-nova.mp3`), '');
  assert.equal(lerSerie(d, { ...deps, agora: aos(300) }).resumo.tempos.videos, 0, 'o v010 fechou antes de a rodada 2 abrir');
  caminha(motor, 'v015', [['planos', 310], ['construindo', 312], ['revisao', 350], ['aprovado', 360], ['limpar', 361]]);
  const t = lerSerie(d, { ...deps, agora: aos(400) }).resumo.tempos;
  assert.deepEqual(t.lista.map(x => [x.v, x.ms / MIN]), [['v015', 51]]);
  assert.deepEqual(resumoTempos(lerHistorico(motor), { ate: fecha.toISOString() }).lista.map(x => x.v), ['v010'], 'a medida da rodada fechada continua saindo do histórico');
});

test('serie.mjs tempos: a medida da rodada, cada fechado, quem está em produção e o caminho de um vídeo', () => {
  const { motor } = serieFalsa(), agora = aos(130);
  assert.deepEqual(relatorioDosTempos(motor, { agora }), ['nenhuma etapa registrada: o registro começa na próxima marcação (pronto.sh etapa vNNN <etapa>)']);
  fs.writeFileSync(path.join(motor, 'audio', '013_mosias-13-hist_trechos.json'), JSON.stringify([{ text: 'x', start: 0, end: 60 }]));
  caminha(motor, 'v013', INTEIRO); caminha(motor, 'v014', [['planos', 100], ['construindo', 103]]);
  const L = relatorioDosTempos(motor, { agora }), txt = L.join('\n');
  assert.equal(L[0], 'Tempo por etapa, rodada 1: 1 vídeo fechado');
  assert.match(txt, /\nconstruindo   40 min        33,6%    1 de 1\n/); assert.match(txt, /\nrevisão       24 min        20,2%    1 de 1\n/);
  assert.match(txt, /\ntotal         1 h 59 min             idas à revisão por vídeo: 2,0 · 119 min de produção por minuto de vídeo\n/);
  assert.match(txt, /fechados:\n  v013  1 h 59 min   planos 4 min · construindo 40 min · auditoria 6 min · render 9 min · conferências 11 min · revisão 24 min · correção 22 min · aprovado 3 min · 2 idas à revisão\n/);
  assert.match(txt, /em produção:\n  v014  30 min       planos 3 min · construindo 27 min \(agora\)$/);
  // o caminho de um vídeo, passagem por passagem (a hora é a deste computador: o teste confere o resto da linha)
  const um = relatorioDosTempos(motor, { agora, video: 'v13' });
  assert.equal(um[0], 'v013, passagem 1 de 1: fechada, 1 h 59 min, 2 idas à revisão'); assert.equal(um.length, 11);
  assert.match(um[6], /  revisão       14 min$/); assert.match(um[8], /  revisão       10 min$/); assert.match(um[10], /  fim$/);
  assert.match(relatorioDosTempos(motor, { agora, video: 'v014' }).join('\n'), /^v014, passagem 1 de 1: em produção, 30 min\n.*planos        3 min\n.*construindo   27 min \(agora\)$/);
  assert.deepEqual(relatorioDosTempos(motor, { agora, video: 'v099' }), ['v099: nenhuma etapa registrada']);
  assert.throws(() => relatorioDosTempos(motor, { agora, video: 'treze' }), /vídeo inválido/);
  // pelo terminal, no motor desta cópia
  const copia = path.join(motor, 'video-flovatar'); copiarLeitor(copia);
  const roda = (...a) => spawnSync(process.execPath, [path.join(copia, 'serie.mjs'), ...a], { encoding: 'utf8' });
  const r = roda('tempos'); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^Tempo por etapa, rodada 1: 1 vídeo fechado\n/); assert.match(r.stdout, /em produção:\n  v014 /);
  assert.match(roda('tempos', 'v013').stdout, /^v013, passagem 1 de 1: fechada, 1 h 59 min, 2 idas à revisão\n/);
  const ruim = roda('tempos', 'treze'); assert.equal(ruim.status, 2); assert.match(ruim.stderr, /vídeo inválido/);
  // marcar pelo terminal escreve o histórico
  assert.equal(roda('etapa', 'v014', 'auditoria', 'pelo terminal').status, 0); assert.deepEqual(lerHistorico(motor).get('v014').map(l => l.etapa), ['planos', 'construindo', 'auditoria']);
});
