import test from 'node:test';
import assert from 'node:assert/strict';
import { caminhoDasEtapas, diaDe, folgaDoMac, lerRodadas, limitesDoPeriodo, linhasDasEtapas, mediana, medir, rodadaDoAssunto } from './medida.mjs';
import { resumoTempos } from '../video-flovatar/serie.mjs';

const H = 3_600_000;
const t0 = new Date(2026, 11, 23, 8, 0, 0).getTime(); // 23/12 às 8 h, na hora deste computador

test('mediana, a rodada escrita no assunto e o dia', () => {
  assert.equal(mediana([]), null);
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 2, 3]), 2.5);
  assert.equal(rodadaDoAssunto('v175: Os dez leprosos (cenário 3D) aprovado na rodada 4'), 4);
  assert.equal(rodadaDoAssunto('v120: Salmo 23 (rodada 2)'), 2);
  assert.equal(rodadaDoAssunto('v120: Salmo 23'), null);
  assert.equal(diaDe(t0), '2026-12-23');
});

test('o rodadas.csv: pula o cabeçalho e a linha quebrada', () => {
  const r = lerRodadas('em,video,rodada,veredito,bloqueantes,md5\n2026-12-23T10:00:00.000Z,v191,1,REPROVADO,3,aaa\nlixo\n2026-12-23T12:00:00.000Z,v191,2,APROVADO,0,bbb\n');
  assert.deepEqual(r.map((x) => [x.video, x.rodada, x.veredito, x.bloqueantes]), [['v191', 1, 'REPROVADO', 3], ['v191', 2, 'APROVADO', 0]]);
});

test('a medida: horas da abertura ao primeiro commit depois dela, rodada do veredito antes da do assunto, vídeos por dia', () => {
  const commits = [
    { v: 'v191', em: t0 + 3 * H, assunto: 'v191: A (aprovado na rodada 2)' },
    { v: 'v191', em: t0 + 30 * H, assunto: 'v191: acerto de depois' }, // commit posterior não é o fechamento
    { v: 'v192', em: t0 + 5 * H, assunto: 'v192: B aprovado na rodada 9' }, // o veredito registrado diz 1
    { v: 'v193', em: t0 + 26 * H, assunto: 'v193: C (aprovado na rodada 3)' },
    { v: 'v150', em: t0 - 100 * H, assunto: 'v150: antigo aprovado na rodada 4' },
    { v: 'v194', em: t0 - 50 * H, assunto: 'v194: outra vida do número' }, // antes da abertura: não conta
    { v: 'v194', em: t0 + 4 * H, assunto: 'v194: D' },
  ];
  const abertas = { v191: t0, v192: t0 + H, v193: t0 + 20 * H, v194: t0 + 2 * H };
  const rodadas = [
    { em: t0 + 2 * H, video: 'v191', rodada: 1, veredito: 'REPROVADO', bloqueantes: 4 },
    { em: t0 + 3 * H - 1000, video: 'v191', rodada: 2, veredito: 'APROVADO', bloqueantes: 0 },
    { em: t0 + 5 * H - 1000, video: 'v192', rodada: 1, veredito: 'APROVADO', bloqueantes: 0 },
  ];
  const r = medir({ commits, abertas, rodadas, desde: '2026-12-23' });
  assert.deepEqual(r.videos.map((x) => [x.v, x.horas, x.rodadas, x.fonte]), [['v191', 3, 2, 'veredito'], ['v194', 2, null, 'assunto'], ['v192', 4, 1, 'veredito'], ['v193', 6, 3, 'assunto']]);
  assert.equal(r.horasMediana, 3.5);
  assert.equal(r.rodadasMedia, 2);
  assert.equal(r.ateDuas, 2);
  assert.deepEqual(r.distribuicao, { 1: 1, 2: 1, 3: 1 });
  assert.deepEqual(r.porDia, { '2026-12-23': 3, '2026-12-24': 1 });
  assert.deepEqual(r.melhorDia, { dia: '2026-12-23', quantos: 3 });
  assert.equal(r.bloqueantesR1Media, 2);
  // Sem período entra o antigo (sem abertura: sem horas, mas com a rodada do assunto).
  const tudo = medir({ commits, abertas, rodadas });
  assert.equal(tudo.quantos, 5);
  assert.equal(tudo.videos[0].horas, null);
  assert.equal(medir({ commits, abertas, rodadas, desde: '2026-12-24' }).quantos, 1);
  assert.equal(medir({ commits, abertas, rodadas, desde: '2027-01-01' }).horasMediana, null);
});

