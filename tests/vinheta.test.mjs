// As vinhetas da série (o vídeo pronto que entra em todo vídeo): o que o perfil aceita, onde o motor as procura, quando
// uma serve, e a montagem de verdade (animação + fala) com vídeos e tons gerados na hora pelo ffmpeg.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PERFIL_BASE, conferirPerfil, juntarPerfil } from '../video-flovatar/perfil.mjs';
import { problemasDaVinheta, sondar, vinhetaDe, vinhetaPronta } from '../video-flovatar/tools/vinheta.mjs';
import { problemasDoVideo } from '../video-flovatar/tools/med.mjs';
import { falaNaoCabe, filtroDaImagem, filtroDoSom, montarVinheta } from '../ferramentas/vinheta.mjs';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vinheta-'));
const ff = a => spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' });
const temFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const V = [1080, 1920], bom = { video: { codec_name: 'h264', pix_fmt: 'yuv420p', width: 1080, height: 1920, r_frame_rate: '30/1' }, audio: {}, duracao: 9 };
const LONGO = { id: 'longos', serie: '~/Desktop/vídeos/outra', cache: '~/.cache/videos-outra', formato: 'horizontal' };

test('perfil: os curtos têm o fecho; vinheta é um mp4 dentro da série; outra série não herda as da base', () => {
  assert.deepEqual(PERFIL_BASE.vinhetas, { fecho: 'vinhetas/fecho.mp4' });
  const com = v => conferirPerfil({ ...PERFIL_BASE, vinhetas: v });
  com({ abertura: 'vinhetas/abertura.mp4', fecho: null });
  assert.throws(() => com({ meio: 'vinhetas/meio.mp4' }), /não existe a vinheta "meio"/);
  for (const ruim of ['../fora.mp4', '/tmp/x.mp4', 'vinhetas/fecho.mov', 'vinhetas/../../x.mp4', 7]) assert.throws(() => com({ fecho: ruim }), /tem de ser um mp4 dentro da pasta da série/);
  assert.throws(() => com('vinhetas/fecho.mp4'), /tem de ser um objeto/);
  // o fecho dos curtos não é o dos longos: quem não declara fica sem, quem declara fica só com as suas
  assert.equal(juntarPerfil(PERFIL_BASE, LONGO).vinhetas, undefined);
  assert.deepEqual(juntarPerfil(PERFIL_BASE, { ...LONGO, vinhetas: { abertura: 'vinhetas/abertura.mp4' } }).vinhetas, { abertura: 'vinhetas/abertura.mp4' });
});

test('onde: só há vinheta se o perfil diz e este computador tem a série; SEM_VINHETA desliga', () => {
  const serie = temp(), o = { env: {}, perfil: PERFIL_BASE, serie };
  assert.equal(vinhetaDe('fecho', o), null, 'sem a pasta entregas/, este computador não tem a série');
  fs.mkdirSync(path.join(serie, 'entregas'));
  assert.deepEqual(vinhetaDe('fecho', o), { arquivo: path.join(serie, 'vinhetas/fecho.mp4'), existe: false });
  assert.equal(vinhetaDe('abertura', o), null, 'os curtos não têm abertura');
  assert.equal(vinhetaDe('fecho', { ...o, env: { SEM_VINHETA: '1' } }), null);
  assert.equal(vinhetaDe('fecho', { ...o, perfil: { ...PERFIL_BASE, vinhetas: { fecho: null } } }), null);
  assert.throws(() => vinhetaDe('meio', o), /não existe "meio"/);
  // devia estar lá e não está: é erro (um vídeo da série sem o fecho não pode sair sem ninguém ver)
  assert.throws(() => vinhetaPronta('fecho', { W: 1080, H: 1920, nome: 'vertical' }, o), /falta a vinheta \(fecho\) da série/);
  assert.equal(vinhetaPronta('abertura', { W: 1080, H: 1920, nome: 'vertical' }, o), null);
});

