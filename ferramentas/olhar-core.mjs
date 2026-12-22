// Olhar o vídeo, a parte pura (sem ffmpeg, sem disco): a "assinatura" de um vídeo é a sequência dos quadros dele
// reduzidos a 32×57 em tons de cinza, todos os 30 por segundo (conserto de um quadro só, como um clarão no primeiro
// quadro do plano, tem de aparecer). Com ela se acham os cortes (onde começa cada plano) e, comparando
// duas, os trechos que mudaram de uma versão para a outra. É o que deixa o revisor olhar só o que foi mexido.
// Testes: node --test ferramentas/olhar.test.mjs

export const LARG = 32;
export const ALT = 57;
export const QPS = 30;                 // quadros por segundo da assinatura: o mesmo da série
export const TAM = LARG * ALT;         // bytes por quadro
const BLOCO = 4;                       // a diferença é medida em blocos de 4×4 pontos: mão ou objeto pequeno que muda aparece

/** Quantos quadros inteiros há na assinatura. */
export const quadros = (buf) => Math.floor(buf.length / TAM);

/** Diferença média (0 a 255) entre dois quadros, o `i` de `a` e o `j` de `b`. */
export function difMedia(a, i, b, j) {
  let s = 0; const pa = i * TAM, pb = j * TAM;
  for (let k = 0; k < TAM; k++) s += Math.abs(a[pa + k] - b[pb + k]);
  return s / TAM;
}

/** A maior diferença média entre blocos de 4×4 pontos: sensível a mudança pequena e local. */
export function difLocal(a, i, b, j) {
  let maior = 0; const pa = i * TAM, pb = j * TAM;
  for (let by = 0; by + BLOCO <= ALT; by += BLOCO) {
    for (let bx = 0; bx + BLOCO <= LARG; bx += BLOCO) {
      let s = 0;
      for (let y = by; y < by + BLOCO; y++) for (let x = bx; x < bx + BLOCO; x++) { const k = y * LARG + x; s += Math.abs(a[pa + k] - b[pb + k]); }
      if (s > maior) maior = s;
    }
  }
  return maior / (BLOCO * BLOCO);
}

/**
 * Os cortes: instantes (s) em que o quadro inteiro troca de um para o outro. `limiar` é a diferença média entre dois
 * quadros seguidos; `minimo` (s) evita contar dois cortes colados (clarão de um quadro).
 */
export function cortes(buf, { limiar = 22, minimo = 0.4 } = {}) {
  const n = quadros(buf); const out = [];
  for (let i = 1; i < n; i++) {
    if (difMedia(buf, i - 1, buf, i) < limiar) continue;
    const t = i / QPS;
    if (out.length === 0 || t - out[out.length - 1] >= minimo) out.push(t);
  }
  return out;
}

/** Os planos [{n, de, ate}] de um vídeo de `duracao` segundos, pelos cortes. */
export function planos(listaDeCortes, duracao) {
  const marcas = [0, ...listaDeCortes.filter((t) => t > 0 && t < duracao), duracao];
  const out = [];
  for (let i = 0; i + 1 < marcas.length; i++) out.push({ n: i + 1, de: marcas[i], ate: marcas[i + 1] });
  return out;
}

/**
 * Os trechos [{de, ate}] em que `depois` difere de `antes`, quadro a quadro no mesmo instante. Quadro que só existe
 * numa das duas (durações diferentes) conta como mudado. Trechos a menos de `cola` segundos um do outro viram um só.
 */
export function mexidos(antes, depois, { limiar = 10, cola = 0.5 } = {}) {
  const na = quadros(antes), nd = quadros(depois), n = Math.max(na, nd);
  const out = [];
  for (let i = 0; i < n; i++) {
    const mudou = i >= na || i >= nd || difLocal(antes, i, depois, i) >= limiar;
    if (!mudou) continue;
    const de = i / QPS, ate = (i + 1) / QPS;
    const u = out[out.length - 1];
    if (u && de - u.ate <= cola) u.ate = ate; else out.push({ de, ate });
  }
  return out.map((x) => ({ de: Math.round(x.de * 100) / 100, ate: Math.round(x.ate * 100) / 100 }));
}

/** Trecho de até 3 quadros: um quadro isolado (clarão no corte, piscada), que se olha de perto e não pelo plano inteiro. */
export const isolado = (x) => x.ate - x.de <= 3.5 / QPS;

/**
 * O que olhar: os planos que cruzam algum trecho mexido (`motivo: 'mudou'`, com os trechos) e os vizinhos de cada um
 * (`motivo: 'vizinho'`): a maioria das reprovações de rodada 2 em diante foi regressão no plano ao lado do conserto.
 * Passe só os trechos de verdade; os quadros isolados (`isolado`) se olham à parte, de perto.
 */
export function oQueOlhar(listaDePlanos, trechos) {
  const mudou = new Map();
  for (const p of listaDePlanos) {
    // Conta o trecho que cobre pelo menos 2 quadros do plano: a ponta de um trecho que só encosta no corte não é deste plano.
    const t = trechos.map((x) => ({ de: Math.max(x.de, p.de), ate: Math.min(x.ate, p.ate) })).filter((x) => x.ate - x.de > 1.5 / QPS);
    if (t.length) mudou.set(p.n, t);
  }
  const out = [];
  for (const p of listaDePlanos) {
    if (mudou.has(p.n)) out.push({ ...p, motivo: 'mudou', trechos: mudou.get(p.n) });
    else if (mudou.has(p.n - 1) || mudou.has(p.n + 1)) out.push({ ...p, motivo: 'vizinho', trechos: [] });
  }
  return out;
}

/** Os instantes a olhar num plano: perto do começo, do fim e no meio (2 a 4, conforme a duração), longe 0,25 s dos cortes. */
export function instantes(p) {
  const d = p.ate - p.de; const m = Math.min(0.25, d / 4);
  const n = d <= 1.2 ? 2 : d <= 4 ? 3 : 4;
  return Array.from({ length: n }, (_, i) => Math.round((p.de + m + (d - 2 * m) * (i / (n - 1))) * 100) / 100);
}

/** Os instantes a olhar num plano mexido: espalhados pelo que mudou nele (do primeiro ao último trecho). */
export function instantesDoMexido(p) {
  const de = Math.min(...p.trechos.map((x) => x.de)), ate = Math.max(...p.trechos.map((x) => x.ate));
  return ate - de >= 0.2 ? instantes({ de, ate }) : instantes(p);
}

/** Os três instantes de um quadro isolado: o quadro de antes, o que mudou e o de depois. */
export const instantesDoIsolado = (x) => [Math.max(0, x.de - 1 / QPS), x.de, x.ate].map((t) => Math.round(t * 1000) / 1000);

/** "43,0" para o texto que a pessoa (e o modelo) lê; `seg2` com os centésimos (instante de um quadro). */
export const seg = (t) => t.toFixed(1).replace('.', ',');
export const seg2 = (t) => t.toFixed(2).replace('.', ',');
