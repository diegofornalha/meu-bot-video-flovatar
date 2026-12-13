// A máquina de etapas do Estúdio sem o Claude: o agente, as ferramentas e o ffmpeg são de mentira (deps), o motor é uma
// pasta temporária. Confere o caminho inteiro (entrada → planos → construção com auditoria → revisão → folha de teste →
// render → entrega), a lição indo para as REGRAS-CURTAS dos DADOS (nunca do motor), parar, continuar e a trava do motor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarEstudio } from '../video-flovatar/estudio/estudio.mjs';
import { validaPlanos, validaRevisao, errosDaAuditoria, anotarLicao, argsDoAgente, lancadores, FERRAMENTAS, PROIBIDAS, ARQUIVOS_DA_CENA } from '../video-flovatar/estudio/prompts.mjs';
import { linhaDoTempo } from '../video-flovatar/lib/tempos.js';

const TEMPOS = { title: 't', timestamps: 'o rei consola zaraenla como a mãe consola o filho e o povo se alegra muito'.split(' ').map((w, i) => ({ word: w, start: i * 0.8, end: i * 0.8 + 0.6 })) };
const PLANOS = { resumo: 'r', elenco: [{ nome: 'benjamim', quem: 'Rei Benjamim' }], cenarios: ['fundo-zaraenla'], chaves: ['consola', 'alegra'],
  planos: [{ cena: '01 consola', ate: 'como', palavra: 'consola', foco: ['benjamim'], enquadre: 'dupla', acao: 'a', camera: 'c' }, { cena: '02 mae', ate: 'povo', foco: [], enquadre: 'voando', acao: 'b' }, { cena: '03 alegra', palavra: 'alegra', acao: 'c' }] };

function motorFalso() {
  const m = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-'));
  for (const d of ['lib', 'tools', 'modelo', 'pecas', 'personagens']) fs.mkdirSync(path.join(m, d));
  fs.writeFileSync(path.join(m, 'lib', 'x.js'), '// lib'); fs.writeFileSync(path.join(m, 'tools', 'audit.mjs'), '// t'); fs.writeFileSync(path.join(m, 'tools', 'folha.mjs'), '// f');
  fs.writeFileSync(path.join(m, 'modelo', 'main.js'), '// modelo'); fs.writeFileSync(path.join(m, 'modelo', 'usa.json'), '{}'); fs.writeFileSync(path.join(m, 'pecas', 'trono.svg'), '<g/>'); fs.writeFileSync(path.join(m, 'personagens', 'rei.json'), '{}');
  for (const f of ['CONTRATO.md', 'MANUAL.md']) fs.writeFileSync(path.join(m, f), `# ${f}`);
  fs.writeFileSync(path.join(m, 'REGRAS-CURTAS.md'), '# Regras curtas\n1. regra\n');
  return m;
}

function montar({ auditorias = ['ok'], revisoes = [{ veredito: 'aprovado', problemas: [] }], agenteExtra } = {}) {
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'dados-')), motor = motorFalso(), chamadas = [], ferr = [];
  let ia = 0, ir = 0;
  const deps = { dados, motor, log: () => {}, opcao: (k, d) => d, lista: () => '# catálogo de teste\n',
    converterAudio: async (ent, saida) => { fs.writeFileSync(saida, 'mp3'); return 15; },
    agente: async (prompt, o) => { chamadas.push({ prompt, ...o });
      if (agenteExtra) await agenteExtra(prompt, o);
      if (/REVISOR/.test(prompt)) return { texto: JSON.stringify(revisoes[Math.min(ir++, revisoes.length - 1)]), sessao: o.sessao };
      if (o.ferramentas === FERRAMENTAS.planos) return { texto: '```json\n' + JSON.stringify(PLANOS) + '\n```', sessao: o.sessao };
      fs.writeFileSync(path.join(o.cwd, 'main.js'), `// cena ${chamadas.length}`); fs.writeFileSync(path.join(o.cwd, 'usa.json'), '{}'); return { texto: 'feito', sessao: o.sessao || 'sessao-construtor' }; },
    ferramenta: async (nome, args) => { ferr.push([nome, ...args]);
      if (nome === 'audit') { const a = auditorias[Math.min(ia++, auditorias.length - 1)]; return { codigo: a === 'ok' ? 0 : 1, saida: a === 'ok' ? 'OK: 3 cenas' : `01 x\n   ✗ 1.00 benjamim cortado na borda direita\nTOTAL de quadros com problema: 3` }; }
      if (nome === 'folha' || nome === 'render') { const s = args.includes('--saida') ? args[args.indexOf('--saida') + 1] : args[2]; fs.mkdirSync(path.dirname(s), { recursive: true }); fs.writeFileSync(s, 'x'); return { codigo: 0, saida: 'ok' }; }
      if (nome === 'med') return { codigo: 0, saida: 'OK: h264 yuv420p' };
      if (nome === 'voz') { fs.writeFileSync(args[1], JSON.stringify(TEMPOS)); return { codigo: 0, saida: '{"palavras": 17}' }; }
      return { codigo: 1, saida: 'ferramenta desconhecida' }; } };
  return { E: criarEstudio(deps), dados, motor, chamadas, ferr };
}
const espera = async (E, id, etapas, ms = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const p = E.ler(id); if (etapas.includes(p.etapa) && !E.ocupado(id)) return p; await new Promise(r => setTimeout(r, 10)); } throw new Error(`não chegou a ${etapas} (está em ${E.ler(id).etapa}: ${E.ler(id).erro || ''})`); };

