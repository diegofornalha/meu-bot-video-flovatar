import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG, cfgDaRodada, classeComJa, classificar, decidir, folga, janelaDeLimite, ordenarFila, reservasDoLog, feitosDeSempre } from './maestro-core.mjs';

const MIN = 60e3;
const T = 1e12;
const v = (o) => ({ v: 'v168', conv: 'c1', ocupada: false, pronto: false, travado: false, classe: 'fim', ultimoEnvio: T - 60 * MIN, envios: 0, ...o });

test('classificar', () => {
  assert.equal(classificar(null), 'vazia');
  assert.equal(classificar({ de: 'pessoa', texto: 'Continue' }), 'falhou');
  assert.equal(classificar({ de: 'agente', texto: 'ok\n\n[erro agente: limite de uso da conta (five_hour)]' }), 'limite');
  assert.equal(classificar({ de: 'agente', texto: 'x [erro agente: todas as contas do Claude estão no limite; a próxima volta às 08:20]\n' }), 'limite');
  assert.equal(classificar({ de: 'agente', texto: 'x\n[erro agente: a CLI caiu]' }), 'erro');
  assert.equal(classificar({ de: 'agente', texto: 'Terminei o plano 3. [erro antigo] e segui.' }), 'fim');
  // O corte de tempo do app (texto do backend-colima/limite-turno.js) não é limite de conta nem erro comum.
  assert.equal(classificar({ de: 'agente', texto: 'Rodando a auditoria…\n\n[erro agente: o trabalho passou de 2 h numa mensagem só e foi encerrado. Mande "continua" para eu seguir de onde parei.]' }), 'corte');
  assert.equal(classificar({ de: 'agente', texto: 'x\n[erro agente: o trabalho passou de 1 h 30 min numa mensagem só e foi encerrado. Mande "continua" para eu seguir de onde parei.]' }), 'corte');
  assert.equal(classificar({ de: 'agente', texto: 'x\n[erro agente: o Claude Code ficou 15 min sem dar sinal e foi encerrado. Mande "continua" para eu seguir de onde parei.]' }), 'erro');
});

test('ocupada: não mexe', () => {
  const r = decidir({ agora: T, videos: [v({ ocupada: true })] });
  assert.deepEqual(r.acoes, []);
});

test('pronto libera a vaga e abre o próximo', () => {
  const r = decidir({ agora: T, videos: [v({ pronto: true })], fila: ['v177'] });
  assert.deepEqual(r.acoes.map((a) => [a.tipo, a.v]), [['abrir', 'v177']]);
});

test('parou sem terminar: continua depois da espera, não antes', () => {
  assert.equal(decidir({ agora: T, videos: [v({ ultimoEnvio: T - 14 * MIN })] }).acoes.length, 0);
  const r = decidir({ agora: T, videos: [v({ ultimoEnvio: T - 15 * MIN })] });
  assert.deepEqual(r.acoes.map((a) => a.tipo), ['continuar']);
});

test('teto de envios sem progresso trava o vídeo', () => {
  const r = decidir({ agora: T, videos: [v({ envios: CFG.maxEnvios })] });
  assert.deepEqual(r.acoes.map((a) => a.tipo), ['travar']);
});

test('limite: uma sonda só, e nada de conversa nova', () => {
  const vs = [v({ v: 'v166', conv: 'a', classe: 'limite' }), v({ v: 'v167', conv: 'b', classe: 'limite', ultimoEnvio: T - 90 * MIN })];
  const r = decidir({ agora: T, videos: vs, fila: ['v177'] });
  assert.deepEqual(r.acoes.map((a) => [a.tipo, a.v]), [['continuar', 'v167']]);
  assert.equal(r.limite.ultimaSonda, T);
});

test('limite: antes de 20 min da última sonda, espera', () => {
  const vs = [v({ classe: 'falhou', ultimoEnvio: T - 10 * MIN }), v({ v: 'v167', conv: 'b', classe: 'limite' })];
  const r = decidir({ agora: T, videos: vs, limite: { vistoEm: T - 30 * MIN, ultimaSonda: T - 10 * MIN } });
  assert.deepEqual(r.acoes, []);
});

