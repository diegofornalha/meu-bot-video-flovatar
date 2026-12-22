#!/usr/bin/env node
// Maestro da série do Flovatar: toca a fila de vídeos mandando mensagens às conversas do app (meu-bot), pelo controle local (MCP).
// Não usa IA nem gasta token: quem trabalha são as conversas do app, que agem neste computador pela ponte "Este computador".
// Uma conversa por vídeo. Se uma conversa para (limite de uso, fim da resposta), o maestro manda "continue".
//
//   node ferramentas/maestro.mjs            uma rodada
//   node ferramentas/maestro.mjs --seco     mostra o que faria, sem enviar nem gravar
//   node ferramentas/maestro.mjs --estado   resumo do que ele acompanha
//   node ferramentas/maestro.mjs --instalar roda sozinho a cada 3 min (launchd)
//   node ferramentas/maestro.mjs --parar    desliga o launchd
//   node ferramentas/maestro.mjs --retomar  tira a pausa depois de um erro de envio
//   node ferramentas/maestro.mjs --ja       retoma agora as conversas paradas, até o teto de vagas: dá o limite como acabado e envia mesmo com a janela do app em uso
//   node ferramentas/maestro.mjs --destravar vNNN [vMMM …]  volta a tentar vídeos que ele deu como travados (zera as tentativas) e faz uma rodada
//   node ferramentas/maestro.mjs --vagas N  muda quantas conversas de vídeo rodam ao mesmo tempo (1 a 20) e faz uma rodada
//   node ferramentas/maestro.mjs --maquina NOME  mede a memória da máquina do app por `ssh NOME` (o atalho do ~/.ssh/config; "nenhuma" desliga)
//   node ferramentas/maestro.mjs --metricas resumo das medidas por número de conversas trabalhando
//
// A cada rodada ele mede a memória do usuário do app (na máquina dele) e o processador e a memória deste computador, grava a
// medida em ~/.cache/videos-flovatar-chat/metricas.csv e só abre conversa nova havendo folga (ver folga no maestro-core).
//
// O endereço e a chave do controle são lidos de ~/.claude.json na hora; nada disso é gravado aqui.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { CFG, OPCOES, cfgDaRodada, classeComJa, classificar, decidir, feitosDeSempre, folga, janelaDeLimite, opcaoEstranha, ordenarFila, reservasDoLog } from './maestro-core.mjs';
import { M, cacheDaqui, idDe, ondeFica, serieDaqui } from './onde.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const V = serieDaqui();
const CACHE = cacheDaqui();
// O maestro da série bíblica usa a mesma janela do app: enquanto uma rodada dele está viva, esta espera a próxima.
const TRAVA_VIZINHA = path.join(os.homedir(), '.cache', 'videos-biblia-chat', 'maestro.lock');
const ESTADO = path.join(CACHE, 'maestro.json');
const LOG = path.join(CACHE, 'maestro.log');
const TRAVA = path.join(CACHE, 'maestro.lock');
const METRICAS = path.join(CACHE, 'metricas.csv');
const MCP = process.env.MAESTRO_MCP || 'meu-bot-compartilhado-staging';
const ROTULO = 'com.videos-flovatar.maestro';
const PLIST = path.join(os.homedir(), 'Library', 'LaunchAgents', `${ROTULO}.plist`);
const arg = (n) => process.argv.includes(n);
const SECO = arg('--seco');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const til = (p) => p.replace(os.homedir(), '~');

function log(msg) {
  const linha = `${new Date().toISOString()} ${msg}`;
  console.log(linha);
  if (!SECO) { fs.mkdirSync(CACHE, { recursive: true }); fs.appendFileSync(LOG, linha + '\n'); }
}
function notificar(texto) {
  if (SECO) return;
  try { execFileSync('osascript', ['-e', `display notification ${JSON.stringify(texto)} with title "Maestro do Flovatar"`], { stdio: 'ignore' }); } catch (_) { /* sem notificação */ }
}

