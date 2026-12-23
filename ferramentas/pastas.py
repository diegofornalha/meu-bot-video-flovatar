"""Onde ficam as narrações: na série, em entregas/2-audios (NNN_slug.mp3, com o _timestamps.json e o _trechos.json ao lado).
Num clone solto do repositório, ou numa série ainda no arranjo de antes, em audio/ do próprio motor.
(A mesma regra do audiosDoMotor de video-flovatar/serie.mjs.)"""
import os


def audios(R):
    """R é a pasta do motor (este repositório). Só vale a pasta da série quando o motor dela é este clone."""
    e = os.environ.get('SERIE_DIR') or os.environ.get('VIDEOS_DIR')
    serie = os.path.expanduser(e) if e else (os.path.dirname(R) if os.path.basename(R) == 'motor' else os.path.expanduser('~/Desktop/vídeos/flovatar'))
    nova = os.path.join(serie, 'entregas', '2-audios')
    daqui = os.path.join(R, 'audio')
    if os.path.isdir(nova) and os.path.realpath(os.path.join(serie, 'motor')) == os.path.realpath(R):
        return nova
    return daqui
