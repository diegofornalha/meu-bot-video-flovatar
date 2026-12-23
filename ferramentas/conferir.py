#!/usr/bin/env python3
"""conferir.py <historia> [--tempos]: confere os cortes de cena do main.js contra as palavras narradas (corte no meio de
palavra) e o DUR contra o áudio. Com --tempos, só imprime os instantes para as fotos (um logo após cada corte e um a cada 1,6 s)."""
import json, re, sys, os, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); H = f'{R}/historias/{sys.argv[1]}'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pastas import audios
A = audios(R)   # as narrações: <série>/entregas/2-audios (ou audio/ do motor)
s = open(f'{H}/main.js', encoding='utf-8').read(); usa = json.load(open(f'{H}/usa.json', encoding='utf-8'))
DUR = float(re.search(r'const DUR = ([\d.]+)', s).group(1))
cenas = [(m.group(1), float(m.group(2)), min(DUR, float(m.group(3)) if re.match(r'[\d.]+$', m.group(3)) else DUR)) for m in re.finditer(r"cena\('([\w-]+)', ([\d.]+), ([\w.+ ]+?),", s)]
if '--tempos' in sys.argv:
    ts = []
    for _, a, b in cenas:
        t = a + 0.12
        while t < b - 0.3: ts.append(t); t += 1.6
        if b - 0.15 - (ts[-1] if ts else 0) > 0.7: ts.append(b - 0.15)
    print(' '.join(f'{t:.2f}' for t in ts)); sys.exit()
ws = json.load(open(f'{A}/{usa["audio"]}_timestamps.json', encoding='utf-8'))['timestamps']
ruim = 0
for i, (nome, a, b) in enumerate(cenas):
    if i and abs(a - cenas[i - 1][2]) > 0.001: print(f'  ! cena {nome} começa em {a} mas a anterior termina em {cenas[i-1][2]}'); ruim += 1
    for w in ws:
        if w['start'] + 0.04 < a < w['end'] - 0.04: print(f'  ! corte de {nome} em {a} cai dentro de "{w["word"]}" ({w["start"]}–{w["end"]})'); ruim += 1
    if b - a > 9: print(f'  · cena {nome} tem {b-a:.1f}s (longa: precisa de eventos dentro dela)')
aud = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{R}/audio/{usa["audio"]}.mp3'], capture_output=True, text=True).stdout)
if abs(DUR - (aud + 0.8)) > 0.06: print(f'  ! DUR = {DUR}, mas áudio + 0,8 = {aud + 0.8:.2f}'); ruim += 1
print(f'{len(cenas)} cenas, DUR {DUR}, áudio {aud:.2f}: ' + ('tudo certo' if not ruim else f'{ruim} problema(s)'))