/* ---------- medidas ---------- */
const sai = (cmd, args, ms) => new Promise((r) => execFile(cmd, args, { timeout: ms, encoding: 'utf8' }, (e, o) => r(e ? '' : String(o))));
// Memória do usuário do app, lida do cgroup dele na máquina dele. Só leitura. null: não respondeu.
// A memória que conta é a própria (a do cgroup menos o cache de arquivos): o cache o sistema devolve sozinho quando falta,
// e o modelo de reserva do app, mapeado de um arquivo de 2 GB, entrava na conta e segurava os envios sem haver aperto.
async function medirApp(maquina) {
  const remoto = 's=/sys/fs/cgroup/user.slice/user-$(id -u).slice; echo "$(cat $s/memory.current) $(cat $s/memory.high) $(sed -n "s/^some avg10=\\([0-9]*\\).*/\\1/p" $s/memory.pressure) $(pgrep -u $(id -u) -fc "claude -p") $(sed -n "s/^file \\([0-9]*\\)$/\\1/p" $s/memory.stat)"';
  const o = (await sai('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', maquina, remoto], 25000)).trim().split(/\s+/);
  if (o.length < 4 || !/^\d+$/.test(o[0])) return null;
  const mb = (x) => Math.round(Number(x) / 1048576);
  const cache = /^\d+$/.test(o[4] || '') ? Number(o[4]) : 0;
  return { mb: mb(Math.max(0, Number(o[0]) - cache)), totalMb: mb(o[0]), apertoMb: /^\d+$/.test(o[1]) ? mb(o[1]) : 0, pressao: Number(o[2]) || 0, processos: Number(o[3]) || 0 };
}
// O processador ocioso é a média de 6 s: o render ocupa todos os núcleos em rajadas, e 1 s de amostra dava de 0% a 80%.
async function medirMac() {
  const [t, m] = await Promise.all([sai('top', ['-l', '2', '-n', '0', '-s', '6'], 25000), sai('memory_pressure', [], 15000)]);
  const oc = [...t.matchAll(/([\d.]+)% idle/g)].pop();
  const li = /free percentage:\s*(\d+)%/.exec(m);
  return { cpuOcioso: oc ? Math.round(Number(oc[1])) : NaN, memLivre: li ? Number(li[1]) : NaN, carga: Number(os.loadavg()[0].toFixed(1)) };
}
const COLUNAS = ['hora', 'vagas', 'trabalhando', 'paradas', 'prontos', 'app_mb', 'app_aperto_mb', 'app_pressao', 'app_processos', 'mac_cpu_ocioso', 'mac_mem_livre', 'mac_carga', 'freio'];
function gravarMedida(l) {
  fs.mkdirSync(CACHE, { recursive: true });
  if (!fs.existsSync(METRICAS)) fs.writeFileSync(METRICAS, COLUNAS.join(',') + '\n');
  fs.appendFileSync(METRICAS, COLUNAS.map((c) => (l[c] === undefined || l[c] === null || Number.isNaN(l[c]) ? '' : String(l[c]).replace(/,/g, ';'))).join(',') + '\n');
}
// Resumo das medidas: uma linha por número de conversas trabalhando.
function metricas() {
  let linhas = []; try { linhas = fs.readFileSync(METRICAS, 'utf8').trim().split('\n').slice(1).map((x) => { const c = x.split(','); return Object.fromEntries(COLUNAS.map((k, i) => [k, c[i]])); }); } catch (_) { /* sem medidas */ }
  if (linhas.length === 0) { console.log('ainda não há medidas (o maestro grava uma por rodada).'); return; }
  const num = (l, k) => (l[k] === '' || l[k] === undefined ? NaN : Number(l[k]));
  const media = (v) => { const u = v.filter(Number.isFinite); return u.length ? u.reduce((a, b) => a + b, 0) / u.length : NaN; };
  const f = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '-');
  const grupos = new Map();
  for (const l of linhas) { const k = num(l, 'trabalhando'); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); }
  console.log(`medidas: ${linhas.length}, de ${linhas[0].hora} a ${linhas[linhas.length - 1].hora}`);
  console.log('conversas  medidas  app MB (média/máx)  MB por conversa  teto MB  espera mem.  Mac ocioso (média/mín)  Mac mem. livre (mín)  freios');
  for (const k of [...grupos.keys()].sort((a, b) => a - b)) {
    const g = grupos.get(k); const mbs = g.map((l) => num(l, 'app_mb')); const oc = g.map((l) => num(l, 'mac_cpu_ocioso')).filter(Number.isFinite); const li = g.map((l) => num(l, 'mac_mem_livre')).filter(Number.isFinite);
    console.log([String(k).padStart(9), String(g.length).padStart(8), `${f(media(mbs))}/${f(Math.max(...mbs.filter(Number.isFinite)))}`.padStart(19), f(k > 0 ? media(mbs) / k : NaN).padStart(16), f(media(g.map((l) => num(l, 'app_aperto_mb')))).padStart(8), `${f(media(g.map((l) => num(l, 'app_pressao'))), 1)}%`.padStart(12), `${f(media(oc))}%/${f(Math.min(...oc))}%`.padStart(23), `${f(Math.min(...li))}%`.padStart(21), String(g.filter((l) => l.freio).length).padStart(7)].join(' '));
  }
}