test('limite: a sonda está respondendo, então libera as outras', () => {
  const vs = [
    v({ v: 'v166', conv: 'a', ocupada: true, ultimoEnvio: T - 5 * MIN }),
    v({ v: 'v167', conv: 'b', classe: 'limite' }), v({ v: 'v168', conv: 'c', classe: 'limite' }), v({ v: 'v172', conv: 'd', classe: 'limite' }),
  ];
  const r = decidir({ agora: T, videos: vs, limite: { vistoEm: T - 30 * MIN, ultimaSonda: T - 5 * MIN } });
  assert.deepEqual(r.acoes.map((a) => `${a.tipo} ${a.v} ${a.motivo}`), ['continuar v167 o limite liberou', 'continuar v168 o limite liberou', 'continuar v172 o limite liberou']);
});

test('sem conversa em limite, o registro de limite some', () => {
  const r = decidir({ agora: T, videos: [v({ ocupada: true })], limite: { vistoEm: 1, ultimaSonda: 1 } });
  assert.equal(r.limite, null);
});

test('com a conversa antiga trabalhando, não abre nada', () => {
  assert.deepEqual(decidir({ agora: T, legadoAtivo: true, fila: ['v177'] }).acoes, []);
  assert.equal(decidir({ agora: T, legadoAtivo: false, fila: ['v177'] }).acoes[0].tipo, 'abrir');
});

test('respeita o número de vagas', () => {
  const vs = ['a', 'b', 'c', 'd'].map((c, i) => v({ v: `v16${i}`, conv: c, ocupada: true }));
  assert.deepEqual(decidir({ agora: T, videos: vs, fila: ['v177'] }).acoes, []);
});

test('logo depois de um envio, dá o respiro antes de julgar', () => {
  const r = decidir({ agora: T, videos: [v({ classe: 'falhou', ultimoEnvio: T - 1 * MIN })] });
  assert.deepEqual(r.acoes, []);
  assert.equal(r.limite, null);
});

test('ordem da fila: perto do fim primeiro, novos depois, repetidos por último', () => {
  const etapas = { v169: { etapa: 'planos' }, v168: { etapa: 'correcao' }, v159: { etapa: 'revisao' } };
  assert.deepEqual(ordenarFila(['v171', 'v180', 'v169', 'v177', 'v168', 'v159'], etapas, ['v171']), ['v159', 'v168', 'v169', 'v177', 'v180', 'v171']);
  assert.deepEqual(ordenarFila(['v011', 'v009', 'v010'], {}), ['v009', 'v010', 'v011'], 'sem repetidos, os novos saem na ordem da narração');
});

test('o teto de vagas vale para os "continue": com todas paradas, retoma só até o teto', () => {
  const cfg = { ...CFG, vagas: 3, maxAcoes: 9 };
  const paradas = ['v1', 'v2', 'v3', 'v4', 'v5'].map((n, i) => v({ v: n, conv: `c${i}` }));
  const r = decidir({ agora: T, cfg, videos: paradas, fila: ['v9'] });
  assert.deepEqual(r.acoes.map((a) => `${a.tipo} ${a.v}`), ['continuar v1', 'continuar v2', 'continuar v3']);
  // duas já respondem: sobra uma vaga, e nada de conversa nova
  const r2 = decidir({ agora: T, cfg, videos: [v({ v: 'v1', ocupada: true }), v({ v: 'v2', ocupada: true }), ...paradas.slice(2)], fila: ['v9'] });
  assert.deepEqual(r2.acoes.map((a) => `${a.tipo} ${a.v}`), ['continuar v3']);
  // a que acabou de receber envio conta como trabalhando, mesmo sem aparecer ocupada ainda
  const r3 = decidir({ agora: T, cfg, videos: [v({ v: 'v1', ocupada: true }), v({ v: 'v2', ocupada: true }), v({ v: 'v3', ultimoEnvio: T - MIN }), ...paradas.slice(3)], fila: [] });
  assert.deepEqual(r3.acoes, []);
});

