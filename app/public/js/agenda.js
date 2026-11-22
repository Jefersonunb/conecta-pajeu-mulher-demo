'use strict';
/* Conecta Pajeú Mulher — agenda da unidade (lado do serviço) e bloqueio por prazo vencido.
   Só o serviço agenda. A cidadã pede um horário publicado aqui; a unidade confirma, indefere ou reagenda,
   e responde aos pedidos de cancelamento e remarcação. Tudo em até 48 horas. */
async function carregarAgenda(un) {
  const alvo = un || UI.ubs;
  if (!alvo) return;
  try { S.agenda = await api('GET', 'agenda?un=' + encodeURIComponent(alvo)); } catch (e) { S.agenda = { erro: msgErro(e), un: alvo }; }
  scheduleRender();
}
async function carregarPendencias() {
  if (!S.eu || S.eu.perfil === 'cidada') return;
  try { S.pend = await api('GET', 'pendencias'); } catch (e) { /* mantém o estado anterior */ }
  scheduleRender();
}
setInterval(() => { if (S.eu && S.eu.perfil !== 'cidada' && S.online) carregarPendencias(); }, 60000);
const ST_AG = { solicitado: ['t-alta', 'Aguardando resposta'], confirmado: ['t-pec', 'Confirmado'], indeferido: ['t-baixa', 'Indeferido'], cancelado: ['t-baixa', 'Cancelado'], realizado: ['t-agendado', 'Realizado'], faltou: ['t-media', 'Não compareceu'] };
const fmtDiaLongo = ms => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'America/Recife' }).format(ms);
const diaChave = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(ms);

