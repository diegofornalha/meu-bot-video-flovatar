// A máquina de etapas do Estúdio Flovatar (a mesma do Estúdio do Vídeo bíblico e do de colagem: fila de um trabalho por vez,
// interromper/remover no meio, Continuar pelo que já existe). Tudo o que sai do processo (o agente, as ferramentas, o
// ffmpeg) entra por `deps`: os testes trocam por versões de mentira e a máquina roda sem o Claude.
//   entrada (áudio + JSON opcional) → tempos → PLANOS (a pessoa aprova) → construção (agente + auditoria até zero)
//   → revisão (revisor só de leitura, até REVISOES_MAX rodadas; a lição vai para as REGRAS-CURTAS dos dados)
//   → FOLHA DE TESTE (a pessoa aprova) → render (tools/render.sh + med.mjs) → entrega
// A cena são dois arquivos, main.js e usa.json (ARQUIVOS_DA_CENA): só eles o construtor escreve.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { validaPedido, validaTempos, validaPlanos, validaRevisao, errosDaAuditoria, anotarLicao, lancadores, extrairJSON,
  promptPlanos, promptConstruir, promptCorrecaoAuditoria, promptCorrecaoRevisao, promptAjuste, promptRevisao,
  FERRAMENTAS, PROIBIDAS, MINUTOS, TENTATIVAS, REVISOES_PADRAO, ARQUIVOS_DA_CENA } from './prompts.mjs';
import { linhaDoTempo } from '../lib/tempos.js';

export class Cortado extends Error { constructor() { super('interrompido'); } }
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video';
const lerJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/**
 * deps = {
 *   dados, motor,                      // pasta de dados do módulo; pasta do motor (lib/, tools/, modelo/, pecas/, personagens/, os .md)
 *   lista() → texto                     // o catalogo.txt da cena (fichas, peças e fundos que existem); opcional
 *   agente(prompt, { id, cwd, ferramentas, proibidas, leitura, sessao, retomar, minutos, sinal, aoAndar }) → { texto, sessao }
 *   ferramenta(nome, args, { cwd, sinal, aoLer }) → { codigo, saida }    // 'audit' | 'folha' | 'render' | 'med' | 'voz'
 *   converterAudio(entrada, saida) → segundos                           // qualquer áudio → voz.mp3
 *   opcao(chave, padrao), log(...)
 * }
 */