test('limite liberado: além das que pararam no limite, retoma as que pararam sem o aviso', () => {
  const cfg = { ...CFG, vagas: 6, maxAcoes: 9 };
  const vs = [
    v({ v: 'v166', conv: 'a', ocupada: true, ultimoEnvio: T - 5 * MIN }),
    v({ v: 'v167', conv: 'b', classe: 'limite' }), v({ v: 'v168', conv: 'c', classe: 'fim' }), v({ v: 'v172', conv: 'd', classe: 'fim' }),
  ];
  const r = decidir({ agora: T, cfg, videos: vs, limite: { vistoEm: T - 30 * MIN, ultimaSonda: T - 5 * MIN } });
  assert.deepEqual(r.acoes.map((a) => `${a.v} ${a.motivo}`), ['v167 o limite liberou', 'v168 parou sem terminar', 'v172 parou sem terminar']);
  // sem ninguém respondendo, continua valendo: uma sonda só e as outras esperam
  const r2 = decidir({ agora: T, cfg, videos: vs.slice(1), limite: { vistoEm: T - 30 * MIN, ultimaSonda: T - 5 * MIN } });
  assert.deepEqual(r2.acoes, []);
});

test('folga: memória do app, espera por memória, este computador e medida sem resposta', () => {
  const mac = { cpuOcioso: 50, memLivre: 40 };
  assert.equal(folga({ app: { mb: 4000, apertoMb: 9216, pressao: 0 }, mac }), null);
  assert.equal(folga({ app: undefined, mac }), null); // máquina do app não configurada: não freia
  assert.deepEqual(folga({ app: null, mac }), { motivo: 'a máquina do app não respondeu à medida', grave: false });
  assert.equal(folga({ app: { mb: 7373, apertoMb: 9216, pressao: 0 }, mac }).grave, true); // 80% do teto de aperto
  assert.equal(folga({ app: { mb: 7372, apertoMb: 9216, pressao: 0 }, mac }), null);
  assert.equal(folga({ app: { mb: 1000, apertoMb: 9216, pressao: 10 }, mac }).grave, true);
  assert.equal(folga({ app: { mb: 9000, apertoMb: 0, pressao: 0 }, mac }), null); // sem teto (memory.high = max)
  assert.equal(folga({ app: undefined, mac: { cpuOcioso: 50, memLivre: 9 } }).grave, false);
  assert.equal(folga({ app: undefined, mac: { cpuOcioso: 7, memLivre: 40 } }).grave, false);
  assert.equal(folga({ app: undefined, mac: { cpuOcioso: NaN, memLivre: NaN } }), null); // medida ilegível não freia
});

test('sem folga: não abre conversa nova, mas manda "continue"; com a memória do app apertada, nem isso', () => {
  const videos = [v({ v: 'v168', conv: 'c1' })];
  const leve = decidir({ agora: T, videos, fila: ['v177'], freio: { motivo: 'x', grave: false } });
  assert.deepEqual(leve.acoes.map((a) => [a.tipo, a.v]), [['continuar', 'v168']]);
  const grave = decidir({ agora: T, videos, fila: ['v177'], freio: { motivo: 'x', grave: true } });
  assert.deepEqual(grave.acoes, []);
  // No limite, a sonda também espera a memória.
  const lim = decidir({ agora: T, videos: [v({ classe: 'limite' })], freio: { motivo: 'x', grave: true } });
  assert.deepEqual(lim.acoes, []);
  // E o teto de envios sem progresso continua travando o vídeo.
  const preso = decidir({ agora: T, videos: [v({ envios: CFG.maxEnvios })], freio: { motivo: 'x', grave: true } });
  assert.deepEqual(preso.acoes.map((a) => a.tipo), ['travar']);
});

