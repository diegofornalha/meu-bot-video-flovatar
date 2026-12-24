// O perfil do Estúdio (video-flovatar/perfil.mjs): a base é a série dos vídeos curtos; o módulo dos vídeos longos traz o perfil
// dele por cima (versículos no lugar do tema, e duas etapas que são do capítulo: juntar e publicar). O código das etapas é um só.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PERFIL_BASE, TELAS, conferirPerfil, juntarPerfil, lerPerfil, preencher, valoresDoPedido, acaoDe } from '../video-flovatar/perfil.mjs';
import { lerSerie, lerConteudo, conferirBlocos, lerBlocos, aprovarBlocos, marcarCompleto, aprovarCompleto, marcarPostado, lerPostados, pastaDoVideo, pastaDoCompleto, parteDe, exportar } from '../video-flovatar/serie.mjs';
import { tmp, copiarLeitor } from './ajuda.mjs';

/** Um perfil de vídeos longos, enxuto: o de verdade mora no repositório do módulo dos longos. */
const acao = extra => ({ botao: 'Fazer', title: 'faz {capitulo}', frase: 'falta {capitulo}', pedido: 'faça {id} {serie} com {cmd.juntar} em {pasta.completos}', ...extra });
const LONGO = { id: 'longos', marca: '· Longos (horizontal)', formato: 'horizontal', serie: '~/Desktop/vídeos/flovatar-longo', cache: '~/.cache/videos-flovatar-longo', nomeDaSerie: 'da série de vídeos longos', caminho: 'Dos versículos ao vídeo completo',
  contagem: 'partes feitas', completa: 'As {n} partes estão feitas.', youtube: 'capitulo', comandos: { juntar: 'node {dir}/motor/longo/juntar.mjs' },
  etapas: [{ k: 'versiculos', nome: 'Versículos', rotulo: 'versículos', motor: 'fonte: o capítulo', oque: 'O capítulo vira blocos.', acoes: { dividir: acao(), aprovar: acao() } },
    { k: 'texto', nome: 'Texto', acoes: { gerar: { dica: 'reconta os versículos {versos}' } } }, 'audio', 'video',
    { k: 'juntar', nome: 'Juntar', rotulo: 'juntar', motor: 'motor: juntar', oque: 'As partes viram um vídeo só.', pasta: 'completos', abrir: 'Abrir completos', acoes: { juntar: acao(), deNovo: { herda: 'juntar', botao: 'Juntar de novo' } } },
    { k: 'publicar', nome: 'Publicar', rotulo: 'publicar', motor: 'YouTube', oque: 'O vídeo completo ganha data.', acoes: { agendar: acao() } }] };
const BLOCOS = { versiculos: 18, blocos: [{ parte: 1, audio: 1, de: 1, ate: 8, slug: 'mosias-01-p1-o-rei-ensina', titulo: 'O rei ensina' }, { parte: 2, audio: 2, de: 9, ate: 14, slug: 'mosias-01-p2-o-rei-chama' }, { parte: 3, audio: 3, de: 15, ate: 18, slug: 'mosias-01-p3-o-reino-muda' }] };

