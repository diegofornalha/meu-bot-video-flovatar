// Estúdio Flovatar: a "pagina" do módulo video-flovatar (contrato do modulos.json do meu-bot), só em 127.0.0.1.
//   pelo meu-bot: o instalar.sh sobe com MODULO_PAGINA_TOKEN (arquivo com o token), MODULO_DADOS, MODULO_OPCOES e PORTA
//   sozinho:      MEU_BOT_VIDEO_DADOS=/tmp/x PORTA=8884 node server.mjs   →  http://127.0.0.1:8884
// Com MODULO_PAGINA_TOKEN, só entra quem traz o token (?token= uma vez, que vira cookie HttpOnly, ou Authorization: Bearer).
// Sem ele (rodando sozinho pelo terminal), a página fica aberta, mas só neste computador (127.0.0.1).
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { criarEstudio, Cortado } from './estudio/estudio.mjs';
import { argsDoAgente } from './estudio/prompts.mjs';
import { catalogoCaminho } from './tools/comum.mjs';
import { lista } from './tools/montar.mjs';
import { lerSerie, apagarRodada, gerarTexto, aprovarAudio, audioParaOuvir, aprovarCompleto, PASTAS, novaRodada, urlDaCopia, copiaNoGit, shaDoRamo } from './serie.mjs';
import { lerPerfil, TELAS } from './perfil.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), UI = path.join(AQUI, 'ui');
const PORTA = Number(process.env.PORTA || 8884);
const casa = p => String(p).replace(/^~/, os.homedir());
const DADOS = casa(process.env.MODULO_DADOS || (process.env.MEU_BOT_VIDEO_DADOS ? path.join(process.env.MEU_BOT_VIDEO_DADOS, 'flovatar') : '~/.local/share/meu-bot-video/flovatar'));
const LEMO = casa(process.env.LEMO_DIR || '~/.local/share/meu-bot-video/fontes/lemo-opuscar');
const OPCOES = process.env.MODULO_OPCOES || path.join(os.homedir(), '.local/share/meu-bot/modulos/video-flovatar/opcoes.json');
const TOKEN_ARQ = process.env.MODULO_PAGINA_TOKEN || '';
const VERSAO = process.env.MODULO_VERSAO || (() => { try { return /^## (\d+\.\d+\.\d+)/m.exec(fs.readFileSync(path.join(AQUI, 'CHANGELOG.md'), 'utf8'))[1]; } catch { return ''; } })();
const PATH = `${os.homedir()}/.local/bin:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH}`;
process.env.PATH = PATH; process.env.LEMO_DIR = LEMO; process.env.MODULO_DADOS = DADOS;   // as ferramentas (tools/) acham o catálogo pelos mesmos dados
const log = (...a) => console.log(new Date().toLocaleTimeString('pt-BR'), ...a);
process.on('uncaughtException', e => log('ERRO FATAL', e.stack || e.message));
process.on('unhandledRejection', e => log('ERRO PROMESSA', e?.stack || e));
fs.mkdirSync(DADOS, { recursive: true });

// ——— opções do módulo (o app grava em MODULO_OPCOES; lidas a cada uso) ———
function opcao(k, d) { try { const v = JSON.parse(fs.readFileSync(OPCOES, 'utf8'))[k]; return v === undefined || v === '' ? d : v; } catch { return d; } }

// ——— processos filhos (o agente, o render): cada um num grupo próprio; a página saindo leva todos junto ———
const vivos = new Set();
const mataGrupo = p => { try { process.kill(-p.pid, 'SIGTERM'); } catch { try { p.kill('SIGTERM'); } catch {} } };
function sair() { for (const p of vivos) mataGrupo(p); }
process.on('exit', sair);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { sair(); process.exit(0); });

/** Uma ferramenta do motor (ou o Python da voz), até o fim. */
const COMANDOS = {
  audit: a => [process.execPath, [path.join(AQUI, 'tools/audit.mjs'), ...a]],
  folha: a => [process.execPath, [path.join(AQUI, 'tools/folha.mjs'), ...a]],
  med: a => [process.execPath, [path.join(AQUI, 'tools/med.mjs'), ...a]],
  render: a => ['sh', [path.join(AQUI, 'tools/render.sh'), ...a]],
  voz: a => [path.join(LEMO, '.venv/bin/python'), [path.join(AQUI, 'voz.py'), ...a]],
};
function ferramenta(nome, args, { cwd = AQUI, sinal, aoLer } = {}) {
  return new Promise((ok, falha) => {
    if (sinal?.aborted) return falha(new Cortado());
    const [cmd, a] = COMANDOS[nome](args);
    const p = spawn(cmd, a, { cwd, env: { ...process.env, PATH, LEMO_DIR: LEMO, MODULO_DADOS: DADOS, SEM_VINHETA: '1' }, detached: true }); vivos.add(p);   // SEM_VINHETA: aqui se faz o vídeo da pessoa, não um da série
    const mata = () => mataGrupo(p); sinal?.addEventListener('abort', mata, { once: true });
    let saida = '', resto = '';
    const le = d => { saida = (saida + d).slice(-300000); resto += d; const ls = resto.split('\n'); resto = ls.pop(); if (aoLer) for (const l of ls) if (l.trim()) aoLer(l.trim()); };
    p.stdout.on('data', le); p.stderr.on('data', le);
    p.on('error', e => { vivos.delete(p); falha(new Error(`não consegui rodar ${nome}: ${e.message}`)); });
    p.on('close', codigo => { vivos.delete(p); sinal?.removeEventListener('abort', mata); if (sinal?.aborted) return falha(new Cortado()); ok({ codigo, saida }); });
  });
}

/** O agente: Claude Code deste computador, sem janela (copiado do Estúdio de colagem). Devolve { texto, sessao }. */
function agente(prompt, { cwd, ferramentas, proibidas = '', leitura = [], sessao = null, retomar = false, minutos = 20, sinal, aoAndar }) {
  return new Promise((ok, falha) => {
    if (sinal?.aborted) return falha(new Cortado());
    const args = argsDoAgente({ ferramentas, proibidas, leitura, sessao, retomar });
    const p = spawn('claude', args, { cwd, env: { ...process.env, PATH }, detached: true }); vivos.add(p);
    const mata = () => mataGrupo(p);
    let resto = '', final = null, err = '', estourou = false, ultima = 0;
    const t = setTimeout(() => { estourou = true; mata(); }, minutos * 60000);
    sinal?.addEventListener('abort', mata, { once: true });
    p.stdout.on('data', d => {
      resto += d; const linhas = resto.split('\n'); resto = linhas.pop();
      for (const l of linhas) {
        let ev; try { ev = JSON.parse(l); } catch { continue; }
        if (ev.type === 'result') final = ev;
        if (ev.type !== 'assistant') continue;
        for (const c of ev.message?.content || []) {
          let linha = null;
          if (c.type === 'tool_use') { const i = c.input || {}; linha = `· ${c.name} ${String(i.file_path || i.command || i.pattern || '').replace(cwd + '/', '').replace(/\s+/g, ' ').slice(0, 110)}`; }
          else if (c.type === 'text' && c.text.trim() && !c.text.trim().startsWith('```')) linha = `“${c.text.trim().split('\n')[0].slice(0, 140)}”`;
          if (linha && aoAndar && Date.now() - ultima > 1000) { ultima = Date.now(); aoAndar(linha); }
        }
      }
    });
    p.stderr.on('data', d => { err = (err + d).slice(-400); });
    p.on('error', e => { clearTimeout(t); vivos.delete(p); falha(new Error('não achei o comando claude neste computador: ' + e.message)); });
    p.on('close', code => {
      vivos.delete(p); clearTimeout(t); sinal?.removeEventListener('abort', mata);
      if (sinal?.aborted) return falha(new Cortado());
      if (estourou) return falha(new Error(`o agente passou de ${minutos} minutos e foi parado`));
      if (final && !final.is_error) return ok({ texto: String(final.result || ''), sessao: final.session_id || sessao });
      const motivo = final?.result ? String(final.result).slice(0, 400) : `o agente parou (código ${code}): ${err.slice(-300)}`;
      falha(new Error(/hit your .*limit|usage limit|rate limit/i.test(motivo) ? `o Claude deste computador chegou ao limite de uso (${motivo}). O que já foi feito ficou guardado: quando o limite voltar, clique em Continuar.` : motivo));
    });
    p.stdin.end(prompt);
  });
}

function converterAudio(entrada, saida) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', entrada, '-vn', '-ar', '44100', '-ac', '2', '-b:a', '192k', saida], { encoding: 'utf8' });
  if (r.status !== 0) throw Object.assign(new Error(`não consegui ler o áudio enviado: ${(r.stderr || '').trim().slice(-200)}`), { status: 400 });
  const d = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', saida], { encoding: 'utf8' });
  return Math.round(Number(d.stdout) * 100) / 100;
}

const E = criarEstudio({ dados: DADOS, motor: AQUI, agente, ferramenta, converterAudio, opcao, log, lista });

// ——— estado para a página ———
const temComando = c => spawnSync('sh', ['-c', `command -v ${c}`], { env: { ...process.env, PATH } }).status === 0;
let vistas = null;
function ferramentas() {
  if (!vistas || Date.now() - vistas.em > 30000) vistas = { em: Date.now(), ffmpeg: temComando('ffmpeg'), claude: temComando('claude'), lemo: fs.existsSync(path.join(LEMO, 'core/render/page.mjs')) && fs.existsSync(path.join(LEMO, 'node_modules/playwright-core')), voz: fs.existsSync(path.join(LEMO, '.venv/bin/python')), catalogo: fs.existsSync(catalogoCaminho()) };
  return vistas;
}
// O "Vídeo novo" (fluxo de um vídeo avulso pela página) saiu da página na 0.7.0: a série é feita pela skill, e dois caminhos
// repetem tema. A chave VIDEO_NOVO não é opção do app: só vale escrita à mão no opcoes.json da máquina. Sem ela, a página é
// só o andamento da série e o servidor recusa criar projeto.
const videoNovo = () => { const v = opcao('VIDEO_NOVO', false); return v === true || /^(1|true|sim|s|on)$/i.test(String(v).trim()); };
const estado = () => ({ versao: VERSAO, dados: DADOS, entregas: E.ENTREGAS, catalogo: catalogoCaminho(), ferramentas: ferramentas(), opcoes: { REVISOES_MAX: opcao('REVISOES_MAX', 3), VIDEO_NOVO: videoNovo() },
  projetos: E.todos().map(({ sessao, ...p }) => ({ ...p, log: (p.log || []).slice(-12), ocupado: E.ocupado(p.id), proximo: E.proximoPasso(p)?.tipo || null })) });

// o andamento da série: da pasta SERIE_DIR, se existe nesta máquina; senão, da cópia publicada no repositório
// (serie/andamento.json, opção SERIE_URL ou a URL tirada do origem.json do módulo). Relido no máximo a cada 10 s (cópia: 30 s).
// `agora` (o botão "Atualizar" da página, e a página que espera uma aprovação) confere a cópia na hora; no máximo 1 vez a cada 3 s.
// A cópia do GitHub é lida pelo commit do ramo (copiaNoGit): o endereço do ramo fica guardado pelo caminho por minutos.
// Commit igual ao da última leitura = nada mudou, a cópia guardada serve. Sem a lista de ramos, lê pelo endereço do ramo.
let serieCache = { em: 0, chave: null, valor: null, sha: null };
// o origem.json é do módulo instalado (MODULO_DIR). O módulo dos vídeos longos roda este servidor de fora da pasta dele: por isso a pasta vem do ambiente
const origemRepo = () => { try { return JSON.parse(fs.readFileSync(path.join(process.env.MODULO_DIR || path.join(AQUI, '..'), 'origem.json'), 'utf8')).url; } catch { return null; } };
// O perfil (perfil.mjs) diz de que série esta página cuida: a dos vídeos curtos (a base) ou a de outro módulo (o perfil.json dele).
// A página recebe o perfil junto com o andamento, com as pastas das entregas (as do motor: PASTAS).
const pastaDaSerie = () => String(opcao('SERIE_DIR', lerPerfil().serie));
const perfilDaPagina = () => { const { serie, cache, ...p } = lerPerfil(); return { ...p, pastas: Object.fromEntries(Object.entries(PASTAS).map(([k, v]) => [k, v[0]])) }; };
async function serie(agora = false) {
  const dir = pastaDaSerie(), url = String(opcao('SERIE_URL', '') || urlDaCopia(origemRepo()) || ''), chave = `${dir}|${url}`;
  const local = lerSerie(dir);
  if (local.ok || !url) return local.ok ? local : { ...local, erro: `${local.erro}, e não sei a URL da cópia (opção SERIE_URL)` };
  if (serieCache.valor && serieCache.chave === chave && Date.now() - serieCache.em < (agora ? 3000 : 30000)) return serieCache.valor;
  const git = copiaNoGit(url); let sha = null;
  if (git) try { const r = await fetch(git.refs, { signal: AbortSignal.timeout(6000), headers: { 'cache-control': 'no-cache' } }); if (r.ok) sha = shaDoRamo(await r.text(), git.ramo); } catch { /* sem a lista de ramos: lê pelo endereço do ramo */ }
  if (sha && serieCache.valor && serieCache.chave === chave && serieCache.sha === sha) { serieCache.em = Date.now(); return serieCache.valor; }
  const ler = async alvo => {
    const r = await fetch(alvo, { signal: AbortSignal.timeout(8000), headers: { 'cache-control': 'no-cache' } });
    if (!r.ok) throw new Error(`a cópia respondeu ${r.status}`);
    const j = await r.json(); if (!j || !Array.isArray(j.itens) || !j.resumo) throw new Error('a cópia não tem o formato esperado');
    return j;
  };
  const peloRamo = () => ler(`${url}${url.includes('?') ? '&' : '?'}t=${agora ? Date.now() : Math.floor(Date.now() / 30000)}`);
  try {
    // o commit acabou de chegar e o arquivo dele ainda não responde: fica a cópia que já está aqui (a do ramo pode ser mais velha
    // que ela, e a linha voltaria atrás); sem nenhuma, vale o endereço do ramo. A próxima leitura tenta o commit de novo.
    let j, lido = sha;
    try { j = await (sha ? ler(git.noCommit(sha)) : peloRamo()); } catch (e) {
      if (!sha) throw e;
      if (serieCache.valor && serieCache.chave === chave) { serieCache.em = Date.now(); return serieCache.valor; }
      lido = null; j = await peloRamo();
    }
    // lida pelo ramo, a cópia pode ser mais velha que a que já está aqui (lida por um commit): a página não volta atrás
    const tenho = serieCache.chave === chave ? serieCache.valor : null;
    if (!lido && tenho && String(tenho.geradoEm || '') > String(j.geradoEm || '')) { serieCache.em = Date.now(); return tenho; }
    serieCache = { em: Date.now(), chave, sha: lido, valor: { ...j, ok: true, fonte: 'copia', url } };
  } catch (e) { return { ok: false, dir: local.dir, erro: `${local.erro}, e não consegui ler a cópia em ${url} (${e.message})` }; }
  return serieCache.valor;
}

/** Publica a cópia do andamento pelo motor da série. Devolve { publicado, aviso }: o que já foi gravado no disco vale mesmo se não publicar. */
function publicarAndamento(dir, msg, feito) {
  const sh = path.join(casa(dir), 'motor', 'ferramentas', 'andamento.sh');
  if (!fs.existsSync(sh)) return { publicado: false, aviso: 'a cópia publicada não foi atualizada (o motor desta pasta não tem o ferramentas/andamento.sh)' };
  const p = spawnSync('sh', [sh], { encoding: 'utf8', timeout: 90000, env: { ...process.env, PATH, SERIE_DIR: casa(dir), VIDEOS_DIR: casa(dir), ANDAMENTO_MSG: msg } }), publicado = p.status === 0;
  return { publicado, aviso: publicado ? '' : `${feito}, mas a cópia não foi publicada: ${String(p.stdout || p.stderr || p.error?.message || '').trim().split('\n').pop().slice(0, 200)}` };
}
// O botão "Abrir a pasta" no computador da série: só as três pastas de PASTAS. Numa máquina que só vê a cópia, quem abre é o app.
function abrirPasta(qual) {
  if (!Object.hasOwn(PASTAS, String(qual))) throw Object.assign(new Error(`diga qual pasta: ${Object.keys(PASTAS).join(', ')}`), { status: 400 });
  const d = PASTAS[qual].map(p => path.join(casa(pastaDaSerie()), p)).find(p => fs.existsSync(p));
  if (!d) throw Object.assign(new Error('essa pasta não existe nesta máquina'), { status: 404 });
  const p = spawnSync(process.env.ABRIR_PASTA || (process.platform === 'darwin' ? 'open' : 'xdg-open'), [d], { timeout: 8000 });
  if (p.status !== 0) throw Object.assign(new Error('não consegui abrir a pasta nesta máquina'), { status: 500 });
  return { ok: true };
}
// Excluir por definitivo o registro de uma rodada fechada: como a rodada nova, só na máquina que tem a pasta da série.
function rodadaApagar(numero) {
  const dir = pastaDaSerie();
  if (!lerSerie(dir).ok) throw Object.assign(new Error('Esta máquina só vê a cópia do andamento. A rodada se apaga no computador da série: sh ferramentas/rodada.sh apagar N'), { status: 409 });
  let r; try { r = apagarRodada(dir, numero); } catch (e) { throw Object.assign(e, { status: 400 }); }
  log(`rodada ${numero}: registro apagado`);
  return { ok: true, ...r, ...publicarAndamento(dir, `rodada ${numero} da série: registro apagado`, 'o registro foi apagado neste computador') };
}

// A rodada nova (o botão "Começar nova rodada"): só na máquina que tem a pasta da série. Fecha a rodada no disco e publica
// a cópia pelo ferramentas/andamento.sh do motor da série, se ele existe. Numa máquina que só vê a cópia, a página manda
// o pedido para a caixa do chat do app (/__meu-bot/acao), e quem fecha é o computador da série.
function rodadaNova(fecha) {
  const dir = pastaDaSerie();
  if (!lerSerie(dir).ok) throw Object.assign(new Error('Esta máquina só vê a cópia do andamento. A rodada nova começa no computador da série: sh ferramentas/rodada.sh nova'), { status: 409 });
  if (!Number.isInteger(fecha)) throw Object.assign(new Error('diga qual rodada fechar (fecha: o número da rodada atual)'), { status: 400 });
  const r = novaRodada(dir, { fecha }), { publicado, aviso } = publicarAndamento(dir, `rodada ${r.rodada.numero} da série: começa (a ${r.fechada.numero} fechou com ${r.fechada.total} vídeos)`, 'a rodada começou neste computador');
  log(`rodada ${r.fechada.numero} fechada (${r.fechada.total} vídeos); rodada ${r.rodada.numero} começou${publicado ? ' e a cópia foi publicada' : ''}`);
  return { ok: true, ...r, publicado, aviso };
}

// ——— HTTP ———
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";
// o nome que a pessoa deu a cada rodada ({ "2": "Mosias" }), nos dados desta máquina: só muda o que a página mostra
const NOMES = path.join(DADOS, 'rodadas-nomes.json');
const lerNomes = () => { try { const o = JSON.parse(fs.readFileSync(NOMES, 'utf8')); return o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => /^[1-9]\d*$/.test(k) && typeof v === 'string' && v)) : {}; } catch { return {}; } };
const gravarNome = (n, nome) => { const o = lerNomes(), limpo = nome.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 60).trim(); if (limpo) o[n] = limpo; else delete o[n]; fs.writeFileSync(`${NOMES}.tmp`, JSON.stringify(o)); fs.renameSync(`${NOMES}.tmp`, NOMES); return o; };
const json = (res, s, o) => { res.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const corpo = req => new Promise(ok => { let b = ''; req.on('data', d => { b += d; if (b.length > 5e6) req.destroy(); }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch { ok(null); } }); });
const receber = (req, destino, teto) => new Promise((ok, falha) => {
  const tmp = destino + '.recebendo', saida = fs.createWriteStream(tmp); let n = 0, erro = null;
  req.on('data', d => { n += d.length; if (n > teto && !erro) { erro = Object.assign(new Error(`o arquivo passa de ${Math.round(teto / 1e6)} MB`), { status: 400 }); req.destroy(); saida.destroy(); } });
  req.pipe(saida);
  const fim = e => { if (e || erro) { fs.rmSync(tmp, { force: true }); return falha(erro || e); } fs.renameSync(tmp, destino); ok(n); };
  saida.on('finish', () => fim()); saida.on('error', fim); req.on('error', fim); req.on('close', () => { if (erro) fim(erro); });
});
function arquivo(req, res, f, extra = {}) {
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return json(res, 404, { erro: 'não existe' });
  const tam = fs.statSync(f).size, tipo = TIPOS[path.extname(f)] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  const base = { 'content-type': tipo, 'accept-ranges': 'bytes', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra };
  if (m) { const ini = m[1] ? +m[1] : 0, fim = m[2] ? Math.min(+m[2], tam - 1) : tam - 1; res.writeHead(206, { ...base, 'content-range': `bytes ${ini}-${fim}/${tam}`, 'content-length': fim - ini + 1 }); return fs.createReadStream(f, { start: ini, end: fim }).pipe(res); }
  res.writeHead(200, { ...base, 'content-length': tam }); fs.createReadStream(f).pipe(res);
}