test('reserva: o log do app diz quais respostas vieram do modelo de reserva e se foi por limite, em linhas ou em JSON', () => {
  const linha = (hora, conv, para = 'ollama-local') => `${hora} fallback ${conv}: agente falhou (o Claude Code Global está no limite até 22:20; quem tem conta própria segue por ela); respondendo com ${para}`;
  const corte = (hora, conv) => `${hora} fallback ${conv}: agente falhou (o trabalho passou de 2 h numa mensagem só e foi encerrado. Mande "continua" para eu seguir de onde parei.); respondendo com ollama-local`;
  const log = [linha('2026-12-21T22:08:34.044Z', 'c1'), '2026-12-21T22:09:00.000Z [depuracao] terminal /log ok 13 ms: leu o log · 7 linha(s) com "fallback"', linha('2026-12-21T22:16:20.065Z', 'c2'), linha('2026-12-21T22:20:21.136Z', 'c1'), corte('2026-12-22T00:22:22.888Z', 'c3')];
  const r = reservasDoLog(log.join('\n'));
  assert.deepEqual([...r.keys()].sort(), ['c1', 'c2', 'c3']);
  assert.deepEqual(r.get('c1'), { em: Date.parse('2026-12-21T22:20:21.136Z'), limite: true }); // a mais recente de cada conversa
  // O corte de 2 h (motivo com aspas) também é resposta de reserva, mas não é limite de uso.
  assert.deepEqual(r.get('c3'), { em: Date.parse('2026-12-22T00:22:22.888Z'), limite: false });
  // O mesmo log vindo como JSON (lista, ou texto separado por vírgula): as aspas chegam escapadas.
  const j = reservasDoLog(JSON.stringify({ linhas: log }));
  assert.equal(j.get('c2').em, Date.parse('2026-12-21T22:16:20.065Z')); assert.deepEqual(j.get('c3'), r.get('c3'));
  assert.equal(reservasDoLog(JSON.stringify(log.join(','))).size, 3);
  // Uma linha sem "respondendo com" (troca de conta: a conversa segue no Claude) não empresta a da linha seguinte.
  const troca = '2026-12-21T22:08:34.044Z fallback c9: conta "A" no limite de uso; a conversa continua na conta "B"';
  assert.equal(reservasDoLog(troca).size, 0);
  assert.deepEqual([...reservasDoLog([troca, linha('2026-12-21T22:10:00.000Z', 'c1')].join(',')).keys()], ['c1']);
  assert.equal(reservasDoLog('').size, 0); assert.equal(reservasDoLog(null).size, 0);
});

test('reserva: resposta do modelo de reserva é limite, e uma conversa ocupada com ele não libera as outras', () => {
  // Duas paradas com resposta de reserva (classe limite): só a sonda, de 20 em 20 min, e nada de conversa nova.
  const videos = [v({ v: 'v162', conv: 'c1', classe: 'limite', reserva: true, ultimoEnvio: T - 16 * 60e3 }), v({ v: 'v164', conv: 'c2', classe: 'limite', reserva: true, ultimoEnvio: T - 15 * 60e3 })];
  const r1 = decidir({ agora: T, videos, fila: ['v182'] });
  assert.deepEqual(r1.acoes.map((a) => [a.tipo, a.v, a.motivo]), [['continuar', 'v162', 'sonda: ver se o limite liberou']]);
  assert.deepEqual(decidir({ agora: T + 3 * 60e3, videos, fila: ['v182'], limite: r1.limite }).acoes, []);
  // A sonda foi respondida pelo modelo de reserva (ocupada por um instante): o limite continua.
  const sondada = [v({ v: 'v162', conv: 'c1', ocupada: true, reserva: true, ultimoEnvio: T + 60e3 }), videos[1]];
  assert.deepEqual(decidir({ agora: T + 3 * 60e3, videos: sondada, fila: ['v182'], limite: r1.limite }).acoes, []);
  // Respondida pelo Claude: liberou, e a outra recebe o "continue".
  const liberada = [v({ v: 'v162', conv: 'c1', ocupada: true, reserva: false, ultimoEnvio: T + 60e3 }), videos[1]];
  assert.deepEqual(decidir({ agora: T + 3 * 60e3, videos: liberada, fila: [], limite: r1.limite }).acoes.map((a) => [a.tipo, a.v, a.motivo]), [['continuar', 'v164', 'o limite liberou']]);
});

