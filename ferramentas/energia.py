#!/usr/bin/env python3
"""energia.py <audio.mp3> <de> <ate>: volume da voz em janelas de 20 ms (barra por janela), para conferir no ouvido-olho
onde uma palavra começa de verdade quando o alinhador e o texto discordam."""
import subprocess, sys, struct, math
a, de, ate = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(de), '-t', str(ate - de), '-i', a, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
x = struct.unpack(f'<{len(raw)//2}h', raw); J = 320
for i in range(0, len(x) - J, J):
    r = math.sqrt(sum(v * v for v in x[i:i + J]) / J); db = 20 * math.log10(max(r, 1) / 32768)
    print(f'{de + i / 16000:7.2f} {db:6.1f} ' + '#' * max(0, int((db + 60) / 1.5)))
