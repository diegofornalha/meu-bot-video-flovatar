// Maestro da série, a parte pura (sem rede, sem disco): decide o que fazer com cada conversa do app.
// Testes: node --test ferramentas/maestro.test.mjs

// Vídeos que vão para o fim da fila (capítulo que repete outro). No Flovatar ainda não há nenhum.
export const REPETIDOS = [];
// Quem está mais perto de terminar vem primeiro na fila.
export const ORDEM_ETAPA = ['aprovado', 'revisao', 'correcao', 'conferencias', 'render', 'auditoria', 'construindo', 'planos'];

export const CFG = {
  vagas: 4,                // conversas de vídeo ao mesmo tempo
  vagasComLegado: 0,       // enquanto a conversa grande antiga trabalha, não abre outras
  maxAcoes: 6,             // envios por rodada ("continue" em conversa aberta vai pelo id, sem mexer na tela)
  maxAcoesGeral: 12,       // quando todas pararam juntas (o app foi reaberto): retoma todas na mesma rodada, até o teto de vagas
  esperaLimiteMs: 20 * 60e3,    // entre duas sondas quando as contas estão no limite
  sondaJanelaMs: 10 * 60e3,     // entre duas sondas dentro da janela de limite que o app anunciou
  provaClaudeMs: 8 * 60e3,      // conversa ainda ocupada tanto tempo depois do envio: é o Claude (a reserva responde ou desiste em 5 min)
  esperaContinuarMs: 15 * 60e3, // entre dois "continue" na mesma conversa
  respiroMs: 3 * 60e3,     // depois de um envio, tempo para a conversa aparecer como ocupada
  maxEnvios: 6,            // "continue" seguidos sem progresso antes de desistir do vídeo
  maxCortes: 8,            // cortes de tempo do app seguidos na mesma etapa (2 h cada) antes de desistir do vídeo
  adiarMs: 20 * 60e3,      // quanto espera a pessoa largar a janela do app
  // Freio por folga medida (ver folga): acima disso o maestro não abre conversa nova.
  appMemPct: 80,           // memória do usuário do app, em % do teto de aperto dele
  appPressaoPct: 10,       // % do tempo que os processos do app esperaram por memória (10 s)
  macMemLivrePct: 10,      // memória livre deste computador, mínimo
  macCpuOciosoPct: 8,      // processador ocioso deste computador, mínimo
};

/**
 * --ja: a pessoa diz que há conta livre e manda retomar agora. A configuração da rodada: mais envios de uma vez e sem
 * os 15 min entre dois "continue" na mesma conversa (em 22 dez 2026 foi preciso rodar o --ja de novo depois da espera).
 */
export const cfgDaRodada = ({ vagas, ja = false } = {}, base = CFG) => ({ ...base, vagas: vagas || base.vagas, ...(ja ? { maxAcoes: Math.max(base.maxAcoes, 12), esperaContinuarMs: base.respiroMs } : {}) });
/** --ja: o erro de limite e o envio sem resposta viram parada comum, retomada já. */
/** As opções que o maestro conhece. Qualquer outra (`--help`, erro de digitação) é recusada antes de rodar: sem isso, viraria uma rodada de verdade. */
export const OPCOES = ['--seco', '--estado', '--instalar', '--parar', '--retomar', '--ja', '--destravar', '--vagas', '--maquina', '--metricas', '--mensagem'];
/** A primeira opção (`--algo`) que o maestro não conhece, ou null. */
export const opcaoEstranha = (argv) => argv.find((a) => /^-/.test(a) && !OPCOES.includes(a)) || null;
export const classeComJa = (classe) => (classe === 'limite' || classe === 'falhou' ? 'fim' : classe);

/**
 * Há folga para mais uma conversa? m: {app: {mb, apertoMb, pressao} | null | undefined, mac: {cpuOcioso, memLivre}}.
 * app undefined: a máquina do app não é medida (não foi configurada). app null: foi pedida a medida e ela não respondeu.
 * Devolve null (há folga) ou {motivo, grave}. grave: a memória do app apertou, e aí nem "continue" sai, porque
 * retomar conversa parada gasta a mesma memória que abrir uma nova.
 */
export function folga(m, cfg = CFG) {
  const { app, mac } = m || {};
  if (app === null) return { motivo: 'a máquina do app não respondeu à medida', grave: false };
  if (app) {
    if (app.apertoMb > 0 && app.mb >= app.apertoMb * cfg.appMemPct / 100) return { motivo: `memória do app em ${app.mb} de ${app.apertoMb} MB`, grave: true };
    if (app.pressao >= cfg.appPressaoPct) return { motivo: `o app espera por memória ${app.pressao}% do tempo`, grave: true };
  }
  if (mac) {
    if (Number.isFinite(mac.memLivre) && mac.memLivre < cfg.macMemLivrePct) return { motivo: `este computador com ${mac.memLivre}% de memória livre`, grave: false };
    if (Number.isFinite(mac.cpuOcioso) && mac.cpuOcioso < cfg.macCpuOciosoPct) return { motivo: `este computador com ${mac.cpuOcioso}% de processador ocioso`, grave: false };
  }
  return null;
}