test('janela de limite: o log diz até que hora (UTC) a conta está no limite; vale a linha mais recente', () => {
  const l = (hora, ate) => `${hora} fallback c1: agente falhou (o Claude Code Global está no limite até ${ate}; quem tem conta própria segue por ela); respondendo com ollama-local`;
  assert.deepEqual(janelaDeLimite(l('2026-12-21T22:10:45.930Z', '22:20')), { visto: Date.parse('2026-12-21T22:10:45.930Z'), ate: Date.parse('2026-12-21T22:20:00Z') });
  // Hora menor que a da linha: é a do dia seguinte.
  assert.equal(janelaDeLimite(l('2026-12-21T23:41:34.344Z', '02:00')).ate, Date.parse('2026-12-22T02:00:00Z'));
  const varias = [l('2026-12-21T22:10:45.930Z', '22:20'), l('2026-12-22T00:41:34.344Z', '02:00'),
    '2026-12-22T00:50:00.000Z fallback c3: agente falhou (o trabalho passou de 2 h numa mensagem só e foi encerrado. Mande "continua" para eu seguir de onde parei.); respondendo com ollama-local',
    '2026-12-22T00:41:33.301Z fallback c2: Opus falhou (limite de uso da conta; o Sonnet 5.5 segue por 60 min); respondendo com Sonnet 5.5'];
  assert.deepEqual(janelaDeLimite(JSON.stringify({ linhas: varias })), { visto: Date.parse('2026-12-22T00:41:34.344Z'), ate: Date.parse('2026-12-22T02:00:00Z') });
  // Sem a hora na linha, vale 1 h.
  const semHora = '2026-12-22T00:41:34.000Z fallback c1: agente falhou (todas as contas estão no limite); respondendo com ollama-local';
  assert.equal(janelaDeLimite(semHora).ate, Date.parse('2026-12-22T01:41:34.000Z'));
  assert.equal(janelaDeLimite(varias[2]), null); assert.equal(janelaDeLimite(''), null); assert.equal(janelaDeLimite(null), null);
});

test('janela de limite: dentro dela não sai "continue", nem conversa nova, nem trava; só a sonda, que não conta', () => {
  const janela = { visto: T - 30 * MIN, ate: T + 50 * MIN };
  // Paradas há muito, com a resposta do modelo de reserva na conversa (parece "parou sem terminar" ou erro), uma já no teto de envios.
  const videos = [v({ v: 'v161', conv: 'a', classe: 'erro', ultimoEnvio: T - 40 * MIN }), v({ v: 'v162', conv: 'b', classe: 'fim', ultimoEnvio: T - 60 * MIN, envios: CFG.maxEnvios }), v({ v: 'v164', conv: 'c', classe: 'fim', ultimoEnvio: T - 50 * MIN })];
  // Antes de 10 min da abertura da janela: nada.
  assert.deepEqual(decidir({ agora: janela.visto + 9 * MIN, videos, fila: ['v182'], janela }).acoes, []);
  const r = decidir({ agora: T, videos, fila: ['v182'], janela });
  assert.deepEqual(r.acoes, [{ tipo: 'continuar', v: 'v162', conv: 'b', motivo: 'sonda: ver se o limite liberou', sonda: true }]);
  assert.deepEqual(r.limite, { vistoEm: janela.visto, ultimaSonda: T });
  assert.deepEqual(decidir({ agora: T + 9 * MIN, videos, fila: ['v182'], janela, limite: r.limite }).acoes, []);
  assert.equal(decidir({ agora: T + 10 * MIN, videos, fila: ['v182'], janela, limite: r.limite }).acoes.length, 1);
  // Com a memória do app apertada, nem a sonda.
  assert.deepEqual(decidir({ agora: T, videos, janela, freio: { motivo: 'x', grave: true } }).acoes, []);
});

test('janela de limite: a sonda ocupada bem depois do envio é o Claude (liberou antes da hora); a reserva, que responde logo, não libera', () => {
  const janela = { visto: T - 30 * MIN, ate: T + 50 * MIN };
  const paradas = [v({ v: 'v164', conv: 'c', classe: 'fim', ultimoEnvio: T - 50 * MIN }), v({ v: 'v169', conv: 'd', classe: 'erro', ultimoEnvio: T - 45 * MIN })];
  const lim = { vistoEm: janela.visto, ultimaSonda: T - 4 * MIN };
  // 4 min depois da sonda e ainda ocupada: pode ser a reserva. Espera.
  const cedo = decidir({ agora: T, videos: [v({ v: 'v162', conv: 'b', ocupada: true, ultimoEnvio: T - 4 * MIN }), ...paradas], fila: ['v182'], janela, limite: lim });
  assert.deepEqual(cedo.acoes, []); assert.equal(cedo.janelaLiberada, null);
  // 8 min e ocupada: liberou. As paradas voltam, a vaga que sobra abre o próximo e a marca fica para as rodadas seguintes.
  const r = decidir({ agora: T, videos: [v({ v: 'v162', conv: 'b', ocupada: true, ultimoEnvio: T - 8 * MIN }), ...paradas], fila: ['v182'], janela, limite: lim });
  assert.equal(r.janelaLiberada, janela.visto);
  assert.deepEqual(r.acoes.map((a) => [a.tipo, a.v, a.sonda]), [['continuar', 'v164', undefined], ['continuar', 'v169', undefined], ['abrir', 'v182', undefined]]);
  // Conversa ocupada desde antes da janela (um turno que já corria) não prova nada.
  assert.equal(decidir({ agora: T, videos: [v({ v: 'v174', conv: 'e', ocupada: true, ultimoEnvio: T - 90 * MIN }), ...paradas], janela, limite: lim }).janelaLiberada, null);
  // Com a marca, a janela não segura mais, mesmo sem nenhuma ocupada.
  assert.equal(decidir({ agora: T, videos: paradas, janela, janelaLiberada: janela.visto }).acoes.length, 2);
  // Passada a hora, segue normal; uma janela nova (outro visto) volta a segurar.
  assert.equal(decidir({ agora: janela.ate, videos: paradas, janela }).acoes.length, 2);
  assert.deepEqual(decidir({ agora: T, videos: paradas, janela: { visto: T - 2 * MIN, ate: T + 60 * MIN }, janelaLiberada: janela.visto }).acoes, []);
});


