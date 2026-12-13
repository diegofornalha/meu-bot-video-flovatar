"""Tempo de cada palavra de uma narração: {"timestamps":[{"word","start","end"}]}.
Uso: python alinhar.py audio.mp3 roteiro.txt saida.json [trechos.json]
O Whisper (faster-whisper, local) ouve o áudio e dá o tempo das palavras que entendeu. Com o trechos.json da história
(começo e fim exatos de cada trecho narrado), cada trecho é ouvido sozinho e cada palavra do roteiro fica presa dentro do
trecho dela: o que o Whisper não ouviu é repartido pelo tamanho das palavras só dentro daquele trecho (e avisado na saída)."""
import difflib, json, re, sys, unicodedata
import numpy as np
from faster_whisper import WhisperModel, decode_audio

audio, rot, out = sys.argv[1:4]
trechos_f = sys.argv[4] if len(sys.argv) > 4 else None
texto = open(rot, encoding="utf-8").read().strip()
script = texto.split()

def norm(w):
    w = unicodedata.normalize("NFD", w.lower())
    w = "".join(c for c in w if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", w)

model = WhisperModel("small", device="cpu", compute_type="int8")
SR = 16000
wav = decode_audio(audio, sampling_rate=SR)
# nomes próprios do roteiro: a única dica dada ao Whisper. NUNCA passar o começo do roteiro como dica (initial_prompt):
# ele toma a dica por "já transcrito" e deixa de ouvir justamente essas palavras, que acabam com tempo estimado.
NOMES = sorted({re.sub(r"[^\wÀ-ÿ]", "", w) for i, w in enumerate(script) if w[:1].isupper() and i and not re.search(r"[.!?…:]$", script[i - 1])})
DICA = ("Nomes: " + ", ".join(NOMES) + ".") if NOMES else None

def ouvir(a=None, b=None, dica=None):
    """Palavras que o Whisper ouve em [a, b] do áudio (o áudio inteiro sem a e b), com o tempo no áudio inteiro."""
    if a is None: clip, a0, pad = wav, 0.0, 0.0
    else:
        a0, pad = max(0.0, a - 0.12), 0.3
        z = np.zeros(int(pad * SR), dtype=np.float32)
        clip = np.concatenate([z, wav[int(a0 * SR):int((b + 0.12) * SR)], z])
    segs, _ = model.transcribe(clip, language="pt", word_timestamps=True, vad_filter=False, beam_size=5,
                               condition_on_previous_text=False, initial_prompt=dica)
    return [(w.word.strip(), w.start - pad + a0, w.end - pad + a0) for s in segs for w in s.words]

def voz_comeca(a, b, piso=0.06):
    """Onde o som começa dentro de [a, b]: a primeira janela de 20 ms acima do piso (fração do pico do trecho).
    O Whisper costuma atrasar a 1ª palavra, e a borda do trecho cai no meio da pausa: nenhum dos dois serve."""
    i0, i1 = int(max(0.0, a) * SR), int(min(b + 0.25, len(wav) / SR) * SR)
    if i1 - i0 < SR // 50: return a
    n = SR // 50                                   # janelas de 20 ms
    janelas = wav[i0:i1][:(i1 - i0) // n * n].reshape(-1, n)
    rms = np.sqrt((janelas.astype(np.float32) ** 2).mean(axis=1))
    if rms.max() <= 0: return a
    acima = np.flatnonzero(rms > piso * rms.max())
    if not len(acima): return a
    return round(min(max(a, a + float(acima[0]) * 0.02 - 0.02), b), 3)

def casar(palavras, ouvidas, ini, fim):
    """Tempos de `palavras` dentro de [ini, fim], usando as `ouvidas` (palavra, começo, fim) que baterem."""
    t = [None] * len(palavras); casadas = 0
    a = [norm(w) for w in palavras]; b = [norm(w) for w, _, _ in ouvidas]
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                s, e = ouvidas[j1 + k][1:]; t[i1 + k] = (min(max(s, ini), fim), min(max(e, ini), fim)); casadas += 1
    falta = [k for k in range(len(t)) if t[k] is None]
    i = 0
    while i < len(t):
        if t[i] is not None: i += 1; continue
        j = i
        while j < len(t) and t[j] is None: j += 1
        st = t[i - 1][1] if i > 0 else ini
        en = t[j][0] if j < len(t) else fim
        en = max(en, st)
        tot = sum(len(palavras[k]) + 1 for k in range(i, j)); acc = 0
        for k in range(i, j):
            s0 = st + (en - st) * acc / tot; acc += len(palavras[k]) + 1
            t[k] = (s0, st + (en - st) * acc / tot)
        i = j
    return t, casadas, falta

times, ok, estimadas = None, 0, []
if trechos_f:
    trechos = json.load(open(trechos_f, encoding="utf-8"))
    if [w for c in trechos for w in c["text"].split()] == script:
        times = []; inteiro = None
        for c in trechos:
            pal = c["text"].split(); melhor = None
            # cada trecho é ouvido sozinho (recorte curto = tempos melhores); se faltar palavra, tenta com a dica dos nomes
            # e, por fim, com o áudio inteiro. Fica a tentativa que casou mais palavras.
            for tentativa in ("recorte", "nomes", "inteiro"):
                if tentativa == "recorte": h = ouvir(c["start"], c["end"])
                elif tentativa == "nomes":
                    if not DICA: continue
                    h = ouvir(c["start"], c["end"], DICA)
                else:
                    if inteiro is None: inteiro = ouvir()
                    h = [x for x in inteiro if c["start"] - 0.15 <= (x[1] + x[2]) / 2 <= c["end"] + 0.15]
                t, n, falta = casar(pal, h, c["start"], c["end"])
                if melhor is None or n > melhor[1]: melhor = (t, n, falta)
                if n == len(pal): break
            # a 1ª palavra começa onde o som começa dentro do trecho, não na borda dele (a borda é meio da pausa)
            if melhor[0]:
                ini0 = voz_comeca(c["start"], min(melhor[0][0][0] + 0.08, c["end"]))
                melhor[0][0] = (ini0, max(melhor[0][0][1], ini0 + 0.05))
            times += melhor[0]; ok += melhor[1]
            if melhor[2]: estimadas.append(f'{c["start"]:.2f}: ' + " ".join(pal[k] for k in melhor[2]))
    else:
        print("aviso: os trechos não batem com o roteiro; alinhando sem âncoras")
if times is None:
    heard = ouvir(); fim = heard[-1][2] if heard else 0.3 * len(script)
    times, ok, falta = casar(script, heard, 0.0, fim)
    if falta: estimadas.append(" ".join(script[k] for k in falta))
# nunca volta no tempo
for i in range(1, len(times)):
    s, e = times[i]; s = max(s, times[i - 1][0]); times[i] = (s, max(e, s))

json.dump({"timestamps": [{"word": w, "start": round(s, 3), "end": round(e, 3)} for w, (s, e) in zip(script, times)]},
          open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for e in estimadas: print("  tempo estimado (o Whisper não ouviu) em", e)
print(f"{out.split('/')[-1]}: {len(script)} palavras, {ok} casadas com o que o Whisper ouviu ({100 * ok // max(1, len(script))}%), fim {times[-1][1]:.1f}s")