test('serve: a vinheta emenda sem conversão, então PRECISA vir na tela, no ritmo e com som', () => {
  assert.deepEqual(problemasDaVinheta(bom, V), []);
  const erra = (m, re) => assert.match(problemasDaVinheta({ ...bom, ...m }, V).join('\n'), re);
  erra({ video: { ...bom.video, width: 1920, height: 1080 } }, /1920×1080 \(esperado 1080×1920\)/);
  erra({ video: { ...bom.video, r_frame_rate: '24/1' } }, /24\/1 quadros/); erra({ video: { ...bom.video, pix_fmt: 'yuv444p' } }, /yuv444p/);
  erra({ audio: null }, /não tem faixa de áudio/); erra({ duracao: 45 }, /45\.0 s/); erra({ duracao: NaN }, /\? s/); erra({ video: null }, /não tem faixa de vídeo/);
});

test('med: com a vinheta do fim, a duração esperada é o áudio + 0,8 s + ela inteira', () => {
  const v = { ...bom, audio: {}, lufs: -14.2, pico: -1.6, audioFonte: 60 };
  assert.deepEqual(problemasDoVideo({ ...v, duracao: 69.8, fecho: 9 }), []);
  assert.match(problemasDoVideo({ ...v, duracao: 60.8, fecho: 9 }).join(), /duração 60\.80 s, mas o áudio \+ 0,8 s \+ a vinheta do fim \(9\.00 s\) = 69\.80 s/, 'vídeo sem o fecho PRECISA falhar');
  assert.match(problemasDoVideo({ ...v, duracao: 69.8 }).join(), /mas o áudio \+ 0,8 s = 60\.80 s/, 'fecho num vídeo que não leva PRECISA falhar');
});

test('montar: as contas (a fala cabe? os filtros)', () => {
  assert.equal(falaNaoCabe({ fala: 7.5, entra: 0.6, duracao: 9 }), null);
  assert.match(falaNaoCabe({ fala: 8.5, entra: 0.6, duracao: 9 }), /termina a 0\.00 s do fim da animação \(9\.00 s\)/);
  assert.match(filtroDoSom({ voz: null, duracao: 9 }), /^anullsrc=r=44100:cl=mono,.*apad=whole_dur=9\.000,atrim=duration=9\.000/);
  const f = filtroDoSom({ voz: 'fala.mp3', medida: { input_i: '-20.1', input_tp: '-3.0', input_lra: '2.0', input_thresh: '-30.5', target_offset: '0.1' }, entra: 0.6, duracao: 9 });
  assert.match(f, /^\[1:a\]loudnorm=I=-14:TP=-1\.5:LRA=11:measured_I=-20\.1:.*adelay=600:all=1,asetpts=N\/SR\/TB,.*channel_layouts=mono,apad=whole_dur=9\.000,atrim=duration=9\.000/);
  assert.match(filtroDaImagem(undefined), /in_color_matrix=bt601:out_color_matrix=bt709/); assert.doesNotMatch(filtroDaImagem('bt709'), /scale=/);
});