test('feito uma vez, feito para sempre: commit, postado ou mp4 antigo; quem está em produção com mp4 ainda não', () => {
  assert.deepEqual(feitosDeSempre({ antes: ['v7'], commits: ['v66', 'v7'], postados: ['v5', 'v6', 'lixo'], comMp4: ['v120', 'v141'], etapas: { v141: { etapa: 'construindo' } } }), ['v5', 'v6', 'v7', 'v66', 'v120']);
  assert.deepEqual(feitosDeSempre(), []);
  assert.deepEqual(feitosDeSempre({ antes: ['v9'], etapas: null }), ['v9'], 'a lista só cresce');
});

test('o envio que não virou resposta (falhou) não é limite: reenvia já, não segura as outras e nunca trava', () => {
  // Uma falhou e uma parada comum: antes, a falhou punha tudo em "limite" (uma sonda a cada 20 min).
  const r = decidir({ agora: T, videos: [v({ v: 'v163', conv: 'a', classe: 'falhou', ultimoEnvio: T - 4 * MIN, envios: 1 }), v({ v: 'v171', conv: 'b' })], fila: [] });
  assert.equal(r.limite, null);
  assert.deepEqual(r.acoes.map((a) => `${a.tipo} ${a.v} ${a.motivo}`), ['continuar v163 o envio não virou resposta', 'continuar v171 parou sem terminar']);
  assert.ok(r.acoes.every((a) => !a.sonda && !a.corte), 'conta como tentativa');
  // Depois de duas tentativas seguidas, o passo do "continue" (15 min); passado o teto, o passo da sonda (20 min), sem travar.
  const f = (envios, min) => decidir({ agora: T, videos: [v({ classe: 'falhou', ultimoEnvio: T - min * MIN, envios })] }).acoes.map((a) => a.tipo);
  assert.deepEqual([f(2, 5), f(2, 15), f(CFG.maxEnvios, 15), f(CFG.maxEnvios, 20), f(CFG.maxEnvios + 9, 20)], [[], ['continuar'], [], ['continuar'], ['continuar']]);
  // Com o erro de limite de verdade em outra conversa, continua valendo o modo limite: uma sonda, e a falhou espera.
  const lim = decidir({ agora: T, videos: [v({ v: 'v163', conv: 'a', classe: 'falhou', ultimoEnvio: T - 4 * MIN }), v({ v: 'v171', conv: 'b', classe: 'limite' })] });
  assert.deepEqual(lim.acoes.map((a) => [a.v, a.sonda]), [['v171', true]]);
});