test('perfil: a base é a série dos vídeos curtos, e os pedidos dos botões saem como sempre saíram', () => {
  assert.equal(lerPerfil({}), PERFIL_BASE); assert.equal(PERFIL_BASE.id, 'curtos'); assert.equal(PERFIL_BASE.formato, 'vertical');
  assert.deepEqual(PERFIL_BASE.etapas.map(e => e.k), ['tema', 'texto', 'audio', 'video', 'short']);
  const dir = '~/Desktop/vídeos/flovatar', pastas = { textos: 'entregas/1-textos', audios: 'entregas/2-audios', videos: 'entregas/3-videos' }, et = k => PERFIL_BASE.etapas.find(e => e.k === k);
  const v = extra => valoresDoPedido({ ...PERFIL_BASE, pastas }, dir, { video: 'v002', nnn: '002', n: 2, nome: 'Mosias 01: O rei passa o reino', ...extra });
  assert.equal(preencher(acaoDe(et('short'), 'agendar').pedido, v()),
    `Agende no YouTube o Short do v002 da série do Flovatar (O Livro de Mórmon). Use a skill agendar-shorts. No computador da série (pela ponte “Este computador”): o mp4 está em ${dir}/entregas/3-videos; o próximo horário livre sai de node ${dir}/motor/video-flovatar/serie.mjs postados. Antes de programar, me mostre o título, a descrição e a data. Depois da confirmação do YouTube Studio, marque com node ${dir}/motor/video-flovatar/serie.mjs postado v002 "AAAA-MM-DD HH:MM" e rode sh ${dir}/motor/ferramentas/andamento.sh. Só este vídeo.`);
  // o trecho entre colchetes duplos some quando falta o valor dele (o link do capítulo, o tema de agora)
  const texto = acaoDe(et('texto'), 'gerar').pedido;
  assert.match(preencher(texto, v({ fonte: 'https://exemplo.org/mosias/1' })), /do texto completo do capítulo \(https:\/\/exemplo\.org\/mosias\/1\)\.$/);
  assert.match(preencher(texto, v({ fonte: '' })), /do texto completo do capítulo\.$/);
  assert.match(preencher(texto, v()), new RegExp(`rode node ${dir}/motor/video-flovatar/serie.mjs texto v002 \\(ele põe o roteiro em ${dir}/entregas/1-textos\\) e depois sh ${dir}/motor/ferramentas/andamento.sh, e me mostre a saída\\.`));
  const trocar = preencher(acaoDe(et('tema'), 'trocar').pedido, v({ tema: 'O rei que subiu numa torre', fonte: '' }));
  assert.match(trocar, /^Troque o tema do v002 da série do Flovatar \(O Livro de Mórmon\): Mosias 01: O rei passa o reino\. O tema sai do texto completo do capítulo\. O tema de agora é “O rei que subiu numa torre”: proponha outros\. Use a skill/);
  assert.doesNotMatch(preencher(acaoDe(et('tema'), 'criar').pedido, v()), /O tema de agora|\[\[|\{/);
  // a ação que herda de outra leva o pedido dela e troca só o que diz
  const deNovo = acaoDe(et('audio'), 'deNovo'); assert.equal(deNovo.botao, 'Gerar de novo'); assert.equal(deNovo.pedido, et('audio').acoes.gerar.pedido);
  assert.match(preencher(deNovo.pedido, v()), new RegExp(`por python3 ${dir}/motor/ferramentas/audio-externo.py 2 com as partes baixadas`));
  // o "Aprovado" do áudio: a pessoa ouviu; o pedido só marca (não narra, não mexe no texto, não começa o vídeo)
  const aprovar = acaoDe(et('audio'), 'aprovar'); assert.equal(aprovar.botao, 'Aprovado');
  assert.match(preencher(aprovar.pedido, v()), new RegExp(`^Ouvi e aprovo o mp3 \\(a narração\\) do v002 da série do Flovatar \\(O Livro de Mórmon\\): Mosias 01: O rei passa o reino\\. .*rode node ${dir}/motor/video-flovatar/serie\\.mjs audio v002 aprovado e depois sh ${dir}/motor/ferramentas/andamento\\.sh`));
  assert.match(aprovar.pedido, /não narre de novo, não mexa no texto e não comece o vídeo/); assert.doesNotMatch(preencher(aprovar.pedido, v()), /\[\[|\{/);
});

test('perfil: o dos vídeos longos vem por cima da base, e o que está errado é recusado com o nome do campo', () => {
  const p = juntarPerfil(PERFIL_BASE, LONGO);
  assert.deepEqual(p.etapas.map(e => e.k), ['versiculos', 'texto', 'audio', 'video', 'juntar', 'publicar']); assert.equal(p.formato, 'horizontal'); assert.equal(p.titulo, 'Estúdio Flovatar');
  // a etapa só nomeada é a da base, inteira; a trocada guarda o que a base tem e muda só o que veio
  assert.deepEqual(p.etapas[2], PERFIL_BASE.etapas.find(e => e.k === 'audio'));
  assert.equal(p.etapas[1].nome, 'Texto'); assert.equal(p.etapas[1].pasta, 'textos'); assert.equal(acaoDe(p.etapas[1], 'gerar').botao, 'Gerar'); assert.equal(acaoDe(p.etapas[1], 'gerar').dica, 'reconta os versículos {versos}');
  // os comandos da base continuam valendo, e o perfil acrescenta o dele
  assert.equal(p.comandos.andamento, PERFIL_BASE.comandos.andamento); assert.equal(valoresDoPedido({ ...p, pastas: { completos: 'entregas/4-completos' } }, '/s').cmd.juntar, 'node /s/motor/longo/juntar.mjs');
  assert.equal(acaoDe(p.etapas[4], 'deNovo').pedido, p.etapas[4].acoes.juntar.pedido);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, formato: 'quadrado' }), /"formato" tem de ser um destes: vertical, horizontal/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, etapas: ['audio', 'legenda'] }), /a base não tem a etapa "legenda"/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, etapas: [{ k: 'dublagem', nome: 'x' }] }), /não existe a etapa "dublagem"/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, etapas: ['texto', 'audio', 'video', LONGO.etapas[4]] }), /"juntar" e "publicar" são do capítulo/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, etapas: [LONGO.etapas[0], LONGO.etapas[4], 'video'] }), /vêm no fim/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, id: 'Longos!' }), /"id"/);
  // os rascunhos e os vereditos são de cada série (os vNNN se repetem): outra série não herda a pasta nem o cache da base
  assert.equal(PERFIL_BASE.cache, '~/.cache/videos-flovatar-chat'); assert.equal(juntarPerfil(PERFIL_BASE, LONGO).cache, '~/.cache/videos-flovatar-longo');
  const { cache, ...semCache } = LONGO, { serie, ...semSerie } = LONGO;
  assert.throws(() => juntarPerfil(PERFIL_BASE, semCache), /a série "longos" precisa do "cache" dela/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, semSerie), /a série "longos" precisa do "serie" dela/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, cache: '/tmp/fora' }), /"cache" tem de ser a pasta dos rascunhos desta série, dentro de ~\/\.cache/);
  assert.throws(() => juntarPerfil(PERFIL_BASE, { ...LONGO, etapas: [{ ...LONGO.etapas[0], acoes: { dividir: { botao: 'Dividir' } } }, 'texto'] }), /"title" da ação dividir da etapa versiculos/);
});