test('montar de verdade: animação + fala viram a vinheta da série, e o que não serve é recusado', { skip: !temFfmpeg && 'sem ffmpeg' }, () => {
  const d = temp(), serie = path.join(d, 'serie'); fs.mkdirSync(path.join(serie, 'entregas'), { recursive: true });
  const anim = path.join(d, 'anim.mp4'), deitada = path.join(d, 'deitada.mp4'), fala = path.join(d, 'fala.mp3'), longa = path.join(d, 'longa.mp3');
  assert.equal(ff(['-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=3', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', anim]).status, 0);
  assert.equal(ff(['-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=3', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', deitada]).status, 0);
  assert.equal(ff(['-f', 'lavfi', '-i', 'sine=frequency=330:duration=1.8', '-af', 'volume=0.2', '-ar', '44100', '-ac', '1', fala]).status, 0);
  assert.equal(ff(['-f', 'lavfi', '-i', 'sine=frequency=330:duration=2.9', '-ar', '44100', '-ac', '1', longa]).status, 0);
  const o = { env: {}, perfil: PERFIL_BASE, serie }, fmt = { W: 1080, H: 1920, nome: 'vertical' };
  assert.throws(() => montarVinheta('fecho', deitada, { ...o, voz: fala }), /a animação tem 1920×1080, e os vídeos curtos são 1080×1920/);
  assert.throws(() => montarVinheta('fecho', anim, { ...o, voz: longa }), /precisa de 0\.3 s de folga/);
  assert.throws(() => montarVinheta('abertura', anim, o), /a série curtos não tem a vinheta "abertura"/);
  assert.equal(fs.existsSync(path.join(serie, 'vinhetas/fecho.mp4')), false, 'recusa não deixa arquivo');

  const v = montarVinheta('fecho', anim, { ...o, voz: fala, entra: 0.5 });
  assert.equal(v.arquivo, path.join(serie, 'vinhetas/fecho.mp4')); assert.equal(v.anterior, null);
  assert.ok(Math.abs(v.duracao - 3) < 0.1, `duração ${v.duracao}`); assert.ok(Math.abs(v.lufs + 14) <= 2, `volume ${v.lufs}`); assert.ok(v.pico <= -1, `pico ${v.pico}`);
  const s = sondar(v.arquivo); assert.deepEqual(problemasDaVinheta(s, V), []); assert.equal(s.video.color_space, 'bt709'); assert.equal(s.audio.channels, 1); assert.equal(s.audio.sample_rate, '44100');
  assert.deepEqual(vinhetaPronta('fecho', fmt, o), { arquivo: v.arquivo, duracao: s.duracao });
  assert.throws(() => vinhetaPronta('fecho', { W: 1920, H: 1080, nome: 'horizontal' }, o), /não serve para um vídeo horizontal: tamanho 1080×1920/);
  // a fala começa aos 0,5 s: antes disso é silêncio
  const antes = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-t', '0.4', '-i', v.arquivo, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  assert.match(antes, /max_volume: -(9[0-9]|inf)/, 'o começo é silêncio');
  const meio = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', '0.7', '-t', '1.2', '-i', v.arquivo, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  assert.match(meio, /max_volume: -(\d|1\d|2\d)\.\d dB/, 'a fala está lá depois do atraso');
  const reg = JSON.parse(fs.readFileSync(path.join(serie, 'vinhetas/fecho.json'), 'utf8'));
  assert.deepEqual([reg.vinheta, reg.formato, reg.animacao, reg.voz, reg.entra], ['fecho', 'vertical', 'anim.mp4', 'fala.mp3', 0.5]);
  assert.doesNotMatch(JSON.stringify(reg), new RegExp(os.homedir().replace(/[/.]/g, '\\$&')), 'o registro não guarda caminho da máquina');
  // montar de novo guarda a de antes; sem fala, a faixa é silêncio
  const v2 = montarVinheta('fecho', anim, o);
  assert.equal(v2.anterior, path.join(serie, 'vinhetas/fecho.antes.mp4')); assert.ok(fs.existsSync(v2.anterior)); assert.equal(v2.lufs, null);
  assert.ok(sondar(v2.arquivo).audio, 'sem fala, ainda tem faixa de som');
  // com uma trilha pronta (os efeitos): entra do começo, só com o pico levado a −5 dBFS; fala e trilha juntas não
  const trilha = path.join(d, 'efeitos.wav'), py = spawnSync('python3', ['-I', fileURLToPath(new URL('../ferramentas/efeitos.py', import.meta.url)), '/dev/stdin', '3', trilha], { input: JSON.stringify([{ t: 0.2, tipo: 'sopro', g: 1 }, { t: 1, tipo: 'brilho', g: 1 }, { t: 2, tipo: 'pop', g: 1 }, { t: 2.3, tipo: 'tique' }, { t: 2.5, tipo: 'baque' }]), encoding: 'utf8' });
  assert.equal(py.status, 0, py.stderr); assert.match(py.stdout, /5 efeitos, pico/);
  assert.throws(() => montarVinheta('fecho', anim, { ...o, voz: fala, som: trilha }), /não os dois/);
  const v3 = montarVinheta('fecho', anim, { ...o, som: trilha });
  assert.equal(v3.lufs, null); assert.ok(Math.abs(v3.pico + 5) <= 1.5, `pico da trilha ${v3.pico}`);
  assert.equal(JSON.parse(fs.readFileSync(path.join(serie, 'vinhetas/fecho.json'), 'utf8')).som, 'efeitos.wav');
});
