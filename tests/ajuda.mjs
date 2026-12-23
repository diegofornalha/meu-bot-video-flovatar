// O que os testes dividem: um catálogo de mentira (retângulos; nada do Flovatar entra no repositório nem no CI),
// tempos sintéticos e um tom do ffmpeg no lugar da narração (nenhum áudio é guardado no repositório).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ARQUIVOS_DO_LEITOR } from '../video-flovatar/perfil.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MODULO = path.join(RAIZ, 'video-flovatar');
export const tmp = nome => fs.mkdtempSync(path.join(os.tmpdir(), nome));
/** Copia o leitor da série (serie.mjs e o que ele importa) para a pasta video-flovatar de um motor de mentira. */
export function copiarLeitor(destino) {
  for (const f of ARQUIVOS_DO_LEITOR) { fs.mkdirSync(path.dirname(path.join(destino, f)), { recursive: true }); fs.copyFileSync(path.join(MODULO, f), path.join(destino, f)); }
}

/** Um catalogo.json com as peças 1 a 900: cada uma é um retângulo no quadrado 3000×3000 (a 834, um fundo inteiro). */
export function catalogoFalso(arquivo) {
  const pecas = Array.from({ length: 900 }, (_, i) => { const id = i + 1;
    return { id, nome: `peça de teste ${id}`, categoria: id === 834 ? 'background' : 'body', raridade: 'common',
      svg: id === 834 ? '<rect width="3000" height="3000" fill="#9fd3ff"/>' : `<rect x="${900 + id % 7 * 40}" y="${700 + id % 11 * 60}" width="700" height="${200 + id % 5 * 80}" fill="#eaeaea" stroke="#000" stroke-width="12"/>` }; });
  fs.mkdirSync(path.dirname(arquivo), { recursive: true }); fs.writeFileSync(arquivo, JSON.stringify(pecas)); return arquivo;
}

/** Tempos sintéticos: uma palavra a cada `passo` segundos. */
export const temposDe = (frase, passo = 0.8, dura = 0.6) => ({ title: 'teste', timestamps: frase.split(' ').map((w, i) => ({ word: w, start: +(i * passo).toFixed(3), end: +(i * passo + dura).toFixed(3) })) });

/** Um tom de `segundos` (ffmpeg lavfi), no lugar de uma narração. Devolve false se não há ffmpeg. */
export function tom(arquivo, segundos = 8) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=330:duration=${segundos}`, '-ar', '44100', '-ac', '2', arquivo], { encoding: 'utf8' });
  return r.status === 0;
}