test('a folga do Mac: só as medições com conversa trabalhando contam', () => {
  const dia = new Date(t0).toISOString();
  const csv = `hora,vagas,trabalhando,paradas,prontos,app_mb,app_aperto_mb,app_pressao,app_processos,mac_cpu_ocioso,mac_mem_livre,mac_carga,freio\n${dia},11,5,0,1,1,1,0,1,5,60,30,\n${dia},11,5,0,1,1,1,0,1,40,60,10,\n${dia},11,0,0,1,1,1,0,1,0,60,50,\n${dia},11,5,0,1,1,1,0,1,,60,,\n`;
  assert.deepEqual(folgaDoMac(csv), { medicoes: 2, semFolga: 1, cargaMediana: 20 });
  assert.equal(folgaDoMac('hora,vagas\n'), null);
  assert.equal(folgaDoMac(csv, { desde: '2027-01-01' }), null);
});

test('o período em dias vira instantes: do primeiro ao último milissegundo, na hora deste computador', () => {
  assert.deepEqual(limitesDoPeriodo(), { desde: null, ate: null });
  const l = limitesDoPeriodo('2026-12-23', '2026-12-25');
  assert.equal(l.desde, new Date(2026, 11, 23, 0, 0, 0, 0).getTime());
  assert.equal(l.ate, new Date(2026, 11, 25, 23, 59, 59, 999).getTime());
  assert.equal(diaDe(l.desde), '2026-12-23'); assert.equal(diaDe(l.ate), '2026-12-25'); assert.equal(diaDe(l.ate + 1), '2026-12-26');
  assert.equal(limitesDoPeriodo('2026-12-31', '2026-12-31').ate, new Date(2027, 0, 1).getTime() - 1, 'o último dia do ano não vira o dia 32');
});

test('o tempo por etapa: as linhas saem da medida do serie.mjs, só dos vídeos que fecharam aprovados no período', () => {
  const MIN = 60_000, em = (min) => new Date(t0 + min * MIN).toISOString();
  const caminho = (passos) => passos.map(([etapa, min]) => ({ etapa, em: em(min) }));
  const historico = new Map([
    ['v191', caminho([['planos', 0], ['construindo', 4], ['auditoria', 44], ['render', 50], ['conferencias', 59], ['revisao', 70], ['correcao', 84], ['revisao', 106], ['aprovado', 116], ['fim', 119]])],
    ['v192', caminho([['planos', 200], ['construindo', 210], ['revisao', 260], ['aprovado', 270], ['fim', 272]])],
    ['v193', caminho([['planos', 300], ['construindo', 302]])], // em produção: não entra
    ['v150', caminho([['planos', -3000], ['aprovado', -2990], ['fim', -2980]])], // de antes do período
  ]);
  const t = resumoTempos(historico, { ...limitesDoPeriodo('2026-12-23'), duracoes: new Map([['v191', 60], ['v192', 120]]) });
  const linhas = linhasDasEtapas(t);
  assert.equal(linhas[0], 'tempo por etapa (mediana, 2 vídeo(s) com as etapas registradas): 1 h 36 min da primeira etapa ao commit, 78 min de produção por minuto de vídeo');
  assert.deepEqual(linhas.slice(1), [
    '  planos        7 min        7% do tempo   (2 de 2 passaram)',
    '  construindo   45 min      47% do tempo   (2 de 2 passaram)',
    '  auditoria     6 min        3% do tempo   (1 de 2 passaram)',
    '  render        9 min        5% do tempo   (1 de 2 passaram)',
    '  conferências  11 min       6% do tempo   (1 de 2 passaram)',
    '  correção      22 min      12% do tempo   (1 de 2 passaram)',
    '  revisão       17 min      18% do tempo   (2 de 2 passaram)',
    '  aprovado      3 min        3% do tempo   (2 de 2 passaram)',
  ]);
  assert.equal(caminhoDasEtapas(t.lista[1].etapas), 'planos 10 min · construindo 50 min · revisão 10 min · aprovado 2 min');
  // um vídeo só: não é mediana, e sem a duração da narração a conta por minuto não aparece
  const um = linhasDasEtapas(resumoTempos(historico, { ...limitesDoPeriodo('2026-12-23'), ate: t0 + 150 * MIN }));
  assert.equal(um[0], 'tempo por etapa (1 vídeo(s) com as etapas registradas): 1 h 59 min da primeira etapa ao commit');
  assert.deepEqual(linhasDasEtapas(resumoTempos(new Map())), []);
  assert.deepEqual(linhasDasEtapas(null), []);
});
