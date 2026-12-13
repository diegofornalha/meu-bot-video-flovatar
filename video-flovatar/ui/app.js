// A página do Estúdio: um cartão por vídeo, com o que a pessoa decide em cada etapa (planos, folha de teste) e o andamento.
// Só DOM e textContent (nada vindo do servidor vira HTML). Atualiza a cada 3 s sem apagar o que a pessoa está digitando.
const $ = s => document.querySelector(s);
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
  const f = e.ferramentas; $('#ferramentas').textContent = `ffmpeg ${f.ffmpeg ? '✓' : '✗'} · Claude Code ${f.claude ? '✓' : '✗'} · lemo-opuscar ${f.lemo ? '✓' : '✗ (preparando ou faltando)'} · catálogo do Flovatar ${f.catalogo ? '✓' : `✗ (falta ${e.catalogo})`} · reconhecimento de fala ${f.voz ? '✓' : '✗ (envie o JSON de tempos)'} · revisões ${e.opcoes.REVISOES_MAX} · v${e.versao} · entregas em ${e.entregas}`;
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
atualizar(); setInterval(atualizar, 3000);