/** Como a conversa parou, pela última mensagem ({de, texto}) ou null. */
export function classificar(ultima) {
  if (!ultima || typeof ultima.texto !== 'string') return 'vazia';
  if (ultima.de === 'pessoa') return 'falhou'; // o nosso envio não virou resposta
  const fim = ultima.texto.slice(-500);
  const m = /\[erro [^\]]*\]\s*$/.exec(fim);
  if (!m) return 'fim';
  // O corte de tempo do app (backend-colima/limite-turno.js: "o trabalho passou de 2 h numa mensagem só e foi
  // encerrado"): a conversa trabalhou até ser cortada. Não é limite de conta nem erro: é só seguir.
  if (/passou de [^\]]{1,20} numa mensagem só/i.test(m[0])) return 'corte';
  return /limite|limit/i.test(m[0]) ? 'limite' : 'erro';
}

/**
 * Respostas que vieram do modelo de reserva, pelo log do app. Quando o Claude não responde, o app não dá erro na
 * conversa: responde com outro provedor ("agente falhou (…); respondendo com ollama-local"), que escreve "vou
 * continuar" e não faz o vídeo. Na conversa isso parece uma resposta comum que parou sem terminar. O motivo entre
 * parênteses diz o que houve: a conta no limite de uso (aí é esperar) ou outra coisa, como o corte de 2 h por mensagem
 * (aí é só mandar "continue"). Devolve Map(conversa -> {em: hora em ms da última resposta de reserva, limite: bool}).
 * `texto` é a saída do log, em qualquer formato (linhas ou JSON).
 */
export function reservasDoLog(texto) {
  const out = new Map();
  // O motivo pode ter aspas e vírgulas; o que não pode é atravessar para a linha seguinte (que começa por uma data).
  const re = /(\d{4}-\d\d-\d\dT[\d:.]+Z) fallback (\S+?): ((?:(?!\d{4}-\d\d-\d\dT)[^\n])*?)respondendo com /g;
  for (const m of String(texto || '').matchAll(re)) {
    const em = Date.parse(m[1]);
    if (Number.isFinite(em) && em > ((out.get(m[2]) || {}).em || 0)) out.set(m[2], { em, limite: /no limite/i.test(m[3]) });
  }
  return out;
}

/**
 * A janela de limite que o app anunciou, pelo log: a linha mais recente "… no limite até HH:MM …; respondendo com".
 * Dentro dela o app manda tudo direto para o modelo de reserva e não escreve outra linha por envio, então só a
 * primeira resposta de cada leva aparece no log: quem diz que o limite continua é a hora, não a conversa.
 * A hora vem no relógio da máquina do app (UTC). Sem hora na linha, vale 1 h.
 * Devolve {visto, ate} em ms, ou null.
 */
export function janelaDeLimite(texto) {
  let j = null;
  const re = /(\d{4}-\d\d-\d\dT[\d:.]+Z) fallback \S+?: ((?:(?!\d{4}-\d\d-\d\dT)[^\n])*?)respondendo com /g;
  for (const m of String(texto || '').matchAll(re)) {
    const visto = Date.parse(m[1]);
    if (!Number.isFinite(visto) || !/no limite/i.test(m[2]) || (j && visto <= j.visto)) continue;
    const h = /no limite até (\d{1,2}):(\d\d)/i.exec(m[2]);
    let ate = visto + 60 * 60e3;
    if (h && Number(h[1]) < 24 && Number(h[2]) < 60) {
      const d = new Date(visto); d.setUTCHours(Number(h[1]), Number(h[2]), 0, 0);
      ate = d.getTime(); if (ate <= visto) ate += 24 * 60 * 60e3;
    }
    j = { visto, ate };
  }
  return j;
}

/**
 * Os vídeos que a série já deu por feitos, para sempre: quem tem commit "vN:", quem está no registro de postados e
 * quem já tinha o mp4 sem estar em produção. A lista só cresce e fica gravada no estado: depois de postado, a pasta do
 * mp4 pode ser movida ou apagada sem o vídeo voltar para a fila (na série bíblica, em 22 dez 2026, pastas de mp4 foram movidas
 * e o maestro abriu uma conversa para refazer um vídeo já postado). Refazer de propósito continua possível: basta o vídeo ter etapa.
 */
