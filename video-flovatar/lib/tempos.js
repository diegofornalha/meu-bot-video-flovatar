// lib/tempos.js — o tempo da história vem do JSON de tempos por palavra ({ title, timestamps: [{ word, start, end }] }),
// para a cena não precisar de segundos digitados à mão. Serve na página (o montar copia para a pasta da cena) e no Node (o Estúdio).
//   const TL = await tempos();            // lê ./tempos.json
//   TL.DUR                 = fim da última palavra + 0,8 s (o respiro do render.sh)
//   TL.palavra('reino')    = início da 1ª "reino"; TL.palavra('de', 3) = início do 3º "de"; TL.fim(…) = o fim dela
//   TL.perto(12.3)         = a palavra que começa mais perto desse segundo

// a palavra comparada sem acento, sem pontuação e em minúsculas ("Helamã," → "helama")
export const norm = w => String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

export async function tempos(url = 'tempos.json') {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`tempos: não consegui ler ${url} (${r.status})`);
  return linhaDoTempo(await r.json());
}

export function linhaDoTempo(j) {
  const lista = Array.isArray(j) ? j : j && (j.timestamps || j.words);
  if (!Array.isArray(lista) || !lista.length) throw new Error('tempos: o JSON não tem a lista timestamps [{ word, start, end }]');
  const P = lista.map((w, i) => ({ i, word: String(w.word), n: norm(w.word), a: +w.start, b: +w.end }));
  for (const p of P) if (!(p.b >= p.a) || !(p.a >= 0)) throw new Error(`tempos: palavra ${p.i} ("${p.word}") com fim antes do início`);
  for (let i = 1; i < P.length; i++) if (P[i].a < P[i - 1].a - 1e-6) throw new Error(`tempos: a palavra ${i} ("${P[i].word}") começa antes da anterior`);
  const DUR = Math.round((P[P.length - 1].b + 0.8) * 1000) / 1000;
  // acha a n-ésima ocorrência de x (texto) — ou a palavra de índice x (número inteiro)
  function achar(x, n = 1) {
    if (Array.isArray(x)) [x, n] = x;
    if (typeof x === 'number') { const p = P[x]; if (!p) throw new Error(`tempos: não há palavra de índice ${x}`); return p; }
    const alvo = norm(x); let c = 0;
    for (const p of P) if (p.n === alvo && ++c === n) return p;
    throw new Error(`tempos: a palavra "${x}" (${n}ª ocorrência) não está no JSON de tempos`);
  }
  const perto = t => P.reduce((m, p) => Math.abs(p.a - t) < Math.abs(m.a - t) ? p : m, P[0]);
  return { DUR, palavras: P, palavra: (x, n) => achar(x, n).a, fim: (x, n) => achar(x, n).b, perto, titulo: (j && j.title) || '' };
}
