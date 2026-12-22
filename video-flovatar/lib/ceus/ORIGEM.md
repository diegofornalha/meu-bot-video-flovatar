# De onde vêm as fotos de céu

Toda foto desta pasta é de domínio público (CC0) e tem a origem anotada aqui. Foto sem origem conhecida não entra.

| arquivo | origem | autores | licença |
|---|---|---|---|
| `dia-nublado.jpg` | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), do Poly Haven | Greg Zaal (original) e Jarod Guest (edição do céu) | [CC0](https://polyhaven.com/license) |

## Como uma foto entra

1. Escolha um céu "Pure Sky" no Poly Haven (não tem chão nem horizonte com prédios) e baixe o JPG já com o tom ajustado.
2. Fique só com a metade de cima (do horizonte para o alto), em 8192×2048:
   `ffmpeg -i <baixado>.jpg -vf "crop=iw:ih/2:0:0,scale=8192:2048" -q:v 4 <nome>.jpg`
3. Anote a linha na tabela acima e use o nome em `mundo3d(vale, { ceu: '<nome>' })`.

O `montar` copia os `.jpg` desta pasta para a cena que pede um vale 3D.