export function feitosDeSempre({ antes = [], commits = [], postados = [], comMp4 = [], etapas = {} } = {}) {
  const s = new Set([...antes, ...commits, ...postados, ...comMp4.filter((v) => !(etapas || {})[v])]);
  return [...s].filter((v) => /^v\d+$/.test(v)).sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)));
}

/** Ordena a fila: em andamento (mais perto do fim primeiro), depois os novos em ordem, repetidos por último. */
export function ordenarFila(candidatos, etapas, repetidos = REPETIDOS) {
  const num = (v) => Number(v.slice(1));
  const peso = (v) => {
    if (repetidos.includes(v)) return 2000 + num(v) / 1000;
    const e = etapas[v];
    if (e) { const i = ORDEM_ETAPA.indexOf(e.etapa); return (i < 0 ? ORDEM_ETAPA.length : i) + num(v) / 1000; }
    return 1000 + num(v) / 1000;
  };
  return [...candidatos].sort((a, b) => peso(a) - peso(b));
}

/**
 * videos: [{v, conv, ocupada, pronto, travado, classe, ultimoEnvio, envios, cortes, reserva}] (os que o maestro
 *         acompanha; reserva = a resposta ao último envio veio do modelo de reserva, não do Claude; cortes = cortes de
 *         tempo do app seguidos na mesma etapa)
 * fila:   [vN] sem conversa, já em ordem
 * limite: {vistoEm, ultimaSonda} | null
 * freio:  null | {motivo, grave} (de folga): sem folga não abre conversa nova; se grave, também não manda "continue"
 * janela: {visto, ate} | null (de janelaDeLimite): o app anunciou a conta no limite até `ate`
 * janelaLiberada: o `visto` da janela que já se provou liberada antes da hora (a pessoa renovou o limite), ou null
 * Devolve {acoes:[{tipo:'continuar'|'abrir'|'travar', v, conv?, motivo, sonda?, corte?}], limite, janelaLiberada}
 *
 * O que conta como limite de conta: o erro de limite na própria conversa (classe 'limite') ou a janela anunciada
 * pelo app. Conversa cuja última mensagem é o nosso envio (classe 'falhou') NÃO conta: é o que sobra quando o app é
 * fechado ou reaberto no meio de um envio, e tratá-la como limite segurava todas as outras numa sonda a cada 20 min
 * (22 dez 2026: sete conversas paradas 17 min depois de o app reabrir). Ela é reenviada como parada comum, logo nas
 * duas primeiras vezes e depois devagar, e nunca trava o vídeo: se for mesmo a conta sem resposta, volta sozinha.
 */