// o token desta instalação (relido se o arquivo mudar)
let tokenCache = { mtime: -1, valor: null };
function tokenAtual() {
  if (!TOKEN_ARQ) return null;
  try { const st = fs.statSync(TOKEN_ARQ); if (st.mtimeMs !== tokenCache.mtime) tokenCache = { mtime: st.mtimeMs, valor: fs.readFileSync(TOKEN_ARQ, 'utf8').trim() || null }; } catch { tokenCache = { mtime: -1, valor: null }; }
  return tokenCache.valor;
}
const igual = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookieDe = req => { for (const p of String(req.headers.cookie || '').split(';')) { const [k, ...v] = p.trim().split('='); if (k === 'modulo') return v.join('='); } return null; };

const idOk = id => /^[\w-]{5,90}$/.test(id) && !!E.ler(id);
const erroHttp = (res, e) => json(res, e.status || 400, { erro: e.message });

export const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1'), rota = u.pathname;
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return json(res, 403, { erro: 'só em 127.0.0.1' });
  if (TOKEN_ARQ) {
    const t = tokenAtual(), naUrl = u.searchParams.get('token');
    if (naUrl !== null && t !== null && igual(naUrl, t)) { u.searchParams.delete('token'); res.writeHead(303, { location: u.pathname + u.search, 'set-cookie': `modulo=${t}; HttpOnly; SameSite=Strict; Path=/`, 'cache-control': 'no-store' }); return res.end(); }
    const auth = String(req.headers.authorization || '');
    if (t === null || !(igual(cookieDe(req), t) || (auth.startsWith('Bearer ') && igual(auth.slice(7).trim(), t)))) return json(res, 403, { erro: 'sem token' });
  }
  try {
    if (rota === '/api/saude') return json(res, 200, { ok: true, versao: VERSAO });
    if (rota === '/api/estado') return json(res, 200, estado());
    if (rota === '/api/serie') return json(res, 200, { ...await serie(u.searchParams.get('agora') === '1'), nomes: lerNomes(), perfil: perfilDaPagina() });
    // Gerar o texto de um vídeo (só no computador da série; na cópia, a página manda o pedido para o chat)
    if (rota === '/api/texto/gerar' && req.method === 'POST') { const b = await corpo(req); try { return json(res, 200, gerarTexto(pastaDaSerie(), b?.video)); } catch (e) { return json(res, 409, { erro: e.message }); } }
    if (rota === '/api/audio/aprovar' && req.method === 'POST') { const b = await corpo(req); try { const r = aprovarAudio(pastaDaSerie(), b?.video); serieCache = { em: 0, chave: null, valor: null }; return json(res, 200, r); } catch (e) { return json(res, 409, { erro: e.message }); } }
    if (rota === '/api/audio/ouvir' && req.method === 'GET') { try { return arquivo(req, res, audioParaOuvir(pastaDaSerie(), u.searchParams.get('video'))); } catch (e) { return erroHttp(res, e); } }
    if (rota === '/api/completo/aprovar' && req.method === 'POST') { const b = await corpo(req); try { const r = aprovarCompleto(pastaDaSerie(), b?.capitulo); serieCache = { em: 0, chave: null, valor: null }; return json(res, 200, r); } catch (e) { return json(res, 409, { erro: e.message }); } }
    if (rota === '/api/pasta' && req.method === 'POST') { const b = await corpo(req); try { return json(res, 200, abrirPasta(b?.qual)); } catch (e) { return erroHttp(res, e); } }
    if (rota === '/api/rodada/nome' && req.method === 'POST') { const b = await corpo(req); if (!Number.isInteger(b?.numero) || b.numero < 1 || typeof b.nome !== 'string') return json(res, 400, { erro: 'diga o número da rodada e o nome dela' }); return json(res, 200, { nomes: gravarNome(b.numero, b.nome) }); }
    if (rota === '/api/rodada/apagar' && req.method === 'POST') { const b = await corpo(req); try { const r = rodadaApagar(b?.numero); serieCache = { em: 0, chave: null, valor: null }; return json(res, 200, r); } catch (e) { return erroHttp(res, e); } }
    if (rota === '/api/rodada/nova' && req.method === 'POST') { const b = await corpo(req); try { const r = rodadaNova(b?.fecha); serieCache = { em: 0, chave: null, valor: null }; return json(res, 201, r); } catch (e) { return erroHttp(res, e); } }
    // dentro do app, quem atende este endereço é o próprio app (põe o texto na caixa do chat); aqui só chega fora dele
    if (rota === '/__meu-bot/acao') return json(res, 404, { erro: 'Esta ação só funciona dentro do app meu-bot. Pelo terminal, no motor da série: sh ferramentas/rodada.sh nova' });
    if (rota === '/api/projeto/novo' && req.method === 'POST') { if (!videoNovo()) return json(res, 403, { erro: 'O "Vídeo novo" foi retirado da página: a série é feita pela skill gerar-videos-flovatar.' }); const b = await corpo(req); try { return json(res, 201, E.acoes.novo(b || {})); } catch (e) { return erroHttp(res, e); } }
    const m = /^\/api\/projeto\/([\w-]+)(?:\/(audio|tempos|comecar|planos|outros-planos|aprovar|ajustar|continuar|refazer|parar))?$/.exec(rota);
    if (m && idOk(m[1])) {
      const id = m[1], b = req.method === 'POST' || (req.method === 'PUT' && m[2] === 'tempos') ? await corpo(req) : null;
      if (!m[2] && req.method === 'GET') { const { sessao, ...p } = E.ler(id); return json(res, 200, p); }
      if (!m[2] && req.method === 'DELETE') return json(res, 200, { ok: true, parado: E.acoes.remover(id) });
      try {
        if (m[2] === 'audio' && req.method === 'PUT') { const bruto = E.pasta(id, 'enviado.audio'); await receber(req, bruto, 80e6); try { return json(res, 200, { ok: true, segundos: await E.acoes.audio(id, bruto) }); } finally { fs.rmSync(bruto, { force: true }); } }
        if (m[2] === 'tempos' && req.method === 'PUT') { if (!b) return json(res, 400, { erro: 'o arquivo de tempos não é um JSON' }); E.acoes.tempos(id, b); return json(res, 200, { ok: true }); }
        if (req.method !== 'POST') return json(res, 405, { erro: 'método' });
        if (m[2] === 'parar') return json(res, 200, { ok: true, parado: E.acoes.parar(id) });
        if (E.ocupado(id)) return json(res, 409, { erro: 'este vídeo já está na fila ou em produção' });
        if (m[2] === 'comecar') E.acoes.comecar(id);
        else if (m[2] === 'planos') E.acoes.aprovarPlanos(id, b?.planos ? b : null);
        else if (m[2] === 'outros-planos') E.acoes.outrosPlanos(id, b?.dica);
        else if (m[2] === 'aprovar') E.acoes.aprovarTeste(id);
        else if (m[2] === 'ajustar') E.acoes.ajustar(id, b?.pedido);
        else if (m[2] === 'continuar') E.acoes.continuar(id);
        else if (m[2] === 'refazer') E.acoes.refazer(id);
        return json(res, 202, { ok: true });
      } catch (e) { return erroHttp(res, e); }
    }
    const a = /^\/projetos\/([\w-]+)\/((?:revisao-\d{1,2}\/)?[\w.-]+\.(?:jpg|mp4|mp3))$/.exec(rota);
    if (a && idOk(a[1]) && !a[2].includes('..')) return arquivo(req, res, E.pasta(a[1], a[2]), u.searchParams.has('baixar') ? { 'content-disposition': `attachment; filename="${a[1]}-${path.basename(a[2])}"` } : {});
    // as telas de detalhe (/temas) são a mesma página: o app.js vê o endereço e desenha só a etapa
    const nome = rota === '/' || TELAS.some(t => rota === `/${t}`) ? 'index.html' : rota.slice(1);
    if (/^[a-z0-9-]+\.(html|js|css|svg)$/.test(nome)) return arquivo(req, res, path.join(UI, nome), { 'content-security-policy': CSP, 'referrer-policy': 'no-referrer' });
    return json(res, 404, { erro: 'não existe' });
  } catch (e) { log('ERRO', rota, e.message); return json(res, 500, { erro: e.message }); }
});

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  servidor.listen(PORTA, '127.0.0.1', () => { log(`Estúdio Flovatar em http://127.0.0.1:${PORTA}${TOKEN_ARQ ? ' (com token)' : ' (sem token: só este computador)'} · dados em ${DADOS}`); E.retomar(); });
}
