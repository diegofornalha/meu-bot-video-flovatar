// tools/regras.mjs — as regras da auditoria, puras (testadas sem navegador em tests/tools.test.mjs).
// Cada uma veio de uma lição do motor (REGRAS-CURTAS.md): corte no meio de palavra, cenas emendadas, duração,
// gente cortada na borda, rosto na faixa da legenda, quem a frase cita em cena, e o que o mundo 3D pede (pintar, pronto, pisar).
export const FOLGA_PALAVRA = 0.04;   // um corte até 0,04 s dentro da palavra ainda é "entre palavras"
export const CENA_MIN = 0.8;         // uma cena mais curta que isso é um piscar
export const DUR_FOLGA = 0.06;

/** O que se confere sem desenhar: cenas = [{ nome, ini, fim }] (do palco), palavras = [{ word, start, end }].
 *  durEsperada = áudio + 0,8 s (se souber); planos = os aprovados ([{ cena, fim }]). Devolve a lista de frases de erro. */
export function conferirCenas({ cenas, palavras = [], dur, durEsperada, planos = null, conferir = false }) {
  const e = [];
  if (conferir) e.push('palco.conferir está ligado: as faixas de conferência sairiam no vídeo (deixe palco.conferir = false)');
  if (!(dur > 0)) e.push('a página não definiu window.DUR'); if (!cenas.length) { e.push('o palco não tem nenhuma cena (palco.cena)'); return e; }
  const cs = cenas.map(c => ({ ...c, fim: Math.min(c.fim, dur || c.fim) }));
  if (cs[0].ini > 0.001) e.push(`a primeira cena (${cs[0].nome}) começa em ${cs[0].ini}: o quadro zero fica sem cena`);
  cs.forEach((c, i) => {
    if (i && Math.abs(c.ini - cs[i - 1].fim) > 0.001) e.push(`cena ${c.nome} começa em ${c.ini} mas a anterior (${cs[i - 1].nome}) termina em ${cs[i - 1].fim}`);
    if (!(c.fim > c.ini)) e.push(`cena ${c.nome} termina (${c.fim}) antes de começar (${c.ini})`);
    else if (c.fim - c.ini < CENA_MIN - 1e-6) e.push(`CENA CURTA: ${c.nome} dura ${(c.fim - c.ini).toFixed(2)} s (mínimo ${CENA_MIN} s)`);
    if (i) for (const w of palavras) if (w.start + FOLGA_PALAVRA < c.ini && c.ini < w.end - FOLGA_PALAVRA) e.push(`o corte de ${c.nome} em ${c.ini} cai dentro de "${w.word}" (${w.start}–${w.end})`);
  });
  if (dur > 0 && cs[cs.length - 1].fim < dur - 0.001) e.push(`a última cena termina em ${cs[cs.length - 1].fim} e o vídeo em ${dur}: sobra tela sem cena`);
  if (palavras.length && dur > 0 && dur < palavras[palavras.length - 1].end) e.push(`DUR = ${dur} acaba antes da última palavra (${palavras[palavras.length - 1].end})`);
  if (durEsperada > 0 && dur > 0 && Math.abs(dur - durEsperada) > DUR_FOLGA) e.push(`DUR = ${dur}, mas o áudio + 0,8 s = ${durEsperada.toFixed(2)}`);
  if (planos) planos.slice(0, -1).forEach((p, i) => { if (!cs.some(c => Math.abs(c.ini - p.fim) <= 0.07)) e.push(`o plano aprovado ${i + 1} ("${p.cena}") termina em ${p.fim.toFixed(2)} s, mas nenhuma cena começa aí`); });
  return e;
}

/** O que se confere quadro a quadro: quadros = [{ t, cena, semPintar, semPronto, atores: [{ nome, cortado, legenda, foraDoMundo }] }] (palco.auditar()).
 *  Devolve { erros: [frases, com trechos seguidos juntos], quadros: nº de quadros com problema }. */
export function conferirQuadros(quadros, { planos = null } = {}) {
  const ruins = new Set(), abertos = new Map(), trechos = [];
  const marca = (f, chave, frase) => { ruins.add(f.t); const a = abertos.get(chave); if (a && a.visto === f.i - 1) { a.visto = f.i; a.ate = f.t; a.n++; } else { const n = { de: f.t, ate: f.t, n: 1, visto: f.i, frase }; abertos.set(chave, n); trechos.push(n); } };
  quadros.forEach((f, i) => { f = { ...f, i };
    if (f.semPintar) marca(f, `${f.cena}|pintar`, `a cena ${f.cena} tem vale 3D e o render(t) não chamou palco.pintar() (chame depois de desenhar a cena: sem ele o fundo fica parado ou vazio)`);
    if (f.semPronto) marca(f, `${f.cena}|pronto`, `a cena ${f.cena} tem mundo 3D e a história não chamou await palco.pronto() antes do window.READY = true (sem ele ninguém tem a sombra com o próprio desenho e nada do mundo passa na frente de ninguém)`);
    for (const a of f.atores || []) {
      if (a.foraDoMundo) marca(f, `${f.cena}|${a.nome}|m`, `${a.nome} está na cena ${f.cena}, que tem mundo 3D, sem pisar nele (ponha ...c.pe(x, z) na pose: é o que dá o tamanho pela distância, a sombra e o que passa na frente; quem fica preso à tela de propósito leva solto: true)`);
      if (a.cortado) marca(f, `${f.cena}|${a.nome}|c`, `${a.nome} cortado na borda ${a.cortado} (cena ${f.cena}; quem entra ou sai andando leva sai: true)`);
      if (a.legenda) marca(f, `${f.cena}|${a.nome}|l`, `${a.nome} com o rosto na faixa da legenda (cena ${f.cena}; suba o personagem: c.piso(s))`);
    } });
  const erros = trechos.map(x => `${x.de.toFixed(2)}${x.n > 1 ? `–${x.ate.toFixed(2)}` : ''} ${x.frase}${x.n > 1 ? ` (${x.n} quadros)` : ''}`);
  let extra = 0;
  // quem o plano aprovado cita (foco) aparece em pelo menos um quadro do plano
  if (planos) planos.forEach((p, i) => { const a = i ? planos[i - 1].fim : 0, fr = quadros.filter(f => f.t >= a && f.t < p.fim);
    for (const nome of p.foco || []) if (fr.length && !fr.some(f => (f.atores || []).some(x => x.nome === nome))) { erros.push(`${a.toFixed(2)}–${p.fim.toFixed(2)} ${nome} é o foco do plano ${i + 1} ("${p.cena}") e não aparece em nenhum quadro dele`); extra++; } });
  return { erros, quadros: ruins.size + extra };
}
