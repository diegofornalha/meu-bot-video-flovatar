#!/usr/bin/env python3
"""audio-externo.py <NNN> <arquivo> [arquivo2 …] : usa uma narração gravada fora (mp3, wav, m4a ou o áudio de um mp4)
no lugar da do narrador local. Converte para <narrações>/NNN_slug.mp3 (na série, entregas/2-audios), descobre o tempo de cada palavra e escreve o
_trechos.json que as ferramentas da história esperam (o mp3 anterior vai para a subpasta antigos/).

Mais de um arquivo: o roteiro foi narrado em partes (o Voice Studio só faz até 60 s por vez). Elas entram na ordem
dada, com o mesmo respiro de fim de frase entre uma e outra; o resto do caminho é igual.

Como o arquivo de fora não vem com os cortes de frase prontos, o alinhamento é em duas passadas: a primeira ouve o
áudio inteiro e dá uma posição aproximada de cada palavra; com ela monta-se um trecho por frase (ponto, ! ? ou …) e a
segunda passada ouve cada frase sozinha, que é o que dá tempo preciso. Depois: python3 ferramentas/tempos.py <N>."""
import glob, json, os, re, shutil, subprocess, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pastas import audios
A = audios(R)   # as narrações: <série>/entregas/2-audios (ou audio/ do motor)
LEMO = os.path.expanduser("~/.local/share/meu-bot-video/fontes/lemo-opuscar")
PY = os.path.join(LEMO, ".venv", "bin", "python")
PAUSA = 0.65     # o respiro entre as partes, igual ao de fim de frase do narrador
n = "%03d" % int(sys.argv[1]); entradas = [os.path.abspath(a) for a in sys.argv[2:]]
if not entradas: sys.exit("uso: audio-externo.py <NNN> <arquivo> [arquivo2 …]")
rot = glob.glob(f"{R}/roteiros/{n}_*.txt")[0]
slug = os.path.basename(rot)[:-4]
mp3 = f"{A}/{slug}.mp3"; ts = f"{A}/{slug}_timestamps.json"; tr = f"{A}/{slug}_trechos.json"
script = open(rot, encoding="utf-8").read().split()

if os.path.exists(mp3):
    os.makedirs(f"{A}/antigos", exist_ok=True)
    for f in (mp3, ts, tr):
        if os.path.exists(f): shutil.move(f, f"{A}/antigos/{os.path.basename(f)}")
    print(f"  o áudio anterior foi para {A}/antigos/")
if len(entradas) == 1:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", entradas[0], "-vn", "-c:a", "libmp3lame", "-q:a", "1",
                    "-ar", "44100", "-ac", "1", mp3], check=True)
else:
    # cada parte vira wav 44,1 kHz mono, com o respiro no fim de todas menos a última; depois, um mp3 só
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for e in entradas: cmd += ["-i", e]
    filtros = "".join(f"[{i}:a]aresample=44100,aformat=sample_fmts=s16:channel_layouts=mono"
                      + (f",apad=pad_dur={PAUSA}" if i < len(entradas) - 1 else "") + f"[a{i}];" for i in range(len(entradas)))
    filtros += "".join(f"[a{i}]" for i in range(len(entradas))) + f"concat=n={len(entradas)}:v=0:a=1[fim]"
    cmd += ["-filter_complex", filtros, "-map", "[fim]", "-c:a", "libmp3lame", "-q:a", "1", mp3]
    subprocess.run(cmd, check=True)
    print(f"  {len(entradas)} partes juntas com {PAUSA}s de respiro entre elas")
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3],
                           capture_output=True, text=True).stdout.strip())
print(f"{slug}.mp3: {dur:.2f}s, {len(script)} palavras")

def alinhar(com_trechos):
    cmd = [PY, f"{R}/narrador/alinhar.py", mp3, rot, ts] + ([tr] if com_trechos else [])
    p = subprocess.run(cmd, capture_output=True, text=True)
    for linha in (p.stdout + p.stderr).splitlines():
        if not re.search(r"warning|tip:", linha, re.I): print("  " + linha)
    return json.load(open(ts, encoding="utf-8"))["timestamps"]

def silencios(arq, db=-45, minimo=0.12):
    """Pausas do áudio, pelo ffmpeg: é nelas que ficam as bordas dos trechos (a 1ª passada erra até 1 s)."""
    p = subprocess.run(["ffmpeg", "-v", "info", "-i", arq, "-af", f"silencedetect=noise={db}dB:d={minimo}", "-f", "null", "-"],
                       capture_output=True, text=True)
    saida, ini, fora = [], None, p.stdout + p.stderr
    for m in re.finditer(r"silence_(start|end): (-?[\d.]+)", fora):
        if m.group(1) == "start": ini = float(m.group(2))
        elif ini is not None: saida.append((ini, float(m.group(2)))); ini = None
    return saida

ws = alinhar(False)
# um trecho por frase; a borda fica dentro da pausa de verdade (medida no áudio), não no palpite da 1ª passada
grupos, atual = [], []
for i, w in enumerate(script):
    atual.append(i)
    if re.search(r"[.!?…]$", w) or i == len(script) - 1: grupos.append(atual); atual = []
sil = silencios(mp3)
def borda(fim_ant, ini_seg):
    """(fim do trecho anterior, começo do seguinte): dentro da pausa mais perto do palpite."""
    p = (fim_ant + ini_seg) / 2
    perto = [(abs((a + b) / 2 - p), a, b) for a, b in sil if abs((a + b) / 2 - p) <= 1.2]
    if not perto: return round(fim_ant + 0.02, 3), round(max(fim_ant + 0.04, ini_seg - 0.02), 3)
    _, a, b = min(perto)
    return round(min(a + 0.05, b), 3), round(max(b - 0.05, a), 3)
trechos = []
for g, grupo in enumerate(grupos):
    ini, fim = ws[grupo[0]]["start"], ws[grupo[-1]]["end"]
    antes = ws[grupos[g - 1][-1]]["end"] if g else 0.0
    depois = ws[grupos[g + 1][0]]["start"] if g + 1 < len(grupos) else dur
    comeco = 0.0 if g == 0 else borda(antes, ini)[1]
    final = round(dur, 3) if g == len(grupos) - 1 else borda(fim, depois)[0]
    trechos.append({"text": " ".join(script[k] for k in grupo), "start": comeco, "end": final})
json.dump(trechos, open(tr, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"  {len(trechos)} frases")
alinhar(True)
print(f"DUR da história: {dur + 0.8:.2f}")