test('perfil: o repositório que usa o motor traz o perfil dele na raiz, e as ferramentas já olham para a série dele', () => {
  const d = tmp('perfil-raiz-');
  try {
    copiarLeitor(path.join(d, 'repo', 'video-flovatar')); fs.writeFileSync(path.join(d, 'repo', 'perfil.json'), JSON.stringify({ ...LONGO, serie: path.join(d, 'serie-longa') }));
    const roda = (env = {}) => spawnSync(process.execPath, [path.join(d, 'repo', 'video-flovatar', 'serie.mjs'), 'pasta'], { encoding: 'utf8', env: { ...process.env, SERIE_DIR: '', VIDEOS_DIR: '', FLOVATAR_PERFIL: '', ...env } });
    assert.equal(roda().stdout.trim(), path.join(d, 'serie-longa'));
    // a variável de ambiente vale mais que o arquivo da raiz; perfil quebrado é erro claro, não meia página
    fs.writeFileSync(path.join(d, 'outro.json'), JSON.stringify({ ...LONGO, serie: '/outra/serie' })); assert.equal(roda({ FLOVATAR_PERFIL: path.join(d, 'outro.json') }).stdout.trim(), '/outra/serie');
    fs.writeFileSync(path.join(d, 'repo', 'perfil.json'), '{ "id": '); const r = roda(); assert.notEqual(r.status, 0); assert.match(r.stderr, /perfil\.json não é um JSON válido/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('blocos: todo versículo do capítulo em exatamente um bloco, em ordem, e cada parte com a narração e o nome dela', () => {
  const com = f => { const j = structuredClone(BLOCOS); f(j); return conferirBlocos('mosias-01', j); };
  assert.deepEqual(conferirBlocos('mosias-01', BLOCOS), []);
  assert.match(com(j => { j.blocos[1].de = 10; })[0], /parte 2: pula o versículo 9/);
  assert.match(com(j => { j.blocos[1].de = 12; })[0], /parte 2: pula os versículos 9 a 11/);
  assert.match(com(j => { j.blocos[1].de = 8; })[0], /parte 2: repete versículo \(começa no 8, e a parte anterior foi até o 8\)/);
  assert.match(com(j => { j.blocos[2].ate = 17; })[0], /falta o versículo 18/);
  assert.match(com(j => { j.blocos.pop(); })[0], /faltam os versículos 15 a 18/);
  assert.match(com(j => { j.blocos[2].ate = 19; })[0], /os blocos vão até o versículo 19, mas o capítulo tem 18/);
  assert.match(com(j => { j.blocos[2].audio = 2; })[0], /parte 3: "audio" tem de ser o número da narração da parte, sem repetir/);
  assert.match(com(j => { j.blocos[0].slug = 'mosias-02-p1-x'; })[0], /parte 1: "slug" tem de começar com mosias-01-p1/);
  assert.match(com(j => { j.blocos[1].parte = 3; })[0], /parte 2: "parte" tem de ser 2/);
  assert.match(com(j => { delete j.versiculos; })[0], /falta "versiculos"/);
  assert.match(conferirBlocos('mosias', BLOCOS)[0], /o nome do arquivo tem de ser o capítulo/);
  assert.deepEqual(parteDe('mosias-01-p2-o-rei-chama'), { capitulo: 'mosias-01', livro: 'mosias', cap: '01', parte: 2 }); assert.equal(parteDe('mosias-01-o-rei-passa-o-reino'), null);
  assert.equal(pastaDoVideo('/s', 'mosias-01-p2-o-rei-chama'), path.join('/s', 'entregas', '3-videos', 'mosias', 'cap-01', 'parte-2'));
  assert.equal(pastaDoCompleto('/s', '1-nefi-03'), path.join('/s', 'entregas', '4-completos', '1-nefi', 'cap-03')); assert.throws(() => pastaDoCompleto('/s', 'v001'), /capítulo inválido/);
});

test('recapitulação: a parte 0 resume o capítulo de onde a história vem; sem ela, a divisão e a aprovação são as de sempre', () => {
  const R = { audio: 99, slug: 'mosias-01-p0-antes-de-mosias', titulo: 'Antes de Mosias', fonte: 'palavrasdemormon-01' };
  const com = r => conferirBlocos('mosias-01', { ...structuredClone(BLOCOS), recapitulacao: r });
  assert.deepEqual(com(R), []);
  assert.match(com({ ...R, audio: BLOCOS.blocos[0].audio })[0], /recapitulação: "audio"/); assert.match(com({ ...R, slug: 'mosias-01-p1-outra' })[0], /recapitulação: "slug" tem de começar com mosias-01-p0/);
  assert.match(com({ ...R, titulo: ' ' })[0], /recapitulação: falta o "titulo"/); assert.match(com({ ...R, fonte: 'mosias-01' })[0], /"fonte" é o capítulo resumido/); assert.match(com('texto')[0], /tem de ser um objeto/);
  assert.deepEqual(parteDe(R.slug), { capitulo: 'mosias-01', livro: 'mosias', cap: '01', parte: 0 }); assert.equal(pastaDoVideo('/s', R.slug), path.join('/s', 'entregas', '3-videos', 'mosias', 'cap-01', 'parte-0'));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recap-')), arq = path.join(d, 'roteiros-virais', 'blocos', 'mosias-01.json'), agora = new Date('2026-12-23T12:00:00Z');
  try {
    fs.mkdirSync(path.dirname(arq), { recursive: true });
    // a divisão aprovada antes de existir recapitulação continua aprovada (a marca dela não mudou)
    fs.writeFileSync(arq, JSON.stringify(BLOCOS)); aprovarBlocos(d, 'mosias-01', true, agora);
    assert.equal(lerBlocos(d).get('mosias-01').aprovado, agora.toISOString()); assert.equal(lerBlocos(d).get('mosias-01').blocos[0].parte, 1);
    // acrescentar a recapitulação muda a divisão: pede a aprovação de novo; aprovada, ela é a primeira da lista, sem versículos
    const j = JSON.parse(fs.readFileSync(arq, 'utf8')); fs.writeFileSync(arq, JSON.stringify({ ...j, recapitulacao: R }));
    assert.equal(lerBlocos(d).get('mosias-01').aprovado, null, 'a recapitulação entra na marca da divisão');
    assert.deepEqual(aprovarBlocos(d, 'mosias-01', true, agora), { capitulo: 'mosias-01', aprovado: true, partes: BLOCOS.blocos.length });
    const c = lerBlocos(d).get('mosias-01'); assert.equal(c.aprovado, agora.toISOString()); assert.equal(c.blocos.length, BLOCOS.blocos.length + 1);
    assert.deepEqual(c.blocos[0], { parte: 0, audio: 99, de: null, ate: null, slug: R.slug, titulo: 'Antes de Mosias', recap: true, fonte: 'palavrasdemormon-01' });
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('série dos vídeos longos: versículos → texto → áudio → vídeo por parte; juntar e publicar por capítulo', () => {
  const d = tmp('serie-longa-'), perfil = juntarPerfil(PERFIL_BASE, LONGO), motor = path.join(d, 'motor'), trabalho = path.join(d, 'roteiros-virais'), agora = new Date('2027-01-10T12:00:00Z');
  const g = (...a) => { const r = spawnSync('git', ['-C', motor, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  const escreve = (f, t = '') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  const le = () => lerSerie(d, { perfil, agora }), cap = (s, id = 'mosias-01') => s.conteudo.capitulos.find(c => c.id === id), parte = (s, v) => s.conteudo.historias.find(h => h.video === v);
  try {
    fs.mkdirSync(path.join(d, 'entregas', '2-audios'), { recursive: true }); fs.mkdirSync(motor); spawnSync('git', ['init', '-q', '-b', 'main', motor]); g('commit', '-q', '--allow-empty', '-m', 'motor');
    escreve(path.join(trabalho, 'serie.json'), JSON.stringify({ capitulos: ['mosias-01', 'mosias-02'], fontes: { mosias: 'https://exemplo.org/mosias/{cap}' } }));
    // 1. o capítulo planejado, ainda sem divisão: é a vez de dividir, e não há partes
    let s = le(); assert.equal(s.tipo, 'longos'); assert.equal(s.conteudo.total, 0); assert.deepEqual(s.conteudo.capitulos.map(c => [c.id, c.etapas.versiculos, c.fonte]), [['mosias-01', 'dividir', 'https://exemplo.org/mosias/1'], ['mosias-02', 'dividir', 'https://exemplo.org/mosias/2']]);
    assert.deepEqual(Object.keys(cap(s).etapas), ['versiculos', 'juntar', 'publicar']);
    // 2. divisão errada: aparece o erro, e nenhuma parte entra na tabela
    escreve(path.join(trabalho, 'blocos', 'mosias-01.json'), JSON.stringify({ ...BLOCOS, versiculos: 20 }));
    s = le(); assert.equal(cap(s).etapas.versiculos, 'conferir'); assert.match(cap(s).erro, /faltam os versículos 19 a 20/); assert.equal(s.conteudo.total, 0);
    assert.throws(() => aprovarBlocos(d, 'mosias-01'), /não está certa: faltam os versículos 19 a 20/);
    // 3. divisão certa, esperando a pessoa: as partes aparecem com os versículos delas, e o texto espera a aprovação
    escreve(path.join(trabalho, 'blocos', 'mosias-01.json'), JSON.stringify(BLOCOS));
    s = le(); assert.equal(cap(s).etapas.versiculos, 'aprovar'); assert.deepEqual(cap(s).partes, ['v001', 'v002', 'v003']); assert.equal(cap(s).versiculos, 18);
    assert.deepEqual(parte(s, 'v001'), { video: 'v001', slug: 'mosias-01-p1-o-rei-ensina', fonte: 'https://exemplo.org/mosias/1', capitulo: 'mosias-01', parte: 1, versos: [1, 8], titulo: 'O rei ensina', etapas: { versiculos: 'aprovar', texto: 'espera', audio: 'falta', video: 'espera' } });
    assert.deepEqual(s.rodada.pendencias, ['2 capítulos sem a divisão aprovada', '2 sem juntar', '2 sem data no YouTube']);
    // 4. aprovada: o texto de cada parte pode ser gerado. Mexeu num bloco depois, a aprovação cai
    assert.deepEqual(aprovarBlocos(d, 'mosias-01', true, agora), { capitulo: 'mosias-01', aprovado: true, partes: 3 });
    s = le(); assert.equal(cap(s).etapas.versiculos, 'definido'); assert.deepEqual(s.conteudo.versiculos, { definido: 3 }); assert.deepEqual(s.conteudo.texto, { gerar: 3 });
    const arq = path.join(trabalho, 'blocos', 'mosias-01.json'), mexido = JSON.parse(fs.readFileSync(arq, 'utf8')); mexido.blocos[0].ate = 7; mexido.blocos[1].de = 8; escreve(arq, JSON.stringify(mexido));
    assert.equal(lerBlocos(d).get('mosias-01').aprovado, null, 'a aprovação vale para aquela divisão');
    escreve(arq, JSON.stringify(BLOCOS)); aprovarBlocos(d, 'mosias-01', true, agora);
    // 5. as três partes com narração e prontas (commit "vNNN:"), cada uma com o mp4 na pasta da parte: é a vez de juntar
    for (const b of BLOCOS.blocos) { const nnn = String(b.audio).padStart(3, '0'); escreve(path.join(d, 'entregas', '1-textos', `${nnn}_${b.slug}.txt`), `texto da parte ${b.parte}`); escreve(path.join(d, 'entregas', '2-audios', `${nnn}_${b.slug}.mp3`), 'mp3');
      escreve(path.join(pastaDoVideo(d, b.slug), `${b.slug}.mp4`), 'mp4'); g('commit', '-q', '--allow-empty', '-m', `v${nnn}: parte ${b.parte}`); }
    s = le(); assert.deepEqual(s.conteudo.video, { pronto: 3 }); assert.equal(cap(s).etapas.juntar, 'juntar'); assert.equal(cap(s).etapas.publicar, 'espera'); assert.deepEqual(s.conteudo.juntar, { juntar: 1, espera: 1 });
    // 6. juntado: pronto, e o vídeo completo espera a data. Uma parte refeita depois deixa o completo antigo
    const completo = path.join(pastaDoCompleto(d, 'mosias-01'), 'mosias-01.mp4'); escreve(completo, 'mp4');
    // juntado não é pronto: o vídeo completo espera a pessoa assistir e aprovar, e só aprovado ele pode ganhar data
    escreve(path.join(path.dirname(completo), 'mosias-01.json'), JSON.stringify({ capitulo: 'mosias-01', feito: '2027-01-10T15:00:00.000Z', duracao: 312.44, partes: [] }));
    escreve(path.join(path.dirname(completo), 'mosias-01-tempos.txt'), '0:00 Mosias 1 · O rei ensina\n1:42 A segunda parte\nlinha que não é tempo /Users/alguem\n3:30 A terceira parte\n');
    s = le(); assert.equal(cap(s).etapas.juntar, 'aprovar'); assert.equal(cap(s).etapas.publicar, 'espera'); assert.deepEqual(s.resumo.youtube.aProgramar, []); assert.deepEqual(s.conteudo.juntar, { aprovar: 1, espera: 1 });
    assert.deepEqual(s.rodada.pendencias, ['1 capítulo sem a divisão aprovada', '1 sem juntar', '1 vídeo completo para você assistir e aprovar', '2 sem data no YouTube']);
    assert.deepEqual(cap(s).final, { abertura: null, segundos: {}, completo: { segundos: 312.4, feito: '2027-01-10T15:00:00.000Z', tempos: ['0:00 Mosias 1 · O rei ensina', '1:42 A segunda parte', '3:30 A terceira parte'] } });
    assert.throws(() => marcarCompleto(motor, d, 'mosias-02'), /não achei o vídeo completo de mosias-02.*junte as partes antes/); assert.throws(() => marcarCompleto(motor, d, 'v001'), /diga o capítulo/);
    assert.deepEqual(marcarCompleto(motor, d, 'mosias-01', true, agora), { capitulo: 'mosias-01', aprovado: true });
    s = le(); assert.equal(cap(s).etapas.juntar, 'pronto'); assert.equal(cap(s).etapas.publicar, 'agendar'); assert.deepEqual(s.resumo.youtube.aProgramar, ['mosias-01']); assert.equal(cap(s).final.completo.aprovado, agora.toISOString());
    marcarCompleto(motor, d, 'mosias-01', false); assert.equal(cap(le()).etapas.juntar, 'aprovar'); marcarCompleto(motor, d, 'mosias-01', true, agora);
    assert.throws(() => aprovarCompleto(path.join(d, 'nao-existe'), 'mosias-01'), /só vê a cópia do andamento/);
    // uma parte refeita depois deixa o completo antigo; juntado de novo, é outro arquivo: volta a pedir a aprovação
    const depois = new Date(Date.now() + 60000); fs.utimesSync(path.join(pastaDoVideo(d, BLOCOS.blocos[1].slug), `${BLOCOS.blocos[1].slug}.mp4`), depois, depois);
    assert.equal(cap(le()).etapas.juntar, 'antigo'); const mais = new Date(Date.now() + 120000); fs.utimesSync(completo, mais, mais); assert.equal(cap(le()).etapas.juntar, 'aprovar');
    marcarCompleto(motor, d, 'mosias-01', true, agora); assert.equal(cap(le()).etapas.juntar, 'pronto');
    // 7. a data no YouTube é do capítulo (o vídeo completo), não de cada parte
    marcarPostado(motor, 'mosias-01', '2027-01-20 18:00', 'programado', agora); assert.deepEqual([...lerPostados(motor).keys()], ['mosias-01']);
    s = le(); assert.equal(cap(s).etapas.publicar, 'programado'); assert.equal(s.resumo.youtube.por, 'capitulo'); assert.equal(s.resumo.youtube.de, 2); assert.equal(s.resumo.youtube.total, 1); assert.equal(s.resumo.youtube.faltam, 1); assert.equal(s.resumo.youtube.proximo.video, 'mosias-01');
    assert.deepEqual(s.rodada.pendencias, ['1 capítulo sem a divisão aprovada', '1 sem juntar', '1 sem data no YouTube']);
    assert.ok(s.itens.every(i => i.youtube === null), 'nenhuma parte ganha data sozinha');
    marcarPostado(motor, 'v002', '2027-01-21 12:00', 'programado', agora); assert.deepEqual([...lerPostados(motor).keys()], ['v002', 'mosias-01'], 'os vídeos vêm antes, em ordem; os capítulos, depois');
    // a cópia publicada leva a pasta padrão do perfil, sem caminho da máquina
    assert.equal(exportar(d, { perfil, agora }).dir, '~/Desktop/vídeos/flovatar-longo');
    // a mesma pasta lida com o perfil dos curtos não tem capítulos nem etapas de capítulo: nada muda para a série curta
    const curto = lerConteudo(d, motor, { deAudio: 1 }, s.itens); assert.equal(curto.capitulos, undefined); assert.deepEqual(Object.keys(curto.historias[0].etapas), ['tema', 'texto', 'audio', 'video', 'short']);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('perfil: a etapa do tema abre a tela dos temas; tela que não existe, ou junto de uma pasta, é recusada', () => {
  const tema = PERFIL_BASE.etapas.find(e => e.k === 'tema'); assert.equal(tema.tela, 'temas'); assert.equal(tema.abrir, 'Abrir temas'); assert.ok(TELAS.includes('temas'));
  const com = troca => conferirPerfil({ ...PERFIL_BASE, etapas: PERFIL_BASE.etapas.map(e => (e.k === 'tema' ? { ...e, ...troca } : e)) });
  assert.throws(() => com({ tela: 'outra' }), /não existe a tela "outra" \(há: temas\)/);
  assert.throws(() => com({ abrir: '' }), /"abrir" da etapa tema/);
  assert.throws(() => com({ pasta: 'textos' }), /tem "pasta" e "tela"/);
  // quem não tem tela continua como era
  for (const e of PERFIL_BASE.etapas.filter(x => x.k !== 'tema')) assert.equal(e.tela, undefined);
});

test('página: o botão da tela abre uma aba nova no app que abre abas, e nesta mesma aba fora dele', () => {
  const js = fs.readFileSync(fileURLToPath(new URL('../video-flovatar/ui/app.js', import.meta.url)), 'utf8');
  assert.match(js, /const TELAS = \{ temas: \{ caminho: '\/temas', titulo: 'Temas' \} \};/, 'a tela e o endereço dela (o servidor responde em /<tela>)');
  assert.match(js, /COM_ABAS = \/\\bMeuBotAbas\\\/\\d\/\.test\(navigator\.userAgent\)/, 'o app diz que abre abas pelo user-agent');
  assert.match(js, /if \(COM_ABAS\) window\.open\(`\/__meu-bot\/acao\?acao=aba&caminho=\$\{encodeURIComponent\(t\.caminho\)\}&titulo=\$\{encodeURIComponent\(t\.titulo\)\}`\); else location\.assign\(t\.caminho\);/);
  assert.match(js, /COM_ABAS \? null : el\('p', \{\}, el\('a', \{ href: '\/' \}, '← Voltar ao painel'\)\)/, 'fora do app que abre abas há o caminho de volta');
  assert.match(js, /e\.tela && TELAS\[e\.tela\] \? el\('div', \{ class: 'etapa-pasta' \}, botaoTela\(e\)\)/, 'o cartão da etapa ganha o botão');
});
