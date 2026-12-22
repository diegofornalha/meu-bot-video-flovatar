import test from 'node:test';
import assert from 'node:assert/strict';
import { diaDe, folgaDoMac, lerRodadas, mediana, medir, rodadaDoAssunto } from './medida.mjs';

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
