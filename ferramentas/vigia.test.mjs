// O vigia das pastas: só publica quando o que conta mudou (não quando só o relógio andou).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { assinatura, conferir } from './vigia.mjs';
import { exportar } from '../video-flovatar/serie.mjs';

test('assinatura: muda com a etapa de uma história ou o estado de um vídeo, não com a hora da cópia', () => {
  const j = { ok: true, geradoEm: 'a', rodada: { numero: 2 }, resumo: { ritmo: 1 }, conteudo: { historias: [{ video: 'v002', etapas: { texto: 'gerar', audio: 'falta', video: 'espera' } }] }, itens: [] };
  assert.equal(assinatura(j), assinatura({ ...j, geradoEm: 'b', resumo: { ritmo: 9 } }));
  assert.notEqual(assinatura(j), assinatura({ ...j, conteudo: { historias: [{ video: 'v002', etapas: { texto: 'gerado', audio: 'narrar', video: 'espera' } }] } }));
  assert.notEqual(assinatura(j), assinatura({ ...j, itens: [{ video: 'v002', estado: 'fila' }] }));
  assert.equal(assinatura(null), null); assert.equal(assinatura({ ok: false }), null);
});

test('conferir: pasta igual à cópia não publica; um texto que chega na pasta publica; sem a série, nada', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-'));
  try {
    fs.mkdirSync(path.join(d, 'motor')); for (const p of ['1-textos', '2-audios', '3-videos']) fs.mkdirSync(path.join(d, 'entregas', p), { recursive: true });
    const deps = { prontos: new Map(), andam: new Map(), historico: { inicio: null, datas: new Map() }, etapas: new Map(), postados: new Map(), rodada: { numero: 1, inicio: null, deAudio: 1 }, historicoEtapas: new Map(), fechadas: [] };
    let chamadas = 0; const publicar = () => { chamadas++; return { status: 0 }; }, copia = exportar(d, deps);
    assert.equal(conferir(d, { publicar, copia: () => copia }), 'igual'); assert.equal(chamadas, 0);
    fs.writeFileSync(path.join(d, 'entregas', '1-textos', '002_mosias-01.txt'), 'o texto gerado');
    assert.equal(conferir(d, { publicar, copia: () => copia }), 'publicado'); assert.equal(chamadas, 1);
    assert.equal(conferir(d, { publicar: () => ({ status: 1 }), copia: () => copia }), 'recusado');
    assert.equal(conferir(path.join(d, 'nao-existe'), { publicar, copia: () => copia }), 'sem-serie');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
