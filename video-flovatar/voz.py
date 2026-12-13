"""O tempo de cada palavra de uma narração (quando ela chega sem o JSON). Roda no Python do lemo-opuscar (.venv), que já tem
o faster-whisper (o mesmo reconhecimento de fala do Estúdio de colagem, voz.py `ouvir`).
  python voz.py audio.mp3 saida_timestamps.json [--titulo "Mosias 8"] [--modelo small]
Grava {"title", "timestamps": [{"word", "start", "end"}]} — o formato que a lib/tempos.js e o flov.js leem — e imprime {"palavras": n}."""
import sys, json, argparse


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio"); ap.add_argument("saida")
    ap.add_argument("--titulo", default=""); ap.add_argument("--modelo", default="small")
    a = ap.parse_args()
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("ERRO: o Python do lemo-opuscar não tem o faster-whisper: prepare a voz local do lemo (core/tts) ou envie o JSON de tempos")
    modelo = WhisperModel(a.modelo, device="cpu", compute_type="int8")
    segs, _ = modelo.transcribe(a.audio, language="pt", word_timestamps=True, vad_filter=False, beam_size=5)
    ps = [{"word": w.word.strip(), "start": round(float(w.start), 3), "end": round(float(w.end), 3)} for s in segs for w in s.words if w.word.strip()]
    if len(ps) < 3: sys.exit("ERRO: quase nenhuma palavra foi reconhecida na narração")
    for i in range(1, len(ps)):   # nunca para trás (o whisper às vezes repete o fim da anterior)
        if ps[i]["start"] < ps[i - 1]["start"]: ps[i]["start"] = ps[i - 1]["start"]
        if ps[i]["end"] < ps[i]["start"]: ps[i]["end"] = ps[i]["start"]
    json.dump({"title": a.titulo, "timestamps": ps}, open(a.saida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({"palavras": len(ps)}))


if __name__ == "__main__":
    main()