function prazoAg(a) {
  if (!a.prazo) return '';
  const falta = a.prazo - now();
  return '<div class="banner ' + (falta < 0 ? 'urg' : falta < 12 * H ? 'warn' : 'info') + ' small" role="status"><span>' + (falta < 0 ? '<b>Prazo de resposta vencido.</b> Responda para liberar a ferramenta.' : 'Responda até <b>' + fmtDH(a.prazo) + '</b>.') + '</span></div>';
}
function seletorHorario(a, chave) {
  UI.draft.agd = UI.draft.agd || {};
  const livres = ((S.agenda && S.agenda.un === a.un && S.agenda.vagas) || []).filter(v => v.status === 'livre' && v.inicio > now()).slice(0, 80);
  const d = UI.draft.agd[chave] || (UI.draft.agd[chave] = { vaga: '', quando: '', motivo: '' });
  return '<div class="grid g2" style="gap:8px"><label class="f">Horário livre da agenda<select class="in" data-bind="agd.' + chave + '.vaga"><option value="">Escolha…</option>' + livres.map(v => '<option value="' + v.id + '"' + (d.vaga === v.id ? ' selected' : '') + '>' + esc(fmtDH(v.inicio) + ' · ' + v.tipoNome + (v.modalidade === 'teleconsulta' ? ' · vídeo' : '') + (v.profNome ? ' · ' + v.profNome : '')) + '</option>').join('') + '</select></label>'
    + '<label class="f">Ou outra data e hora<input class="in" type="datetime-local" data-bind="agd.' + chave + '.quando" value="' + esc(d.quando) + '"></label></div>';
}
function cartaoPedidoAg(a) {
  UI.draft.agd = UI.draft.agd || {};
  const st = ST_AG[a.status] || ['t-baixa', a.status];
  const chave = a.id, d = UI.draft.agd[chave] || (UI.draft.agd[chave] = { vaga: '', quando: '', motivo: '', abrir: '' });
  const pode = S.agenda ? S.agenda.podeResponder !== false : podeAgendaF();
  const ped = a.pedido;
  let acoes = '';
  if (pode && ped) {
    const novo = ped.vagaNova && S.agenda && (S.agenda.vagas || []).find(v => v.id === ped.vagaNova);
    acoes = '<div class="banner warn small"><b>A cidadã pediu ' + (ped.tipo === 'cancelamento' ? 'cancelamento' : 'remarcação') + '</b>' + (ped.motivo ? ': “' + esc(ped.motivo) + '”' : '') + (novo ? ' · novo horário escolhido: <b>' + esc(fmtDH(novo.inicio)) + '</b>' : '') + '</div>'
      + (ped.tipo === 'remarcacao' && !ped.vagaNova ? seletorHorario(a, chave) : '')
      + '<label class="f">Motivo, se for recusar<input class="in" data-bind="agd.' + chave + '.motivo" value="' + esc(d.motivo) + '"></label>'
      + '<div class="row" style="gap:6px"><button class="btn primary sm" data-act="agd-pedido-sim" data-id="' + a.id + '">' + (ped.tipo === 'cancelamento' ? 'Cancelar o atendimento' : 'Remarcar') + '</button><button class="btn outline sm" data-act="agd-pedido-nao" data-id="' + a.id + '">Recusar o pedido</button></div>';
  } else if (pode && a.status === 'solicitado') {
    acoes = '<div class="row" style="gap:6px"><button class="btn primary sm" data-act="agd-confirmar" data-id="' + a.id + '">Confirmar</button><button class="btn outline sm" data-act="agd-abrir" data-v="reagendar" data-id="' + a.id + '">Reagendar</button><button class="btn outline sm" data-act="agd-abrir" data-v="indeferir" data-id="' + a.id + '">Indeferir</button></div>'
      + (d.abrir === 'reagendar' ? seletorHorario(a, chave) + '<label class="f">Motivo (a cidadã recebe)<input class="in" data-bind="agd.' + chave + '.motivo" value="' + esc(d.motivo) + '" placeholder="Ex.: a médica estará em visita domiciliar"></label><div><button class="btn primary sm" data-act="agd-reagendar" data-id="' + a.id + '">Reagendar e avisar</button></div>' : '')
      + (d.abrir === 'indeferir' ? '<label class="f">Motivo do indeferimento (a cidadã recebe)<input class="in" data-bind="agd.' + chave + '.motivo" value="' + esc(d.motivo) + '"></label><div><button class="btn primary sm" data-act="agd-indeferir" data-id="' + a.id + '">Indeferir e avisar</button></div>' : '');
  }
  return '<article class="card" style="gap:8px"><div class="row between" style="align-items:flex-start"><div style="min-width:0"><span class="eyebrow">' + esc(a.tipoNome) + (a.modalidade === 'teleconsulta' ? ' · por vídeo' : '') + '</span><h2 style="margin:2px 0">' + esc(a.pacNome || '') + '</h2><div class="small muted">' + esc(fmtDH(a.inicio)) + ' · ' + a.duracao + ' min' + (a.profNome ? ' · ' + esc(a.profNome) : '') + ' · ' + (a.origem === 'portal' ? 'pedido pelo Portal' : 'agendado pelo serviço') + '</div></div><span class="tag ' + st[0] + '">' + st[1] + '</span></div>'
    + prazoAg(a) + acoes + '</article>';
}

