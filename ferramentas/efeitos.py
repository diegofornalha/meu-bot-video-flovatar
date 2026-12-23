#!/usr/bin/env python3
# Sintetiza uma faixa de efeitos sonoros (mono, 44,1 kHz) a partir de uma lista de deixas. Só biblioteca padrão.
#
#   python3 ferramentas/efeitos.py <deixas.json> <duração em segundos> <saida.wav>
#
# deixas.json: [{ "t": 1.45, "tipo": "sopro", "g": 1.2 }, ...]   t = o segundo em que o efeito começa; g = a força (1 = a normal)
# Os tipos: pop (algo aparece), tique (um toque seco), baque (algo pousa), sopro (algo passa ou vira), brilho (cintilar).
# O resultado é repetível (semente fixa). É a faixa que a vinheta de abertura usa: node ferramentas/vinheta.mjs abertura <animação> --som <saida.wav>
import json, math, struct, sys, wave, random
if len(sys.argv) != 4: sys.exit("uso: python3 ferramentas/efeitos.py <deixas.json> <duração em segundos> <saida.wav>")
deixas, dur, saida = json.load(open(sys.argv[1], encoding="utf-8")), float(sys.argv[2]), sys.argv[3]
SR = 44100; N = int(dur * SR); faixa = [0.0] * N
random.seed(7)
def pop(t):   return math.sin(2 * math.pi * (520 * t + 2900 * t * t)) * math.exp(-30 * t)
def tique(t): return math.sin(2 * math.pi * 1750 * t) * math.exp(-85 * t)
def baque(t): return math.sin(2 * math.pi * (115 * t - 95 * t * t)) * math.exp(-13 * t)
def brilho(t):
    v = 0.0
    for i, f in enumerate((1568, 2093, 2637, 3136)):
        u = t - 0.045 * i
        if u > 0: v += math.sin(2 * math.pi * f * u) * math.exp(-5.5 * u) * (1 - 0.15 * i) * min(1, u / 0.004)
    return v / 3
def sopro_tabela(d=0.45):
    n = int(d * SR); out = []; y = 0.0
    for i in range(n):
        u = i / n; a = 0.04 + 0.22 * math.sin(math.pi * u)        # passa-baixa que abre e fecha
        y += a * (random.uniform(-1, 1) - y); out.append(y * math.sin(math.pi * u) ** 2 * 2.2)
    return out
SOPRO = sopro_tabela()
TIPOS = {'pop': (pop, 0.16, 0.20), 'tique': (tique, 0.06, 0.11), 'baque': (baque, 0.34, 0.26), 'brilho': (brilho, 1.1, 0.13), 'sopro': (None, 0.45, 0.10)}
for d in deixas:
    f, dd, pico = TIPOS[d['tipo']]; n = int(dd * SR); i0 = int(d['t'] * SR); g = pico * d.get('g', 1)
    for i in range(n):
        j = i0 + i
        if 0 <= j < N: faixa[j] += g * (SOPRO[i] if f is None else f(i / SR) * min(1, i / 60))
m = max(abs(v) for v in faixa)
with wave.open(saida, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v)) * 32767)) for v in faixa))
print(f'{len(deixas)} efeitos, pico {20 * math.log10(m):.1f} dBFS → {saida}')
