#!/usr/bin/env python3
"""tempos.py <NNN> [--corrigir]: lista as frases da narração com o segundo de cada palavra (para escrever o main.js)
e aponta palavra comprida espremida pelo alinhador (menos de 0,035 s por letra). Com --corrigir, reparte o tempo dela e da
vizinha pelas letras e grava o _timestamps.json."""
import json, re, sys, glob, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pastas import audios
A = audios(R)   # as narrações: <série>/entregas/2-audios (ou audio/ do motor)
n = '%03d' % int(sys.argv[1]); corrigir = '--corrigir' in sys.argv
arq = glob.glob(f'{A}/{n}_*_timestamps.json')[0]
j = json.load(open(arq, encoding='utf-8')); ws = j['timestamps']
tr = json.load(open(arq.replace('_timestamps', '_trechos'), encoding='utf-8'))
letras = lambda w: max(1, len(re.sub(r'[^\wÀ-ÿ]', '', w['word'])))
mudou = 0
fim_frase = {}; ini_frase = {}; k = 0
for t in tr:
    n_pal = len(t['text'].split()); ini_frase[k] = t['start']; fim_frase[k + n_pal - 1] = t['end']; k += n_pal
i = 0
while i < len(ws) - 1:                      # palavras empilhadas no mesmo instante: repartem pelas letras o tempo até o fim da seguinte
    j2 = i
    while j2 < len(ws) - 1 and ws[j2]['end'] - ws[j2]['start'] < 0.03 and j2 not in fim_frase: j2 += 1
    if j2 > i:
        grupo = ws[i:j2 + 1]; a, b = ini_frase.get(i, grupo[0]['start']), grupo[-1]['end']; tot = sum(letras(w) + 1 for w in grupo); t0 = a
        print(f'  ! empilhadas em {a}: ' + ' '.join(w['word'] for w in grupo) + (' → repartidas' if corrigir else ' (use --corrigir)'))
        if corrigir:
            for w in grupo: w['start'] = round(t0, 3); t0 += (b - a) * (letras(w) + 1) / tot; w['end'] = round(t0, 3)
            mudou += 1
        i = j2 + 1
    else: i += 1
for i, w in enumerate(ws[:-1]):
    L = letras(w); d = w['end'] - w['start']
    if L >= 6 and d / L < 0.035:
        prox = ws[i + 1]
        if i in fim_frase or prox['start'] - w['end'] > 0.2:
            fim = fim_frase.get(i, prox['start'] - 0.3)
            print(f'  ! "{w["word"]}" espremida ({d:.2f}s) antes de pausa: {"esticada" if corrigir else "use --corrigir"} até {fim}')
            if corrigir: w['end'] = fim; mudou += 1
            continue
        a, b = w['start'], prox['end']; meio = round(a + (b - a) * L / (L + letras(prox)), 3)
        print(f'  ! "{w["word"]}" espremida ({d:.2f}s): {"corrigido" if corrigir else "use --corrigir"} → {w["word"]} {a}–{meio}, {prox["word"]} {meio}–{b}')
        if corrigir: w['end'] = meio; prox['start'] = meio; mudou += 1
if mudou: json.dump(j, open(arq, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
k = 0
for t in tr:
    n_pal = len(t['text'].split()); pal = ws[k:k + n_pal]; k += n_pal
    print(f'{t["start"]:6.2f}–{t["end"]:6.2f}  ' + ' '.join(f'{w["word"]}@{w["start"]:.2f}' for w in pal))
print(f'fim do áudio da última palavra: {ws[-1]["end"]:.2f}  ·  {len(ws)} palavras')
