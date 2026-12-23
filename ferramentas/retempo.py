#!/usr/bin/env python3
"""retempo.py <historia> <timestamps-antigo.json> [dur_antigo] : reencaixa um main.js numa narração nova da mesma letra
(ou quase: palavras retocadas no roteiro são casadas pelos vizinhos).

Todo tempo escrito no main.js foi tirado do segundo de uma palavra; então, trocando o áudio, basta levar cada número
pelo mesmo caminho: tempo antigo → palavra → tempo novo (linear entre as palavras vizinhas). Mexe só nos números que
são tempo (os argumentos de tempo de cena, rampa, pulinho e kf, mais t > x, (t - x) e DUR) e deixa coordenadas,
tamanhos e índices como estão. Grava uma cópia do main.js em main.js.antes. Depois: conferir.py, fotos.sh e render."""
import difflib, json, os, re, shutil, subprocess, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pastas import audios
A = audios(R)   # as narrações: <série>/entregas/2-audios (ou audio/ do motor)
h = sys.argv[1]; antigo = sys.argv[2]
js = f"{R}/historias/{h}/main.js"
nome = json.load(open(f"{R}/historias/{h}/usa.json", encoding="utf-8"))["audio"]
velho = json.load(open(antigo, encoding="utf-8"))["timestamps"]
novo = json.load(open(f"{A}/{nome}_timestamps.json", encoding="utf-8"))["timestamps"]
dur_v = float(sys.argv[3]) if len(sys.argv) > 3 else velho[-1]["end"] + 0.9
dur_n = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                              f"{A}/{nome}.mp3"], capture_output=True, text=True).stdout.strip())

# casa as duas letras palavra por palavra; se o roteiro foi retocado, as palavras trocadas saem pelos vizinhos
pv = [w["word"] for w in velho]; pn = [w["word"] for w in novo]
pares, iguais = [(0.0, 0.0)], 0
for i, j, tam in difflib.SequenceMatcher(None, pv, pn, autojunk=False).get_matching_blocks():
    for k in range(tam):
        a, b = velho[i + k], novo[j + k]
        pares += [(a["start"], b["start"]), (a["end"], b["end"])]
    iguais += tam
if iguais < len(pv) * 0.6: sys.exit(f"as letras são diferentes demais ({iguais} de {len(pv)} palavras iguais)")
if iguais < len(pv): print(f"  {len(pv) - iguais} palavra(s) mudaram de lugar ou sumiram; vão pelos vizinhos")
pares.append((dur_v, dur_n + 0.8)); pares.append((dur_v + 60, dur_n + 60.8))
pares.sort()

mudancas = []
def mapear(t):
    if t <= pares[0][0]: return t
    for i in range(1, len(pares)):
        x0, y0 = pares[i - 1]; x1, y1 = pares[i]
        if t <= x1:
            n = y0 if x1 == x0 else y0 + (y1 - y0) * (t - x0) / (x1 - x0)
            return n
    return t

def novo_t(txt):
    t = float(txt); n = round(mapear(t), 2); mudancas.append((t, n)); return f"{n:g}"

NUM = r"\d+(?:\.\d+)?"

def conv_arg(txt):
    """converte o que é claramente tempo: um número, um array de números (com ou sem índice) ou um número + conta."""
    t = txt.strip()
    if not t: return txt
    pre = txt[:len(txt) - len(txt.lstrip())]; pos = txt[len(txt.rstrip()):]
    if re.fullmatch(NUM, t): return pre + novo_t(t) + pos
    # lista de tempos, com ou sem índice e conta depois: [a, b, c][i] + 0.2
    m = re.match(rf"^\[\s*{NUM}(?:\s*,\s*{NUM})*\s*\](.*)$", t, re.S)
    if m:
        dentro = t[1:t.index("]")]
        return pre + "[" + ", ".join(novo_t(x) for x in re.findall(NUM, dentro)) + "]" + m.group(1) + pos
    m = re.match(rf"^({NUM})(\s*[+\-].*)$", t, re.S)
    if m: return pre + novo_t(m.group(1)) + m.group(2) + pos
    return txt

def conv_kf(txt):
    """kf(t, [[tempo, valor], …]): só o primeiro de cada par é tempo."""
    return re.sub(rf"\[\s*({NUM})\s*,", lambda m: "[" + novo_t(m.group(1)) + ",", txt)

def argumentos(s, aberto):
    """fatia os argumentos de topo da chamada que abre em s[aberto] == '('."""
    i = aberto + 1; nivel = 0; ini = i; args = []
    while i < len(s):
        ch = s[i]
        if ch in "([{": nivel += 1
        elif ch in ")]}":
            if ch == ")" and nivel == 0: args.append((ini, i)); return args, i
            nivel -= 1
        elif ch == "," and nivel == 0: args.append((ini, i)); ini = i + 1
        elif ch in "'\"`":
            i += 1
            while i < len(s) and s[i] != ch:
                if s[i] == "\\": i += 1
                i += 1
        i += 1
    raise ValueError("parêntese sem fim no main.js")

s = open(js, encoding="utf-8").read()
# da direita para a esquerda, para os índices das chamadas de fora não andarem
chamadas = [(m.start(), m.end() - 1, m.group(1)) for m in re.finditer(r"\b(cena|rampa|pulinho|kf)\s*\(", s)]
for ini, abre, fn in reversed(chamadas):
    args, fecha = argumentos(s, abre)
    quais = []
    if fn == "cena" and len(args) >= 3: quais = [1, 2]
    elif fn in ("rampa", "pulinho", "kf") and args and s[args[0][0]:args[0][1]].strip() == "t":
        quais = [1, 2] if fn == "rampa" else [1]
    for k in reversed(quais):
        if k >= len(args): continue
        a, b = args[k]
        txt = s[a:b]
        s = s[:a] + (conv_kf(txt) if fn == "kf" else conv_arg(txt)) + s[b:]

for padrao in (rf"t\s*[<>]=?\s*({NUM})", rf"\(\s*t\s*-\s*({NUM})\s*\)", rf"const DUR = ({NUM})"):
    out, fim = [], 0
    for m in re.finditer(padrao, s):
        out.append(s[fim:m.start(1)]); out.append(novo_t(m.group(1))); fim = m.end(1)
    out.append(s[fim:]); s = "".join(out)

shutil.copy(js, js + ".antes")
open(js, "w", encoding="utf-8").write(s)
mudancas.sort()
print(f"{len(mudancas)} tempos remapeados em historias/{h}/main.js (cópia do anterior em main.js.antes)")
print("  " + "  ".join(f"{a:g}→{b:g}" for a, b in mudancas[:14]) + (" …" if len(mudancas) > 14 else ""))
print(f"  DUR: {dur_v:.2f} → {dur_n + 0.8:.2f}")
