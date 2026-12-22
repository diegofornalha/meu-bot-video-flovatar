// O andamento da série (video-flovatar/serie.mjs) numa pasta falsa: narrações no motor, entregas em LDM/, commits "vNNN:" e passagens (ESTADO-HANDOFF.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { vDe, pastaDoVideo, lerRodada, lerRodadasFechadas, novaRodada, linhaDoQueFalta, lerSerie, prontosDoGit, andamentos, exportar, limpar, urlDaCopia, historicoDoGit, ritmo, marcarPostado, lerPostados, horariosLivres, dataPostagem, marcarEtapa, lerEtapas, etapaDosArquivos, ETAPAS } from '../video-flovatar/serie.mjs';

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
    youtube: { total: 0, publicados: 0, programados: 0, removidos: [], proximo: null, ate: null, livres: horariosLivres(new Map(), 2, agora), faltam: 5, aProgramar: ['v010', 'v011', 'v013', 'v014'] } });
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
  assert.deepEqual({ ...z.resumo, youtube: null, ritmo: null }, { total: 0, prontos: 0, andamento: 0, comVideo: 0, fila: 0, ultimoPronto: null, buracos: [], feitos: 0, porcento: 0, inicio: null, youtube: null, ritmo: null });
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
  assert.equal(pastaDoVideo('/s', 'mosias-08-as-placas-de-ouro'), path.join('/s', 'LDM', 'mosias', 'cap-08'));
  assert.equal(pastaDoVideo('/s', '1-nefi-01-02-lei-sai-de-jerusalem'), path.join('/s', 'LDM', '1-nefi', 'cap-01-02'));
  assert.equal(pastaDoVideo('/s', 'mosias-10-vinte-22-anos'), path.join('/s', 'LDM', 'mosias', 'cap-10'), 'vale o primeiro número de dois algarismos');
  assert.equal(pastaDoVideo('/s', 'alma-05'), path.join('/s', 'LDM', 'alma', 'cap-05'));
  assert.equal(pastaDoVideo('/s', 'lei-sai-de-jerusalem'), path.join('/s', 'LDM', 'lei-sai-de-jerusalem'), 'sem capítulo no nome: uma pasta com o nome inteiro');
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