export function decidir({ agora, cfg = CFG, legadoAtivo = false, videos = [], fila = [], limite = null, freio = null, janela = null, janelaLiberada = null }) {
  const acoes = [];
  const ativos = videos.filter((x) => x.conv && !x.pronto && !x.travado);
  const parados = ativos.filter((x) => !x.ocupada && agora - (x.ultimoEnvio || 0) >= cfg.respiroMs);
  // Parada geral: todas pararam juntas (o app foi fechado ou reaberto). Retoma todas nesta rodada, até o teto de vagas.
  const geral = parados.length >= 3 && parados.length === ativos.length;
  const maxAcoes = geral ? Math.max(cfg.maxAcoes, cfg.maxAcoesGeral || 0) : cfg.maxAcoes;
  const cabe = () => !(freio && freio.grave) && acoes.filter((a) => a.tipo !== 'travar').length < maxAcoes;
  const emLimite = parados.filter((x) => x.classe === 'limite');
  // Quantas respondem agora (ou acabaram de receber envio). O teto de vagas vale também para os "continue": a máquina do app
  // tem memória contada, e retomar todas de uma vez (depois de um reinício) a faz travar.
  let trabalhando = ativos.filter((x) => x.ocupada || agora - (x.ultimoEnvio || 0) < cfg.respiroMs).length;
  const teto = legadoAtivo ? cfg.vagasComLegado : cfg.vagas;

  // Janela de limite anunciada pelo app: dentro dela não sai "continue" (a resposta viria do modelo de reserva, que não
  // faz o vídeo, e contaria como tentativa sem progresso) nem conversa nova. Sai só uma sonda de tempos em tempos, que não
  // conta como tentativa: se a conversa sondada segue ocupada bem depois do envio, é o Claude, e o limite liberou antes da hora.
  let liberada = janelaLiberada;
  if (janela && agora < janela.ate && liberada !== janela.visto) {
    const provou = ativos.some((x) => x.ocupada && (x.ultimoEnvio || 0) > janela.visto && agora - x.ultimoEnvio >= cfg.provaClaudeMs);
    if (provou) liberada = janela.visto;
    else {
      let lj = limite && limite.vistoEm === janela.visto ? limite : { vistoEm: janela.visto, ultimaSonda: janela.visto };
      const x = [...parados].sort((a, b) => (a.ultimoEnvio || 0) - (b.ultimoEnvio || 0))[0];
      if (x && !(freio && freio.grave) && agora - lj.ultimaSonda >= cfg.sondaJanelaMs) {
        acoes.push({ tipo: 'continuar', v: x.v, conv: x.conv, motivo: 'sonda: ver se o limite liberou', sonda: true });
        lj = { ...lj, ultimaSonda: agora };
      }
      return { acoes, limite: lj, janelaLiberada: liberada };
    }
  }

  let lim = limite;
  if (emLimite.length === 0) lim = null;
  else if (!lim) lim = { vistoEm: agora, ultimaSonda: 0 };

  if (lim) {
    // Alguma conversa que recebeu envio depois do limite e está respondendo: liberou.
    // Resposta do modelo de reserva não conta: a conta do Claude continua no limite.
    const liberou = ativos.some((x) => x.ocupada && !x.reserva && (x.ultimoEnvio || 0) >= lim.vistoEm);
    const maisAntigo = [...emLimite].sort((a, b) => (a.ultimoEnvio || 0) - (b.ultimoEnvio || 0));
    if (liberou) {
      for (const x of maisAntigo) { if (!cabe() || trabalhando >= teto) break; acoes.push({ tipo: 'continuar', v: x.v, conv: x.conv, motivo: 'o limite liberou' }); trabalhando += 1; }
      // Há conta atendendo: as que pararam sem erro de limite (o corte veio sem o aviso) seguem pelo caminho normal, abaixo.
    } else {
      if (!(freio && freio.grave) && agora - lim.ultimaSonda >= cfg.esperaLimiteMs) {
        const x = maisAntigo[0];
        acoes.push({ tipo: 'continuar', v: x.v, conv: x.conv, motivo: 'sonda: ver se o limite liberou', sonda: true });
        lim = { ...lim, ultimaSonda: agora };
      }
      return { acoes, limite: lim, janelaLiberada: liberada }; // no limite, não abre conversa nova nem insiste nas outras
    }
  }

  for (const x of parados) {
    if (acoes.some((a) => a.conv === x.conv)) continue;
    const desde = agora - (x.ultimoEnvio || 0);
    if (x.classe === 'corte') {
      // Cortada pelo tempo do app: trabalhou até o corte, então segue já (o respiro já passou) e não conta como
      // "continue" sem progresso. O que a segura é o teto de cortes seguidos na mesma etapa.
      if ((x.cortes || 0) >= (cfg.maxCortes || Infinity)) { acoes.push({ tipo: 'travar', v: x.v, conv: x.conv, motivo: `${x.cortes} cortes de tempo seguidos na mesma etapa` }); continue; }
      if (!cabe() || trabalhando >= teto) continue;
      acoes.push({ tipo: 'continuar', v: x.v, conv: x.conv, motivo: 'o app cortou a resposta pelo tempo', corte: true }); trabalhando += 1;
      continue;
    }
    if (x.classe === 'falhou') {
      // O envio não virou resposta: reenvia logo nas duas primeiras vezes, depois no passo do "continue" e, passado
      // o teto, no passo da sonda de limite. Não trava: pode ser a conta sem resposta, e aí o vídeo tem de voltar sozinho.
      const n = x.envios || 0;
      if (desde < (n < 2 ? cfg.respiroMs : n < cfg.maxEnvios ? cfg.esperaContinuarMs : cfg.esperaLimiteMs)) continue;
      if (!cabe() || trabalhando >= teto) continue;
      acoes.push({ tipo: 'continuar', v: x.v, conv: x.conv, motivo: 'o envio não virou resposta' }); trabalhando += 1;
      continue;
    }
    if (desde < cfg.esperaContinuarMs) continue;
    if ((x.envios || 0) >= cfg.maxEnvios) { acoes.push({ tipo: 'travar', v: x.v, conv: x.conv, motivo: `${x.envios} envios sem progresso` }); continue; }
    if (!cabe() || trabalhando >= teto) continue;
    acoes.push({ tipo: 'continuar', v: x.v, conv: x.conv, motivo: x.classe === 'erro' ? 'parou com erro' : 'parou sem terminar' }); trabalhando += 1;
  }

  const vagas = teto - ativos.length;
  if (!freio && vagas > 0 && trabalhando < teto && fila.length > 0 && cabe()) acoes.push({ tipo: 'abrir', v: fila[0], motivo: 'há vaga' });
  return { acoes, limite: lim, janelaLiberada: liberada };
}