test('prompts: permissões — quem planeja e quem revisa não escreve nem roda nada; o construtor só escreve o main.js e o usa.json', () => {
  for (const k of ['planos', 'revisao']) { assert.doesNotMatch(FERRAMENTAS[k], /Write|Edit|Bash/); for (const t of ['Bash', 'Write', 'Edit']) assert.ok(PROIBIDAS[k].split(',').includes(t)); }
  assert.deepEqual(ARQUIVOS_DA_CENA, ['main.js', 'usa.json']);
  assert.ok(FERRAMENTAS.construir.split(',').filter(t => /^(Write|Edit)/.test(t)).every(t => /\(\.?\/?(main\.js|usa\.json)\)$/.test(t)));
  assert.deepEqual(FERRAMENTAS.construir.split(',').filter(t => t.startsWith('Bash')), ['Bash(node audit.mjs:*)', 'Bash(node folha.mjs:*)'], 'Bash só para a auditoria e as folhas');
  for (const d of ['lib', 'pecas', 'personagens', '..']) for (const t of ['Write', 'Edit']) assert.ok(PROIBIDAS.construir.split(',').includes(`${t}(${d}/**)`), `${t} em ${d}/ proibido`);
  for (const t of ['WebSearch', 'WebFetch']) assert.ok(PROIBIDAS.construir.split(',').includes(t));
});

test('argsDoAgente: dontAsk sempre (o --allowedTools vale mesmo com bypassPermissions nas configurações da máquina)', () => {
  const a = argsDoAgente({ ferramentas: FERRAMENTAS.construir, proibidas: PROIBIDAS.construir, sessao: 's1', retomar: true });
  assert.equal(a[a.indexOf('--permission-mode') + 1], 'dontAsk');
  assert.ok(!a.includes('--dangerously-skip-permissions'));
  assert.deepEqual(a.slice(a.indexOf('--resume'), a.indexOf('--resume') + 2), ['--resume', 's1']);
  assert.equal(a[a.indexOf('--allowedTools') + 1], FERRAMENTAS.construir);
});

test('validaPlanos: palavras do JSON, ordem, duração mínima', () => {
  const TL = linhaDoTempo(TEMPOS), v = validaPlanos(PLANOS, TL);
  assert.equal(v.planos.length, 3); assert.equal(v.planos[0].fim, TL.palavra('como')); assert.equal(v.planos[2].fim, TL.DUR);
  assert.deepEqual(v.planos.map(p => p.enquadre), ['dupla', 'livre', 'livre'], 'enquadre desconhecido vira livre');
  assert.throws(() => validaPlanos({ planos: [{ ate: 'dinossauro' }, {}] }, TL), /não está no JSON/);
  assert.throws(() => validaPlanos({ planos: [{ ate: 'povo' }, { ate: 'como' }, {}] }, TL), /termina antes/);
  assert.throws(() => validaPlanos({ planos: [{ ate: 0.3 }, {}] }, TL), /mínimo/);
  assert.throws(() => validaPlanos({ planos: [{ cena: 'a' }, { cena: 'b' }] }, TL), /não diz onde termina/);
});

