// Preenche um texto do perfil do Estúdio (os rótulos dos botões e os pedidos que eles levam ao chat):
//   {video}, {dir}, {cmd.serie}, {pasta.textos}...   o valor de mesmo nome (com ponto, o de dentro de um objeto)
//   [[ um trecho com {fonte} ]]                      some inteiro quando falta algum valor dele
// É o mesmo arquivo para a página (o navegador) e para o motor (perfil.mjs e os testes): nada aqui depende de um ou de outro.
export function preencher(modelo, valores) {
  const valor = k => { const v = k.split('.').reduce((o, p) => (o === null || o === undefined ? o : o[p]), valores); return v === null || v === undefined ? '' : String(v); };
  const CAMPO = /\{([a-zA-Z][\w.]*)\}/g, troca = t => t.replace(CAMPO, (_, k) => valor(k));
  return troca(String(modelo ?? '').replace(/\[\[(.*?)\]\]/gs, (_, t) => ([...t.matchAll(CAMPO)].every(m => valor(m[1]) !== '') ? t : '')));
}
/** Os valores de um pedido: os comandos do perfil já com a pasta da série, as pastas das entregas por inteiro e o que a linha da tabela trouxer. */
export function valoresDoPedido(perfil, dir, extra = {}) {
  const base = { dir, serie: perfil.nomeDaSerie }, cmd = Object.fromEntries(Object.entries(perfil.comandos || {}).map(([k, v]) => [k, preencher(v, base)]));
  return { ...base, cmd, pasta: Object.fromEntries(Object.entries(perfil.pastas || {}).map(([k, v]) => [k, `${dir}/${v}`])), ...extra };
}
/** Uma ação de uma etapa do perfil, já com o que ela herda de outra ação da mesma etapa. */
export const acaoDe = (etapa, nome) => { const a = etapa?.acoes?.[nome]; return a ? { ...(a.herda ? etapa.acoes[a.herda] : {}), ...a } : null; };
