import { preencher, valoresDoPedido, acaoDe } from './preencher.js';
// A página do Estúdio: um cartão por vídeo, com o que a pessoa decide em cada etapa (planos, folha de teste) e o andamento.
// Só DOM e textContent (nada vindo do servidor vira HTML). Atualiza a cada 3 s sem apagar o que a pessoa está digitando.
const $ = s => document.querySelector(s);
// A tela: o painel inteiro (/) ou o detalhe de uma etapa (/temas), que o botão do cartão dela abre. O app que abre abas diz isso
// no user-agent (MeuBotAbas/1): ali a tela abre numa aba nova, ao lado do painel, pela ação "aba" (a ponte /__meu-bot/acao). Sem a
// marca (app antigo, ou o navegador), ela abre nesta mesma aba, com um "voltar ao painel" no topo.
const TELAS = { temas: { caminho: '/temas', titulo: 'Temas' } };
const TELA = Object.keys(TELAS).find(k => TELAS[k].caminho === location.pathname) || null;
const COM_ABAS = /\bMeuBotAbas\/\d/.test(navigator.userAgent);
const abrirTela = k => { const t = TELAS[k]; if (!t) return; if (COM_ABAS) window.open(`/__meu-bot/acao?acao=aba&caminho=${encodeURIComponent(t.caminho)}&titulo=${encodeURIComponent(t.titulo)}`); else location.assign(t.caminho); };
const botaoTela = e => el('button', { class: 'leve', title: COM_ABAS ? 'Abre numa aba nova, história por história' : 'Abre história por história', on: { click: () => abrirTela(e.tela) } }, e.abrir);
const el = (tag, props = {}, ...filhos) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'on') for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f); else if (k === 'class') e.className = v; else e[k] = v; } for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : String(f)); return e; };
const api = async (rota, metodo = 'GET', corpo, bruto = false) => {
  const r = await fetch(rota, { method: metodo, headers: bruto ? {} : { 'content-type': 'application/json' }, body: corpo === undefined ? undefined : bruto ? corpo : JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || `erro ${r.status}`); return j;
};
const ETAPAS = { 'esperando-audio': 'esperando o áudio', 'na-fila': 'na fila', ouvindo: 'marcando o tempo das palavras', 'planos-criando': 'propondo os planos', planos: 'planos: aprove', construindo: 'construindo a cena', conferindo: 'auditoria', corrigindo: 'corrigindo', revisando: 'revisão', testando: 'folha de teste', teste: 'folha de teste: aprove', renderizando: 'renderizando', pronto: 'pronto', erro: 'erro', parado: 'parado' };
const rascunho = {};   // o que a pessoa digita em cada cartão (sobrevive às atualizações)
const campo = (id, chave, props = {}) => { const k = `${id}:${chave}`, t = el(props.rows ? 'textarea' : 'input', { ...props, value: rascunho[k] ?? props.value ?? '' }); t.addEventListener('input', () => { rascunho[k] = t.value; }); return t; };
const acao = (rotulo, f, classe = '') => el('button', { class: classe, on: { click: async ev => { const b = ev.currentTarget; b.disabled = true; try { await f(); } catch (e) { alert(e.message); } finally { b.disabled = false; atualizar(); } } } }, rotulo);

function tabelaPlanos(p) {
  const ps = p.planos.planos; let a = 0;
  return el('table', {}, el('tr', {}, ...['#', 's', 'plano', 'foco', 'ação', 'câmera'].map(h => el('th', {}, h))),
    ps.map((x, i) => { const tr = el('tr', {}, el('td', {}, i + 1), el('td', {}, `${a.toFixed(1)}–${x.fim.toFixed(1)}`), el('td', {}, x.cena, x.palavra ? el('div', { class: 'sutil' }, `verbo em “${x.palavra}”`) : null), el('td', {}, x.foco.join(', '), el('div', { class: 'sutil' }, x.enquadre)), el('td', {}, x.acao), el('td', {}, x.camera)); a = x.fim; return tr; }));
}
function revisoes(p) {
  if (!(p.revisoes || []).length) return null;
  return el('details', {}, el('summary', {}, `revisões (${p.revisoes.length})`), p.revisoes.map(r => el('div', {},
    el('b', { class: r.veredito === 'aprovado' ? 'ok' : 'erro' }, `rodada ${r.rodada}: ${r.veredito}`),
    r.problemas.length ? el('ul', { class: 'problemas' }, r.problemas.map(q => el('li', {}, `${q.t ? `[${q.t} s] ` : ''}${q.problema}${q.correcao ? ` → ${q.correcao}` : ''}`))) : null,
    r.licao ? el('div', { class: 'sutil' }, `lição: ${r.licao}`) : null,
    el('div', {}, (r.folhas || []).map(f => el('a', { href: `/projetos/${p.id}/${f}`, target: '_blank', textContent: f.split('/').pop() + '  ' }))))));
}
function cartao(p) {
  const id = p.id, c = el('section', { class: 'cartao' });
  c.append(el('h2', {}, p.titulo, el('span', { class: 'etapa' }, ETAPAS[p.etapa] || p.etapa)));
  if (p.nota) c.append(el('div', { class: 'sutil' }, p.nota));
  if (p.erro) c.append(el('p', { class: 'erro' }, p.erro));
  const botoes = el('div');
  if (p.etapa === 'esperando-audio') {
    const au = el('input', { type: 'file', accept: 'audio/*' }), tj = el('input', { type: 'file', accept: '.json' });
    c.append(el('label', {}, 'Narração ', au), el('label', {}, 'Tempos (opcional) ', tj));
    botoes.append(acao('Enviar e começar', async () => { if (!au.files[0] && !p.voz_segundos) throw new Error('escolha o áudio'); if (au.files[0]) await api(`/api/projeto/${id}/audio`, 'PUT', au.files[0], true); if (tj.files[0]) await api(`/api/projeto/${id}/tempos`, 'PUT', JSON.parse(await tj.files[0].text())); await api(`/api/projeto/${id}/comecar`, 'POST', {}); }));
  }
  if (p.planos) c.append(el('details', { open: p.etapa === 'planos' }, el('summary', {}, `planos (${p.planos.planos.length})${p.planosOk ? ' · aprovados' : ''}`), p.planos.resumo ? el('p', {}, p.planos.resumo) : null, tabelaPlanos(p),
    el('div', { class: 'sutil' }, `elenco: ${p.planos.elenco.map(e => `${e.nome} (${e.quem})`).join('; ')} · cenários: ${p.planos.cenarios.join('; ')}`)));
  if (p.etapa === 'planos') {
    const ed = campo(id, 'planosJSON', { rows: 8, value: JSON.stringify({ resumo: p.planos.resumo, elenco: p.planos.elenco, cenarios: p.planos.cenarios, chaves: p.planos.chaves, planos: p.planos.planos.map(({ fim, ...x }) => x) }, null, 1) }), dica = campo(id, 'dica', { placeholder: 'o que mudar nos planos (para pedir outros)' });
    c.append(el('details', {}, el('summary', {}, 'editar os planos (JSON)'), ed), dica);
    botoes.append(acao('Aprovar os planos', () => api(`/api/projeto/${id}/planos`, 'POST', rascunho[`${id}:planosJSON`] ? JSON.parse(ed.value) : {})), acao('Outros planos', () => api(`/api/projeto/${id}/outros-planos`, 'POST', { dica: dica.value }), 'leve'));
  }
  const rv = revisoes(p); if (rv) c.append(rv);
  if (p.teste) { c.append(el('p', {}, el('b', {}, 'Folha de teste'), ` · ${p.teste.duracao.toFixed(1)} s`), el('img', { class: 'folha', src: `/projetos/${id}/${p.teste.arquivo}`, alt: 'folha de teste' }));
    botoes.append(acao('Aprovar e renderizar', () => api(`/api/projeto/${id}/aprovar`, 'POST', {}))); }
  if ((p.avisos || []).length) c.append(el('ul', { class: 'problemas' }, p.avisos.map(a => el('li', {}, a))));
  if (p.video) c.append(el('p', {}, el('b', {}, `Vídeo ${p.video}`), ` · entregue em ${p.entregue}`), el('video', { src: `/projetos/${id}/${p.video}`, controls: true }), el('div', {}, el('a', { href: `/projetos/${id}/${p.video}?baixar=1` }, 'baixar')));
  if (['teste', 'pronto'].includes(p.etapa)) { const aj = campo(id, 'ajuste', { placeholder: 'o que ajustar na cena' }); c.append(aj); botoes.append(acao('Ajustar', () => api(`/api/projeto/${id}/ajustar`, 'POST', { pedido: aj.value }), 'leve')); }
  if (p.ocupado) botoes.append(acao('Parar', () => api(`/api/projeto/${id}/parar`, 'POST', {}), 'perigo'));
  else if (['erro', 'parado'].includes(p.etapa) || p.proximo) botoes.append(acao('Continuar', () => api(`/api/projeto/${id}/continuar`, 'POST', {}), 'leve'));
  if (!p.ocupado && p.planos) botoes.append(acao('Refazer os planos', () => confirm('Voltar aos planos, do zero? A cena atual deixa de valer.') && api(`/api/projeto/${id}/refazer`, 'POST', {}), 'leve'));
  botoes.append(acao('Remover', () => confirm('Remover este vídeo e tudo dele?') && api(`/api/projeto/${id}`, 'DELETE'), 'perigo'));
  c.append(botoes, el('pre', { class: 'log' }, (p.log || []).join('\n')));
  return c;
}
let assinatura = '';
async function atualizar() {
  let e; try { e = await api('/api/estado'); } catch (err) { $('#ferramentas').textContent = `sem conexão com o Estúdio (${err.message})`; return; }
  // "Vídeo novo" desligado nas opções: a página é só o andamento da série (somem o formulário, os projetos e as ferramentas do Estúdio)
  const novo = e.opcoes?.VIDEO_NOVO === true && !TELA; $('#novo').hidden = !novo; $('#projetos').hidden = !novo;
  const f = e.ferramentas; $('#ferramentas').textContent = novo ? `ffmpeg ${f.ffmpeg ? '✓' : '✗'} · Claude Code ${f.claude ? '✓' : '✗'} · lemo-opuscar ${f.lemo ? '✓' : '✗ (preparando ou faltando)'} · catálogo do Flovatar ${f.catalogo ? '✓' : `✗ (falta ${e.catalogo})`} · reconhecimento de fala ${f.voz ? '✓' : '✗ (envie o JSON de tempos)'} · revisões ${e.opcoes.REVISOES_MAX} · v${e.versao} · entregas em ${e.entregas}` : `v${e.versao}`;
  if (!novo) { assinatura = ''; $('#projetos').replaceChildren(); return; }
  const s = JSON.stringify(e.projetos); if (s === assinatura && document.activeElement && document.activeElement.closest('#projetos')) return; assinatura = s;
  $('#projetos').replaceChildren(...e.projetos.map(cartao));
}
$('#criar').addEventListener('click', async () => {
  const b = $('#criar'), msg = $('#criando'); b.disabled = true;
  try {
    if (!$('#audio').files[0]) throw new Error('escolha o áudio da narração');
    msg.textContent = 'criando…'; const p = await api('/api/projeto/novo', 'POST', { titulo: $('#titulo').value, nota: $('#nota').value });
    msg.textContent = 'enviando o áudio…'; await api(`/api/projeto/${p.id}/audio`, 'PUT', $('#audio').files[0], true);
    if ($('#tempos').files[0]) await api(`/api/projeto/${p.id}/tempos`, 'PUT', JSON.parse(await $('#tempos').files[0].text()));
    await api(`/api/projeto/${p.id}/comecar`, 'POST', {}); msg.textContent = ''; $('#titulo').value = ''; $('#nota').value = ''; $('#audio').value = ''; $('#tempos').value = '';
  } catch (e) { msg.textContent = e.message; } finally { b.disabled = false; atualizar(); }
});

// ——— o andamento da série (a cada 30 s; só o botão "Começar nova rodada" muda alguma coisa) ———
const ESTADOS = { pronto: 'pronto', andamento: 'em produção', 'com-video': 'feito antes do registro', fila: 'mp3 pronto, na fila', roteiro: 'texto gerado, sem mp3' };
const ETAPAS_P = { planos: 'planos', construindo: 'construindo', auditoria: 'auditoria', render: 'render', conferencias: 'conferências', correcao: 'correção', revisao: 'revisão', aprovado: 'aprovado' };
const haQuanto = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? `há ${m} min` : m < 2880 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias`; };
const quando = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// o tempo de cada etapa (o mesmo texto do duracaoTxt do serie.mjs): "45 s", "12 min", "1 h 05 min", "2 d 03 h"
const durTxt = ms => { const s = Math.round(Math.max(0, ms) / 1000); if (s < 60) return `${s} s`; const m = Math.round(s / 60); if (m < 60) return `${m} min`; if (m < 1440) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; const h = Math.round(m / 60); return `${Math.floor(h / 24)} d ${String(h % 24).padStart(2, '0')} h`; };
const virgula = (x, casas = 1) => x.toFixed(casas).replace('.', ',');
/** O caminho de um vídeo em produção: os trechos somados por etapa, na ordem em que apareceram (o trecho aberto conta até agora). */
const caminhoDe = t => { const o = new Map(); for (const x of t.trechos) o.set(x.etapa, (o.get(x.etapa) || 0) + Math.max(0, (x.ate ? Date.parse(x.ate) : Date.now()) - Date.parse(x.de))); return { etapas: [...o], total: [...o.values()].reduce((a, b) => a + b, 0) }; };
let serieAssin = '';
// o botão "Atualizar" e a hora dos dados ficam ao lado do título e sobrevivem às atualizações
const hora = d => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const serieHora = el('span', { class: 'sutil' }, '');
const serieBotao = el('button', { class: 'leve', title: 'Busca os dados da série agora, sem esperar a próxima atualização', on: { click: async () => { serieBotao.disabled = true; serieBotao.textContent = 'Atualizando…'; try { await atualizarSerie(true); } finally { serieBotao.disabled = false; serieBotao.textContent = 'Atualizar'; } } } }, 'Atualizar');
// A rodada nova: o botão e o recado dele também sobrevivem às atualizações. Na máquina da série, o Estúdio fecha a rodada;
// numa máquina que só vê a cópia, o pedido vai para a caixa do chat do app (a única ação que a página de um módulo tem) e a pessoa envia.
let serieVista = null;
const rodadaRecado = el('span', { class: 'sutil' }, '');
const rodadaBotao = el('button', { title: 'Guarda o registro da rodada atual e zera o painel para a próxima', on: { click: async () => {
  const s = serieVista; if (!s?.ok) return;
  const n = s.rodada?.numero ?? 1, total = s.resumo.total;
  if (!confirm(`Começar a rodada ${n + 1}?\n\nA rodada ${n} (${total} vídeos) fica guardada no repositório e o painel volta ao zero. Nenhum áudio, vídeo ou data do YouTube é apagado, e a numeração continua de onde parou.`)) return;
  rodadaBotao.disabled = true;
  try {
    if (s.fonte === 'copia') {
      window.open(`/__meu-bot/acao?acao=chat&texto=${encodeURIComponent(`Comece uma nova rodada da série do Flovatar (O Livro de Mórmon): a rodada ${n} está completa (${total} vídeos, todos com data no YouTube). No computador da série (pela ponte “Este computador”), rode sh ${s.dir}/motor/ferramentas/rodada.sh nova e me mostre a saída. Se o script não existir, atualize o motor antes com git pull. O painel do Estúdio deve voltar ao zero.`)}`);
      rodadaRecado.textContent = 'O pedido foi para a caixa do chat: envie para começar. O painel zera sozinho quando a rodada nova for publicada.';
    } else {
      const r = await api('/api/rodada/nova', 'POST', { fecha: n });
      rodadaRecado.textContent = `Rodada ${r.rodada.numero} começou.${r.aviso ? ` Atenção: ${r.aviso}.` : ''}`; await atualizarSerie(true);
    }
  } catch (e) { rodadaRecado.textContent = e.message; } finally { rodadaBotao.disabled = false; }
} } }, 'Começar nova rodada');
const dia = iso => new Date(iso).toLocaleDateString('pt-BR');
// excluir por definitivo: apaga o registro da rodada no computador da série. Numa máquina que só vê a cópia, o pedido vai para a caixa do chat
const apagarRecado = el('p', { class: 'sutil' }, '');
const apagar = numero => async ev => {
  const s = serieVista, b = ev.currentTarget; if (!s?.ok) return;
  if (!confirm(`Excluir a rodada ${numero} por definitivo?\n\nO registro dela sai do repositório e não volta pela página. Os vídeos, as narrações e o YouTube não são apagados.`)) return;
  b.disabled = true;
  try {
    if (s.fonte === 'copia') {
      const pedido = `Exclua por definitivo o registro da rodada ${numero} da série do Flovatar (O Livro de Mórmon). No computador da série (pela ponte “Este computador”), rode sh ${s.dir}/motor/ferramentas/rodada.sh apagar ${numero} e me mostre a saída. Não apague vídeos nem narrações.`;
      window.open(`/__meu-bot/acao?acao=chat&texto=${encodeURIComponent(pedido)}`);
      // a página não tem como saber se o app recebeu: versões até a 1.16.0-staging.5 barram o pedido, então o texto fica à mão
      apagarRecado.replaceChildren('A rodada ainda não foi excluída. Envie este pedido no chat (se a caixa do chat ficou vazia, copie daqui): ', el('code', {}, pedido));
    } else { const r = await api('/api/rodada/apagar', 'POST', { numero }); apagarRecado.textContent = `Rodada ${numero} excluída.${r.aviso ? ` Atenção: ${r.aviso}.` : ''}`; await atualizarSerie(true); }
  } catch (e) { apagarRecado.textContent = e.message; } finally { b.disabled = false; }
};
const botaoApagar = n => el('button', { class: 'perigo', title: 'Apaga o registro desta rodada. Nenhum vídeo é apagado', on: { click: apagar(n) } }, 'Excluir por definitivo');
// o nome da rodada: a pessoa troca "rodada 2" pelo que quiser; vale nesta máquina, e vazio volta ao número. Enquanto ela digita, o painel não se redesenha
let nomeandoRodada = false;
const nomeDaRodada = (s, n) => s?.nomes?.[n] || `rodada ${n}`;
const tituloDaRodada = n => {
  const h = el('h2', {}, `Andamento da série · ${nomeDaRodada(serieVista, n)}`), caixa = el('div', { class: 'rodada-nome' });
  const mostrar = () => { nomeandoRodada = false; caixa.replaceChildren(h, el('button', { class: 'leve', title: 'Dá um nome a esta rodada', on: { click: editar } }, 'Renomear')); };
  const editar = () => {
    nomeandoRodada = true;
    const t = el('input', { value: serieVista?.nomes?.[n] || '', placeholder: `rodada ${n}`, maxLength: 60, ariaLabel: `Nome da rodada ${n}` }), erro = el('span', { class: 'erro' }, '');
    const cancelar = () => { mostrar(); serieAssin = ''; atualizarSerie(); };
    const salvar = async ev => { ev.preventDefault(); try { await api('/api/rodada/nome', 'POST', { numero: n, nome: t.value }); nomeandoRodada = false; serieAssin = ''; await atualizarSerie(); } catch (e) { erro.textContent = e.message; } };
    t.addEventListener('keydown', ev => { if (ev.key === 'Escape') cancelar(); });
    caixa.replaceChildren(el('form', { on: { submit: salvar } }, t, el('button', { type: 'submit' }, 'Salvar'), el('button', { type: 'button', class: 'leve', on: { click: cancelar } }, 'Cancelar'), erro)); t.focus(); t.select();
  };
  mostrar(); return caixa;
};
// a produção de conteúdo, do tema ao vídeo: um cartão por etapa, com o motor dela, quantas histórias já passaram e o que espera a pessoa
// Um por vez: o Gerar põe o texto na pasta, o mp3 vem depois, e a aprovação é uma só, depois do áudio (a pessoa ouve e aprova na
// página dos Roteiros virais). O painel conta o que está nas pastas: sem arquivo, não conta. (Os estados antigos são de cópia antiga.)
const SITUACAO = { tema: { definido: 'definido' }, versiculos: { definido: 'definido', aprovar: 'espera você aprovar', falta: '—' }, juntar: { pronto: 'assistido e aprovado', aprovar: 'espera você assistir e aprovar', espera: '—' }, publicar: { publicado: 'publicado', programado: 'programado', espera: '—' }, texto: { gerado: 'gerado', escrito: 'gerado', aprovado: 'gerado', aprovar: 'gerado', espera: '—' }, audio: { aprovado: 'ouvido e aprovado', aprovar: 'espera você ouvir e aprovar', falta: '—' }, video: { pronto: 'pronto', andamento: 'em produção', falta: 'na fila', espera: '—' }, short: { publicado: 'publicado', programado: 'programado', espera: '—' } };
// O nome de uma história, do nome do arquivo dela: "mosias-01-o-rei-passa-o-reino" → "Mosias 01: O rei passa o reino"; "1nefi-01" → "1 Néfi 01"
const LIVROS = { mosias: 'Mosias', '1nefi': '1 Néfi', '1-nefi': '1 Néfi', '2nefi': '2 Néfi', '2-nefi': '2 Néfi', jaco: 'Jacó', enos: 'Enos', jarom: 'Jarom', omni: 'Ômni', alma: 'Alma', helama: 'Helamã', '3nefi': '3 Néfi', '3-nefi': '3 Néfi', '4nefi': '4 Néfi', '4-nefi': '4 Néfi', mormon: 'Mórmon', eter: 'Éter', moroni: 'Morôni' };
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const tituloDe = slug => { const m = /^(.+?)-(\d{2}(?:-\d{2})?)(?:-(.+))?$/.exec(slug || ''), limpo = t => maiuscula(t.replace(/-/g, ' '));
  return m ? `${LIVROS[m[1]] || limpo(m[1])} ${m[2]}${m[3] ? `: ${limpo(m[3])}` : ''}` : limpo(String(slug || '')); };
// o recado do Gerar: uma caixa com a frase principal em destaque; o pedido comprido fica dobrado, para quem precisar copiar
const caixa = () => { const c = el('div', { class: 'aviso-caixa', role: 'status' }); c.hidden = true; return c; };
// o recado dos botões fica acima da tabela, fora da dobra dela: os botões da finalização (debaixo da tabela) também falam por ele, e a página rola até ele
const avisar = (c, ...filhos) => { c.replaceChildren(...filhos.flat().filter(Boolean)); c.hidden = !c.childNodes.length; if (!c.hidden && c.isConnected) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
const textoRecado = caixa();
// Um pedido para o chat. Na cópia, o app põe o pedido na caixa do chat e a pessoa envia; no computador da série a página não tem chat: o pedido fica aberto, para copiar
const pedir = (frase, dica, dobra, pedido) => { const naCopia = serieVista?.fonte === 'copia';
  if (naCopia) window.open(`/__meu-bot/acao?acao=chat&texto=${encodeURIComponent(pedido)}`);
  const d = el('details', {}, el('summary', {}, naCopia ? dobra : 'O pedido para o chat'), el('p', { class: 'sutil' }, naCopia ? 'O pedido já foi para a caixa do chat: é só enviar. Se a caixa ficou vazia, copie daqui:' : 'Copie e envie numa conversa do Claude neste computador:'), el('code', {}, pedido)); d.open = !naCopia;
  avisar(textoRecado, el('b', {}, frase), dica ? ` ${dica}` : null, d); };
// A aprovação pedida pelo chat (só na cópia). Ali o "Aprovado" leva o pedido ao chat e quem marca é a conversa, no computador da
// série: a cópia do andamento só muda um ou dois minutos depois. Para a tela responder na hora, a linha guarda que o pedido foi feito
// e mostra "aprovação pedida no chat" no lugar dos botões, até a cópia confirmar (ou por 20 min: aí os botões voltam). Fica neste navegador.
const PEDIDA_MS = 20 * 60000, CHAVE_PEDIDAS = 'flovatar:aprovacoes-pedidas';
const pedidasLer = () => { try { const o = JSON.parse(localStorage.getItem(CHAVE_PEDIDAS) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const pedidasGravar = o => { try { localStorage.setItem(CHAVE_PEDIDAS, JSON.stringify(o)); } catch { /* sem armazenamento: a linha só não lembra */ } };
const chaveDaPedida = (k, id) => `${serieVista?.perfil?.id || ''}:${k}:${id}`;
const pedida = (k, id) => { const q = pedidasLer()[chaveDaPedida(k, id)]; return serieVista?.fonte === 'copia' && typeof q === 'number' && Date.now() - q < PEDIDA_MS; };
const marcarPedida = (k, id, sim = true) => { const o = pedidasLer(), c = chaveDaPedida(k, id); if (sim) o[c] = Date.now(); else delete o[c]; pedidasGravar(o); serieAssin = ''; atualizarSerie(true); };
// o que a cópia já confirmou (ou o que venceu) sai da lista: uma narração refeita volta a oferecer os botões
const limparPedidas = c => { const o = pedidasLer(), antes = Object.keys(o).length, vale = new Set([...(c.historias || []).filter(h => h.etapas.audio === 'aprovar').map(h => chaveDaPedida('audio', h.video)), ...(c.capitulos || []).filter(x => x.etapas?.juntar === 'aprovar').map(x => chaveDaPedida('juntar', x.id))]);
  for (const [k, q] of Object.entries(o)) if (!(typeof q === 'number' && Date.now() - q < PEDIDA_MS) || (k.startsWith(`${serieVista?.perfil?.id || ''}:`) && !vale.has(k))) delete o[k];
  if (Object.keys(o).length !== antes) pedidasGravar(o); };
const haPedidas = () => Object.values(pedidasLer()).some(q => typeof q === 'number' && Date.now() - q < PEDIDA_MS);
// o app avisa quando a pessoa clica em Aprovado na caixa de áudio dele (é a única resposta que a página recebe do app)
window.addEventListener('meu-bot:resposta', ev => { const d = ev.detail; if (d && d.acao === 'audio' && d.resultado === 'aprovado' && /^v\d{1,4}$/.test(String(d.ref))) marcarPedida('audio', d.ref); });
// Um botão de etapa: os textos (o rótulo, a frase, o pedido para o chat) são do perfil da série (perfil.json do motor, ou o do
// módulo dos vídeos longos); aqui só se preenchem com a linha da tabela. Quase todo botão só leva o pedido ao chat: quem cria o
// tema, narra, junta ou agenda é uma conversa. As exceções são do computador da série: ali o próprio Estúdio põe o texto na pasta e marca o áudio que a pessoa aprovou.
const valoresDe = extra => valoresDoPedido(serieVista.perfil, serieVista.dir, extra);
const executar = (etapa, nomeDaAcao, extra) => async ev => {
  const s = serieVista, a = acaoDe(etapa, nomeDaAcao), b = ev.currentTarget; if (!s?.ok || !a) return;
  const v = valoresDe(extra), t = x => preencher(x, v);
  if (etapa.k === 'texto' && nomeDaAcao === 'gerar' && s.fonte !== 'copia') {
    b.disabled = true;
    try { const r = await api('/api/texto/gerar', 'POST', { video: extra.video }); avisar(textoRecado, el('b', {}, `O texto do ${r.video} foi gerado.`), ' Ele está em ', el('code', { class: 'chip' }, r.arquivo), '.'); await atualizarSerie(true); }
    catch (e) { avisar(textoRecado, el('b', {}, e.message)); } finally { b.disabled = false; }
    return;
  }
  // o "Aprovado" do áudio: no computador da série a página marca na hora (a pessoa acabou de ouvir); na cópia, o pedido vai ao chat
  if (etapa.k === 'audio' && nomeDaAcao === 'aprovar' && s.fonte !== 'copia') {
    b.disabled = true;
    try { const r = await api('/api/audio/aprovar', 'POST', { video: extra.video }); avisar(textoRecado, el('b', {}, `O mp3 do ${r.video} está aprovado.`), ' Ele já pode virar vídeo.'); await atualizarSerie(true); }
    catch (e) { avisar(textoRecado, el('b', {}, e.message)); } finally { b.disabled = false; }
    return;
  }
  // o "Aprovado" do vídeo completo (a finalização do capítulo): a pessoa assistiu
  if (etapa.k === 'juntar' && nomeDaAcao === 'aprovar' && s.fonte !== 'copia') {
    b.disabled = true;
    try { const r = await api('/api/completo/aprovar', 'POST', { capitulo: extra.id }); avisar(textoRecado, el('b', {}, `O vídeo completo de ${extra.capitulo || r.capitulo} está aprovado.`), ' Ele já pode ganhar data no YouTube.'); await atualizarSerie(true); }
    catch (e) { avisar(textoRecado, el('b', {}, e.message)); } finally { b.disabled = false; }
    return;
  }
  pedir(t(a.frase), a.dica ? t(a.dica) : null, t(a.dobra || 'Ver o pedido que foi para o chat'), t(a.pedido));
  // na cópia, a aprovação só vale quando a conversa marcar: a linha mostra já que o pedido foi feito
  if (s.fonte === 'copia' && nomeDaAcao === 'aprovar' && (etapa.k === 'audio' || etapa.k === 'juntar')) marcarPedida(etapa.k, etapa.k === 'audio' ? extra.video : extra.id);
};
// no lugar do botão Aprovado, depois do clique (na cópia): o pedido foi ao chat; "pedir de novo" leva o mesmo pedido outra vez
const aprovacaoPedida = (etapa, extra, oQue) => [el('span', { class: 'sit sit-andamento', title: `O pedido de aprovar ${oQue} foi para a caixa do chat. A linha fica verde quando a conversa marcar.` }, 'aprovação pedida no chat'),
  el('button', { class: 'trocar', title: 'Põe o pedido de aprovar na caixa do chat outra vez', on: { click: executar(etapa, 'aprovar', extra) } }, 'pedir de novo')];
const botaoDaAcao = (etapa, nomeDaAcao, extra, classe = 'gerar') => { const a = acaoDe(etapa, nomeDaAcao); return a ? el('button', { class: classe, title: preencher(a.title, valoresDe(extra)), on: { click: executar(etapa, nomeDaAcao, extra) } }, a.botao) : null; };
// "Ouvir" a narração que espera a pessoa: uma caixa por cima da página, com o tocador, o "Aprovado" e o "Fechar". Quem fecha sem
// aprovar ainda tem o "Aprovado" da linha. No computador da série a caixa é desta página (o mp3 vem de /api/audio/ouvir). Na cópia a
// página não alcança o arquivo: quem abre a caixa é o app (/__meu-bot/acao?acao=audio), que toca o mp3 do computador da pessoa e
// leva ao chat o pedido de aprovar. O app não responde se abriu: o recado diz o que fazer se a caixa não apareceu.
let caixaDeOuvir = null;
const fecharOuvir = () => { const d = caixaDeOuvir; caixaDeOuvir = null; if (!d) return; const som = d.querySelector('audio'); if (som) { som.pause(); som.removeAttribute('src'); som.load(); } if (d.open) d.close(); d.remove(); };
const ouvir = (etapa, h, valores) => () => { const s = serieVista; if (!s?.ok) return; const titulo = `${h.video} · ${valores.nome}`;
  if (s.fonte === 'copia') { const pasta = `${s.dir}/${s.perfil.pastas[s.perfil.etapas.find(e => e.k === 'audio')?.pasta]}`, a = acaoDe(etapa, 'aprovar');
    const abrirPasta = () => window.open(`/__meu-bot/acao?acao=pasta&caminho=${encodeURIComponent(pasta)}`), naPasta = el('button', { class: 'leve', title: 'Abre a pasta dos áudios no Finder', on: { click: abrirPasta } }, 'Abrir a pasta dos áudios');
    // cópia publicada por um motor antigo não diz o nome do mp3: aí só dá para abrir a pasta
    if (!h.mp3) { abrirPasta(); avisar(textoRecado, el('b', {}, `A pasta dos áudios abriu no Finder: ouça o mp3 do ${h.video}.`), ' Depois volte aqui e clique em Aprovado.', el('p', { class: 'sutil' }, 'Se ela não abriu, a pasta é ', el('code', { class: 'chip' }, pasta), '.')); return; }
    window.open(`/__meu-bot/acao?acao=audio&caminho=${encodeURIComponent(`${pasta}/${h.mp3}`)}&ref=${encodeURIComponent(h.video)}&titulo=${encodeURIComponent(titulo)}&texto=${encodeURIComponent(a ? preencher(a.pedido, valoresDe(valores)) : '')}`);
    avisar(textoRecado, el('b', {}, `O áudio do ${h.video} abriu numa caixa do app.`), ' Ouça e clique em Aprovado ali mesmo. Se fechar sem aprovar, o Aprovado desta página continua valendo.',
      el('p', { class: 'sutil ouvir-senao' }, 'A caixa não abriu? Este app ainda não toca áudio: atualize-o, ou ouça pela pasta (o arquivo é ', el('code', { class: 'chip' }, h.mp3), '). ', naPasta)); return; }
  fecharOuvir();
  const som = el('audio', { controls: true, autoplay: true, src: `/api/audio/ouvir?video=${encodeURIComponent(h.video)}&t=${Date.now()}` }), falha = el('p', { class: 'erro', hidden: true }, 'Não consegui tocar este mp3. Abra a pasta dos áudios e ouça por lá.');
  som.addEventListener('error', () => { falha.hidden = false; });
  const aprovar = botaoDaAcao(etapa, 'aprovar', valores, 'aprovar'), fechar = el('button', { class: 'leve', type: 'button', on: { click: fecharOuvir } }, 'Fechar');
  aprovar?.addEventListener('click', fecharOuvir);   // o clique já marcou o mp3 (executar); a caixa só sai da frente
  const d = el('dialog', { class: 'ouvir-caixa' }, el('h3', {}, 'Ouvir o áudio'), el('p', { class: 'ouvir-titulo' }, titulo), som, falha, h.mp3 ? el('p', { class: 'sutil' }, h.mp3) : null, el('div', { class: 'ouvir-botoes' }, fechar, aprovar));
  d.setAttribute('aria-label', 'Ouvir o áudio');
  // Esc e o clique fora da caixa fecham (o clique no véu chega com o próprio <dialog> como alvo)
  d.addEventListener('cancel', ev => { ev.preventDefault(); fecharOuvir(); }); d.addEventListener('click', ev => { if (ev.target === d) fecharOuvir(); });
  document.body.append(d); caixaDeOuvir = d; d.showModal(); };
const botaoOuvir = (etapa, h, valores) => el('button', { class: 'leve ouvir', title: `Abre o mp3 (a narração) do ${h.video} para você ouvir e aprovar`, on: { click: ouvir(etapa, h, valores) } }, 'Ouvir');
// "Abrir a pasta": no computador da série quem abre é o Estúdio; na cópia, é o app (/__meu-bot/acao), que não responde se abriu: o caminho fica à vista
const pastaRecado = el('div', { class: 'pasta-recado' });
const botaoPasta = (qual, rotulo) => el('button', { class: 'leve', title: 'Abre a pasta no Finder', on: { click: async () => {
  const s = serieVista, caminho = `${s.dir}/${s.perfil.pastas[qual]}`;
  try {
    if (s.fonte === 'copia') { window.open(`/__meu-bot/acao?acao=pasta&caminho=${encodeURIComponent(caminho)}`); pastaRecado.replaceChildren(el('p', {}, el('span', { class: 'sutil' }, 'Pasta: '), el('code', { class: 'chip' }, caminho)), el('p', { class: 'sutil' }, 'Se ela não abriu, este app ainda não tem essa função: atualize-o ou copie o caminho.')); }
    else { await api('/api/pasta', 'POST', { qual }); pastaRecado.replaceChildren(); }
  } catch (e) { pastaRecado.replaceChildren(el('p', { class: 'erro' }, e.message)); }
} } }, rotulo);
// Cada tipo de etapa: a cor de cada situação na barra do cartão (feito, sua vez, andando, na fila, esperando), o estado que vira botão
// (e qual ação do perfil ele chama) e a conta do cartão. As etapas "juntar" e "publicar" são do capítulo (vídeo longo); as outras, de cada história ou parte.
const COR = { tema: { definido: 'ok' }, versiculos: { definido: 'ok', aprovar: 'vez', dividir: 'vez', conferir: 'vez' }, texto: { gerado: 'ok', escrito: 'ok', aprovado: 'ok', aprovar: 'ok' }, audio: { aprovado: 'ok', aprovar: 'vez' }, video: { pronto: 'ok', andamento: 'azul', falta: 'fila', espera: 'espera' },
  short: { publicado: 'ok', programado: 'ok', agendar: 'vez' }, juntar: { pronto: 'ok', juntar: 'vez', antigo: 'vez', aprovar: 'vez' }, publicar: { publicado: 'ok', programado: 'ok', agendar: 'vez' } };
const ACAO = { tema: { criar: 'criar' }, versiculos: { dividir: 'dividir', conferir: 'dividir', aprovar: 'aprovar' }, texto: { gerar: 'gerar' }, audio: { narrar: 'gerar', antigo: 'deNovo' }, short: { agendar: 'agendar' }, juntar: { juntar: 'juntar', antigo: 'deNovo' }, publicar: { agendar: 'agendar' } };
const DO_CAPITULO = ['juntar', 'publicar'];
// a finalização do capítulo: a cor e o texto de cada situação do juntar; e o silêncio no fim de cada parte (tools/render.sh), que entra na duração prevista
const FINAL = { espera: ['falta', 'esperando as partes'], juntar: ['aprovar', 'partes prontas: é a vez de juntar'], antigo: ['aprovar', 'uma parte mudou: juntar de novo'], aprovar: ['aprovar', 'espera você assistir e aprovar'], pronto: ['pronto', 'assistido e aprovado'] };
const RESPIRO = 0.8, relogio = s => { const t = Math.max(0, Math.round(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const qtd = (n, um, varios) => (n ? `${n} ${n === 1 ? um : varios}` : null);
const soma = (o, ...ks) => ks.reduce((n, k) => n + (o?.[k] || 0), 0);
const CONTA = {
  tema: (c, total) => { const f = soma(c, 'definido'); return [f, [['espera', qtd(total - f, 'para criar', 'para criar')]]]; },
  versiculos: (c, total, caps) => [soma(c, 'definido'), [['vez', qtd(caps.filter(x => x.etapas.versiculos === 'dividir').length, 'capítulo para dividir', 'capítulos para dividir')], ['vez', qtd(caps.filter(x => x.etapas.versiculos === 'conferir').length, 'divisão para corrigir', 'divisões para corrigir')], ['vez', qtd(caps.filter(x => x.etapas.versiculos === 'aprovar').length, 'divisão para você aprovar', 'divisões para você aprovar')]]],
  texto: (c, total) => { const f = soma(c, 'gerado', 'escrito', 'aprovado', 'aprovar'); return [f, [['espera', qtd(total - f - soma(c, 'espera'), 'para gerar', 'para gerar')]]]; },
  audio: c => [soma(c, 'aprovado'), [['vez', qtd(c.aprovar, 'mp3 para ouvir e aprovar', 'mp3 para ouvir e aprovar')], ['espera', qtd(soma(c, 'narrar', 'antigo'), 'texto gerado sem mp3', 'textos gerados sem mp3')]]],
  video: c => [soma(c, 'pronto'), [['azul', qtd(c.andamento, 'em produção', 'em produção')], ['fila', qtd(c.falta, 'na fila', 'na fila')]]],
  short: c => [soma(c, 'publicado', 'programado'), [['vez', qtd(c.agendar, 'vídeo pronto para agendar', 'vídeos prontos para agendar')]]],
  juntar: c => [soma(c, 'pronto'), [['vez', qtd(soma(c, 'juntar', 'antigo'), 'capítulo com as partes prontas para juntar', 'capítulos com as partes prontas para juntar')], ['vez', qtd(c.aprovar, 'vídeo completo para você assistir e aprovar', 'vídeos completos para você assistir e aprovar')]]],
  publicar: c => [soma(c, 'publicado', 'programado'), [['vez', qtd(c.agendar, 'vídeo completo para agendar', 'vídeos completos para agendar')]]],
};
const etapasDoConteudo = (c, itens, det, P) => { limparPedidas(c);
  const caps = c.capitulos || [], nomeDoCapitulo = id => tituloDe(id);
  const nome = h => (h.recap ? `Recapitulação${h.titulo ? `: ${h.titulo}` : ''}` : h.parte ? `Parte ${h.parte}${h.titulo ? `: ${h.titulo}` : ''}` : tituloDe(h.slug ?? itens.find(i => i.video === h.video)?.slug ?? ''));
  const dasPartes = P.etapas.filter(e => !DO_CAPITULO.includes(e.k)), doCapitulo = P.etapas.filter(e => DO_CAPITULO.includes(e.k));
  // a barra tem um quadrado por história (ou por capítulo, nas etapas dele), na cor da situação nesta etapa
  const ORDEM = ['ok', 'vez', 'azul', 'fila', 'espera'], cores = (k, de) => de.map(x => COR[k][x.etapas[k]] || 'espera').sort((x, y) => ORDEM.indexOf(x) - ORDEM.indexOf(y));
  const etapa = (e, n) => { const porCap = DO_CAPITULO.includes(e.k), de = porCap ? caps : c.historias, total = de.length, [feitos, linhas] = CONTA[e.k](c[e.k] || {}, total, caps), ls = linhas.filter(l => l[1]), vez = ls.some(l => l[0] === 'vez');
    return el('li', { class: `etapa-c${total && feitos === total ? ' feita' : vez ? ' vez' : ''}` },
      el('div', { class: 'etapa-nome' }, el('span', { class: 'etapa-n' }, n), el('b', {}, e.nome)), el('div', { class: 'sutil etapa-motor' }, e.motor), el('p', {}, e.oque),
      el('div', { class: 'etapa-conta' }, el('b', {}, feitos), ` de ${total}${porCap ? ` ${total === 1 ? 'capítulo' : 'capítulos'}` : ''}`),
      el('div', { class: `etapa-barra${total > 80 ? ' muitas' : ''}`, role: 'img', ariaLabel: `${e.nome}: ${feitos} de ${total}` }, cores(e.k, de).map(x => el('span', { class: `seg ${x}` }))),
      ls.length ? el('ul', { class: 'etapa-leg' }, ls.map(([cor, t]) => el('li', { class: cor }, cor === 'vez' ? `Sua vez: ${t}` : t))) : null,
      e.pasta ? el('div', { class: 'etapa-pasta' }, botaoPasta(e.pasta, e.abrir)) : e.tela && TELAS[e.tela] ? el('div', { class: 'etapa-pasta' }, botaoTela(e)) : null); };
  // uma célula: o que espera um clique vira botão (um por vez); etapa que ainda não chegou, um traço
  const celula = (e, x, valores, itemYt) => { const k = e.k, st = x.etapas[k], t = SITUACAO[k]?.[st], td = (...f) => el('td', { class: `c-${k}` }, el('span', { class: 'hist-rot' }, e.rotulo), ...f);
    // os versículos de uma parte: o bloco dela (verde depois da divisão aprovada); quem divide e aprova é a linha do capítulo
    if (k === 'versiculos') return td(x.versos ? el('span', { class: `sit sit-${st === 'definido' ? 'definido' : 'aprovar'}`, title: st === 'definido' ? 'A divisão do capítulo foi aprovada' : 'A divisão do capítulo espera a sua aprovação' }, x.versos[0] === x.versos[1] ? `versículo ${x.versos[0]}` : `versículos ${x.versos[0]} a ${x.versos[1]}`) : x.recap ? el('span', { class: `sit sit-${st === 'definido' ? 'definido' : 'aprovar'}`, title: 'A recapitulação resume o capítulo de onde a história vem e abre o vídeo, antes da abertura' }, 'recapitulação') : el('span', { class: 'sit-nada' }, '—'));
    const b = ACAO[k]?.[st] ? botaoDaAcao(e, ACAO[k][st], valores) : null; if (b) return td(b);
    // o mp3 que espera a pessoa: dois botões, o Ouvir e o Aprovado
    if (k === 'audio' && st === 'aprovar') return td(ouvirEAprovar(e, x, valores));
    if (k === 'tema' && st === 'definido') return td(el('span', { class: 'sit sit-definido' }, x.tema || t), botaoDaAcao(e, 'trocar', valores, 'trocar'));
    const data = st === 'programado' ? itemYt?.quando : null;
    return td(t && t !== '—' ? el('span', { class: `sit sit-${st}` }, data ? `${t} · ${quando(data)}` : t) : el('span', { class: 'sit-nada' }, '—')); };
  const ouvirEAprovar = (e, h, valores) => pedida('audio', h.video) ? el('span', { class: 'ouvir-aprovar pedida' }, aprovacaoPedida(e, valores, 'o mp3'))
    : el('span', { class: 'ouvir-aprovar', title: 'O mp3 espera você ouvir e aprovar' }, botaoOuvir(e, h, valores), botaoDaAcao(e, 'aprovar', valores, 'aprovar'));
  const valoresDaHistoria = h => { const nnn = h.video.slice(1), cap = h.capitulo ? caps.find(x => x.id === h.capitulo) : null;
    return { video: h.video, nnn, n: Number(nnn), nome: nome(h), fonte: h.fonte || '', tema: h.tema || '', id: h.capitulo || '', capitulo: h.capitulo ? nomeDoCapitulo(h.capitulo) : '', parte: h.parte || '', versos: h.versos ? (h.versos[0] === h.versos[1] ? `${h.versos[0]}` : `${h.versos[0]} a ${h.versos[1]}`) : h.recap ? 'nenhum: é a recapitulação' : '', versiculos: cap?.versiculos || '' }; };
  const linhaDaHistoria = h => { const valores = valoresDaHistoria(h);
    return el('tr', {}, el('td', {}, el('span', { class: 'hist-v' }, h.video), nome(h), h.fonte && !h.capitulo ? el('a', { class: 'hist-fonte', href: h.fonte, target: '_blank', rel: 'noopener', title: 'Abre o texto completo do capítulo, de onde sai o tema' }, 'texto completo ↗') : null),
      dasPartes.map(e => celula(e, h, valores, itens.find(i => i.video === h.video)?.youtube))); };
  // no vídeo longo as partes vêm debaixo do capítulo delas; a linha do capítulo traz a divisão em versículos e as etapas que são só dele (juntar e publicar)
  const valoresDoCapitulo = x => ({ id: x.id, capitulo: nomeDoCapitulo(x.id), nome: nomeDoCapitulo(x.id), versiculos: x.versiculos || '', partes: x.partes.join(', '), quantas: x.partes.length || '', fonte: x.fonte || '', erro: x.erro || '' });
  const linhaDoCapitulo = x => { const valores = valoresDoCapitulo(x), ev = P.etapas.find(e => e.k === 'versiculos');
    return el('tr', { class: 'capitulo' }, el('td', { colSpan: dasPartes.length + 1 }, el('div', { class: 'cap-linha' },
      el('b', { class: 'cap-nome' }, nomeDoCapitulo(x.id)), el('span', { class: 'sutil' }, [x.versiculos ? `${x.versiculos} versículos` : null, x.partes.length ? `${x.partes.length} ${x.partes.length === 1 ? 'parte' : 'partes'}` : null].filter(Boolean).join(' · ')),
      x.fonte ? el('a', { class: 'hist-fonte', href: x.fonte, target: '_blank', rel: 'noopener', title: 'Abre o texto completo do capítulo' }, 'texto completo ↗') : null,
      el('span', { class: 'cap-etapas' },
        ev && x.etapas.versiculos !== 'definido' ? el('span', { class: 'cap-etapa' }, el('span', { class: 'hist-rot' }, ev.rotulo), botaoDaAcao(ev, ACAO.versiculos[x.etapas.versiculos], valores)) : null,
        doCapitulo.map(e => { const st = x.etapas[e.k], t = SITUACAO[e.k]?.[st], b = ACAO[e.k]?.[st] ? botaoDaAcao(e, ACAO[e.k][st], valores) : null;
          // os botões do juntar (Juntar, Aprovado) moram na finalização do capítulo, debaixo da tabela: aqui fica só a situação
          if (e.k === 'juntar' && x.final && FINAL[st]) return el('span', { class: 'cap-etapa' }, el('span', { class: 'hist-rot' }, e.rotulo), el('span', { class: `sit sit-${FINAL[st][0]}` }, FINAL[st][1]));
          return el('span', { class: 'cap-etapa' }, el('span', { class: 'hist-rot' }, e.rotulo), b || (t && t !== '—' ? el('span', { class: `sit sit-${st}` }, st === 'programado' && x.youtube ? `${t} · ${quando(x.youtube.quando)}` : t) : el('span', { class: 'sit-nada' }, '—'))); })),
      x.erro ? el('p', { class: 'erro cap-erro' }, `A divisão não está certa: ${x.erro}`) : null))); };
  // A finalização de um capítulo (a etapa "juntar" do perfil): a ordem em que os pedaços entram no vídeo completo, o que falta em
  // cada um, a duração e, depois de juntado, a lista de tempos e o Aprovado de quem assistiu. Os dados vêm em capitulo.final.
  const sitDaParte = h => { const e = h.etapas; return e.video === 'pronto' ? ['pronto', 'vídeo pronto'] : e.video === 'andamento' ? ['andamento', 'vídeo em produção'] : e.video === 'falta' ? ['falta', 'vídeo na fila']
    : e.audio === 'aprovar' ? ['aprovar', 'o áudio espera você ouvir e aprovar'] : e.audio === 'narrar' || e.audio === 'antigo' ? ['falta', 'falta narrar'] : e.texto === 'gerar' ? ['falta', 'falta o texto'] : ['falta', 'espera a divisão do capítulo']; };
  const finalizacao = x => { const ej = P.etapas.find(e => e.k === 'juntar'), f = x.final; if (!ej || !f) return null;
    const st = x.etapas.juntar, valores = valoresDoCapitulo(x), partes = c.historias.filter(h => h.capitulo === x.id), [cor, txt] = FINAL[st] || FINAL.espera;
    const pedaco = (oQue, sit, dur) => el('li', {}, el('span', { class: 'final-nome' }, oQue), sit instanceof Node ? sit : el('span', { class: `sit sit-${sit[0]}` }, sit[1]), el('span', { class: 'final-dur' }, dur));
    // o áudio que espera a pessoa: no lugar do texto, os dois botões (Ouvir e Aprovado), como na tabela
    const ea = P.etapas.find(e => e.k === 'audio'), esperaOuvir = h => ea && h.etapas.audio === 'aprovar' && sitDaParte(h)[0] === 'aprovar';
    const daParte = h => { const s = f.segundos?.[h.video]; return pedaco([el('span', { class: 'hist-v' }, h.video), nome(h)], esperaOuvir(h) ? ouvirEAprovar(ea, h, valoresDaHistoria(h)) : sitDaParte(h), s ? `~${relogio(s + RESPIRO)}` : '—'); };
    const abertura = f.abertura ? [pedaco('Abertura: a vinheta da série', f.abertura.falta ? ['aprovar', 'falta montar a vinheta'] : ['pronto', 'pronta'], f.abertura.segundos ? relogio(f.abertura.segundos) : '—')] : [];
    // a ordem do vídeo: a recapitulação, a abertura e as partes
    const ordem = [...partes.filter(h => h.recap).map(daParte), ...abertura, ...partes.filter(h => !h.recap).map(daParte)];
    const comDur = partes.filter(h => f.segundos?.[h.video]), previsto = comDur.reduce((t, h) => t + f.segundos[h.video] + RESPIRO, 0) + (f.abertura?.segundos || 0), semDur = partes.length - comDur.length, prontas = partes.filter(h => h.etapas.video === 'pronto').length;
    const resumo = f.completo
      ? el('p', {}, el('b', {}, f.completo.segundos ? `Vídeo completo: ${relogio(f.completo.segundos)}` : 'Vídeo completo juntado'), f.completo.feito ? `, juntado em ${quando(f.completo.feito)}.` : '.', f.completo.aprovado ? ` Você aprovou em ${quando(f.completo.aprovado)}.` : st === 'antigo' ? ' Uma parte mudou depois disso: junte de novo.' : ' Assista inteiro (o botão abre a pasta) e clique em Aprovado.')
      : el('p', {}, el('b', {}, previsto ? `Duração prevista: uns ${relogio(previsto)}` : 'Duração prevista: ainda sem narrações'), semDur && previsto ? ` até aqui (${qtd(semDur, 'pedaço ainda sem narração', 'pedaços ainda sem narração')})` : '', `. ${prontas} de ${partes.length} ${partes.length === 1 ? 'parte' : 'partes'} com o vídeo pronto.`);
    const botoes = [st === 'juntar' ? botaoDaAcao(ej, 'juntar', valores) : null, st === 'antigo' ? botaoDaAcao(ej, 'deNovo', valores) : null, ...(st === 'aprovar' ? (pedida('juntar', x.id) ? aprovacaoPedida(ej, valores, 'o vídeo completo') : [botaoDaAcao(ej, 'aprovar', valores, 'gerar aprovar-video')]) : []), f.completo && ej.pasta ? botaoPasta(ej.pasta, ej.abrir) : null].filter(Boolean);
    return el('section', { class: `final${cor === 'aprovar' ? ' vez' : ''}` },
      el('div', { class: 'final-topo' }, el('b', {}, `${ej.nome} · ${nomeDoCapitulo(x.id)}`), el('span', { class: `sit sit-${cor}` }, txt)),
      el('p', { class: 'sutil' }, 'O vídeo completo, na ordem em que os pedaços entram:'), el('ol', { class: 'final-ordem' }, ordem), resumo,
      botoes.length ? el('div', { class: 'final-botoes' }, botoes) : null,
      f.completo?.tempos?.length ? el('details', {}, el('summary', {}, 'Tempos para a descrição do YouTube'), el('pre', { class: 'final-tempos' }, f.completo.tempos.join('\n'))) : null); };
  // A tela dos temas (/temas): cada história num bloco, com o tema escolhido e as linhas da nota dele (de que capítulo vem, a
  // forma, o gancho e o fecho), o link do texto completo e o botão de criar ou de trocar. Uma coluna: cabe no celular.
  if (TELA === 'temas') { const et = P.etapas.find(e => e.k === 'tema'); if (!et) return el('p', { class: 'sutil' }, 'Esta série não tem a etapa do tema.');
    const total = c.historias.length, feitos = c.historias.filter(h => h.etapas.tema === 'definido').length;
    const linha = (rot, t) => (t ? [el('dt', {}, rot), el('dd', {}, t)] : []);
    const botao = (qual, rotulo, valores, classe) => { const a = acaoDe(et, qual); return a ? el('button', { class: classe, title: preencher(a.title, valoresDe(valores)), on: { click: executar(et, qual, valores) } }, rotulo) : null; };
    const bloco = h => { const valores = valoresDaHistoria(h), def = h.etapas.tema === 'definido', n = h.nota || {};
      return el('li', { class: `tema-bloco${def ? '' : ' falta'}` },
        el('div', { class: 'tema-topo' }, el('span', { class: 'hist-v' }, h.video), el('b', {}, nome(h)), el('span', { class: `sit sit-${def ? 'pronto' : 'aprovar'}` }, def ? 'definido' : 'para criar')),
        h.tema ? el('p', { class: 'tema-titulo' }, h.tema) : el('p', { class: 'sutil' }, def ? 'O tema desta história não ficou anotado: ela é de antes das notas.' : 'Ainda sem tema: ele sai do texto completo do capítulo.'),
        h.tema && h.nota ? el('dl', { class: 'tema-nota' }, linha('capítulo', n.origem), linha('forma', n.forma), linha('gancho', n.gancho), linha('fecho', n.fecho)) : null,
        el('div', { class: 'tema-pe' }, def ? botao('trocar', 'Trocar o tema', valores, 'leve') : botao('criar', 'Criar o tema', valores, 'gerar'), h.fonte ? el('a', { class: 'hist-fonte', href: h.fonte, target: '_blank', rel: 'noopener', title: 'Abre o texto completo do capítulo, de onde sai o tema' }, 'texto completo ↗') : null)); };
    return el('section', { class: 'temas' },
      el('p', {}, el('b', {}, `${feitos} de ${total} ${total === 1 ? 'história' : 'histórias'} com tema`), total - feitos ? ` · ${total - feitos} para criar` : ''),
      el('p', { class: 'sutil' }, et.oque), textoRecado, el('ol', { class: 'temas-lista' }, c.historias.map(bloco))); }
  // debaixo do capítulo, as partes na ordem do vídeo: a recapitulação (a parte 0) vem primeiro, mesmo com o número de narração maior
  const soltas = c.historias.filter(h => !h.capitulo || !caps.some(x => x.id === h.capitulo));
  const linhas = caps.length ? [...caps.flatMap(x => [linhaDoCapitulo(x), ...c.historias.filter(h => h.capitulo === x.id).sort((p, q) => (q.recap ? 1 : 0) - (p.recap ? 1 : 0)).map(linhaDaHistoria)]), ...soltas.map(linhaDaHistoria)] : c.historias.map(linhaDaHistoria);
  return el('section', { class: 'conteudo' }, el('h3', {}, P.caminho), el('ol', { class: `etapas-c n${P.etapas.length}` }, P.etapas.map((e, i) => etapa(e, i + 1))), pastaRecado, textoRecado,
    det('conteudo', caps.length ? 'capítulo por capítulo' : 'história por história', el('table', { class: `historias${caps.length ? ' com-capitulos' : ''}` }, el('tr', {}, [caps.length ? 'parte' : 'história', ...dasPartes.map(e => e.rotulo)].map(x => el('th', {}, x))), linhas)),
    caps.map(finalizacao));
};
async function atualizarSerie(agora = false) {
  const topo = (n = null) => el('div', { class: 'serie-topo' }, TELA ? el('h2', {}, `${TELAS[TELA].titulo}${n ? ` · ${nomeDaRodada(serieVista, n)}` : ''}`) : n ? tituloDaRodada(n) : el('h2', {}, 'Andamento da série'), serieBotao, serieHora);
  let s; try { s = await api(agora === true ? '/api/serie?agora=1' : '/api/serie'); } catch (err) { serieAssin = ''; serieHora.textContent = ''; $('#serie').replaceChildren(topo(), el('p', { class: 'erro' }, err.message)); return; }
  if (nomeandoRodada) return;
  serieHora.textContent = s.ok ? `${s.fonte === 'copia' && s.geradoEm ? `dados das ${hora(s.geradoEm)} · ` : ''}conferido às ${hora(Date.now())}` : '';
  serieVista = s;
  // o nome da página é o do perfil da série (curtos, verticais; ou longos, horizontais)
  if (s.perfil) { $('#titulo-pagina').textContent = s.perfil.titulo; $('#marca-pagina').textContent = s.perfil.marca; document.title = `${TELA ? `${TELAS[TELA].titulo} · ` : ''}${s.perfil.titulo} ${s.perfil.marca}`; }
  const a = JSON.stringify(s); if (a === serieAssin) return; serieAssin = a;
  // cópia publicada por um motor de antes das rodadas: é a rodada 1, e "completa" sai dos números
  const rd = s.ok ? s.rodada || { numero: 1, pendencias: s.resumo.total > 0 && s.resumo.feitos === s.resumo.total && s.resumo.youtube?.faltam === 0 ? [] : ['?'] } : null;
  const h = topo(rd?.numero);
  if (!s.ok) return $('#serie').replaceChildren(h, el('p', { class: 'sutil' }, `${s.erro}. Mude a pasta em “Pasta da série” nas opções do módulo.`));
  const r = s.resumo, aberto = $('#serie details[open]') ? new Set([...document.querySelectorAll('#serie details[open]')].map(d => d.dataset.k)) : new Set();
  const det = (k, resumo, ...corpo) => { const d = el('details', { open: aberto.has(k) }, el('summary', {}, resumo), ...corpo); d.dataset.k = k; return d; };
  // a tela de uma etapa (/temas): só ela, sem o resto do painel; fora do app que abre abas, com o caminho de volta
  if (TELA) return $('#serie').replaceChildren(...[h, COM_ABAS ? null : el('p', {}, el('a', { href: '/' }, '← Voltar ao painel')),
    s.conteudo?.historias?.length ? etapasDoConteudo(s.conteudo, s.itens, det, s.perfil) : el('p', { class: 'sutil' }, 'Esta rodada ainda não tem histórias.')].filter(Boolean));
  const num = (n, rot, cls) => el('div', { class: `num ${cls}` }, el('b', {}, n), el('span', {}, rot));
  const quadros = itens => el('div', { class: 'grade' }, itens.map(i => el('span', { class: `vid ${i.estado}${i.youtube ? ` yt-${i.youtube.estado}` : ''}`, title: `${i.video} · áudio ${i.audio} ${i.slug} · ${ESTADOS[i.estado]}${i.titulo ? ` · ${i.titulo}` : ''}${i.historia ? ` · ${i.historia}` : ''}${i.youtube ? ` · YouTube: ${i.youtube.estado} ${quando(i.youtube.quando)}${i.youtube.historico?.length ? ` (antes: ${i.youtube.historico.map(h => `${h.estado} ${quando(h.quando)}`).join('; ')})` : ''}` : ''}` }, i.video.slice(1))));
  // em produção (ou na fila) só com o mp3 do texto atual; sem ele, o vídeo aparece como "texto gerado, sem mp3", mesmo que alguém já tenha marcado uma etapa;
  // a história cujo texto ainda nem foi gerado não entra no quadro: sem arquivo na pasta, não há o que mostrar
  const semMp3 = new Set((s.conteudo?.historias || []).filter(h => ['narrar', 'antigo', 'falta'].includes(h.etapas.audio)).map(h => h.video));
  const itens = s.itens.map(i => semMp3.has(i.video) && (i.estado === 'andamento' || i.estado === 'fila') ? { ...i, estado: 'roteiro' } : i)
    .concat((s.conteudo?.historias || []).filter(h => h.slug && SITUACAO.texto[h.etapas.texto] === 'gerado').map(h => ({ video: h.video, audio: Number(h.video.slice(1)), slug: h.slug, estado: 'roteiro' })));
  const quantos = e => itens.filter(i => i.estado === e).length;
  const grade = quadros(itens), vazia = r.total === 0, proxAudio = rd.proximoAudio ?? null;
  const semAntigos = rd.numero > 1 && r.comVideo === 0;   // "feito antes do registro" é coisa da rodada 1: nas seguintes só aparece se houver
  const legenda = (todos = !semAntigos, fechada = false) => el('div', { class: 'legenda sutil' }, Object.entries(ESTADOS).filter(([k]) => (todos || k !== 'com-video') && (k !== 'roteiro' || (s.conteudo && !fechada))).map(([k, v]) => el('span', {}, el('span', { class: `vid ${k}` }, ' '), ` ${v}  `)), el('span', {}, el('span', { class: 'vid yt-publicado' }, ' '), ' publicado no YouTube  '), el('span', {}, el('span', { class: 'vid yt-programado' }, ' '), ' programado no YouTube  '), el('span', {}, el('span', { class: 'vid yt-removido' }, ' '), ' removido (programar de novo)'));
  // as rodadas fechadas: o retrato guardado, com o YouTube de agora (a agenda delas continua saindo)
  const anteriores = (s.anteriores || []).slice().reverse().map(x => det(`rodada-${x.numero}`, `${s.nomes?.[x.numero] || `Rodada ${x.numero}`} · ${x.total} vídeos${x.inicio && x.fim ? ` · de ${dia(x.inicio)} a ${dia(x.fim)}` : ''} · no YouTube: ${x.youtube.publicados} publicados e ${x.youtube.programados} programados${x.youtube.ate ? `, agenda até ${quando(x.youtube.ate)}` : ''}`,
    x.youtube.proximo ? el('p', {}, `O próximo a sair é o ${x.youtube.proximo.video}, em ${quando(x.youtube.proximo.quando)}.`) : null,
    x.youtube.removidos.length ? el('p', { class: 'erro' }, `Removidos do canal, esperando data nova: ${x.youtube.removidos.join(', ')}`) : null,
    quadros(x.itens), legenda(true, true),
    botaoApagar(x.numero)));
  const andam = itens.filter(i => i.estado === 'andamento'), tp = r.tempos;
  // a barra: um SVG com um retângulo por estado (largura por atributo; a cor vem da classe no estilo.css)
  const NS = 'http://www.w3.org/2000/svg', barra = document.createElementNS(NS, 'svg'); let x = 0;
  barra.setAttribute('class', 'barra'); barra.setAttribute('viewBox', '0 0 1000 10'); barra.setAttribute('preserveAspectRatio', 'none'); barra.setAttribute('role', 'img'); barra.setAttribute('aria-label', `${r.feitos} de ${r.total} feitos`);
  for (const [k, n] of [['pronto', r.prontos], ['com-video', r.comVideo], ['andamento', quantos('andamento')]]) { const w = r.total ? (n / r.total) * 1000 : 0, q = document.createElementNS(NS, 'rect'); q.setAttribute('class', `parte ${k}`); q.setAttribute('x', x); q.setAttribute('y', 0); q.setAttribute('width', w); q.setAttribute('height', 10); barra.append(q); x += w; }
  const rt = r.ritmo || {}, prev = rt.diasParaAcabar ? ` · no ritmo de ${String(rt.porDia).replace('.', ',')} por dia (${rt.ultimos7} na última semana), faltam uns ${rt.diasParaAcabar} dias` : '';
  // replaceChildren escreveria "null" na tela: os pedaços que não se aplicam saem antes
  $('#serie').replaceChildren(...[h, s.conteudo?.total || s.conteudo?.capitulos?.length ? etapasDoConteudo(s.conteudo, s.itens, det, s.perfil) : null,
    el('div', { class: 'nums' }, num(r.prontos, 'prontos', 'pronto'), num(quantos('andamento'), 'em produção', 'andamento'), semAntigos ? null : num(r.comVideo, 'feitos antes do registro', 'com-video'), num(quantos('fila'), s.conteudo ? 'mp3 pronto, na fila' : 'na fila', 'fila'), s.conteudo ? num(quantos('roteiro'), 'texto gerado, sem mp3', 'roteiro') : num(r.total, 'áudios', '')),
    el('div', { class: 'progresso' }, el('b', {}, `${String(r.porcento ?? 0).replace('.', ',')}%`), r.total ? ` · ${r.feitos ?? 0} de ${r.total} ${s.perfil.contagem}` : ' · ainda sem narrações'), barra,
    // rodada aberta e ainda sem vídeo em produção: o tempo fica parado no zero e só corre a partir da primeira etapa marcada
    el('p', { class: 'sutil' }, r.inicio ? el('span', { class: 'decorrido' }, '') : rd.numero > 1 ? `0 dias, 00h00min00s · a contagem começa quando o primeiro vídeo entrar em produção${rd.inicio ? ` (rodada aberta em ${dia(rd.inicio)})` : ''}` : null, prev),
    // rodada que acabou de começar: o painel está no zero, e a página diz por onde as narrações entram
    vazia ? el('p', {}, el('b', {}, `A rodada ${rd.numero} ainda não tem narrações.`), proxAudio !== null ? ` Elas entram em entregas/2-audios a partir do número ${String(Math.max(1, proxAudio)).padStart(3, '0')} (vídeo v${String(Math.max(1, proxAudio)).padStart(3, '0')})${rd.numero > 1 ? ': a numeração continua de onde a rodada anterior parou' : ''}.` : '') : null,
    r.youtube && !vazia ? el('p', {}, el('b', {}, `No YouTube: ${r.youtube.total} postados`), ` de ${r.youtube.feitos ?? r.feitos} feitos (${r.youtube.publicados} já publicados, ${r.youtube.programados} programados)`,
      r.youtube.proximo ? ` · o próximo a sair é o ${r.youtube.proximo.video}, em ${quando(r.youtube.proximo.quando)}` : '', r.youtube.ate ? ` · agenda até ${quando(r.youtube.ate)}` : '',
      r.youtube.publicados + r.youtube.programados + r.youtube.removidos.length === 0 ? el('span', { class: 'sutil' }, ' (o chat da agenda ainda não marcou nenhum)') : null) : null,
    // o que falta ir para o YouTube (cópia antiga, sem a conta: não mostra)
    r.youtube && r.youtube.faltam !== undefined && !vazia ? el('div', { class: 'nums' }, num(r.youtube.total, 'postados no YouTube', 'pronto'), num(r.youtube.aProgramar.length, 'prontos para programar', 'andamento'), num(r.youtube.faltam, 'faltam programar ao todo', '')) : null,
    r.youtube && r.youtube.faltam !== undefined && !vazia ? el('p', {}, el('b', {}, r.youtube.faltam === 0 ? 'Não falta programar nenhum vídeo.' : `Faltam programar ${r.youtube.faltam} de ${r.youtube.de ?? r.total}`),
      r.youtube.faltam === 0 ? '' : r.youtube.aProgramar.length ? ` · já prontos, é só programar (${r.youtube.aProgramar.length}): ${r.youtube.aProgramar.join(', ')}` : ' · nenhum pronto esperando',
      r.youtube.faltam > r.youtube.aProgramar.length ? ` · vídeos ainda por fazer: ${r.youtube.faltam - r.youtube.aProgramar.length}` : '') : null,
    r.youtube?.removidos.length ? el('p', { class: 'erro' }, `Removidos do canal, esperando data nova: ${r.youtube.removidos.join(', ')}. Próximos horários livres: ${r.youtube.livres.slice(0, r.youtube.removidos.length).map(quando).join(' · ')}`) : null,
    vazia ? null : el('p', {}, el('b', {}, `Último pronto: ${r.ultimoPronto || '—'}`), r.buracos.length ? ` · ainda faltam abaixo dele: ${r.buracos.join(', ')}` : ' · sem buracos abaixo dele'),
    vazia ? null : grade,
    vazia ? null : legenda(),
    andam.length ? el('div', {}, el('h3', {}, `Em produção agora (${andam.length})`), andam.sort((a, b) => (b.producao?.porcento ?? 0) - (a.producao?.porcento ?? 0)).map(i => {
      const p = i.producao || { etapa: 'construindo', porcento: 25, nota: '', em: null, marcada: false };
      return el('div', { class: 'prod' },
        el('div', { class: 'prod-linha' }, el('b', {}, i.video), ` ${i.slug.replace(/-/g, ' ')}`, el('span', { class: 'etapa' }, `${ETAPAS_P[p.etapa] || p.etapa} · ${p.porcento}%`)),
        el('progress', { max: 100, value: p.porcento }),
        el('div', { class: 'sutil' }, [p.nota, p.em ? `${p.marcada ? 'marcada' : 'vista nos arquivos'} ${haQuanto(p.em)}` : ''].filter(Boolean).join(' · ')),
        // o tempo de cada etapa até aqui (cópia antiga, ou vídeo sem etapa marcada: não mostra)
        p.tempos?.trechos?.length ? (c => el('div', { class: 'sutil caminho' }, el('b', {}, `${durTxt(c.total)} em produção`), ` · ${c.etapas.map(([e, ms]) => `${ETAPAS_P[e] || e} ${durTxt(ms)}`).join(' · ')}${p.tempos.revisoes > 1 ? ` · ${p.tempos.revisoes} idas à revisão` : ''}`))(caminhoDe(p.tempos)) : null,
        i.handoff ? det(i.video, 'a passagem (o que falta)', el('pre', { class: 'log' }, i.handoff)) : null);
    })) : null,
    // o tempo por etapa dos vídeos que fecharam nesta rodada (cópia antiga, sem a medida: não mostra)
    tp?.videos ? el('div', { class: 'tempos' }, el('h3', {}, `Tempo por etapa (${tp.videos} ${tp.videos === 1 ? 'vídeo fechado' : 'vídeos fechados'} nesta rodada)`),
      el('p', {}, el('b', {}, `${durTxt(tp.ms.mediana)} por vídeo`), tp.videos > 1 ? ' (mediana)' : '', tp.porMinuto !== null && tp.porMinuto !== undefined ? ` · ${Math.round(tp.porMinuto)} min de produção por minuto de vídeo` : '', ` · idas à revisão por vídeo: ${virgula(tp.revisoes)}${tp.videos > 1 ? ' em média' : ''}`),
      // três colunas, para caber no celular: a etapa por onde nem todo vídeo passou (a correção) diz em quantos
      el('table', {}, el('tr', {}, el('th', {}, 'etapa'), el('th', {}, tp.videos > 1 ? 'mediana' : 'tempo'), el('th', {}, 'parte do tempo')),
        Object.entries(tp.etapas).map(([e, x]) => el('tr', {}, el('td', {}, ETAPAS_P[e] || e, x.videos < tp.videos ? el('span', { class: 'sutil' }, ` · em ${x.videos} de ${tp.videos}`) : null), el('td', {}, durTxt(x.mediana)), el('td', { class: 'parte' }, el('progress', { max: 100, value: x.parte }), ` ${virgula(x.parte)}%`)))),
      det('tempos', 'cada vídeo', el('ul', {}, tp.lista.slice().reverse().map(x => el('li', {}, el('b', {}, x.v), ` ${durTxt(x.ms)} · ${Object.entries(x.etapas).map(([e, ms]) => `${ETAPAS_P[e] || e} ${durTxt(ms)}`).join(' · ')}${x.revisoes > 1 ? ` · ${x.revisoes} idas à revisão` : ''}`))))) : null,
    s.fila ? det('fila', 'ESTADO-FILA.md (a passagem de quem continua)', el('pre', { class: 'log' }, s.fila)) : null,
    // a rodada completa (tudo feito e com data no YouTube) pode dar lugar à próxima
    rd.pendencias.length === 0 ? el('div', { class: 'rodada-nova' }, el('p', {}, el('b', {}, `A rodada ${rd.numero} está completa.`), ` ${preencher(s.perfil.completa, { n: r.total })} Para as próximas histórias, comece uma rodada nova: esta fica guardada e o painel volta ao zero.`), rodadaBotao, rodadaRecado) : null,
    anteriores.length ? el('div', { class: 'rodadas' }, el('h3', {}, 'Rodadas anteriores'), anteriores) : null,
    apagarRecado,
    el('p', { class: 'sutil' }, s.fonte === 'copia' ? `cópia publicada no repositório às ${new Date(s.geradoEm).toLocaleString('pt-BR')} (esta máquina não tem a pasta da série) · pronto = commit “vN:” no motor · atualiza a cada 30 s` : `lido de ${s.dir} · pronto = commit “vN:” no motor · atualiza a cada 30 s`)].filter(x => x !== null && x !== undefined && x !== false));
  serieInicio = r.inicio || null; decorrido();
}
atualizar(); setInterval(atualizar, 3000);
// o tempo desde o início, a cada segundo (sem depender da cópia)
function decorrido() {
  const e = document.querySelector('#serie .decorrido'); if (!e || !serieInicio) return;
  let s = Math.max(0, Math.floor((Date.now() - Date.parse(serieInicio)) / 1000)); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600; const m = Math.floor(s / 60); s %= 60;
  e.textContent = `${d} ${d === 1 ? 'dia' : 'dias'}, ${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}min${String(s).padStart(2, '0')}s desde o início (${new Date(serieInicio).toLocaleDateString('pt-BR')})`;
}
let serieInicio = null;
atualizarSerie(); setInterval(atualizarSerie, 30000); setInterval(decorrido, 1000);
setInterval(() => { if (haPedidas()) atualizarSerie(true); }, 5000);   // com aprovação pedida, a cópia é conferida mais vezes