test('validaRevisao, errosDaAuditoria e anotarLicao', () => {
  assert.equal(validaRevisao({ veredito: 'aprovado', problemas: [{ problema: 'x' }] }).veredito, 'reprovado', 'com problema não é aprovado');
  assert.equal(validaRevisao({ veredito: 'aprovado' }).veredito, 'aprovado');
  assert.deepEqual(errosDaAuditoria('OK: nenhum'), { ok: true, total: 0, erros: [] });
  const a = errosDaAuditoria('x\n   ✗ 1.0 cortado\nTOTAL de quadros com problema: 4'); assert.equal(a.ok, false); assert.equal(a.total, 4); assert.equal(a.erros.length, 1);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'r-')), 'R.md'); fs.writeFileSync(f, '# R\n');
  assert.ok(anotarLicao(f, 'mão nunca na cintura', { titulo: 'Isaías' })); assert.ok(anotarLicao(f, 'outra'));
  const t = fs.readFileSync(f, 'utf8'); assert.equal(t.match(/## Lições do Estúdio/g).length, 1); assert.match(t, /Isaías:\*\* mão nunca na cintura/);
  assert.equal(anotarLicao(f, '   '), false);
});

test('o caminho inteiro: planos → construção (auditoria reprova 1×) → revisão (reprova 1×, lição) → teste → render → entrega', async () => {
  const { E, dados, motor, chamadas, ferr } = montar({ auditorias: ['erro', 'ok', 'ok'], revisoes: [{ veredito: 'reprovado', problemas: [{ t: '2.1', problema: 'mão na cintura', correcao: 'mão no peito' }], licao: 'mão na altura do quadril parece mão na cintura' }, { veredito: 'aprovado', problemas: [] }] });
  const p = E.acoes.novo({ titulo: 'Mosias 8', nota: 'alegria' });
  assert.equal(p.etapa, 'esperando-audio');
  assert.throws(() => E.acoes.comecar(p.id), /envie o áudio/);
  await E.acoes.audio(p.id, '/x.wav'); E.acoes.tempos(p.id, TEMPOS); E.acoes.comecar(p.id);
  let q = await espera(E, p.id, ['planos']);
  assert.equal(q.planos.planos.length, 3); assert.ok(!ferr.some(f => f[0] === 'voz'), 'com o JSON enviado, ninguém ouve o áudio');
  E.acoes.aprovarPlanos(p.id);
  q = await espera(E, p.id, ['teste']);
  assert.equal(q.revisoes.length, 2, JSON.stringify(q.revisoes.map(r => [r.rodada, r.veredito]))); assert.equal(q.revisoes[0].veredito, 'reprovado'); assert.equal(q.revisoes[1].veredito, 'aprovado');
  const cena = E.cenaDe(p.id);
  for (const f of ['main.js', 'usa.json', 'tempos.json', 'planos.json', 'CONTRATO.md', 'MANUAL.md', 'REGRAS-CURTAS.md', 'catalogo.txt', 'audit.mjs', 'folha.mjs']) assert.ok(fs.existsSync(path.join(cena, f)), f);
  for (const d of ['lib', 'pecas', 'personagens', 'modelo']) assert.ok(fs.lstatSync(path.join(cena, d)).isSymbolicLink(), d);
  assert.match(fs.readFileSync(path.join(cena, 'audit.mjs'), 'utf8'), /"--dur", "15\.800"/, 'a auditoria recebe a duração do áudio + 0,8 s');
  assert.ok(ferr.filter(f => f[0] === 'audit').every(f => f.includes('--dur') && f.includes('15.800')));
  assert.match(fs.readFileSync(path.join(dados, 'REGRAS-CURTAS.md'), 'utf8'), /parece mão na cintura/, 'a lição vai para as regras dos DADOS');
  assert.doesNotMatch(fs.readFileSync(path.join(motor, 'REGRAS-CURTAS.md'), 'utf8'), /cintura/, 'e nunca para as do motor');
  const construtores = chamadas.filter(c => c.ferramentas === FERRAMENTAS.construir);
  assert.equal(construtores.length, 3, 'construir + corrigir a auditoria + corrigir a revisão');
  assert.ok(construtores.slice(1).every(c => c.retomar && c.sessao === construtores[0].sessao), 'as correções continuam a sessão do construtor');
  assert.match(construtores[2].prompt, /mão na cintura → mão no peito/);
  const revisores = chamadas.filter(c => /REVISOR/.test(c.prompt));
  assert.ok(revisores.every(c => c.proibidas === PROIBIDAS.revisao && !c.retomar), 'o revisor é sempre um agente novo, só de leitura');
  assert.ok(ferr.some(f => f[0] === 'folha' && f.includes('--fps') && f.includes('15')) && ferr.some(f => f[0] === 'folha' && f.includes('30')), 'tiras a 15 e a 30 fps');
  assert.ok(fs.existsSync(E.pasta(p.id, q.teste.arquivo)));
  E.acoes.aprovarTeste(p.id);
  q = await espera(E, p.id, ['pronto']);
  assert.equal(q.video, 'v1.mp4'); assert.ok(fs.existsSync(q.entregue)); assert.ok(q.entregue.startsWith(path.join(dados, 'entregas')));
  assert.ok(ferr.some(f => f[0] === 'med' && f.includes('--audio')));
});

