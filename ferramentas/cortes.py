#!/usr/bin/env python3
"""cortes.py <historia> [--aplicar]: encaixa cada corte de cena no silêncio antes da frase que ele abre.

A legenda entra junto com o corte (`legenda.cortes`), então um corte adiantado acende a legenda antes da voz e um
corte atrasado parte a palavra anterior. O lugar certo é o meio do silêncio: depois da última palavra da frase
anterior e antes da primeira palavra da frase que começa ali. Sem --aplicar, só mostra o que mudaria."""
import glob, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pastas import audios
A = audios(R)   # as narrações: <série>/entregas/2-audios (ou audio/ do motor)
h = sys.argv[1]; aplicar = '--aplicar' in sys.argv
H = f'{R}/historias/{h}'
s = open(f'{H}/main.js', encoding='utf-8').read()
nome = json.load(open(f'{H}/usa.json', encoding='utf-8'))['audio']
ws = json.load(open(f'{A}/{nome}_timestamps.json', encoding='utf-8'))['timestamps']
trechos = json.load(open(f'{A}/{nome}_trechos.json', encoding='utf-8'))

# início real de cada frase: a primeira palavra dela; e o fim da última palavra da frase anterior
inicios = []
i = 0
for k, tr in enumerate(trechos):
    n = len(tr['text'].split())
    inicios.append((ws[i]['start'], ws[i - 1]['end'] if i else 0.0, tr['text'][:40]))
    i += n

cenas = [(m.group(1), float(m.group(2))) for m in re.finditer(r"cena\('([\w-]+)', ([\d.]+),", s)]
trocas, avisos = {}, []
for nome_cena, ini in cenas:
    if ini == 0: continue
    fala, antes, texto = min(inicios, key=lambda x: abs(x[0] - ini))
    if abs(fala - ini) > 1.5:
        avisos.append(f'  · cena {nome_cena} em {ini:g} não casa com nenhum começo de frase (mais perto: {fala:g})')
        continue
    novo = round(max(antes + 0.04, min(fala - 0.04, (antes + fala) / 2)), 2)
    if abs(novo - ini) >= 0.03:
        trocas[ini] = novo
        print(f'  {nome_cena}: {ini:g} → {novo:g}   (voz de {antes:g} a {fala:g}: "{texto}…")')

for a in avisos: print(a)
if not trocas: print('todos os cortes já caem no silêncio da frase'); sys.exit()
if not aplicar: print(f'{len(trocas)} corte(s) para mexer — repita com --aplicar'); sys.exit()

def troca(m):
    a, b = m.group(2), m.group(3)
    a2 = f'{trocas[float(a)]:g}' if float(a) in trocas else a
    b2 = f'{trocas[float(b)]:g}' if re.fullmatch(r'[\d.]+', b) and float(b) in trocas else b
    return f"cena('{m.group(1)}', {a2}, {b2},"

s = re.sub(r"cena\('([\w-]+)', ([\d.]+), ([\w.+ ]+?),", troca, s)
open(f'{H}/main.js', 'w', encoding='utf-8').write(s)
print(f'{len(trocas)} corte(s) movidos em historias/{h}/main.js')