function viewAgenda() {
  UI.draft.agd = UI.draft.agd || {};
  if (!UI.ubs) return vazio('Sem unidade', 'Escolha uma unidade de saúde.');
  if (!S.agenda || S.agenda.un !== UI.ubs) { carregarAgenda(); return '<div class="loading" role="status">Carregando a agenda…</div>'; }
  if (S.agenda.erro) return '<div class="banner warn">' + esc(S.agenda.erro) + '</div>';
  const A = S.agenda, aba = UI.agAba || 'pedidos';
  const pedidos = A.agendamentos.filter(a => a.status === 'solicitado' || a.pedido).sort((a, b) => (a.prazo || a.inicio) - (b.prazo || b.inicio));
  const futuros = A.agendamentos.filter(a => a.status === 'confirmado' && !a.pedido && a.inicio + a.duracao * MIN > now()).sort((a, b) => a.inicio - b.inicio);
  const semDesfecho = A.agendamentos.filter(a => a.status === 'confirmado' && a.inicio + a.duracao * MIN <= now()).sort((a, b) => b.inicio - a.inicio);
  const livres = A.vagas.filter(v => v.inicio > now());
  const tabs = [['pedidos', 'Pedidos (' + pedidos.length + ')'], ['proximos', 'Agendados'], ['horarios', 'Horários publicados'], ['agendar', 'Agendar para uma pessoa']].filter(t => A.podeResponder || ['pedidos', 'proximos'].includes(t[0]));
  let h = '<p class="small muted" style="margin:0">Só a unidade agenda. As cidadãs pedem um dos horários publicados aqui, e cada pedido precisa de resposta em até 48 horas; depois disso, a ferramenta fica bloqueada para quem responde pela agenda até dar seguimento.' + (A.podeResponder ? '' : ' Seu perfil acompanha a agenda.') + '</p>'
    + '<div class="tabs" role="group" aria-label="Agenda">' + tabs.map(([k, l]) => '<button data-act="agd-aba" data-v="' + k + '" aria-pressed="' + (aba === k) + '">' + l + '</button>').join('') + '</div>';
  if (aba === 'pedidos') h += pedidos.length ? '<div class="grid g2">' + pedidos.map(cartaoPedidoAg).join('') + '</div>' : vazio('Nenhum pedido aguardando', 'Quando uma cidadã pedir um horário, cancelamento ou remarcação pelo Portal, o pedido aparece aqui.');
  else if (aba === 'proximos') {
    const porDia = {}; for (const a of futuros) (porDia[diaChave(a.inicio)] = porDia[diaChave(a.inicio)] || []).push(a);
    h += semDesfecho.length && A.podeResponder ? '<section class="card"><h2>Registrar o que aconteceu</h2><div class="list">' + semDesfecho.slice(0, 20).map(a => '<div class="item"><div class="grow"><div class="t">' + esc(a.pacNome) + '</div><div class="small muted">' + esc(fmtDH(a.inicio) + ' · ' + a.tipoNome) + '</div></div><button class="btn outline sm" data-act="agd-desfecho" data-v="realizado" data-id="' + a.id + '">Realizado</button><button class="btn ghost sm" data-act="agd-desfecho" data-v="faltou" data-id="' + a.id + '">Faltou</button></div>').join('') + '</div></section>' : '';
    h += Object.keys(porDia).length ? Object.entries(porDia).map(([, l]) => '<section class="card"><h2 style="text-transform:capitalize">' + esc(fmtDiaLongo(l[0].inicio)) + '</h2><div class="list">' + l.map(a => { const d = UI.draft.agd['c' + a.id] || {}; return '<div class="item" style="flex-wrap:wrap"><div class="when"><b class="num">' + fmtH(a.inicio) + '</b><span>' + a.duracao + ' min</span></div><div class="grow" style="min-width:180px"><div class="t">' + esc(a.pacNome) + '</div><div class="small muted">' + esc(a.tipoNome + (a.modalidade === 'teleconsulta' ? ' · vídeo' : '') + (a.profNome ? ' · ' + a.profNome : '')) + '</div></div>' + (a.sala ? '<a class="btn outline sm" href="sala.html#' + esc(a.sala) + '" target="_blank" rel="noopener">' + ico('video', 16) + ' Sala</a>' : '') + (A.podeResponder ? '<button class="btn ghost sm" data-act="agd-abrir" data-v="c" data-id="' + a.id + '">Reagendar ou cancelar</button>' : '') + (d.abrir ? '<div style="flex-basis:100%" class="stack">' + seletorHorario(a, 'c' + a.id) + '<label class="f">Motivo (a cidadã recebe)<input class="in" data-bind="agd.c' + a.id + '.motivo" value="' + esc(d.motivo || '') + '"></label><div class="row" style="gap:6px"><button class="btn primary sm" data-act="agd-reagendar" data-v="c" data-id="' + a.id + '">Reagendar e avisar</button><button class="btn outline sm" data-act="agd-cancelar" data-id="' + a.id + '">Cancelar e avisar</button></div></div>' : '') + '</div>'; }).join('') + '</div></section>').join('') : vazio('Nenhum atendimento agendado', 'Os atendimentos confirmados aparecem aqui, por dia.');
  } else if (aba === 'horarios') {
    const d = UI.draft.agdNova || (UI.draft.agdNova = { tipo: 'enfermagem', modalidade: 'presencial', prof: '', data: dataInput(now() + 864e5), inicio: '08:00', fim: '11:00', duracao: 30, dias: 1 });
    const profs = Object.entries(PROF).filter(([, p]) => p.unidade === UI.ubs && AGENDA.includes(p.perfil));
    const opt = (o, sel) => Object.entries(o).map(([k, l]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
    h += '<section class="card"><h2>Publicar horários</h2><form id="agd-form-vagas" class="stack"><div class="grid g2" style="gap:10px">'
      + '<label class="f">Tipo de atendimento<select class="in" data-bind="agdNova.tipo">' + opt(A.tipos, d.tipo) + '</select></label>'
      + '<label class="f">Modalidade<select class="in" data-bind="agdNova.modalidade">' + opt(A.modalidades, d.modalidade) + '</select></label>'
      + '<label class="f">Profissional<select class="in" data-bind="agdNova.prof"><option value="">Equipe da unidade</option>' + profs.map(([id, p]) => '<option value="' + id + '"' + (id === d.prof ? ' selected' : '') + '>' + esc(p.nome) + '</option>').join('') + '</select></label>'
      + '<label class="f">Primeiro dia<input class="in" type="date" data-bind="agdNova.data" value="' + esc(d.data) + '"></label>'
      + '<label class="f">Das<input class="in" type="time" data-bind="agdNova.inicio" value="' + esc(d.inicio) + '"></label>'
      + '<label class="f">Até<input class="in" type="time" data-bind="agdNova.fim" value="' + esc(d.fim) + '"></label>'
      + '<label class="f">Duração de cada atendimento (min)<input class="in" type="number" min="5" max="240" data-bind="agdNova.duracao" value="' + esc(d.duracao) + '"></label>'
      + '<label class="f">Repetir em quantos dias úteis<input class="in" type="number" min="1" max="30" data-bind="agdNova.dias" value="' + esc(d.dias) + '"></label></div>'
      + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div><button class="btn primary sm" type="submit">Publicar horários</button></div></form></section>';
    const porDia = {}; for (const v of livres) (porDia[diaChave(v.inicio)] = porDia[diaChave(v.inicio)] || []).push(v);
    h += Object.keys(porDia).length ? Object.values(porDia).slice(0, 14).map(l => '<section class="card"><h2 style="text-transform:capitalize">' + esc(fmtDiaLongo(l[0].inicio)) + '</h2><div class="row" style="gap:6px">' + l.map(v => '<span class="tag ' + (v.status === 'livre' ? 't-baixa' : 't-agendado') + '" title="' + esc(v.tipoNome + (v.profNome ? ' · ' + v.profNome : '')) + '">' + fmtH(v.inicio) + ' ' + esc(v.tipoNome.split(' ')[0]) + (v.modalidade === 'teleconsulta' ? ' · vídeo' : '') + (v.status === 'livre' ? ' <button class="linkbtn" style="margin-left:4px" data-act="agd-vaga-excluir" data-id="' + v.id + '" aria-label="Excluir horário">×</button>' : ' · ocupado') + '</span>').join('') + '</div></section>').join('') : vazio('Nenhum horário publicado', 'Publique horários para que as cidadãs possam pedir atendimento pelo Portal.');
  } else if (aba === 'agendar') {
    const d = UI.draft.agdDir || (UI.draft.agdDir = { pac: '', vaga: '', quando: '', tipo: 'enfermagem', modalidade: 'presencial', duracao: 30 });
    const pacs = all('pacientes').filter(p => p.un === UI.ubs).sort((a, b) => a.nome.localeCompare(b.nome));
    h += '<section class="card"><h2>Agendar para uma pessoa</h2><form id="agd-form-direto" class="stack"><label class="f">Pessoa<select class="in" data-bind="agdDir.pac"><option value="">Escolha…</option>' + pacs.map(p => '<option value="' + p.id + '"' + (p.id === d.pac ? ' selected' : '') + '>' + esc(p.nome) + '</option>').join('') + '</select></label>'
      + '<div class="grid g2" style="gap:10px"><label class="f">Horário publicado<select class="in" data-bind="agdDir.vaga"><option value="">Escolha…</option>' + livres.filter(v => v.status === 'livre').slice(0, 120).map(v => '<option value="' + v.id + '"' + (d.vaga === v.id ? ' selected' : '') + '>' + esc(fmtDH(v.inicio) + ' · ' + v.tipoNome + (v.modalidade === 'teleconsulta' ? ' · vídeo' : '')) + '</option>').join('') + '</select></label>'
      + '<label class="f">Ou outra data e hora<input class="in" type="datetime-local" data-bind="agdDir.quando" value="' + esc(d.quando) + '"></label>'
      + '<label class="f">Tipo (se for outra data)<select class="in" data-bind="agdDir.tipo">' + Object.entries(A.tipos).map(([k, l]) => '<option value="' + k + '"' + (k === d.tipo ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>'
      + '<label class="f">Modalidade<select class="in" data-bind="agdDir.modalidade">' + Object.entries(A.modalidades).map(([k, l]) => '<option value="' + k + '"' + (k === d.modalidade ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label></div>'
      + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div><button class="btn primary sm" type="submit">Agendar e avisar a pessoa</button></div><p class="small muted" style="margin:0">A pessoa recebe o aviso no Portal e, se autorizou, por WhatsApp ou SMS.</p></form></section>';
  }
  return h;
}

/* ---------------- Bloqueio por prazo vencido ---------------- */
function viewBloqueio() {
  const P = S.pend || {};
  const venc = (P.itens || []).filter(x => (P.vencidas || []).includes(x.id));
  const uns = [...new Set(venc.filter(x => x.tipo !== 'solicitacao').map(x => x.un))];
  if (uns.length && (!S.agenda || S.agenda.un !== uns[0])) carregarAgenda(uns[0]);
  let h = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow" style="color:var(--urg-fg)">Prazo de resposta vencido</span><h1>Responda aos pedidos para continuar</h1><p>Há pedido de cidadã sem resposta há mais de ' + (P.prazoHoras || 48) + ' horas. Enquanto você não der seguimento, as outras telas ficam bloqueadas. Cada resposta é enviada à cidadã no Portal e por mensagem.</p></div><div><button class="btn ghost sm" data-act="agd-reverificar">Verificar de novo</button></div></div>';
  if (!venc.length) return h + '<div class="loading" role="status">Carregando os pedidos…</div>';
  h += '<div class="grid g2">' + venc.map(x => {
    if (x.tipo === 'solicitacao') { const sol = S.data.solicitacoes[x.id]; return sol ? cartaoSolicitacao(x.id, sol) : '<article class="card"><h2>Pedido direto</h2><p class="small">' + esc(x.resumo.nome) + '</p></article>'; }
    const a = (S.agenda && S.agenda.agendamentos || []).find(y => y.id === x.id) || x.resumo;
    return cartaoPedidoAg(a);
  }).join('') + '</div>';
  return h;
}

/* ---------------- Ações ---------------- */
async function agdAcao(acao, id, corpo) {
  try { await api('POST', 'agenda/agendamentos/' + id + '/' + acao, corpo || {}); delete UI.draft.agd[id]; delete UI.draft.agd['c' + id]; toast({ confirmar: 'Confirmado. A cidadã foi avisada.', indeferir: 'Indeferido. A cidadã recebeu o motivo.', reagendar: 'Reagendado. A cidadã foi avisada.', cancelar: 'Cancelado. A cidadã foi avisada.', pedido: 'Pedido respondido. A cidadã foi avisada.', desfecho: 'Registrado.' }[acao]); }
  catch (e) { toast(msgErro(e)); }
  await Promise.all([carregarAgenda(S.agenda && S.agenda.un), carregarPendencias()]);
}
function horarioDoRascunho(chave) {
  const d = UI.draft.agd[chave] || {};
  if (d.vaga) return { vaga: d.vaga };
  if (d.quando) return { inicio: new Date(d.quando).getTime() };
  return null;
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act^="agd-"]'); if (!t) return;
  const act = t.dataset.act, id = t.dataset.id, v = t.dataset.v;
  UI.draft.agd = UI.draft.agd || {};
  if (act === 'agd-aba') { UI.agAba = v; saveUI(); render(); }
  else if (act === 'agd-reverificar') { await carregarPendencias(); if (S.pend && !S.pend.bloqueado) toast('Tudo em dia. A ferramenta foi liberada.'); }
  else if (act === 'agd-abrir') { const k = v === 'c' ? 'c' + id : id; const d = UI.draft.agd[k] || (UI.draft.agd[k] = { vaga: '', quando: '', motivo: '' }); d.abrir = d.abrir === v ? '' : v; render(); }
  else if (act === 'agd-confirmar') await agdAcao('confirmar', id);
  else if (act === 'agd-indeferir') { const m = ((UI.draft.agd[id] || {}).motivo || '').trim(); if (m.length < 5) return toast('Escreva o motivo para a cidadã.'); await agdAcao('indeferir', id, { motivo: m }); }
  else if (act === 'agd-reagendar') { const k = v === 'c' ? 'c' + id : id; const hr = horarioDoRascunho(k); if (!hr) return toast('Escolha um horário livre ou uma data e hora.'); await agdAcao('reagendar', id, Object.assign(hr, { motivo: (UI.draft.agd[k] || {}).motivo || '' })); }
  else if (act === 'agd-cancelar') { const m = ((UI.draft.agd['c' + id] || {}).motivo || '').trim(); if (m.length < 5) return toast('Escreva o motivo do cancelamento para a cidadã.'); await agdAcao('cancelar', id, { motivo: m }); }
  else if (act === 'agd-pedido-sim') { const hr = horarioDoRascunho(id); await agdAcao('pedido', id, Object.assign({ aceitar: true }, hr || {})); }
  else if (act === 'agd-pedido-nao') { const m = ((UI.draft.agd[id] || {}).motivo || '').trim(); if (m.length < 5) return toast('Escreva o motivo da recusa para a cidadã.'); await agdAcao('pedido', id, { aceitar: false, motivo: m }); }
  else if (act === 'agd-desfecho') await agdAcao('desfecho', id, { status: v });
  else if (act === 'agd-vaga-excluir') { try { await api('DELETE', 'agenda/vagas/' + id); toast('Horário excluído.'); } catch (er) { toast(msgErro(er)); } carregarAgenda(); }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'agd-form-vagas') {
    e.preventDefault(); e.stopImmediatePropagation();
    const d = UI.draft.agdNova; d.erro = '';
    try { const r = await api('POST', 'agenda/vagas', { un: UI.ubs, tipo: d.tipo, modalidade: d.modalidade, prof: d.prof || null, data: d.data, inicio: d.inicio, fim: d.fim, duracao: Number(d.duracao), dias: Number(d.dias) }); toast(r.criadas ? r.criadas + ' horário(s) publicados.' : 'Nenhum horário novo (já existiam ou já passaram).'); }
    catch (er) { d.erro = msgErro(er); }
    carregarAgenda(); render();
  } else if (f.id === 'agd-form-direto') {
    e.preventDefault(); e.stopImmediatePropagation();
    const d = UI.draft.agdDir; d.erro = '';
    if (!d.pac) { d.erro = 'Escolha a pessoa.'; return render(); }
    const corpo = d.vaga ? { pac: d.pac, vaga: d.vaga } : d.quando ? { pac: d.pac, inicio: new Date(d.quando).getTime(), tipo: d.tipo, modalidade: d.modalidade, duracao: Number(d.duracao) || 30 } : null;
    if (!corpo) { d.erro = 'Escolha um horário publicado ou uma data e hora.'; return render(); }
    try { await api('POST', 'agenda/agendamentos', corpo); UI.draft.agdDir = null; toast('Agendado. A pessoa foi avisada.'); UI.agAba = 'proximos'; }
    catch (er) { d.erro = msgErro(er); }
    carregarAgenda(); render();
  }
}, true);