test('sem o JSON de tempos, o áudio é ouvido (voz.py); auditoria que nunca passa vira erro e Continuar retoma', async () => {
  const { E } = montar({ auditorias: ['erro'] });
  const p = E.acoes.novo({ titulo: 'Sem tempos' }); await E.acoes.audio(p.id, '/x.wav'); E.acoes.comecar(p.id);
  await espera(E, p.id, ['planos']);
  assert.ok(fs.existsSync(E.pasta(p.id, 'tempos.json')));
  E.acoes.aprovarPlanos(p.id);
  const q = await espera(E, p.id, ['erro']);
  assert.match(q.erro, /não passou na auditoria em 3 tentativas/);
  assert.deepEqual(E.proximoPasso(q), { tipo: 'revisar' }, 'a cena existe: Continuar volta à auditoria e à revisão');
});

test('o agente que mexe no motor é barrado', async () => {
  const { E } = montar({ agenteExtra: async (prompt, o) => { if (o.ferramentas === FERRAMENTAS.construir) fs.appendFileSync(path.join(o.cwd, 'personagens', 'rei.json'), ' '); } });
  const p = E.acoes.novo({ titulo: 'Motor' }); await E.acoes.audio(p.id, '/x.wav'); E.acoes.tempos(p.id, TEMPOS); E.acoes.comecar(p.id);
  await espera(E, p.id, ['planos']); E.acoes.aprovarPlanos(p.id);
  assert.match((await espera(E, p.id, ['erro'])).erro, /mexeu no motor/);
});

test('parar no meio: o agente é interrompido e o projeto volta a um estado de onde se continua', async () => {
  let solta;
  const { E } = montar({ agenteExtra: (prompt, o) => o.ferramentas === FERRAMENTAS.planos && !/REVISOR/.test(prompt) ? new Promise((ok, falha) => { solta = ok; o.sinal.addEventListener('abort', () => falha(new Error('abortado'))); }) : null });
  const p = E.acoes.novo({ titulo: 'Parar' }); await E.acoes.audio(p.id, '/x.wav'); E.acoes.tempos(p.id, TEMPOS); E.acoes.comecar(p.id);
  const t0 = Date.now(); while (E.ler(p.id).etapa !== 'planos-criando' && Date.now() - t0 < 3000) await new Promise(r => setTimeout(r, 10));
  assert.equal(E.acoes.parar(p.id), true);
  const q = await espera(E, p.id, ['parado']);
  assert.equal(q.erro, null); assert.deepEqual(E.proximoPasso(q), { tipo: 'planos' });
  assert.equal(E.acoes.parar(p.id), false, 'parado não para de novo');
});

test('lancadores: sem a duração do áudio, a auditoria roda sem --dur', () => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'lanca-')); lancadores(c, '/motor');
  assert.doesNotMatch(fs.readFileSync(path.join(c, 'audit.mjs'), 'utf8'), /--dur/); assert.match(fs.readFileSync(path.join(c, 'folha.mjs'), 'utf8'), /tools\/folha\.mjs/);
});