export function criarEstudio(deps) {
  const { dados, motor } = deps, log = deps.log || (() => {}), opcao = deps.opcao || ((k, d) => d);
  const PROJ = path.join(dados, 'projetos'), ENTREGAS = path.join(dados, 'entregas'), REGRAS = path.join(dados, 'REGRAS-CURTAS.md');
  fs.mkdirSync(PROJ, { recursive: true });
  // as regras do módulo começam iguais às do motor; as lições das revisões entram só aqui (nunca no repositório)
  if (!fs.existsSync(REGRAS)) fs.copyFileSync(path.join(motor, 'REGRAS-CURTAS.md'), REGRAS);
  const revisoesMax = () => { const n = Math.round(Number(opcao('REVISOES_MAX', REVISOES_PADRAO))); return n >= 0 && n <= 6 ? n : REVISOES_PADRAO; };

  // ——— projetos: <dados>/projetos/<id>/projeto.json, voz.mp3, cena/ (onde o agente trabalha), folhas e vídeos ———
  const pasta = (id, ...r) => path.join(PROJ, id, ...r);
  const cenaDe = id => pasta(id, 'cena');
  const ler = id => lerJSON(pasta(id, 'projeto.json'));
  const grava = p => { fs.mkdirSync(pasta(p.id), { recursive: true }); p.atualizado = new Date().toISOString(); const f = pasta(p.id, 'projeto.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(p, null, 1)); fs.renameSync(f + '.tmp', f); return p; };
  const todos = () => fs.readdirSync(PROJ).map(ler).filter(Boolean).sort((a, b) => String(b.criado).localeCompare(String(a.criado)));
  const muda = (id, f) => { const p = ler(id); if (!p) return null; f(p); return grava(p); };
  const anota = (id, linha) => { muda(id, p => { p.log = [...(p.log || []), `${new Date().toLocaleTimeString('pt-BR')} ${linha}`].slice(-150); }); log(id, linha); };
  const temVoz = id => fs.existsSync(pasta(id, 'voz.mp3'));
  const temTempos = id => fs.existsSync(pasta(id, 'tempos.json'));
  const temCena = id => ARQUIVOS_DA_CENA.every(f => fs.existsSync(path.join(cenaDe(id), f))) && !!ler(id)?.construida;
  const TL = id => linhaDoTempo(lerJSON(pasta(id, 'tempos.json')));

  function novo(dados_) {
    const d = validaPedido(dados_);
    const id = `${new Date().toISOString().slice(0, 10)}-${slug(d.titulo)}-${crypto.randomBytes(2).toString('hex')}`;
    return grava({ id, criado: new Date().toISOString(), etapa: 'esperando-audio', log: [], avisos: [], versao: 0, revisoes: [], ...d });
  }

  // ——— interromper e remover no meio ———
  const cortes = new Map();
  const sinalDe = id => cortes.get(id)?.ac.signal;
  const cortado = id => !!sinalDe(id)?.aborted;
  const vivo = id => { if (cortado(id)) throw new Cortado(); };
  function parar(id) { const c = cortes.get(id); if (!c || c.fim) return false; c.fim = 'parar'; anota(id, 'interrompido por você'); c.ac.abort(); return true; }
  function remover(id) { const c = cortes.get(id); if (c) { c.fim = 'remover'; c.ac.abort(); } else fs.rmSync(pasta(id), { recursive: true, force: true }); return !!c; }

  // ——— a fila: um trabalho por vez (o agente e o render pesam) ———
  let fila = Promise.resolve();
  const emFila = new Set();
  /** Onde o projeto fica quando nada roda por ele. */
  function repouso(p) {
    if (!temVoz(p.id)) return 'esperando-audio';
    if (p.video && !p.teste) return 'pronto';
    if (p.teste) return 'teste';
    if (p.planos && !p.planosOk) return 'planos';
    return 'parado';
  }
  /** O próximo passo de um projeto parado ou com erro, pelo que já existe; null quando a vez é da pessoa. */
  function proximoPasso(p) {
    if (!temVoz(p.id)) return null;
    if (!temTempos(p.id)) return { tipo: 'tempos' };
    if (!p.planos) return { tipo: 'planos' };
    if (!p.planosOk) return null;
    if (p.aprovado && p.teste) return { tipo: 'render' };
    if (p.teste) return null;
    if (temCena(p.id) && p.revisado) return { tipo: 'teste' };
    if (temCena(p.id)) return { tipo: 'revisar' };
    return { tipo: 'construir' };
  }
  function pedir(id, tarefa) {
    if (emFila.has(id)) return false;
    emFila.add(id); cortes.set(id, { ac: new AbortController(), fim: null });
    muda(id, x => { x.etapa = 'na-fila'; x.erro = null; x.fazendo = tarefa.tipo; });
    const vez = fila.then(() => produzir(id, tarefa)).catch(e => log(id, 'ERRO na fila', e?.message)).finally(() => {
      const c = cortes.get(id); cortes.delete(id); emFila.delete(id);
      if (c?.fim === 'remover') fs.rmSync(pasta(id), { recursive: true, force: true });
      else if (c?.fim === 'parar') muda(id, x => { x.etapa = repouso(x); x.erro = null; x.fazendo = null; });
      else muda(id, x => { x.fazendo = null; });
    });
    fila = vez; return vez;
  }
  const ocupado = id => emFila.has(id);

  // ——— ferramentas e agentes, com o sinal do projeto ———
  async function rodar(id, nome, args, extra = {}) { vivo(id); const r = await deps.ferramenta(nome, args, { sinal: sinalDe(id), ...extra }); vivo(id); return r; }
  async function agente(id, prompt, o) {
    vivo(id);
    try { const r = await deps.agente(prompt, { id, sinal: sinalDe(id), aoAndar: l => anota(id, l), ...o }); vivo(id); return r; }
    catch (e) { if (cortado(id)) throw new Cortado(); throw e; }
  }
  /** O agente construtor: continua a sessão dele (as correções lembram o que já foi feito); sem sessão, abre uma nova. */
  async function construtor(id, prompt, minutos) {
    const p = ler(id), o = { cwd: cenaDe(id), ferramentas: FERRAMENTAS.construir, proibidas: PROIBIDAS.construir, leitura: [], minutos };
    if (p.sessao) { try { return await agente(id, prompt ?? 'Continue a construção da cena de onde parou: siga os planos aprovados (planos.json) e rode `node audit.mjs` até "OK".', { ...o, sessao: p.sessao, retomar: true }); } catch (e) { if (e instanceof Cortado || /minutos|limite de uso/.test(e.message)) throw e; anota(id, 'a conversa anterior do construtor não abriu: começando outra, com a cena que já existe'); } }
    const sessao = crypto.randomUUID(), r = await agente(id, `${promptConstruir(p, { regras: contaLinhas(REGRAS) })}\n\n${prompt === null ? '' : prompt}`, { ...o, sessao });
    muda(id, x => { x.sessao = r.sessao || sessao; }); return r;
  }
  const contaLinhas = f => { try { return fs.readFileSync(f, 'utf8').split('\n').length; } catch { return 0; } };
  // o motor não pode mudar durante o trabalho do agente (ele só escreve o main.js e o usa.json): uma impressão digital antes e depois
  const MOTOR = ['lib', 'tools', 'pecas', 'personagens'].filter(d => fs.existsSync(path.join(motor, d)));
  const digital = () => { const h = crypto.createHash('sha1'); for (const d of MOTOR) for (const f of fs.readdirSync(path.join(motor, d)).sort()) { const a = path.join(motor, d, f); if (fs.statSync(a).isFile()) h.update(f).update(fs.readFileSync(a)); } return h.digest('hex'); };

  // ——— a pasta da cena: o modelo, os tempos, os planos, o contrato, as regras (dos dados), a lista do catálogo e os links do motor ———
  function prepararCena(id, { novo: comecar = false } = {}) {
    const c = cenaDe(id), p = ler(id); fs.mkdirSync(c, { recursive: true });
    for (const f of ARQUIVOS_DA_CENA) if (comecar || !fs.existsSync(path.join(c, f))) fs.copyFileSync(path.join(motor, 'modelo', f), path.join(c, f));
    fs.copyFileSync(pasta(id, 'tempos.json'), path.join(c, 'tempos.json'));
    if (p.planos) fs.writeFileSync(path.join(c, 'planos.json'), JSON.stringify(p.planos, null, 1));
    for (const f of ['CONTRATO.md', 'MANUAL.md']) fs.copyFileSync(path.join(motor, f), path.join(c, f));
    fs.copyFileSync(REGRAS, path.join(c, 'REGRAS-CURTAS.md'));
    if (deps.lista) fs.writeFileSync(path.join(c, 'catalogo.txt'), deps.lista());
    for (const d of [...MOTOR.filter(d => d !== 'tools'), 'modelo']) { const l = path.join(c, d); if (!fs.existsSync(path.join(motor, d))) continue; try { fs.unlinkSync(l); } catch {} fs.symlinkSync(path.relative(c, path.join(motor, d)), l); }
    lancadores(c, motor, { dur: p.voz_segundos > 0 ? p.voz_segundos + 0.8 : 0 }); fs.mkdirSync(path.join(c, 'fotos'), { recursive: true });
    return c;
  }

  // ——— as etapas ———
  async function fazerTempos(id) {
    muda(id, x => { x.etapa = 'ouvindo'; });
    const enviados = pasta(id, 'tempos-enviados.json');
    if (fs.existsSync(enviados)) { const t = validaTempos(lerJSON(enviados)); fs.copyFileSync(enviados, pasta(id, 'tempos.json')); anota(id, `usando o tempo de cada palavra que você enviou (${t.palavras.length} palavras)`); }
    else {
      anota(id, 'ouvindo a narração (faster-whisper neste computador): marcando o tempo de cada palavra');
      const r = await rodar(id, 'voz', [pasta(id, 'voz.mp3'), pasta(id, 'tempos.json'), '--titulo', ler(id).titulo]);
      if (r.codigo !== 0) throw new Error((r.saida.split('\n').filter(l => l.startsWith('ERRO:')).pop() || r.saida.trim().split('\n').pop() || 'o reconhecimento de fala falhou').replace(/^ERRO:\s*/, ''));
      anota(id, `narração ouvida: ${validaTempos(lerJSON(pasta(id, 'tempos.json'))).palavras.length} palavras`);
    }
    await fazerPlanos(id);
  }

  async function fazerPlanos(id, dica = '') {
    const p = ler(id), tl = TL(id), c = prepararCena(id);
    muda(id, x => { x.etapa = 'planos-criando'; x.planosOk = false; x.duracao = tl.DUR; });
    anota(id, 'o agente está propondo os planos presos às palavras; costuma levar de 2 a 6 minutos');
    const r = await agente(id, promptPlanos(p, tl, { dica }), { cwd: c, ferramentas: FERRAMENTAS.planos, proibidas: PROIBIDAS.planos, leitura: [], minutos: MINUTOS.planos, sessao: crypto.randomUUID() });
    let planos; try { planos = validaPlanos(extrairJSON(r.texto), tl); } catch (e) { throw new Error(`os planos não saíram no formato combinado (${e.message}): peça outros`); }
    muda(id, x => { x.planos = planos; x.planosOk = false; x.etapa = 'planos'; });
    anota(id, `${planos.planos.length} planos propostos: confira e aprove (ou peça outros)`);
  }

  /** Auditoria até zero erros: o construtor corrige até TENTATIVAS − 1 vezes. */
  async function auditarAteZero(id) {
    for (let t = 1; ; t++) {
      muda(id, x => { x.etapa = 'conferindo'; });
      anota(id, 'conferindo a cena quadro a quadro (tools/audit.mjs)');
      const vs = ler(id).voz_segundos, r = await rodar(id, 'audit', [cenaDe(id), ...(vs > 0 ? ['--dur', (vs + 0.8).toFixed(3)] : [])]), a = errosDaAuditoria(r.saida);
      if (a.ok) { anota(id, 'auditoria: OK, zero erros'); muda(id, x => { x.auditoria = { ok: true }; }); return; }
      if (!a.total && !a.erros.length) throw new Error(`a auditoria não rodou: ${r.saida.trim().split('\n').slice(-3).join(' · ').slice(0, 300)}`);
      anota(id, `a auditoria reprovou (${a.total} quadros): ${a.erros.slice(0, 2).join(' · ').slice(0, 240)}`);
      muda(id, x => { x.auditoria = { ok: false, ...a }; });
      if (t >= TENTATIVAS) throw new Error(`a cena não passou na auditoria em ${TENTATIVAS} tentativas: ${a.erros.slice(0, 3).join(' · ')}`);
      muda(id, x => { x.etapa = 'corrigindo'; });
      const d0 = digital(); await construtor(id, promptCorrecaoAuditoria(a), MINUTOS.corrigir); if (digital() !== d0) throw new Error('o agente mexeu no motor (lib/, tools/, pecas/ ou personagens/): só o main.js e o usa.json podem mudar');
    }
  }

  /** As folhas para o revisor: uma a cada 1 s e, por plano, uma tira a 15 fps e outra a 30 fps na palavra do verbo. */
  async function folhasDaRevisao(id, rodada) {
    const p = ler(id), dir = pasta(id, `revisao-${rodada}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const tl = TL(id), out = [];
    const faz = async (arquivo, args, oQue) => { const r = await rodar(id, 'folha', [cenaDe(id), ...args, '--saida', path.join(dir, arquivo)]); if (r.codigo !== 0) throw new Error(`a folha ${arquivo} não saiu: ${r.saida.trim().split('\n').pop()}`); out.push({ arquivo: path.join(dir, arquivo), oQue }); };
    await faz('folha-1s.jpg', ['--cada', '1', '--colunas', '8', '--largura', '160'], 'um quadro a cada 1 s do vídeo inteiro (o tempo e o plano embaixo de cada um)');
    for (const [i, pl] of p.planos.planos.entries()) {
      const a = i ? p.planos.planos[i - 1].fim : 0, b = pl.fim, t = pl.palavra ? Math.max(a, Math.min(b - 0.5, tl.palavra(pl.palavra) - 0.25)) : (a + b) / 2 - 0.25;
      const n = String(i + 1).padStart(2, '0');
      await faz(`tira-${n}-15fps.jpg`, ['--tira', t.toFixed(2), '--fps', '15', '--q', '8', '--colunas', '8', '--largura', '200'], `plano ${n} (${pl.cena}): 8 quadros seguidos a 15 fps a partir de ${t.toFixed(2)} s`);
      await faz(`tira-${n}-30fps.jpg`, ['--tira', t.toFixed(2), '--fps', '30', '--q', '8', '--colunas', '8', '--largura', '200'], `plano ${n} (${pl.cena}): 8 quadros seguidos a 30 fps a partir de ${t.toFixed(2)} s`);
    }
    return out;
  }

  /** Revisão: até REVISOES_MAX rodadas; cada reprovação deixa a lição nas REGRAS-CURTAS dos dados e volta ao construtor. */
  async function revisar(id) {
    const max = revisoesMax();
    if (max === 0) { anota(id, 'revisão desligada nas opções (REVISOES_MAX = 0)'); muda(id, x => { x.revisado = true; }); return; }
    for (let rodada = (ler(id).revisoes || []).length + 1; ; rodada++) {
      muda(id, x => { x.etapa = 'revisando'; });
      anota(id, `revisão ${rodada} de ${max}: montando as folhas de quadros (1 s e tiras a 15/30 fps)`);
      const folhas = await folhasDaRevisao(id, rodada);
      anota(id, 'o revisor (só leitura) está olhando as folhas com as REGRAS-CURTAS');
      const r = await agente(id, promptRevisao(ler(id), { regras: fs.readFileSync(REGRAS, 'utf8'), folhas }), { cwd: pasta(id), ferramentas: FERRAMENTAS.revisao, proibidas: PROIBIDAS.revisao, leitura: [pasta(id)], minutos: MINUTOS.revisao, sessao: crypto.randomUUID() });
      let v; try { v = validaRevisao(extrairJSON(r.texto)); } catch (e) { throw new Error(`o revisor não respondeu no formato combinado (${e.message})`); }
      muda(id, x => { x.revisoes = [...(x.revisoes || []), { rodada, ...v, folhas: folhas.map(f => path.relative(pasta(id), f.arquivo)), em: new Date().toISOString() }]; });
      if (v.veredito === 'aprovado') { anota(id, `revisão ${rodada}: aprovado`); muda(id, x => { x.revisado = true; }); return; }
      if (v.licao && anotarLicao(REGRAS, v.licao, { titulo: ler(id).titulo })) anota(id, `lição anotada nas REGRAS-CURTAS do módulo: ${v.licao.slice(0, 120)}`);
      anota(id, `revisão ${rodada}: reprovado (${v.problemas.length} problemas): ${v.problemas.slice(0, 2).map(q => q.problema).join(' · ').slice(0, 240)}`);
      if (rodada >= max) { anota(id, `${max} rodadas de revisão: a folha de teste segue com os problemas que sobraram, para você decidir`); muda(id, x => { x.revisado = true; x.avisos = [...(x.avisos || []), ...v.problemas.map(q => `revisor: ${q.t ? `[${q.t} s] ` : ''}${q.problema}`)]; }); return; }
      muda(id, x => { x.etapa = 'corrigindo'; });
      anota(id, 'o construtor está corrigindo o que o revisor apontou');
      const d0 = digital(); await construtor(id, promptCorrecaoRevisao(v, rodada), MINUTOS.corrigir); if (digital() !== d0) throw new Error('o agente mexeu no motor (lib/, tools/, pecas/ ou personagens/): só o main.js e o usa.json podem mudar');
      await auditarAteZero(id);
    }
  }

  async function folhaDeTeste(id) {
    muda(id, x => { x.etapa = 'testando'; });
    anota(id, 'montando a folha de teste (12 quadros do vídeo)');
    const p = ler(id), n = (p.testes || 0) + 1, arquivo = `teste-${n}.jpg`;
    const r = await rodar(id, 'folha', [cenaDe(id), '--n', '12', '--colunas', '6', '--largura', '240', '--saida', pasta(id, arquivo)]);
    if (r.codigo !== 0) throw new Error(`a folha de teste não saiu: ${r.saida.trim().split('\n').pop()}`);
    if (n > 1) fs.rmSync(pasta(id, `teste-${n - 1}.jpg`), { force: true });
    muda(id, x => { x.testes = n; x.teste = { arquivo, duracao: TL(id).DUR }; x.aprovado = false; x.etapa = 'teste'; });
    anota(id, 'folha de teste pronta: aprove para renderizar, ou peça um ajuste');
  }

  async function construir(id, { ajuste = null } = {}) {
    const p = ler(id); if (!p.planosOk) throw new Error('aprove os planos antes');
    prepararCena(id, { novo: !ajuste && !p.construida });
    muda(id, x => { x.teste = null; x.aprovado = false; x.revisado = false; x.etapa = 'construindo'; if (!ajuste) { x.revisoes = []; } if (ajuste) x.ajustes = [...(x.ajustes || []), { pedido: ajuste, em: new Date().toISOString() }]; });
    anota(id, ajuste ? `o construtor está ajustando a cena: ${ajuste.slice(0, 100)}` : 'o agente está construindo a cena a partir do modelo; costuma levar de 15 a 40 minutos');
    const d0 = digital();
    await construtor(id, ajuste ? promptAjuste(ajuste) : null, MINUTOS.construir);
    if (digital() !== d0) throw new Error('o agente mexeu no motor (lib/, tools/, pecas/ ou personagens/): só o main.js e o usa.json podem mudar');
    for (const f of ARQUIVOS_DA_CENA) if (!fs.existsSync(path.join(cenaDe(id), f))) throw new Error(`o agente não escreveu o ${f}`);
    muda(id, x => { x.construida = true; });
    await auditarAteZero(id);
    await revisar(id);
    await folhaDeTeste(id);
  }

  async function renderizar(id) {
    const p = ler(id); if (!p.teste) throw new Error('falta a folha de teste aprovada');
    muda(id, x => { x.etapa = 'renderizando'; x.aprovado = true; });
    anota(id, 'renderizando a 30 fps na tela da cena (um render por vez na máquina: pode esperar a vez)');
    const versao = (p.versao || 0) + 1, arquivo = `v${versao}.mp4`, saida = pasta(id, arquivo);
    const r = await rodar(id, 'render', [cenaDe(id), pasta(id, 'voz.mp3'), saida]);
    if (r.codigo !== 0 || !fs.existsSync(saida)) throw new Error(`o render falhou: ${r.saida.trim().split('\n').slice(-2).join(' · ').slice(0, 300)}`);
    anota(id, 'conferindo o MP4: formato, duração e volume (tools/med.mjs)');
    const m = await rodar(id, 'med', [saida, '--audio', pasta(id, 'voz.mp3')]), problemasMed = m.saida.split('\n').filter(l => l.startsWith('✗'));
    // entrega: o MP4 vai para <dados>/entregas com um nome legível
    fs.mkdirSync(ENTREGAS, { recursive: true });
    const entregue = path.join(ENTREGAS, `${id}-v${versao}.mp4`); fs.copyFileSync(saida, entregue);
    muda(id, x => { x.etapa = 'pronto'; x.versao = versao; x.video = arquivo; x.entregue = entregue; x.med = { ok: m.codigo === 0, problemas: problemasMed }; x.teste = null; x.aprovado = false; x.avisos = [...(x.avisos || []), ...problemasMed.map(l => `med.mjs: ${l.replace(/^✗\s*/, '')}`)]; });
    anota(id, `pronto: ${arquivo}${problemasMed.length ? ` (med.mjs: ${problemasMed.length} avisos)` : ''} → ${entregue}`);
  }

  async function produzir(id, tarefa) {
    if (!ler(id) || cortado(id)) return;
    muda(id, x => { x.desde = new Date().toISOString(); });
    try {
      if (tarefa.tipo === 'tempos') await fazerTempos(id);
      else if (tarefa.tipo === 'planos') await fazerPlanos(id, tarefa.dica || '');
      else if (tarefa.tipo === 'construir') await construir(id);
      else if (tarefa.tipo === 'ajuste') await construir(id, { ajuste: tarefa.ajuste });
      else if (tarefa.tipo === 'revisar') { await auditarAteZero(id); await revisar(id); await folhaDeTeste(id); }
      else if (tarefa.tipo === 'teste') await folhaDeTeste(id);
      else if (tarefa.tipo === 'render') await renderizar(id);
    } catch (e) {
      if (cortado(id) || e instanceof Cortado) return;
      muda(id, x => { x.etapa = 'erro'; x.erro = e.message; }); anota(id, `ERRO: ${e.message}`);
    }
  }

  // ——— as ações da pessoa (a página chama) ———
  const acoes = {
    novo,
    /** O áudio (qualquer formato) vira voz.mp3; o que dependia do áudio antigo deixa de valer. */
    async audio(id, arquivo) {
      if (ocupado(id)) throw Object.assign(new Error('este vídeo já está em produção'), { status: 409 });
      const seg = await deps.converterAudio(arquivo, pasta(id, 'voz.mp3'));
      if (!(seg >= 3)) { fs.rmSync(pasta(id, 'voz.mp3'), { force: true }); throw Object.assign(new Error('o áudio tem menos de 3 segundos'), { status: 400 }); }
      fs.rmSync(pasta(id, 'tempos.json'), { force: true });
      muda(id, x => { x.voz_segundos = seg; x.planos = null; x.planosOk = false; x.teste = null; x.construida = false; x.sessao = null; });
      return seg;
    },
    tempos(id, j) {
      if (ocupado(id)) throw Object.assign(new Error('este vídeo já está em produção'), { status: 409 });
      validaTempos(j); fs.writeFileSync(pasta(id, 'tempos-enviados.json'), JSON.stringify(j)); fs.rmSync(pasta(id, 'tempos.json'), { force: true });
    },
    comecar(id) { if (!temVoz(id)) throw Object.assign(new Error('envie o áudio da narração antes'), { status: 400 }); return pedir(id, { tipo: 'tempos' }); },
    /** A pessoa aprova os planos (como vieram, ou editados): só agora a construção começa. */
    aprovarPlanos(id, editados) {
      const p = ler(id); if (!p.planos) throw Object.assign(new Error('ainda não há planos'), { status: 400 });
      const planos = editados ? validaPlanos(editados, TL(id)) : p.planos;
      muda(id, x => { x.planos = planos; x.planosOk = true; x.construida = false; x.sessao = null; x.teste = null; x.revisoes = []; });
      return pedir(id, { tipo: 'construir' });
    },
    outrosPlanos(id, dica) { muda(id, x => { x.planosOk = false; }); return pedir(id, { tipo: 'planos', dica: String(dica || '').slice(0, 1000) }); },
    aprovarTeste(id) { const p = ler(id); if (!p.teste) throw Object.assign(new Error('ainda não há folha de teste para aprovar'), { status: 400 }); return pedir(id, { tipo: 'render' }); },
    ajustar(id, pedido) { const t = String(pedido || '').trim(); if (t.length < 4) throw Object.assign(new Error('diga o que mudar no vídeo'), { status: 400 }); if (!ler(id).construida) throw Object.assign(new Error('ainda não há cena para ajustar'), { status: 400 }); return pedir(id, { tipo: 'ajuste', ajuste: t.slice(0, 2000) }); },
    continuar(id) { const p = ler(id), passo = proximoPasso(p); if (passo) return pedir(id, passo); muda(id, x => { x.etapa = repouso(x); x.erro = null; }); return null; },
    /** Refazer: volta aos planos, do zero (a cena e as revisões deixam de valer). */
    refazer(id) { fs.rmSync(cenaDe(id), { recursive: true, force: true }); muda(id, x => { x.planos = null; x.planosOk = false; x.construida = false; x.sessao = null; x.teste = null; x.revisoes = []; x.revisado = false; x.aprovado = false; }); return temTempos(id) ? pedir(id, { tipo: 'planos' }) : acoes.continuar(id); },
    parar, remover,
  };

  /** O Estúdio reiniciou no meio: o render aprovado recomeça; o resto volta a um estado de onde se continua com um clique. */
  function retomar() {
    for (const p of todos().reverse()) {
      if (p.etapa === 'renderizando' && p.aprovado && p.teste) { anota(p.id, 'o Estúdio reiniciou no meio do render: renderizando de novo'); pedir(p.id, { tipo: 'render' }); }
      else if (['na-fila', 'ouvindo', 'planos-criando', 'construindo', 'conferindo', 'corrigindo', 'revisando', 'testando', 'renderizando'].includes(p.etapa)) muda(p.id, x => { x.etapa = 'erro'; x.erro = 'o Estúdio reiniciou no meio do trabalho: clique em Continuar'; });
    }
  }

  return { PROJ, ENTREGAS, REGRAS, ler, todos, pasta, cenaDe, temVoz, temTempos, temCena, ocupado, proximoPasso, repouso, pedir, acoes, retomar, esperar: () => fila };
}
