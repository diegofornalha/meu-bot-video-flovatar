// A página pede a cópia publicada da série: sozinha (guardada por 30 s) e na hora (o botão "Atualizar", ?agora=1).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../video-flovatar/server.mjs', import.meta.url));
const porta = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const livre = async () => { const s = http.createServer(); const p = await porta(s); await new Promise(r => s.close(r)); return p; };

test('/api/serie guarda a cópia por 30 s e ?agora=1 busca de novo, com endereço novo', async () => {
  let n = 0; const pedidos = [];
  const copia = http.createServer((req, res) => { n += 1; pedidos.push(req.url); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, itens: [], resumo: { total: n }, fonte: 'copia', geradoEm: '2026-01-02T03:04:05.000Z' })); });
  const pc = await porta(copia), ps = await livre();
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'serie-agora-')), opcoes = path.join(d, 'opcoes.json');
  fs.writeFileSync(opcoes, JSON.stringify({ SERIE_DIR: path.join(d, 'nao-existe'), SERIE_URL: `http://127.0.0.1:${pc}/andamento.json` }));
  const filho = spawn(process.execPath, [SERVER], { env: { ...process.env, PORTA: String(ps), MODULO_DADOS: path.join(d, 'dados'), MODULO_OPCOES: opcoes, MODULO_PAGINA_TOKEN: '' }, stdio: 'ignore' });
  try {
    const pede = async q => (await fetch(`http://127.0.0.1:${ps}/api/serie${q}`)).json();
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${ps}/api/saude`); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const a = await pede(''), b = await pede('');
    assert.equal(a.fonte, 'copia'); assert.equal(a.resumo.total, 1); assert.equal(b.resumo.total, 1, 'a segunda leitura vem da cópia guardada');
    const c = await pede('?agora=1');
    assert.equal(c.resumo.total, 1, 'pedido na hora logo depois de uma leitura: ainda a guardada (no máximo 1 a cada 5 s)');
    await new Promise(r => setTimeout(r, 5200));
    const e = await pede('?agora=1');
    assert.equal(e.resumo.total, 2, '?agora=1 busca a cópia de novo');
    assert.notEqual(pedidos[0], pedidos[1], 'o pedido na hora usa um endereço novo');
    assert.equal((await pede('')).resumo.total, 2, 'e a leitura seguinte já vê o valor novo');
  } finally { filho.kill(); copia.close(); fs.rmSync(d, { recursive: true, force: true }); }
});
