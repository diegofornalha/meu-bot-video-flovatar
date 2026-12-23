#!/usr/bin/env node
// Vigia as pastas da série e publica o andamento quando algo muda nelas: um texto gerado (entregas/1-textos), um mp3 novo
// (entregas/2-audios), um vídeo entregue (entregas/3-videos), uma aprovação, uma etapa marcada. É o que mantém a cópia que o
// Estúdio mostra nas outras máquinas igual às pastas, sem ninguém rodar o andamento.sh à mão: pasta vazia, painel vazio.
//   node ferramentas/vigia.mjs [segundos]     confere a cada N segundos (padrão 20) e publica só quando mudou; para com Ctrl+C
// Quem publica é o ferramentas/andamento.sh, com a trava dele; se ele recusar (arquivo em stage no motor, por exemplo), o
// vigia espera e tenta de novo.
import fs from 'node:fs'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SERIE_PADRAO, exportar } from '../video-flovatar/serie.mjs';

const M = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/**
 * O que conta como mudança: a etapa de cada história (texto, áudio, vídeo), o estado de cada vídeo, a etapa de produção e o
 * YouTube. Fica de fora o que muda sozinho com o relógio (a hora da cópia, o ritmo, os próximos horários livres).
 */
export function assinatura(j) {
  if (!j || j.ok === false) return null;
  return JSON.stringify({ rodada: j.rodada?.numero ?? null, conteudo: j.conteudo?.historias ?? null, capitulos: (j.conteudo?.capitulos || []).map(c => [c.id, c.etapas ?? null, c.partes ?? null, c.erro ?? null, c.final ?? null]),
    itens: (j.itens || []).map(i => [i.video, i.estado, i.producao?.etapa ?? null, i.producao?.nota ?? null, i.titulo ?? null, i.youtube ? `${i.youtube.estado} ${i.youtube.quando}` : null]) });
}
/** Uma conferida: publica se as pastas dizem outra coisa que a cópia. Devolve 'igual', 'publicado', 'recusado' ou 'sem-serie'. */
export function conferir(serie, { publicar, copia } = {}) {
  const agora = assinatura(exportar(serie)); if (agora === null) return 'sem-serie';
  const antes = assinatura(copia ? copia() : (() => { try { return JSON.parse(fs.readFileSync(path.join(M, 'serie', 'andamento.json'), 'utf8')); } catch { return null; } })());
  if (agora === antes) return 'igual';
  return (publicar || (() => spawnSync('sh', [path.join(M, 'ferramentas', 'andamento.sh')], { encoding: 'utf8', env: { ...process.env, SERIE_DIR: serie, ANDAMENTO_MSG: 'andamento da série (vigia das pastas)' } })))().status === 0 ? 'publicado' : 'recusado';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cada = Math.max(5, Number(process.argv[2]) || 20), casa = p => String(p).replace(/^~(?=$|\/)/, process.env.HOME || '');
  const serie = casa(process.env.SERIE_DIR || process.env.VIDEOS_DIR || (path.basename(M) === 'motor' ? path.dirname(M) : SERIE_PADRAO));
  const diz = t => console.log(`${new Date().toLocaleTimeString('pt-BR')} ${t}`);
  diz(`vigiando ${serie} a cada ${cada} s`);
  let espera = 0;
  const volta = () => {
    if (espera > 0) { espera--; return; }
    try { const r = conferir(serie); if (r === 'publicado') diz('as pastas mudaram: andamento publicado'); else if (r === 'recusado') { diz('as pastas mudaram, mas o andamento.sh recusou publicar: tento de novo em uns minutos'); espera = Math.ceil(180 / cada); } else if (r === 'sem-serie') { diz('não achei a pasta da série: tento de novo em uns minutos'); espera = Math.ceil(180 / cada); } }
    catch (e) { diz(`erro: ${e.message}`); espera = Math.ceil(180 / cada); }
  };
  volta(); setInterval(volta, cada * 1000);
  for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(0));
}