test('parada geral (o app reabriu): as sete paradas de 22/12 às 17:33 voltam na mesma rodada', () => {
  const cfg = { ...CFG, vagas: 11 };
  // Cinco com o nosso "continue" por último (o app fechou no meio) e duas com a resposta interrompida.
  const paradas = ['v157', 'v163', 'v171', 'v175', 'v179'].map((n, i) => v({ v: n, conv: `c${i}`, classe: 'falhou', ultimoEnvio: T - 4 * MIN, envios: 1 }))
    .concat(['v183', 'v188'].map((n, i) => v({ v: n, conv: `d${i}`, classe: 'fim' })));
  const r = decidir({ agora: T, cfg, videos: paradas, fila: [] });
  assert.equal(r.limite, null);
  assert.deepEqual(r.acoes.map((a) => a.tipo), Array(7).fill('continuar'), 'as sete, mais que o maxAcoes de uma rodada comum');
  assert.ok(7 > CFG.maxAcoes);
  // Com uma trabalhando não é parada geral: vale o teto comum de envios por rodada.
  const comum = decidir({ agora: T, cfg, videos: [v({ v: 'v141', conv: 'z', ocupada: true }), ...paradas], fila: [] });
  assert.equal(comum.acoes.length, CFG.maxAcoes);
  // O teto de vagas e o freio grave (memória do app) continuam valendo na parada geral.
  assert.equal(decidir({ agora: T, cfg: { ...CFG, vagas: 4 }, videos: paradas }).acoes.length, 4);
  assert.deepEqual(decidir({ agora: T, cfg, videos: paradas, freio: { motivo: 'memória do app', grave: true } }).acoes, []);
});

test('corte de tempo do app: "continue" já, sem contar como tentativa; muitos cortes seguidos na mesma etapa travam', () => {
  // Recebeu o envio há 2 h, trabalhou e foi cortada: não espera os 15 min nem olha os envios (mesmo no teto).
  const r = decidir({ agora: T, videos: [v({ classe: 'corte', ultimoEnvio: T - 121 * MIN, envios: CFG.maxEnvios })] });
  assert.deepEqual(r.acoes.map((a) => [a.tipo, a.motivo, a.corte]), [['continuar', 'o app cortou a resposta pelo tempo', true]]);
  assert.equal(r.limite, null);
  assert.deepEqual(decidir({ agora: T, videos: [v({ classe: 'corte', cortes: CFG.maxCortes })] }).acoes.map((a) => [a.tipo, a.motivo]), [['travar', `${CFG.maxCortes} cortes de tempo seguidos na mesma etapa`]]);
  // Dentro do respiro do último envio ela ainda não é julgada.
  assert.deepEqual(decidir({ agora: T, videos: [v({ classe: 'corte', ultimoEnvio: T - 1 * MIN })] }).acoes, []);
});

test('--ja: limite e falhou viram parada comum, sem os 15 min entre dois "continue" e com mais envios por rodada', () => {
  assert.deepEqual(['limite', 'falhou', 'fim', 'erro', 'corte', 'vazia'].map(classeComJa), ['fim', 'fim', 'fim', 'erro', 'corte', 'vazia']);
  const cfg = cfgDaRodada({ vagas: 11, ja: true });
  assert.deepEqual([cfg.vagas, cfg.maxAcoes, cfg.esperaContinuarMs], [11, 12, CFG.respiroMs]);
  assert.deepEqual(cfgDaRodada({}), CFG);
  // A v175 de 22/12: recebeu um "continue" há 5 min e não respondeu. Com o --ja ela é retomada nesta rodada.
  const parada = [v({ v: 'v175', classe: classeComJa('falhou'), ultimoEnvio: T - 5 * MIN, envios: 3 })];
  assert.deepEqual(decidir({ agora: T, cfg, videos: parada }).acoes.map((a) => a.tipo), ['continuar']);
  assert.deepEqual(decidir({ agora: T, videos: [v({ v: 'v175', ultimoEnvio: T - 5 * MIN, envios: 3 })] }).acoes, [], 'sem o --ja, a parada comum espera os 15 min');
});

test('opção desconhecida é recusada: `--help` não vira uma rodada de verdade', async () => {
  const { opcaoEstranha, OPCOES } = await import('./maestro-core.mjs');
  assert.equal(opcaoEstranha(['--help']), '--help');
  assert.equal(opcaoEstranha(['-h']), '-h');
  assert.equal(opcaoEstranha(['--vagas', '11', '--ja']), null);
  assert.equal(opcaoEstranha(['--destravar', 'v163', 'v171']), null);
  assert.equal(opcaoEstranha(['--mensagem', 'v191']), null);
  assert.equal(opcaoEstranha([]), null);
  assert.equal(opcaoEstranha(['--vaga', '11']), '--vaga');
  for (const o of OPCOES) assert.equal(opcaoEstranha([o]), null);
});
