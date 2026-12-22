// O tema da página do Estúdio: claro por padrão, escuro por prefers-color-scheme, e nenhuma cor fixa fora das variáveis.
// Também mede o contraste (WCAG AA) dos pares texto/fundo que a folha usa, nos dois temas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ui = f => readFileSync(fileURLToPath(new URL(`../video-flovatar/ui/${f}`, import.meta.url)), 'utf8');
const css = ui('estilo.css').replace(/\/\*[\s\S]*?\*\//g, '');
const COR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi;
const NOMES = /(?:^|[\s:,(])(?:white|black|red|green|blue|yellow|orange|purple|gray|grey|gold|silver|pink|brown)(?=[\s;,)}!]|$)/gi;
const vars = bloco => Object.fromEntries([...bloco.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].map(m => [m[1], m[2].trim()]));
const mClaro = css.match(/^\s*:root\s*\{([^}]*)\}/), mEscuro = css.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]*)\}\s*\}/);

test('a folha tem o tema claro em :root e o escuro em prefers-color-scheme: dark', () => {
  assert.ok(mClaro, 'falta o :root com o tema claro no começo da folha');
  assert.ok(mEscuro, 'falta o bloco @media (prefers-color-scheme: dark) { :root { … } }');
  assert.match(mClaro[1], /color-scheme:\s*light/); assert.match(mEscuro[1], /color-scheme:\s*dark/);
  const claro = vars(mClaro[1]), escuro = vars(mEscuro[1]);
  for (const k of Object.keys(escuro)) assert.ok(k in claro, `${k} só existe no escuro`);
  for (const k of ['--fundo', '--cartao', '--tinta', '--sutil', '--linha', '--campo', '--erro', '--ok']) assert.ok(escuro[k] && escuro[k] !== claro[k], `${k} tem de mudar no escuro`);
});

test('nenhuma cor fixa fora das variáveis (estilo.css, index.html, app.js)', () => {
  const resto = css.replace(mEscuro[0], '').replace(mClaro[0], '');
  assert.deepEqual(resto.match(COR) || [], [], 'cor fixa no estilo.css fora dos blocos de variáveis');
  assert.deepEqual((resto.match(NOMES) || []).map(s => s.trim()), [], 'cor por nome no estilo.css');
  for (const m of resto.matchAll(/var\((--[\w-]+)/g)) assert.ok(m[1] in vars(mClaro[1]), `${m[1]} não está definida em :root`);
  const html = ui('index.html'), js = ui('app.js');
  assert.deepEqual(html.match(COR) || [], [], 'cor fixa no index.html');
  assert.doesNotMatch(html, /\sstyle\s*=|<style|\s(?:fill|stroke|bgcolor|color)\s*=/i, 'estilo inline no index.html');
  assert.deepEqual(js.match(COR) || [], [], 'cor fixa no app.js');
  assert.doesNotMatch(js, /\.style\b|fillStyle|strokeStyle|style\s*:|cssText/, 'estilo posto pelo app.js (use uma classe do estilo.css)');
});

test('contraste AA (4,5:1 no texto; 3:1 na borda dos campos) nos dois temas', () => {
  const lum = h => { const n = h.replace('#', ''), c = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const claro = vars(mClaro[1]), temas = { claro, escuro: { ...claro, ...vars(mEscuro[1]) } };
  const texto = [['--tinta', '--fundo'], ['--tinta', '--cartao'], ['--tinta', '--campo'], ['--sutil', '--fundo'], ['--sutil', '--cartao'], ['--sutil', '--campo'], ['--titulo', '--fundo'], ['--erro', '--cartao'], ['--ok', '--cartao'], ['--link', '--cartao'], ['--sobre-ouro', '--ouro'], ['--sobre-leve', '--leve'], ['--sobre-perigo', '--perigo'], ['--sobre-acao', '--acao'], ['--aviso', '--cartao'], ['--cartao', '--ok']];
  for (const [nome, t] of Object.entries(temas)) {
    for (const [a, b] of texto) { const r = razao(t[a], t[b]); assert.ok(r >= 4.5, `${nome}: ${a} sobre ${b} dá ${r.toFixed(2)}:1`); }
    for (const b of ['--cartao', '--campo']) { const r = razao(t['--borda-campo'], t[b]); assert.ok(r >= 3, `${nome}: --borda-campo sobre ${b} dá ${r.toFixed(2)}:1`); }
  }
});

test('o escuro usa as cores do tema escuro do app (tokens.css do meu-bot)', () => {
  // Fundo, cartão, controle, texto, apoio, linha, destaque e estados: os mesmos valores do app, para a página não destoar.
  const app = { '--fundo': '#111317', '--cartao': '#1a1d23', '--campo': '#20242b', '--tinta': '#e8eaed', '--sutil': '#9aa3ad', '--linha': '#2a2f37', '--acao': '#6c9cff', '--sobre-acao': '#0b1020', '--link': '#6c9cff', '--ok': '#4ccb7f', '--aviso': '#f0b24a', '--ouro': '#f0b24a', '--erro': '#ff6b6b', '--titulo': '#e8eaed' };
  const escuro = vars(mEscuro[1]);
  for (const [k, v] of Object.entries(app)) assert.equal(escuro[k], v, `${k} no escuro`);
});

test('o claro usa as cores do tema claro do app (tokens.css do meu-bot)', () => {
  // Os mesmos valores do app. Ficam de fora --sutil, --ok, --aviso e --borda-campo: um tom mais escuros, pelo contraste AA.
  const app = { '--fundo': '#f5f6f8', '--cartao': '#ffffff', '--campo': '#ffffff', '--tinta': '#1c1f23', '--linha': '#dfe3e8', '--acao': '#2f6fed', '--sobre-acao': '#ffffff', '--link': '#2f6fed', '--erro': '#c62828', '--perigo': '#c62828', '--titulo': '#1c1f23', '--leve': '#dfe3e8', '--ouro': '#e8b400' };
  const claro = vars(mClaro[1]);
  for (const [k, v] of Object.entries(app)) assert.equal(claro[k], v, `${k} no claro`);
});