/* ---------- controle do app ---------- */
function servidor() {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude.json'), 'utf8'));
  let s = (cfg.mcpServers || {})[MCP];
  if (!s) for (const p of Object.values(cfg.projects || {})) { if (p.mcpServers && p.mcpServers[MCP]) { s = p.mcpServers[MCP]; break; } }
  if (!s || !s.url) throw new Error(`o controle "${MCP}" não está em ~/.claude.json`);
  return s;
}
let SRV = null;
async function app(nome, argumentos = {}) {
  SRV = SRV || servidor();
  const r = await fetch(SRV.url, {
    method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(SRV.headers || {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name: nome, arguments: argumentos } }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`${nome}: ${j.error.message}`);
  const texto = (j.result.content || []).map((c) => c.text || '').join('');
  if (j.result.isError) throw new Error(`${nome}: ${texto.slice(0, 300)}`);
  try { return JSON.parse(texto); } catch (_) { return texto; }
}

/**
 * O app já manda mensagem a uma conversa pelo id, sem trazê-la para a frente (meu-bot #799)? Lido da própria lista de
 * ferramentas do controle: num app de antes o `id` seria ignorado e a mensagem cairia na conversa da frente.
 */
let ENVIA_POR_ID = null;
async function enviaPorId() {
  if (ENVIA_POR_ID !== null) return ENVIA_POR_ID;
  try {
    SRV = SRV || servidor();
    const r = await fetch(SRV.url, {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(SRV.headers || {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/list', params: {} }),
    });
    const f = ((await r.json()).result.tools || []).find((t) => t.name === 'conversa_enviar');
    ENVIA_POR_ID = Boolean(f && f.inputSchema && f.inputSchema.properties && f.inputSchema.properties.id);
  } catch (_) { ENVIA_POR_ID = false; }
  return ENVIA_POR_ID;
}

const lerJson = (p, padrao) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return padrao; } };
/* ---------- a série neste computador ---------- */
function prontos() {
  try {
    const out = execFileSync('git', ['-C', M, 'log', '--format=%s'], { encoding: 'utf8', maxBuffer: 32e6 });
    return new Set((out.match(/^v\d+(?=:)/gm) || []).map(idDe));
  } catch (_) { return new Set(); }
}
/** As narrações da rodada atual (serie/rodada.json: as das rodadas fechadas não voltam para a fila): vNNN → arquivo. */
function audios() {
  const dir = path.join(V, 'motor', 'audio');
  const de = Number(lerJson(path.join(M, 'serie', 'rodada.json'), {}).deAudio) || 0;
  const mapa = {};
  for (const f of fs.readdirSync(dir)) { const m = /^(\d+)_.*\.mp3$/.exec(f); if (m && Number(m[1]) >= de) mapa[idDe(`v${Number(m[1])}`)] = f; }
  return mapa;
}
const temMp4 = (v) => { const o = ondeFica(v, V); return Boolean(o.ok && o.mp4); };

/* ---------- mensagens ---------- */
// O guia em vigor mora no motor (brief e modelos de prompt): muda aqui e vale na conversa seguinte, sem reimportar a skill.
const GUIA = til(path.join(M, 'ferramentas', 'guia'));
const REGRAS = [
  `Antes de tudo leia ${GUIA}/brief_comum.md inteiro (as regras, como VER as imagens do vídeo e como as rodadas de revisão fecham) e passe esse caminho ao CONSTRUTOR e ao REVISOR. Os modelos de prompt em vigor são ${GUIA}/prompt_construtor.md e ${GUIA}/prompt_revisor.md: valem mais que os da habilidade importada.`,
  'Como trabalhar: um ajudante CONSTRUTOR e depois um REVISOR independente (nunca o mesmo), repassando os bloqueantes numerados até o APROVADO. O construtor OLHA o vídeo inteiro antes de pedir revisão; o revisor entrega todos os bloqueantes na rodada 1 e, da rodada 2 em diante, olha só o que mudou (`ferramentas/olhar.mjs --antes`). Imagem se vê com `mcp__imagem__ver_imagem`, nunca no Navegador do app.',
  'Chame cada ajudante em PRIMEIRO plano (ferramenta Agent com `run_in_background: false`) e espere o relatório dele dentro da mesma resposta. Nesta conversa não vale o trecho da habilidade que manda lançar "em segundo plano": ajudante em segundo plano é cortado 10 minutos depois que a resposta termina, e o vídeo fica parado. Nunca termine a resposta com "fico aguardando o relatório". O ajudante atualiza o ESTADO-HANDOFF.md a cada etapa.',
  'Marque as etapas com `sh ferramentas/pronto.sh etapa vNNN <etapa> "maestro"` (de dentro do repositório).',
  'O REVISOR registra o veredito de cada rodada com `node ferramentas/veredito.mjs vNNN <rodada> APROVADO|REPROVADO ...`. Se ele terminou sem registrar, registre você exatamente o veredito do parecer dele (nunca um veredito seu).',
  'No APROVADO: `pronto.sh checar`, olhe a folha e `pronto.sh commit vNNN "<Livro capítulo: tema>"` (ele recusa se o mp4 da pasta não é o que o revisor aprovou, e escreve a rodada no commit). Não precisa me perguntar.',
  'Trabalhe só neste vídeo: não toque em outros números nem em outras pastas de história. O render é um por vez (a trava cuida).',
  'Se a resposta for interrompida, chega um "Continue de onde parou": leia de novo o ESTADO-HANDOFF.md e siga.',
];
function msgInicial(v, info, etapa, audio) {
  const o = ondeFica(v, V), l = [];
  const tema = o.ok ? o.slug.replace(/-/g, ' ') : 'narração não encontrada';
  if (info.pasta) {
    l.push(`Vídeo ${v} da série do Flovatar (${tema}): termine este vídeo, e só ele, com a skill gerar-videos-flovatar.`, '');
    l.push(`- História: ${til(path.join(M, 'historias', info.pasta))} (leia o ESTADO-HANDOFF.md primeiro).`);
  } else {
    l.push(`Vídeo ${v} da série do Flovatar (${tema}): faça este vídeo do começo ao fim, e só ele, com a skill gerar-videos-flovatar.`, '');
    l.push(`- História nova: ${o.ok ? til(o.historia) : `${til(path.join(M, 'historias'))}/<NNN>-<livro>-<CC>`} (só main.js e usa.json).`);
  }
  l.push(`- Todos os caminhos do vídeo (narração, tempos, frases, roteiro, capítulo, entrega): \`node ${til(path.join(M, 'ferramentas', 'onde.mjs'))} ${v}\`.${audio ? ` Narração: ${audio}.` : ''}`);
  if (etapa) l.push(`- Situação: ${etapa.etapa}${etapa.nota ? ` (${etapa.nota})` : ''}.`);
  for (const e of info.extra || []) l.push(`- ${e}`);
  l.push(`- Rascunhos: ${til(CACHE)}/${v}/. Revisões: ${til(CACHE)}/rev${v.slice(1)}/.`, '');
  for (const r of REGRAS) l.push(`- ${r}`);
  return l.join('\n');
}
const msgContinuar = (v) => `Continue de onde parou o vídeo ${v}. Leia de novo o ESTADO-HANDOFF.md da história e o serie/etapas.json do repositório, reabra o ajudante que faltar (construtor ou revisor) em PRIMEIRO plano (Agent com \`run_in_background: false\`) e siga até o \`pronto.sh commit\`. Não termine a resposta esperando ajudante em segundo plano: ele é cortado 10 minutos depois que a resposta termina. Se retomar um ajudante antigo com SendMessage, fique na mesma resposta até ele reportar. O guia em vigor é ${GUIA}/brief_comum.md (releia as seções de ver imagens e das rodadas de revisão e repasse aos ajudantes): imagem se vê com \`mcp__imagem__ver_imagem\`, nunca no Navegador do app; da rodada 2 em diante o revisor olha só o que mudou (\`ferramentas/olhar.mjs --antes\`); da rodada 3 em diante só bloqueia o que o brief lista; e o veredito de cada rodada é registrado com \`ferramentas/veredito.mjs\` (sem ele o \`pronto.sh commit\` recusa).`;

/* ---------- launchd ---------- */
function instalar() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${ROTULO}</string>
<key>ProgramArguments</key><array><string>${process.execPath}</string><string>${fileURLToPath(import.meta.url)}</string></array>
<key>StartInterval</key><integer>180</integer>
<key>RunAtLoad</key><true/>
<key>EnvironmentVariables</key><dict><key>PATH</key><string>${process.env.PATH}</string><key>SERIE_DIR</key><string>${V}</string></dict>
<key>StandardOutPath</key><string>${path.join(CACHE, 'maestro.saida.log')}</string>
<key>StandardErrorPath</key><string>${path.join(CACHE, 'maestro.saida.log')}</string>
</dict></plist>
`;
  fs.mkdirSync(path.dirname(PLIST), { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(PLIST, xml);
  const alvo = `gui/${process.getuid()}`;
  try { execFileSync('launchctl', ['bootout', `${alvo}/${ROTULO}`], { stdio: 'ignore' }); } catch (_) { /* não estava carregado */ }
  execFileSync('launchctl', ['bootstrap', alvo, PLIST]);
  console.log(`maestro ligado: roda a cada 3 min. Diário: ${LOG}`);
}
function parar() {
  try { execFileSync('launchctl', ['bootout', `gui/${process.getuid()}/${ROTULO}`], { stdio: 'ignore' }); } catch (_) { /* não estava carregado */ }
  try { fs.unlinkSync(PLIST); } catch (_) { /* já não havia */ }
  console.log('maestro desligado.');
}

/* ---------- uma rodada ---------- */
async function rodada() {
  const agora = Date.now();
  const st = lerJson(ESTADO, { versao: 1, legado: null, videos: {}, limite: null, adiadoDesde: null, falhasDeEnvio: 0, pausado: false });
  st.videos = st.videos || {};
  if (arg('--retomar')) { st.pausado = false; st.falhasDeEnvio = 0; }
  // --ja: a pessoa avisou que há conta livre (ou quer a retomada agora): a sonda do limite sai nesta rodada.
  // Trata o limite como acabado nesta rodada e retoma as paradas até o teto de vagas.
  const JA = arg('--ja');
  if (JA) { st.limite = null; log('--ja: retomo agora as conversas paradas (limite dado como acabado)'); }
  const id = process.argv.indexOf('--destravar');
  if (id >= 0) for (const v of process.argv.slice(id + 1)) { if (!/^v\d+$/.test(v)) break; const x = st.videos[v]; if (x && x.travado) { x.travado = false; x.envios = 0; x.cortes = 0; log(`${v}: destravado (volto a tentar)`); } }
  // --vagas N: quantas conversas de vídeo ao mesmo tempo (fica gravado; sem isso vale o padrão do maestro-core).
  const iv = process.argv.indexOf('--vagas');
  if (iv >= 0) { const n = Number(process.argv[iv + 1]); if (Number.isInteger(n) && n >= 1 && n <= 20) { st.vagas = n; log(`vagas: ${n} conversas de vídeo ao mesmo tempo`); } else { console.log('--vagas pede um número de 1 a 20'); process.exit(1); } }
  const im = process.argv.indexOf('--maquina');
  if (im >= 0) { const n = process.argv[im + 1]; if (!n || !/^[\w.@-]+$/.test(n)) { console.log('--maquina pede o atalho de ssh da máquina do app (ou "nenhuma")'); process.exit(1); } st.maquina = n === 'nenhuma' ? null : n; log(st.maquina ? 'a máquina do app passa a ser medida a cada rodada' : 'a máquina do app deixa de ser medida'); }
  const cfg = cfgDaRodada({ vagas: st.vagas, ja: Boolean(JA) });
  const gravar = () => { if (!SECO) { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(ESTADO, JSON.stringify(st, null, 1)); } };

  let ponte; let lista;
  try { ponte = await app('ponte_estado'); lista = (await app('conversas_listar')).conversas || []; }
  catch (e) {
    log(`sem contato com o app (${e.message})`);
    if (agora - (st.avisouSemApp || 0) > 60 * 60e3) { st.avisouSemApp = agora; notificar('Não consegui falar com o app: ele está aberto?'); gravar(); }
    return;
  }
  if (!ponte.ponte || ponte.ponte.fase !== 'ligada') {
    log(`"Este computador" não está ligado (${ponte.ponte ? ponte.ponte.fase : '?'}): nada a fazer`);
    if (agora - (st.avisouPonte || 0) > 60 * 60e3) { st.avisouPonte = agora; notificar('"Este computador" está desligado no app: a produção de vídeos parou.'); gravar(); }
    return;
  }
  const porId = new Map(lista.map((c) => [c.id, c]));
  const etapas = lerJson(path.join(M, 'serie', 'etapas.json'), {});
  const feitos = prontos();
  const aud = audios();

  // A conversa grande antiga: enquanto ela trabalha, os vídeos são dela.
  if (st.legado && st.legado.ativo) {
    const c = porId.get(st.legado.id);
    if (c && c.ocupada) st.legado.parado = 0;
    else if (++st.legado.parado >= 2) { st.legado.ativo = false; log('a conversa antiga parou: os vídeos em andamento passam para conversas próprias'); }
  }
  const legadoAtivo = Boolean(st.legado && st.legado.ativo);

  // Respostas que vieram do modelo de reserva (a conta do Claude no limite): o log do app é quem diz.
  // O mesmo log diz até que hora a conta está no limite: dentro dessa janela só sai a sonda (ver decidir).
  let reservas = new Map(); let janela = null;
  try { const r = await app('log_ler', { linhas: 2000, filtro: 'fallback' }); const t = typeof r === 'string' ? r : JSON.stringify(r); reservas = reservasDoLog(t); janela = janelaDeLimite(t); } catch (e) { log(`não li o log do app (${e.message}): sigo sem saber das respostas de reserva`); }

  // Situação de cada vídeo acompanhado.
  const videos = [];
  for (const [v, x] of Object.entries(st.videos)) {
    if (x.conv && !porId.has(x.conv)) { if (!feitos.has(v)) log(`${v}: a conversa ${x.conv} sumiu da lista; o vídeo volta para a fila`); x.conv = null; }
    const pronto = feitos.has(v);
    if (pronto && !x.pronto) { x.pronto = true; log(`${v}: pronto (commit feito)`); }
    if (etapas[v] && etapas[v].em !== x.etapaEm) { x.etapaEm = etapas[v].em; x.envios = 0; x.cortes = 0; }
    if (!x.conv || pronto || x.travado) { videos.push({ v, conv: x.conv, pronto, travado: Boolean(x.travado), ocupada: false }); continue; }
    const c = porId.get(x.conv);
    // O app recusou o último envio ("ainda está respondendo", com a conversa parada: botão de envio preso). Por 30 min ela
    // conta como parada comum com envio recente: não segura as outras no modo limite e é tentada de novo depois.
    if (!c.ocupada && x.recusadaEm && agora - x.recusadaEm < 30 * 60e3) { videos.push({ v, conv: x.conv, pronto, travado: false, ocupada: false, classe: 'fim', ultimoEnvio: x.recusadaEm, envios: x.envios || 0 }); continue; }
    let classe = 'fim';
    // A resposta ao nosso último envio veio do modelo de reserva: aquele "continue" não foi uma tentativa de verdade.
    // Quem segura as outras no limite de uso é a janela anunciada pelo app (janelaDeLimite), não esta marca.
    const r0 = reservas.get(x.conv);
    const daReserva = Boolean(r0 && r0.em >= (x.ultimoEnvio || 0));
    const reserva = daReserva && r0.limite;
    if (daReserva && x.reservaVista !== r0.em) { x.reservaVista = r0.em; x.envios = Math.max(0, (x.envios || 0) - 1); log(`${v}: a resposta veio do modelo de reserva (${r0.limite ? 'conta do Claude no limite; espero o limite liberar' : 'o Claude foi cortado antes; sigo com o "continue"'})`); }
    if (!c.ocupada) {
      try { const r = await app('conversa_ler', { id: x.conv, ultimas: 1 }); classe = classificar((r.ultimas || [])[0] || null); } catch (e) { log(`${v}: não li a conversa (${e.message})`); }
      // --ja: a pessoa diz que há conta livre. O erro de limite e o envio sem resposta viram parada comum, retomada já.
      if (JA) classe = classeComJa(classe);
    }
    videos.push({ v, conv: x.conv, pronto, travado: false, ocupada: Boolean(c.ocupada), classe, ultimoEnvio: x.ultimoEnvio || 0, envios: x.envios || 0, cortes: x.cortes || 0, reserva });
  }

  // A fila: o que tem áudio, não está pronto, e ainda não tem conversa.
  const comConversa = new Set(videos.filter((x) => x.conv).map((x) => x.v));
  // Feito uma vez, feito para sempre: sem o mp4 na pasta (movido ou apagado depois de postado) o vídeo não volta sozinho.
  st.feitos = feitosDeSempre({ antes: st.feitos || [], commits: [...feitos], postados: Object.keys(lerJson(path.join(M, 'serie', 'postados.json'), {})), comMp4: Object.keys(aud).filter(temMp4), etapas });
  const deSempre = new Set(st.feitos);
  const candidatos = Object.keys(aud).filter((v) => !feitos.has(v) && !comConversa.has(v) && !(st.videos[v] && st.videos[v].travado) && (etapas[v] || (!temMp4(v) && !deSempre.has(v))));
  const fila = ordenarFila(candidatos, etapas);

  // Folga das duas máquinas: sem ela não se abre conversa nova (e, com a memória do app apertada, nem "continue").
  const [mApp, mMac] = await Promise.all([st.maquina ? medirApp(st.maquina) : undefined, medirMac()]);
  const freio = folga({ app: mApp, mac: mMac }, cfg);
  // --ja: a pessoa diz que há conta livre; a janela anunciada deixa de valer.
  if (JA && janela) st.janelaLiberada = janela.visto;
  const { acoes, limite, janelaLiberada } = decidir({ agora, cfg, legadoAtivo, videos, fila, limite: st.limite, freio, janela, janelaLiberada: st.janelaLiberada || null });
  const hm = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const naJanela = Boolean(janela && agora < janela.ate && janelaLiberada !== janela.visto);
  if (!SECO && !arg('--estado')) {
    // A janela entra no diário quando abre e quando fecha (pela hora ou porque a sonda achou o Claude respondendo).
    if (naJanela && st.janelaVista !== janela.visto) { st.janelaVista = janela.visto; log(`conta do Claude no limite até ${hm(janela.ate)}: não mando "continue" nem abro conversa nova; sondo de 10 em 10 min`); }
    if (!naJanela && st.janelaVista && st.janelaFechada !== st.janelaVista) { st.janelaFechada = st.janelaVista; log(janela && janelaLiberada === janela.visto && agora < janela.ate ? 'o limite liberou antes da hora: retomo as conversas' : 'passou a hora do limite: retomo as conversas'); }
    st.janelaLiberada = janelaLiberada;
  }
  const conta = (f) => videos.filter(f).length;
  if (!SECO && !arg('--estado')) {
    gravarMedida({ hora: new Date(agora).toISOString(), vagas: cfg.vagas, trabalhando: conta((x) => x.ocupada), paradas: conta((x) => x.conv && !x.ocupada && !x.pronto && !x.travado), prontos: feitos.size, app_mb: mApp && mApp.mb, app_aperto_mb: mApp && mApp.apertoMb, app_pressao: mApp && mApp.pressao, app_processos: mApp && mApp.processos, mac_cpu_ocioso: mMac.cpuOcioso, mac_mem_livre: mMac.memLivre, mac_carga: mMac.carga, freio: freio ? freio.motivo : '' });
    // O freio entra no diário quando liga, quando muda de motivo e quando solta.
    const chave = freio ? freio.motivo.replace(/\d+/g, '#') : null;
    if (chave !== (st.freio || null)) { log(freio ? `sem folga: ${freio.motivo}; não abro conversa nova${freio.grave ? ' nem mando "continue"' : ''}` : 'voltou a folga: volto a abrir conversa nova'); st.freio = chave; }
  }
  st.limite = limite;
  st.ultimaRodada = new Date(agora).toISOString();
  // Uma linha de resumo por hora no diário, para se ver que ele está vivo.
  if (!SECO && !arg('--estado') && agora - (st.resumoEm || 0) >= 60 * 60e3) {
    st.resumoEm = agora;
    const n = (f) => videos.filter(f).length;
    log(`resumo: conversa antiga ${legadoAtivo ? 'trabalhando' : 'encerrada'}; ${n((x) => x.ocupada)} conversa(s) de vídeo trabalhando, ${n((x) => x.conv && !x.ocupada && !x.pronto && !x.travado)} parada(s), ${n((x) => x.pronto)} pronto(s), ${fila.length} na fila${limite ? '; contas no limite' : ''}`);
  }

  if (arg('--estado') || SECO) {
    console.log(`conversa antiga: ${st.legado ? (legadoAtivo ? 'trabalhando' : 'encerrada') : 'não há'} · limite: ${naJanela ? `sim, até ${hm(janela.ate)}` : limite ? 'sim' : 'não'} · pausado: ${st.pausado ? 'sim' : 'não'} · vagas: ${cfg.vagas}`);
    for (const x of videos) console.log(`  ${x.v}  ${x.pronto ? 'pronto' : x.travado ? 'travado' : !x.conv ? 'sem conversa' : x.ocupada ? 'trabalhando' : `parado (${x.classe})`}  ${x.conv || ''}`);
    console.log(`fila (${fila.length}): ${fila.slice(0, 12).join(' ')}${fila.length > 12 ? ' …' : ''}`);
    console.log(`medida: app ${mApp ? `${mApp.mb} de ${mApp.apertoMb} MB próprios (${mApp.totalMb} com o cache de arquivos), espera por memória ${mApp.pressao}%, ${mApp.processos} processo(s)` : mApp === null ? 'não respondeu' : 'não medido (--maquina)'} · este computador ${mMac.cpuOcioso}% de processador ocioso, ${mMac.memLivre}% de memória livre · folga: ${freio ? `não (${freio.motivo})` : 'sim'}`);
    console.log(`ações: ${acoes.length === 0 ? 'nenhuma' : acoes.map((a) => `${a.tipo} ${a.v} (${a.motivo})`).join('; ')}`);
    if (arg('--estado')) return;
  }
  if (SECO) return;

  // O painel do Estúdio lê a cópia publicada. Quando o registro do YouTube (serie/postados.json) muda, publico o andamento
  // nesta rodada, sem esperar o chat da agenda terminar a leva: a contagem do que falta programar fica em dia em poucos minutos.
  try {
    const assin = createHash('sha1').update(fs.readFileSync(path.join(M, 'serie', 'postados.json'))).digest('hex');
    if (assin !== st.postadosAssin) {
      try {
        execFileSync('sh', [path.join(AQUI, 'andamento.sh')], { cwd: M, stdio: 'ignore', timeout: 120000 });
        st.postadosAssin = assin; st.andamentoFalhou = false; log('o registro do YouTube mudou: andamento publicado');
      } catch (_) { if (!st.andamentoFalhou) { st.andamentoFalhou = true; log('o registro do YouTube mudou, mas o andamento não saiu (arquivo em stage ou sem rede); tento na próxima rodada'); } }
    }
  } catch (_) { /* sem registro ainda */ }

  for (const a of acoes.filter((x) => x.tipo === 'travar')) {
    st.videos[a.v].travado = true; log(`${a.v}: travado (${a.motivo})`); notificar(`${a.v} parou de andar: ${a.motivo}. Olhe a conversa dele.`);
  }
  const envios = acoes.filter((x) => x.tipo !== 'travar');
  // Conversa de vídeo já pronto: arquiva (uma por rodada), para a lista do app não encher.
  const arq = Object.entries(st.videos).find(([, x]) => x.pronto && x.conv && !x.arquivada && porId.has(x.conv) && !porId.get(x.conv).ocupada);
  if (envios.length === 0 && !arq) { gravar(); return; }
  if (st.pausado && envios.length > 0) { log('pausado depois de erro de envio: rode com --retomar depois de olhar o app'); gravar(); return; }

  // "Continue" numa conversa aberta vai pelo id, sem mexer na tela (quando o app já sabe): aí não há o que adiar.
  const porIdOk = await enviaPorId();
  const semTela = (a) => a.tipo === 'continuar' && porIdOk && porId.has(a.conv) && porId.get(a.conv).aberta;
  // A pessoa está na janela do app? Espera um pouco antes de trocar a conversa da frente.
  if (arq || !envios.every(semTela)) try {
    const u = await app('uso');
    if (!JA && u.janelaEmFoco && u.ociosoHaSeg < 90) {
      st.adiadoDesde = st.adiadoDesde || agora;
      if (agora - st.adiadoDesde < CFG.adiarMs) { log(`a janela do app está em uso: adio ${envios.length} envio(s)`); gravar(); return; }
      log('a janela do app segue em uso há 20 min: envio assim mesmo');
    }
  } catch (_) { /* sem a resposta, segue */ }
  st.adiadoDesde = null;

  if (arq) {
    const [v, x] = arq;
    try {
      if (!porId.get(x.conv).arquivada) { await app('comando_rodar', { id: `c:${x.conv}` }); await pausa(1500); await app('comando_rodar', { id: 'a:archive' }); await pausa(1000); }
      x.arquivada = true; log(`${v}: conversa arquivada`);
    } catch (e) { log(`${v}: não arquivei a conversa (${e.message})`); }
  }

  for (const a of envios) {
    let peloTeclado = false;
    try {
      const x = st.videos[a.v] = st.videos[a.v] || {};
      if (a.tipo === 'continuar') {
        await app('nota', { texto: `Maestro dos vídeos: ${a.v} ${a.motivo}; mando "continue" na conversa dele.` }).catch(() => {});
        if (semTela(a)) await app('conversa_enviar', { id: a.conv, texto: msgContinuar(a.v) });
        else {
          await app('comando_rodar', { id: `c:${a.conv}` }); await pausa(1500);
          try { await app('conversa_enviar', { texto: msgContinuar(a.v) }); } catch (e) {
            // Botão de envio preso em "Parar" (a aba foi fechada no meio de uma resposta e o app não desfaz isso): a conversa está
            // parada, e Enter na caixa de escrever envia como a pessoa faria. Só com o app dizendo que ela não está ocupada.
            const k = ((await app('conversas_listar')).conversas || []).find((q) => q.id === a.conv);
            if (!/ainda está respondendo/.test(e.message) || !k || k.ocupada) throw e;
            log(`${a.v}: botão de envio preso; mando pelo teclado`); peloTeclado = true;
            await app('ui_digitar', { seletor: '#input', texto: msgContinuar(a.v), enter: true });
          }
        }
        // A sonda do limite não conta como tentativa: quem responde a ela, quase sempre, é o modelo de reserva.
        // O "continue" depois do corte de tempo também não: a conversa trabalhou até o corte. Ele tem a contagem própria.
        x.ultimoEnvio = Date.now(); if (a.corte) x.cortes = (x.cortes || 0) + 1; else if (!a.sonda) x.envios = (x.envios || 0) + 1; x.recusadaEm = null;
        await pausa(2500);
        const c = ((await app('conversas_listar')).conversas || []).find((k) => k.id === a.conv);
        const r = c && !c.ocupada ? await app('conversa_ler', { id: a.conv, ultimas: 1 }) : null;
        const chegou = Boolean(c && (c.ocupada || ((r.ultimas || [])[0] || {}).texto === msgContinuar(a.v)));
        if (!chegou && peloTeclado) { await app('ui_digitar', { seletor: '#input', texto: '' }).catch(() => {}); x.ultimoEnvio = null; throw new Error('ainda está respondendo (nem pelo teclado o envio entrou)'); }
        if (!chegou) throw new Error('o envio não apareceu na conversa certa');
        log(`${a.v}: "continue" enviado (${a.motivo})`);
      } else {
        if (!etapas[a.v]) { try { execFileSync('sh', [path.join(AQUI, 'pronto.sh'), 'etapa', a.v, 'planos', 'maestro'], { cwd: M, stdio: 'ignore', timeout: 60000 }); } catch (_) { log(`${a.v}: não consegui marcar a etapa (segue assim mesmo)`); } }
        await app('nota', { texto: `Maestro do Flovatar: abro uma conversa para o ${a.v}.` }).catch(() => {});
        const antes = new Set(((await app('conversas_listar')).conversas || []).map((k) => k.id));
        await app('comando_rodar', { id: 'a:new' }); await pausa(2000);
        await app('conversa_enviar', { texto: msgInicial(a.v, x, etapas[a.v], aud[a.v]) });
        x.ultimoEnvio = Date.now(); x.envios = 1;
        await pausa(3000);
        const nova = ((await app('conversas_listar')).conversas || []).find((k) => !antes.has(k.id) && String(k.titulo || '').startsWith(`Vídeo ${a.v} `));
        if (!nova) throw new Error('não achei a conversa nova depois do envio');
        x.conv = nova.id; x.abertaEm = Date.now();
        log(`${a.v}: conversa aberta (${nova.id})`);
      }
      st.falhasDeEnvio = 0;
    } catch (e) {
      // Recusa do app sem nada enviado: não é envio em conversa errada. Anota, deixa essa de lado por um tempo e segue para a próxima.
      if (/ainda está respondendo/.test(e.message)) { (st.videos[a.v] = st.videos[a.v] || {}).recusadaEm = Date.now(); log(`${a.v}: o app recusou o envio (diz que a conversa ainda responde, mas ela está parada); tento de novo em 15 min`); continue; }
      st.falhasDeEnvio = (st.falhasDeEnvio || 0) + 1;
      log(`${a.v}: ERRO no envio (${e.message})`);
      if (st.falhasDeEnvio >= 2) { st.pausado = true; notificar('O maestro parou: dois envios seguidos não chegaram à conversa certa. Olhe o app.'); log('pausado: dois erros de envio seguidos'); }
      break;
    }
  }
  gravar();
}

// A rodada de verdade abre e retoma conversas pelo que o histórico DESTA pasta diz que está pronto. Numa cópia de trabalho
// (git worktree) o histórico é de outro ramo e ele reabriria vídeo já fechado: ali só se olha (--seco, --estado, --mensagem).
const copiaDeTrabalho = () => { try { const g = (a) => path.resolve(M, execFileSync('git', ['-C', M, 'rev-parse', a], { encoding: 'utf8' }).trim()); return g('--git-dir') !== g('--git-common-dir'); } catch (_) { return false; } };
const estranha = opcaoEstranha(process.argv.slice(2));
if (estranha) { console.log(`não conheço a opção ${estranha}. As que existem: ${OPCOES.join(' ')} (sem opção: uma rodada)`); process.exit(2); }
else if (!SECO && !arg('--estado') && !arg('--mensagem') && !arg('--metricas') && copiaDeTrabalho()) { console.log(`esta pasta é uma cópia de trabalho do motor (${til(M)}): a rodada de verdade só roda da pasta principal. Aqui use --seco, --estado, --mensagem ou --metricas.`); process.exit(2); }
else if (arg('--instalar')) instalar();
else if (arg('--parar')) parar();
else if (arg('--metricas')) metricas();
else if (arg('--mensagem')) { // mostra a mensagem inicial de um vídeo, sem enviar
  const v = process.argv[process.argv.indexOf('--mensagem') + 1];
  const st = lerJson(ESTADO, { videos: {} });
  console.log(msgInicial(v, (st.videos || {})[v] || {}, lerJson(path.join(M, 'serie', 'etapas.json'), {})[v], audios()[v]));
}
else {
  // Uma rodada por vez.
  fs.mkdirSync(CACHE, { recursive: true });
  let dono = null; try { dono = Number(fs.readFileSync(TRAVA, 'utf8')); } catch (_) { /* sem trava */ }
  let vivo = false; if (dono) { try { process.kill(dono, 0); vivo = true; } catch (_) { vivo = false; } }
  if (vivo && !SECO && !arg('--estado')) { console.log('outra rodada do maestro está em andamento'); process.exit(0); }
  let vizinha = false; try { process.kill(Number(fs.readFileSync(TRAVA_VIZINHA, 'utf8')), 0); vizinha = true; } catch (_) { vizinha = false; }
  if (vizinha && !SECO && !arg('--estado')) { console.log('o maestro da série bíblica está numa rodada: espero a próxima'); process.exit(0); }
  const minha = !SECO && !arg('--estado');
  if (minha) fs.writeFileSync(TRAVA, String(process.pid));
  try { await rodada(); } catch (e) { log(`rodada falhou: ${e.stack || e.message}`); process.exitCode = 1; }
  finally { if (minha) { try { fs.unlinkSync(TRAVA); } catch (_) { /* já saiu */ } } }
}
