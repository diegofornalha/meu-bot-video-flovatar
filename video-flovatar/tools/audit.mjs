// tools/audit.mjs — monta a cena, abre a página e percorre quadro a quadro (window.render(t) + PALCO.auditar()).
//   node tools/audit.mjs <cena> [--passo 0.0333] [--de a] [--ate b] [--dur segundos] [--planos planos.json]
// Confere (regras em tools/regras.mjs): cortes entre palavras, cenas emendadas e ≥ 0,8 s, DUR = áudio + 0,8 s (--dur),
// palco.conferir desligado, ninguém cortado na borda sem `sai: true`, nenhum rosto na faixa da legenda; nas cenas com
// mundo 3D, palco.pintar() em todo quadro, await palco.pronto() antes do READY e todo personagem pisando no mundo
// (c.pe) ou marcado solto: true; e, com --planos (ou planos.json na pasta), os cortes e o foco dos planos aprovados. Termina em "OK: …" (código 0) ou em
// "TOTAL de quadros com problema: N" (código 1). Código 2 = não rodou (falta o lemo-opuscar ou o catálogo).
import fs from 'node:fs';
import path from 'node:path';
import { lemoDir, pastaDaCena, argumentos, formatoDe } from './comum.mjs';
import { montar, SemCatalogo } from './montar.mjs';
import { conferirCenas, conferirQuadros } from './regras.mjs';

const { opt, pos } = argumentos(process.argv.slice(2));
const dir = pastaDaCena(pos[0]), passo = +(opt.passo || 1 / 30), TA = +(opt.de || 0), TB = opt.ate !== undefined ? +opt.ate : Infinity;
const reprova = (erros, n) => { for (const e of erros) console.log(`   ✗ ${e}`); console.log(`TOTAL de quadros com problema: ${n}`); process.exit(1); };
try { for (const a of montar(dir).avisos) console.log('aviso: ' + a); }
catch (e) { if (e instanceof SemCatalogo) { console.error(e.message); process.exit(2); } reprova([`montagem (usa.json): ${e.message}`], 1); }

const lerJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const tempos = lerJSON(path.join(dir, 'tempos.json')), palavras = tempos ? (Array.isArray(tempos) ? tempos : tempos.timestamps || []) : [];
const arqPlanos = opt.planos || path.join(dir, 'planos.json'), planos = lerJSON(arqPlanos)?.planos?.filter(p => typeof p.fim === 'number') || null;
if (!palavras.length) console.log('aviso: sem tempos.json na pasta: os cortes não foram conferidos contra as palavras');

const lemo = lemoDir();
// um erro de JavaScript na cena faz o lemo encerrar o processo: a saída ainda termina no formato que o Estúdio lê
let terminou = false;
process.on('exit', c => { if (c && !terminou) fs.writeSync(1, '   ✗ a página da cena não abriu ou parou com erro de JavaScript (veja a mensagem acima)\nTOTAL de quadros com problema: 1\n'); });
const { openDemo, closeServer } = await import(path.join(lemo, 'core/render/page.mjs'));
const fmt = formatoDe(dir);   // a tela da cena: vertical ou horizontal (usa.json)
const { browser, page } = await openDemo(dir, { w: fmt.W, h: fmt.H, warnings: true, gl: false });
const info = await page.evaluate(() => ({ dur: window.DUR, palco: !!window.PALCO, conferir: !!(window.PALCO && window.PALCO.conferir), cenas: window.PALCO ? window.PALCO.cenas.map(c => ({ nome: c.nome, ini: c.ini, fim: c.fim })) : [] }));
const quadros = [];
if (info.palco && info.dur > 0) for (let t = TA; t < Math.min(info.dur, TB); t += passo) quadros.push({ t, ...(await page.evaluate(t => { window.render(t); return window.PALCO.auditar(); }, t)) });
await browser.close(); closeServer(); terminou = true;

if (!info.palco) reprova(['a cena não criou o palco (new Palco(...) do flov.js)'], 1);
const fixos = conferirCenas({ cenas: info.cenas, palavras, dur: info.dur, durEsperada: opt.dur ? +opt.dur : 0, planos, conferir: info.conferir });
const q = conferirQuadros(quadros, { planos: TA === 0 && TB === Infinity ? planos : null });
for (const c of info.cenas) { const n = quadros.filter(f => f.cena === c.nome).length; console.log(`${c.nome} [${c.ini.toFixed(2)}–${Math.min(c.fim, info.dur).toFixed(2)}] ${n} quadros`); }
if (fixos.length || q.erros.length) reprova([...fixos, ...q.erros], fixos.length + q.quadros);
console.log(`OK: ${info.cenas.length} cenas, ${quadros.length} quadros, DUR ${info.dur}: cortes entre palavras, ninguém cortado na borda, nenhum rosto na faixa da legenda`);
