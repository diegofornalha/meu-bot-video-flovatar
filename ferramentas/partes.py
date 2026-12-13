#!/usr/bin/env python3
"""partes.py <NNN> [quantas] : parte o roteiro em trechos para narrar no Voice Studio, que faz até 60 s por vez.
Corta só em fim de frase e equilibra o tamanho; imprime cada parte com os caracteres (a página conta assim)."""
import glob, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
n = "%03d" % int(sys.argv[1]); quantas = int(sys.argv[2]) if len(sys.argv) > 2 else 2
texto = open(glob.glob(f"{R}/roteiros/{n}_*.txt")[0], encoding="utf-8").read().strip()
frases = re.split(r"(?<=[.!?…])\s+", texto)
tam = lambda fs: len("\n\n".join(fs))
# corta onde as partes ficam mais parecidas de tamanho (uma passada por corte, da esquerda para a direita)
cortes = []
resto = list(range(len(frases)))
for k in range(quantas - 1):
    ini = cortes[-1] if cortes else 0
    falta = quantas - k
    alvo = tam(frases[ini:]) / falta
    melhor, dif = ini + 1, None
    for i in range(ini + 1, len(frases) - (falta - 2)):
        d = abs(tam(frases[ini:i]) - alvo)
        if dif is None or d < dif: melhor, dif = i, d
    cortes.append(melhor)
pedacos = [frases[a:b] for a, b in zip([0] + cortes, cortes + [len(frases)])]
for i, p in enumerate(pedacos, 1):
    print(f"--- parte {i}: {tam(p)} caracteres (~{round(tam(p) / 13)} s)")
    print("\n\n".join(p))
