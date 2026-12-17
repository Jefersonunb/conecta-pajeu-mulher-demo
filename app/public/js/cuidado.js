/* Acompanhamento da gestação, do puerpério e da prevenção (C3/C7), lista do dia do ACS, programa Colo de Mãe,
   notificação de violência, telas do Portal (cartão da gestante, dúvidas, meus dados) e configurações da gestão
   (cuidado, LGPD, segurança, RNDS, gov.br, feriados). Usa as regras de js/regras-cuidado.js (RC). */

const DIA_MS = 864e5;
const isoHoje = () => dataInput(now());
const cuidadosDe = pid => all('cuidados').filter(c => c.pac === pid).sort((a, b) => b.data.localeCompare(a.data) || (b.criadoEm || 0) - (a.criadoEm || 0));
const medidasDe = pid => all('medidas').filter(m => m.pac === pid);
const examesDe = pid => all('exames').filter(e => e.pac === pid);
const nomeTipo = t => (RC.TIPOS_CUIDADO[t] || {}).nome || t;
const FASE_NOME = { gestacao: 'Gestação', puerperio: 'Puerpério', encerrada: 'Encerrada' };

/* Tipos que cada perfil registra (o servidor confere de novo) */
function tiposPermitidos() {
  const pf = S.eu.perfil, todos = Object.keys(RC.TIPOS_CUIDADO);
  if (ehCoord()) return todos;
  if (pf === 'acs') return ['visita_acs'];
  if (pf === 'dentista' || pf === 'saudebucal') return ['odonto'];
  if (pf === 'tecenf') return todos.filter(t => /^(vacina_|teste_)/.test(t));
  if (pf === 'medico' || pf === 'enfermeira') return todos.filter(t => t !== 'odonto' && t !== 'visita_acs');
  return [];
}
const novoCuidado = (pac, tipo) => ({ id: null, pac, tipo: tipo || tiposPermitidos()[0], data: isoHoje(), obs: '', valor: { pa: '', peso: '', altura: '', motivo: 'gestante', resultado: 'realizada', escore: '', item10: '0', metodo: 'pilula', espMotivo: 'mama', etapa: 'encaminhado', agendadoPara: '', realizadoEm: '', diagnosticoEm: '', local: '', resultado: '' }, erro: '' });
// v1.18: abre um registro existente para atualizar (usado no encaminhamento à especializada, que muda de etapa)
const editarCuidado = c => { const d = novoCuidado(c.pac, c.tipo); const v = c.valor || {}; d.id = c.id; d.data = c.data; d.obs = c.obs || ''; if (c.tipo === 'encaminhamento_esp') Object.assign(d.valor, { espMotivo: v.motivo, etapa: v.etapa, agendadoPara: v.agendadoPara || '', realizadoEm: v.realizadoEm || '', diagnosticoEm: v.diagnosticoEm || '', local: v.local || '', resultado: v.resultado || '' }); return d; };

/* ---------- Ficha da mulher: acompanhamento ---------- */
function blocoAcompanhamento(p) {
  const agora = now(), cds = cuidadosDe(p.id), g = RC.gestacao(p, agora);
  const av3 = RC.avaliarC3(p, cds, medidasDe(p.id), agora), av7 = RC.avaliarC7(p, examesDe(p.id), cds, agora);
  const pode = tiposPermitidos().length > 0 && !integrado(); // modo integrado: registro só no PEC e no e-SUS Território
  const d = UI.draft.cd && UI.draft.cd.pac === p.id ? UI.draft.cd : null;
  let h = '<section class="card"><div class="row between"><h2>Acompanhamento</h2><div class="row" style="gap:6px">'
    + (pode && !d ? '<button class="btn outline sm" data-act="cd-novo" data-id="' + p.id + '">Registrar atendimento</button>' : '')
    + (pode && g && g.fase !== 'encerrada' && !g.desfecho && (ehClinicoF() || ehCoord()) && !UI.draft.desfG ? '<button class="btn ghost sm" data-act="desf-g" data-id="' + p.id + '">Registrar parto ou desfecho</button>' : '') + '</div></div>';
  if (integrado()) h += '<p class="small muted" style="margin:0">Consultas, vacinas, testes, visitas do ACS e o parto são registrados no PEC (e-SUS APS) e no e-SUS Território: só esses registros contam para o C3 e o C7. Aqui aparecem os dados lidos do PEC.</p>';
  if (g) {
    const prox = av3 && av3.proximaConsulta;
    h += '<div class="row" style="gap:6px"><span class="chip l-pn">' + FASE_NOME[g.fase] + (g.fase === 'gestacao' ? ': ' + g.semanas + ' semanas e ' + g.dias + ' dia' + (g.dias === 1 ? '' : 's') + ' · DPP ' + fmtD(g.dpp) : g.fase === 'puerperio' ? ': ' + g.diasPuerperio + 'º dia após o ' + (g.desfecho ? (RC.DESFECHOS_GESTACAO[g.desfecho.tipo] || 'desfecho').toLowerCase() : 'parto provável') : '') + '</span>'
      + (prox ? '<span class="chip ' + (prox < agora ? 't-alta' : 'l-gin') + '">Próxima consulta recomendada: ' + (prox < agora ? 'atrasada desde ' : '') + fmtD(prox) + '</span>' : '')
      + (g.desfecho ? '<span class="chip l-gin">' + esc(RC.DESFECHOS_GESTACAO[g.desfecho.tipo] || '') + ' em ' + dataBR(g.desfecho.data) + (g.desfecho.local ? ' · ' + esc(g.desfecho.local) : '') + '</span>' : '') + '</div>';
    if (!g.desfecho && g.fase !== 'gestacao') h += '<div class="banner warn small">A gestação passou de 42 semanas sem desfecho registrado. Registre o parto ou o desfecho para o acompanhamento do puerpério.</div>';
  }
  if (UI.draft.desfG && UI.draft.desfG.pac === p.id) {
    const f = UI.draft.desfG;
    h += '<form id="formdesfg" class="stack" style="border:1px solid var(--line);border-radius:12px;padding:12px"><div class="grid g2" style="gap:10px">'
      + '<label class="f">Desfecho<select class="in" data-bind="desfG.tipo">' + Object.entries(RC.DESFECHOS_GESTACAO).map(([k, l]) => '<option value="' + k + '"' + (f.tipo === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>'
      + '<label class="f">Data<input class="in" type="date" data-bind="desfG.data" value="' + esc(f.data) + '" max="' + isoHoje() + '"></label>'
      + '<label class="f" style="grid-column:1/-1">Local (maternidade ou domicílio)<input class="in" data-bind="desfG.local" value="' + esc(f.local) + '" placeholder="Ex.: Hospital Regional de Afogados da Ingazeira"></label></div>'
      + '<div class="erro" role="alert">' + esc(f.erro || '') + '</div><div class="row"><button class="btn primary sm" type="submit">Salvar desfecho</button><button class="btn ghost sm" type="button" data-act="desf-g-cancelar">Cancelar</button></div></form>';
  }
  if (d) h += formCuidado(d);
  if (av3) h += '<details class="det"' + (UI.sel.c3 === p.id ? ' open' : '') + '><summary data-act="sel-c3" data-id="' + p.id + '"><b>Boas práticas da gestação e do puerpério (C3): ' + av3.pontos + ' de 100</b></summary>' + listaPraticas(av3.praticas) + '<p class="small muted" style="margin:6px 0 0">Espelho do indicador do Ministério da Saúde a partir do que está registrado aqui. O número oficial é calculado pelo Siaps com os dados do PEC.</p></details>';
  const esp = cds.filter(c => c.tipo === 'encaminhamento_esp').map(c => ({ c, s: RC.situacaoEspecializada(c, agora) })).filter(x => x.s.aberto);
  if (esp.length) h += '<div class="stack" style="gap:6px"><b class="small">Encaminhamentos em aberto</b>' + esp.map(({ c, s: sit }) => '<div class="banner ' + (sit.atrasado ? 'urg' : 'info') + ' small"><span class="grow"><b>' + esc(RC.MOTIVOS_ESP[c.valor.motivo] || '') + '</b>: ' + esc(RC.ETAPAS_ESP[c.valor.etapa] || '') + ' · ' + sit.dias + ' dia(s) desde ' + dataBR(c.data) + (sit.prazo ? ' (prazo de ' + sit.prazo + ' dias para o diagnóstico' + (sit.atrasado ? ', VENCIDO' : '') + ')' : '') + (c.valor.agendadoPara ? ' · marcado para ' + dataBR(c.valor.agendadoPara) : '') + '</span>' + (pode ? '<button class="btn outline sm" data-act="cd-editar" data-id="' + c.id + '">Atualizar</button>' : '') + '</div>').join('') + '</div>';
  if (av7 && av7.praticas.length) h += '<details class="det"><summary><b>Prevenção do câncer e saúde sexual (C7): ' + av7.pontos + ' de ' + av7.maximo + '</b></summary>' + listaPraticas(av7.praticas) + '</details>';
  const epds = cds.find(c => c.tipo === 'epds');
  if (epds && epds.valor) { const i = RC.interpretarEpds(epds.valor.escore, epds.valor.item10); if (i) h += '<div class="banner ' + (i.nivel === 'urgente' ? 'urg' : i.nivel === 'atencao' ? 'warn' : 'info') + ' small"><span><b>EPDS em ' + dataBR(epds.data) + ': ' + epds.valor.escore + ' pontos.</b> ' + esc(i.texto) + '</span></div>'; }
  h += cds.length ? '<div class="list">' + cds.slice(0, UI.sel.cdTodos === p.id ? 200 : 6).map(c => '<div class="item"><div class="grow"><div class="t">' + esc(nomeTipo(c.tipo)) + ' · ' + dataBR(c.data) + '</div><div class="small muted">' + esc(resumoValor(c)) + (c.obs ? (resumoValor(c) ? ' · ' : '') + esc(c.obs) : '') + (c.por ? ' · ' + esc(c.por) : '') + '</div></div>' + (pendente('cuidados', c.id) ? statusTag('offline') : '') + '</div>').join('') + '</div>'
    + (cds.length > 6 && UI.sel.cdTodos !== p.id ? '<button class="btn ghost sm" data-act="cd-todos" data-id="' + p.id + '">Ver os ' + cds.length + ' registros</button>' : '')
    : (d || integrado() ? '' : '<p class="muted small" style="margin:0">Nenhum atendimento registrado no Conecta. Registre aqui o que foi feito (consulta, vacina, teste, visita) para acompanhar as boas práticas.</p>');
  return h + '</section>';
}
function listaPraticas(ps) {
  return '<div class="list">' + ps.map(x => '<div class="item"><span class="tag ' + (x.feito ? 't-pec' : 't-alta') + '" style="min-width:26px;text-align:center">' + x.letra + '</span><div class="grow"><div class="t">' + esc(x.titulo) + '</div>' + (x.feito ? '' : '<div class="small muted">' + esc(x.falta) + '</div>') + '</div><span class="small muted num">' + (x.feito ? x.pontos : 0) + '/' + x.pontos + '</span></div>').join('') + '</div>';
}
function resumoValor(c) {
  const v = c.valor || {};
  if (c.tipo === 'consulta_prenatal') return [v.pa ? 'PA ' + v.pa : '', v.peso ? v.peso + ' kg' : '', v.altura ? v.altura + ' cm' : ''].filter(Boolean).join(' · ');
  if (c.tipo === 'visita_acs') return ({ gestante: 'Gestante', puerperio: 'Puerpério', busca_ativa: 'Busca ativa', colo_de_mae: 'Colo de Mãe', rotina: 'Rotina', outro: 'Outro' }[v.motivo] || '') + ' · ' + ({ realizada: 'realizada', ausente: 'ninguém em casa', recusou: 'recusou', mudou: 'mudou de endereço' }[v.resultado] || '');
  if (c.tipo === 'epds') return 'Escore ' + v.escore + (v.item10 ? ' · item 10: ' + v.item10 : '');
  if (c.tipo === 'planejamento') return RC.METODOS_PLANEJAMENTO[v.metodo] || '';
  if (c.tipo === 'encaminhamento_esp') { const sit = RC.situacaoEspecializada(c, now()); return (RC.MOTIVOS_ESP[v.motivo] || '') + ' · ' + (RC.ETAPAS_ESP[v.etapa] || '') + ' · ' + sit.dias + ' dia(s)' + (sit.atrasado ? ' · ACIMA DO PRAZO DE ' + sit.prazo + ' DIAS' : ''); }
  return '';
}
function formCuidado(d) {
  const opt = (v, l, sel) => '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(l) + '</option>';
  const v = d.valor;
  let campos = '';
  if (d.tipo === 'consulta_prenatal') campos = '<div class="grid g3" style="gap:10px"><label class="f">Pressão (mmHg)<input class="in num" data-bind="cd.valor.pa" value="' + esc(v.pa) + '" placeholder="120/80"></label><label class="f">Peso (kg)<input class="in num" inputmode="decimal" data-bind="cd.valor.peso" value="' + esc(v.peso) + '" placeholder="64,5"></label><label class="f">Altura (cm)<input class="in num" inputmode="numeric" data-bind="cd.valor.altura" value="' + esc(v.altura) + '" placeholder="158"></label></div>';
  if (d.tipo === 'visita_acs') campos = '<div class="grid g2" style="gap:10px"><label class="f">Motivo<select class="in" data-bind="cd.valor.motivo">' + [['gestante', 'Acompanhar gestante'], ['puerperio', 'Puerpério'], ['busca_ativa', 'Busca ativa'], ['colo_de_mae', 'Colo de Mãe'], ['rotina', 'Rotina'], ['outro', 'Outro']].map(([k, l]) => opt(k, l, v.motivo)).join('') + '</select></label><label class="f">Resultado<select class="in" data-bind="cd.valor.resultado">' + [['realizada', 'Visita realizada'], ['ausente', 'Ninguém em casa'], ['recusou', 'Recusou a visita'], ['mudou', 'Mudou de endereço']].map(([k, l]) => opt(k, l, v.resultado)).join('') + '</select></label></div>';
  if (d.tipo === 'epds') {
    const i = RC.interpretarEpds(v.escore, v.item10);
    campos = '<p class="small muted" style="margin:0">Aplique a versão oficial em português da Escala de Edimburgo e registre só o escore total e a resposta do item 10.</p><div class="grid g2" style="gap:10px"><label class="f">Escore total (0 a 30)<input class="in num" inputmode="numeric" data-bind="cd.valor.escore" data-act="rerender-in" value="' + esc(v.escore) + '"></label><label class="f">Item 10 (pensamentos de se machucar)<select class="in" data-bind="cd.valor.item10" data-act="rerender">' + [['0', '0 · Nunca'], ['1', '1 · Raramente'], ['2', '2 · Às vezes'], ['3', '3 · Sim, muitas vezes']].map(([k, l]) => opt(k, l, String(v.item10))).join('') + '</select></label></div>'
      + (i && v.escore !== '' ? '<div class="banner ' + (i.nivel === 'urgente' ? 'urg' : i.nivel === 'atencao' ? 'warn' : 'info') + ' small">' + esc(i.texto) + (i.nivel === 'urgente' ? ' Não deixe a mulher sozinha; acione o CAPS ou o SAMU 192 se houver risco imediato. CVV: 188.' : '') + '</div>' : '');
  }
  if (d.tipo === 'encaminhamento_esp') {
    const sel = (k, obj) => '<select class="in" data-bind="cd.valor.' + k + '">' + Object.entries(obj).map(([x, l]) => opt(x, l, v[k])).join('') + '</select>';
    const motSel = '<select class="in" data-bind="cd.valor.espMotivo">' + Object.entries(RC.MOTIVOS_ESP).map(([x, l]) => opt(x, l, v.espMotivo)).join('') + '</select>';
    campos = '<p class="small muted" style="margin:0">A data acima é a do encaminhamento. Atualize a etapa a cada mudança: o caso só sai da lista quando chega o diagnóstico. Na suspeita de câncer, a lei dá 30 dias para o diagnóstico.</p>'
      + '<div class="grid g2" style="gap:10px"><label class="f">Motivo' + motSel + '</label><label class="f">Etapa' + sel('etapa', RC.ETAPAS_ESP) + '</label>'
      + '<label class="f">Marcado para<input class="in" type="date" data-bind="cd.valor.agendadoPara" value="' + esc(v.agendadoPara) + '"></label><label class="f">Feito em<input class="in" type="date" data-bind="cd.valor.realizadoEm" value="' + esc(v.realizadoEm) + '" max="' + isoHoje() + '"></label>'
      + '<label class="f">Diagnóstico em<input class="in" type="date" data-bind="cd.valor.diagnosticoEm" value="' + esc(v.diagnosticoEm) + '" max="' + isoHoje() + '"></label><label class="f">Onde (serviço ou carreta)<input class="in" data-bind="cd.valor.local" value="' + esc(v.local) + '" maxlength="120"></label></div>'
      + '<label class="f">Resultado ou conduta (sem detalhes desnecessários)<input class="in" data-bind="cd.valor.resultado" value="' + esc(v.resultado) + '" maxlength="300"></label>';
  }
  if (d.tipo === 'planejamento') campos = '<label class="f">Método escolhido<select class="in" data-bind="cd.valor.metodo">' + Object.entries(RC.METODOS_PLANEJAMENTO).map(([k, l]) => opt(k, l, v.metodo)).join('') + '</select></label>';
  return '<form id="formcd" class="stack" style="border:1px solid var(--line);border-radius:12px;padding:12px"><div class="grid g2" style="gap:10px">'
    + '<label class="f">Atendimento<select class="in" data-bind="cd.tipo" data-act="rerender">' + tiposPermitidos().map(t => opt(t, nomeTipo(t), d.tipo)).join('') + '</select></label>'
    + '<label class="f">Data<input class="in" type="date" data-bind="cd.data" value="' + esc(d.data) + '" max="' + isoHoje() + '"></label></div>' + campos
    + '<label class="f">Observação (opcional)<input class="in" data-bind="cd.obs" value="' + esc(d.obs) + '" maxlength="500"></label>'
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary sm" type="submit">Salvar registro</button><button class="btn ghost sm" type="button" data-act="cd-cancelar">Cancelar</button></div>'
    + (S.online ? '' : '<p class="small muted" style="margin:0">Sem conexão: o registro fica guardado no aparelho e é enviado quando a rede voltar.</p>') + '</form>';
}
async function salvarCuidado() {
  const d = UI.draft.cd; if (!d) return; d.erro = '';
  if (!d.data) { d.erro = 'Informe a data.'; render(); return; }
  const v = d.valor, valor = {};
  if (d.tipo === 'consulta_prenatal') { if (v.pa) valor.pa = v.pa.replace(/\s/g, '').replace('x', '/'); if (v.peso) valor.peso = v.peso; if (v.altura) valor.altura = v.altura; }
  if (d.tipo === 'visita_acs') { valor.motivo = v.motivo; valor.resultado = v.resultado; }
  if (d.tipo === 'epds') { if (v.escore === '' || isNaN(+v.escore)) { d.erro = 'Informe o escore total.'; render(); return; } valor.escore = +v.escore; valor.item10 = +v.item10; }
  if (d.tipo === 'planejamento') valor.metodo = v.metodo;
  if (d.tipo === 'encaminhamento_esp') Object.assign(valor, { motivo: v.espMotivo, etapa: v.etapa, agendadoPara: v.agendadoPara || null, realizadoEm: v.realizadoEm || null, diagnosticoEm: v.diagnosticoEm || null, local: v.local.trim(), resultado: v.resultado.trim() });
  const id = d.id || 'cd' + sid();
  try { await put('cuidados', id, { pac: d.pac, tipo: d.tipo, data: d.data, obs: d.obs.trim(), valor }); }
  catch (e) { d.erro = msgErro(e); render(); return; }
  const urg = d.tipo === 'epds' && (RC.interpretarEpds(valor.escore, valor.item10) || {}).nivel === 'urgente';
  toast(urg ? 'Registro salvo. A enfermagem da unidade foi avisada para avaliação no mesmo dia.' : 'Registro salvo.');
  UI.draft.cd = null; render();
}
async function salvarDesfechoGestacao() {
  const f = UI.draft.desfG; f.erro = '';
  if (!f.data) { f.erro = 'Informe a data.'; render(); return; }
  const atual = get('pacientes', f.pac); if (!atual || !atual.gestante) return;
  atual.gestante = Object.assign({}, atual.gestante, { desfecho: { tipo: f.tipo, data: f.data, local: f.local.trim() } });
  try { await put('pacientes', f.pac, atual, { exigirServidor: true }); } catch (e) { f.erro = msgErro(e); render(); return; }
  toast(f.tipo === 'parto' ? 'Parto registrado. Agende a consulta de puerpério e a visita do ACS.' : 'Desfecho registrado.');
  UI.draft.desfG = null; render();
}

/* ---------- Alertas de pressão: prazo e escalonamento ---------- */
function prazoAlertaHtml(a) {
  if (!a.prazo || a.status !== 'aberto') return '';
  const falta = a.prazo - now();
  return '<div class="banner ' + (falta < 0 ? 'urg' : 'info') + ' small" role="status"><span>' + (falta < 0 ? '<b>Prazo do protocolo vencido.</b> ' + (a.escalado ? 'A supervisão foi avisada ' + ago(a.escalado) + '.' : 'A supervisão será avisada.') : 'Contato até <b>' + fmtDH(a.prazo) + '</b> pelo protocolo da unidade.') + '</span></div>';
}

/* ---------- Pedido sigiloso: notificação de violência (rascunho para a vigilância) ---------- */
const TIPOS_VIOL = { fisica: 'Física', psicologica: 'Psicológica ou moral', sexual: 'Sexual', patrimonial: 'Patrimonial', negligencia: 'Negligência', autoprovocada: 'Autoprovocada', outra: 'Outra' };
const VINC_VIOL = { parceiro: 'Parceiro atual', ex_parceiro: 'Ex-parceiro', familiar: 'Familiar', conhecido: 'Conhecido', desconhecido: 'Desconhecido', outro: 'Outro' };
function blocoNotificacao(id, x) {
  if (!(ehClinicoF() || ehCoord())) return '';
  if (integrado()) return '<p class="small" style="margin:0">A violência contra a mulher é de notificação compulsória: preencha a ficha do Sinan na unidade ou com a vigilância epidemiológica do município.</p>';
  const n = x.notificacao, aberto = UI.sel.notif === id;
  if (!aberto) return '<div class="row" style="gap:6px;align-items:center"><span class="small">' + (n && n.notificadoEm ? '<span class="tag t-pec">Notificação registrada em ' + fmtD(n.notificadoEm) + '</span>' : n ? '<span class="tag t-alta">Rascunho da notificação</span>' : 'A violência contra a mulher é de notificação compulsória (ficha do Sinan).') + '</span><button class="btn ghost sm" data-act="notif-abrir" data-id="' + id + '">' + (n ? 'Ver notificação' : 'Preparar notificação') + '</button></div>';
  const d = UI.draft.notif && UI.draft.notif.id === id ? UI.draft.notif : (UI.draft.notif = { id, tipos: n ? n.tipos.slice() : [], vinculo: n ? n.vinculo || '' : '', local: n ? n.local : '', dataOcorrencia: n ? n.dataOcorrencia || '' : '', encaminhamentos: n ? n.encaminhamentos : '', erro: '' });
  return '<form id="formnotif" data-id="' + id + '" class="stack" style="border:1px solid var(--line);border-radius:12px;padding:12px"><b>Notificação de violência (rascunho para a ficha do Sinan)</b><p class="small muted" style="margin:0">Fica só no Conecta, com acesso restrito. A ficha oficial é preenchida no Sinan pela unidade ou pela vigilância epidemiológica do município. A notificação não depende de boletim de ocorrência.</p>'
    + '<fieldset><legend>Tipo de violência</legend><div class="chips">' + Object.entries(TIPOS_VIOL).map(([k, l]) => '<button type="button" class="chipbtn" data-act="notif-tipo" data-v="' + k + '" aria-pressed="' + d.tipos.includes(k) + '">' + esc(l) + '</button>').join('') + '</div></fieldset>'
    + '<div class="grid g3" style="gap:10px"><label class="f">Provável autor<select class="in" data-bind="notif.vinculo"><option value="">Não informado</option>' + Object.entries(VINC_VIOL).map(([k, l]) => '<option value="' + k + '"' + (d.vinculo === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>'
    + '<label class="f">Data da ocorrência<input class="in" type="date" data-bind="notif.dataOcorrencia" value="' + esc(d.dataOcorrencia) + '" max="' + isoHoje() + '"></label>'
    + '<label class="f">Local<input class="in" data-bind="notif.local" value="' + esc(d.local) + '" placeholder="Residência, via pública…"></label></div>'
    + '<label class="f">Encaminhamentos<input class="in" data-bind="notif.encaminhamentos" value="' + esc(d.encaminhamentos) + '" placeholder="CREAS, Delegacia da Mulher, profilaxia em até 72 h…"></label>'
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn outline sm" type="submit" data-v="0">Salvar rascunho</button><button class="btn primary sm" type="button" data-act="notif-feita" data-id="' + id + '">Salvar e marcar como notificada no Sinan</button><button class="btn ghost sm" type="button" data-act="notif-fechar">Fechar</button></div></form>';
}
async function salvarNotificacao(id, notificado) {
  const d = UI.draft.notif; if (!d || d.id !== id) return; d.erro = '';
  try { const r = await api('POST', 'solicitacoes/' + id + '/notificacao', { tipos: d.tipos, vinculo: d.vinculo || null, local: d.local, dataOcorrencia: d.dataOcorrencia || null, encaminhamentos: d.encaminhamentos, notificado });
    S.data.solicitacoes[id] = Object.assign({}, S.data.solicitacoes[id], { notificacao: r }); toast(notificado ? 'Notificação registrada.' : 'Rascunho salvo.'); UI.sel.notif = null; UI.draft.notif = null; }
  catch (e) { d.erro = msgErro(e); }
  render();
}

/* ---------- Lista do dia do ACS (funciona sem internet com os dados já carregados) ---------- */
function viewListaDia() {
  const agora = now(), pacs = pacsDaUnidade();
  const sols = all('solicitacoes').filter(x => x.un === UI.ubs && x.status !== 'resolvida' && (!x.acs || x.acs === S.eu.id) && !x.sigiloso).sort((a, b) => (a.prazo || 0) - (b.prazo || 0));
  const visitas = [];
  for (const p of pacs) {
    const g = RC.gestacao(p, agora); const cds = cuidadosDe(p.id);
    const ultVisita = cds.find(c => c.tipo === 'visita_acs');
    const dias = ultVisita ? Math.floor((agora - RC.ms(ultVisita.data)) / DIA_MS) : null;
    if (g && g.fase === 'puerperio' && !cds.some(c => c.tipo === 'visita_acs' && RC.ms(c.data) > g.fim)) visitas.push({ p, prio: 0, motivo: 'puerperio', txt: 'Puérpera (' + g.diasPuerperio + 'º dia) sem visita depois do parto' });
    else if (g && g.fase === 'gestacao' && (dias === null || dias >= 30)) visitas.push({ p, prio: p.gestante.risco === 'alto' ? 1 : 2, motivo: p.coloDeMae ? 'colo_de_mae' : 'gestante', txt: 'Gestante, ' + g.semanas + ' semanas' + (p.gestante.risco === 'alto' ? ', alto risco' : '') + ' · ' + (dias === null ? 'nenhuma visita registrada' : 'última visita há ' + dias + ' dias') });
  }
  visitas.sort((a, b) => a.prio - b.prio);
  const d = UI.draft.visita || {};
  let h = '<p class="muted" style="margin-top:0">Visitas prioritárias calculadas com o que está no aparelho' + (S.online ? '' : ' (sem conexão: os registros ficam guardados e são enviados depois)') + '.</p>';
  h += '<section class="card"><h2>Visitas prioritárias (' + visitas.length + ')</h2>' + (visitas.length ? '<div class="list">' + visitas.map(({ p, motivo, txt }) => '<div class="item" style="flex-wrap:wrap"><div class="grow" style="min-width:200px"><div class="t">' + esc(nomeDe(p)) + '</div><div class="small muted">' + esc(txt) + (p.local ? ' · ' + esc(p.local) : '') + '</div></div>'
    + (d.pac === p.id ? '<div class="row" style="gap:6px"><select class="in" style="width:auto;min-height:40px" data-bind="visita.resultado"><option value="realizada">Visita realizada</option><option value="ausente">Ninguém em casa</option><option value="recusou">Recusou</option><option value="mudou">Mudou de endereço</option></select><button class="btn primary sm" data-act="visita-salvar" data-id="' + p.id + '" data-v="' + motivo + '">Salvar</button><button class="btn ghost sm" data-act="visita-cancelar">×</button></div>'
      : '<div class="row" style="gap:6px">' + (p.tel ? '<a class="btn ghost sm" href="' + esc(telLink(p.tel)) + '">' + ico('telefone', 16) + '</a>' : '') + '<button class="btn outline sm" data-act="visita-abrir" data-id="' + p.id + '">Registrar visita</button><button class="btn ghost sm" data-act="abrir-ficha" data-id="' + p.id + '">Ficha</button></div>') + '</div>').join('') + '</div>' : '<p class="muted small" style="margin:0">Nenhuma gestante ou puérpera com visita pendente na sua área.</p>') + '</section>';
  h += '<section class="card"><h2>Pedidos para responder (' + sols.length + ')</h2>' + (sols.length ? '<div class="list">' + sols.map(x => '<div class="item"><div class="grow"><div class="t">' + esc(x.nome) + '</div><div class="small muted">' + esc(x.origem === 'colo_de_mae' ? 'Busca ativa do Colo de Mãe' : (CFG.assuntos || {})[x.assunto] || x.assunto) + ' · prazo ' + (x.prazo ? fmtDH(x.prazo) : '—') + '</div></div><button class="btn ghost sm" data-act="view" data-v="mensagens">Abrir</button></div>').join('') + '</div>' : '<p class="muted small" style="margin:0">Nenhum pedido aberto.</p>') + '</section>';
  return h;
}
async function salvarVisitaRapida(pac, motivo) {
  const resultado = (UI.draft.visita || {}).resultado || 'realizada';
  try { await put('cuidados', 'cd' + sid(), { pac, tipo: 'visita_acs', data: isoHoje(), obs: '', valor: { motivo, resultado } }); toast(S.online ? 'Visita registrada.' : 'Visita guardada no aparelho. Vai ser enviada quando a conexão voltar.'); }
  catch (e) { toast(msgErro(e)); return; }
  UI.draft.visita = null; render();
}

/* ---------- Indicadores da equipe (C3 e C7) e programa Colo de Mãe ---------- */
function viewIndicadores() {
  const agora = now(), pacs = pacsDaUnidade(), cds = all('cuidados'), exs = all('exames'), meds = all('medidas');
  const por = (lista, pid) => lista.filter(x => x.pac === pid);
  const c3 = [], c7 = [];
  for (const p of pacs) {
    const a3 = RC.avaliarC3(p, por(cds, p.id), por(meds, p.id), agora); if (a3) c3.push({ p, a: a3 });
    const a7 = RC.avaliarC7(p, por(exs, p.id), por(cds, p.id), agora); if (a7 && a7.praticas.length) c7.push({ p, a: a7 });
  }
  const ind = RC.indicadoresEquipe(c3.map(x => x.a), c7.map(x => x.a));
  const fmt = v => v === null ? '—' : v.toFixed(1).replace('.', ',');
  let h = '<p class="muted" style="margin-top:0">Lista nominal das boas práticas dos indicadores C3 e C7 do cofinanciamento federal da APS, para a equipe agir mulher por mulher. O resultado oficial é o do Siaps, calculado com o PEC.' + (integrado() ? ' Esta tela mostra os dados lidos do PEC; enquanto a leitura do PEC não estiver ligada, use os relatórios do próprio PEC.' : '') + '</p>';
  h += '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + kpi(fmt(ind.c3), 'C3 gestação e puerpério' + (ind.faixaC3 ? ' · ' + ind.faixaC3 : '')) + kpi(c3.length, 'gestantes e puérperas') + kpi(fmt(ind.c7), 'C7 prevenção do câncer' + (ind.faixaC7 ? ' · ' + ind.faixaC7 : '')) + kpi(c7.length, 'mulheres de 9 a 69 anos') + '</div>';
  c3.sort((a, b) => a.a.pontos - b.a.pontos);
  h += '<section class="card"><h2>Gestantes e puérperas</h2>' + (c3.length ? '<div class="tablebox" style="border:0"><table><thead><tr><th>Mulher</th><th>Fase</th><th>Pontos</th><th>O que falta</th></tr></thead><tbody>' + c3.map(({ p, a }) => '<tr class="rowbtn" tabindex="0" data-act="abrir-ficha" data-id="' + p.id + '"><td>' + esc(nomeDe(p)) + (p.coloDeMae ? ' <span class="tag t-pec">Colo de Mãe</span>' : '') + '</td><td class="small">' + (a.gestacao.fase === 'gestacao' ? a.gestacao.semanas + ' sem' : 'puerpério') + '</td><td class="num"><b>' + a.pontos + '</b></td><td class="small">' + esc(a.praticas.filter(x => !x.feito).slice(0, 3).map(x => x.letra + ' ' + x.falta).join(' · ')) + (a.praticas.filter(x => !x.feito).length > 3 ? ' …' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted small">Nenhuma gestante ou puérpera cadastrada com DUM.</p>') + '</section>';
  const pend7 = c7.filter(x => x.a.pontos < x.a.maximo).sort((a, b) => a.a.pontos / a.a.maximo - b.a.pontos / b.a.maximo).slice(0, 40);
  h += '<section class="card"><h2>Prevenção pendente</h2>' + (pend7.length ? '<div class="tablebox" style="border:0"><table><thead><tr><th>Mulher</th><th>Idade</th><th>Pendências</th></tr></thead><tbody>' + pend7.map(({ p, a }) => '<tr class="rowbtn" tabindex="0" data-act="abrir-ficha" data-id="' + p.id + '"><td>' + esc(nomeDe(p)) + '</td><td class="num">' + a.idade + '</td><td class="small">' + esc(a.praticas.filter(x => !x.feito).map(x => x.titulo).join(' · ')) + '</td></tr>').join('') + '</tbody></table></div>' + (c7.filter(x => x.a.pontos < x.a.maximo).length > 40 ? '<p class="small muted">Mostrando as 40 com mais pendências.</p>' : '') : '<p class="muted small">Sem pendências de prevenção registradas.</p>') + '</section>';
  // v1.18: do encaminhamento ao diagnóstico na atenção especializada
  const esp = cds.filter(c => c.tipo === 'encaminhamento_esp' && pacs.some(p => p.id === c.pac)).map(c => ({ c, p: pacs.find(p => p.id === c.pac), s: RC.situacaoEspecializada(c, agora) }));
  const abertos = esp.filter(x => x.s.aberto).sort((a, b) => b.s.atrasado - a.s.atrasado || b.s.dias - a.s.dias);
  const comDiag = esp.filter(x => x.c.valor && x.c.valor.diagnosticoEm).map(x => x.s.dias).sort((a, b) => a - b);
  const mediana = comDiag.length ? comDiag[Math.floor((comDiag.length - 1) / 2)] : null;
  const cancer = esp.filter(x => x.s.prazo && x.c.valor.diagnosticoEm), noPrazo = cancer.filter(x => x.s.noPrazo).length;
  h += '<section class="card"><h2>Atenção especializada: do encaminhamento ao diagnóstico</h2>'
    + '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + kpi(abertos.length, 'encaminhamentos em aberto') + kpi(abertos.filter(x => x.s.atrasado).length, 'com suspeita de câncer acima de 30 dias') + kpi(mediana === null ? '—' : mediana + ' d', 'mediana até o diagnóstico') + kpi(cancer.length ? Math.round(100 * noPrazo / cancer.length) + '%' : '—', 'suspeitas de câncer diagnosticadas no prazo') + '</div>'
    + (abertos.length ? '<div class="tablebox" style="border:0"><table><thead><tr><th>Mulher</th><th>Motivo</th><th>Etapa</th><th style="text-align:right">Dias</th></tr></thead><tbody>' + abertos.slice(0, 60).map(({ c, p, s: sit }) => '<tr class="rowbtn" tabindex="0" data-act="abrir-ficha" data-id="' + p.id + '"><td><b>' + esc(nomeDe(p)) + '</b></td><td>' + esc(RC.MOTIVOS_ESP[c.valor.motivo] || '') + '</td><td>' + esc(RC.ETAPAS_ESP[c.valor.etapa] || '') + '</td><td class="num" style="text-align:right">' + (sit.atrasado ? '<span class="tag t-alta">' + sit.dias + '</span>' : sit.dias) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted small" style="margin:0">Nenhum encaminhamento em aberto. Registre o encaminhamento na ficha da mulher (Registrar atendimento) para acompanhar até o diagnóstico.</p>')
    + '</section>';
  // v1.18: desigualdades. Os mesmos indicadores por raça/cor autodeclarada (categorias do IBGE)
  const RACA = Object.assign({}, RACA_COR, { '': 'Sem informação' });
  const grupos = Object.keys(RACA).map(k => {
    const ps = pacs.filter(p => (p.racaCor || '') === k); if (!ps.length) return null;
    const ids = new Set(ps.map(p => p.id)), g3 = c3.filter(x => ids.has(x.p.id)), g7 = c7.filter(x => ids.has(x.p.id));
    const i = RC.indicadoresEquipe(g3.map(x => x.a), g7.map(x => x.a));
    return { nome: RACA[k], n: ps.length, c3: i.c3, c7: i.c7, atras: abertos.filter(x => ids.has(x.p.id) && x.s.atrasado).length };
  }).filter(Boolean);
  const semInfo = pacs.filter(p => !p.racaCor).length;
  h += '<section class="card"><h2>Indicadores por raça/cor</h2><p class="small muted" style="margin:0">A raça/cor é autodeclarada pela mulher no cadastro. Diferenças grandes entre os grupos mostram onde o cuidado não está chegando igual.' + (semInfo ? ' ' + semInfo + ' mulher(es) ainda sem a informação: pergunte no próximo contato.' : '') + '</p>'
    + '<div class="tablebox" style="border:0"><table><thead><tr><th>Raça/cor</th><th style="text-align:right">Mulheres</th><th style="text-align:right">C3</th><th style="text-align:right">C7</th><th style="text-align:right">Especializada acima do prazo</th></tr></thead><tbody>' + grupos.map(g => '<tr><td>' + esc(g.nome) + '</td><td class="num" style="text-align:right">' + g.n + '</td><td class="num" style="text-align:right">' + fmt(g.c3) + '</td><td class="num" style="text-align:right">' + fmt(g.c7) + '</td><td class="num" style="text-align:right">' + g.atras + '</td></tr>').join('') + '</tbody></table></div></section>';
  if (ehClinicoF() || ehCoord() || S.eu.perfil === 'secretario') {
    const r = S.coloRes;
    h += '<section class="card"><h2>Programa Colo de Mãe (SES-PE)</h2><p class="small muted" style="margin:0">Importe a lista de busca ativa enviada pela central do programa (planilha salva como CSV, com as colunas nome e CPF ou CNS). Cada pessoa vira um pedido para o ACS da microárea, ou para a unidade quando não tem cadastro. A devolutiva traz as gestantes da unidade com a idade gestacional e as pendências do pré-natal; compartilhe com o estado só dentro do termo de compartilhamento de dados.</p>'
      + '<div class="row" style="gap:8px"><label class="btn outline sm" style="cursor:pointer">Importar lista (CSV)<input type="file" accept=".csv,text/csv" data-act="colo-importar" style="display:none"></label><a class="btn ghost sm" href="api/colodemae/exportar?un=' + encodeURIComponent(UI.ubs) + '" download>Baixar devolutiva (CSV)</a></div>'
      + (r ? '<div class="banner ' + (r.erro ? 'warn' : 'info') + ' small">' + (r.erro ? esc(r.erro) : r.linhas + ' linhas: ' + r.comCadastro + ' com cadastro (pedido ao ACS), ' + r.semCadastro + ' sem cadastro (pedido à unidade), ' + r.ignoradas + ' ignoradas.') + '</div>' : '') + '</section>';
  }
  return h;
}
async function importarColo(file) {
  if (!file) return;
  if (!S.online) { toast('A importação precisa de conexão com o servidor.'); return; }
  try {
    const r = await fetch('api/colodemae/importar?un=' + encodeURIComponent(UI.ubs), { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': 'text/csv' }, body: await file.text() });
    const j = await r.json().catch(() => ({})); S.coloRes = r.ok ? j : { erro: j.erro || 'Erro ' + r.status };
    if (r.ok) { await carregarEstado(); toast('Lista importada.'); }
  } catch (e) { S.coloRes = { erro: msgErro(e) }; }
  render();
}

/* ---------- Portal da Mulher ---------- */
function blocoCartaoGestante(P) {
  const G = P.prenatal; if (!G) return '';
  let h = '<section class="card"><span class="eyebrow">Cartão da gestante</span><h2 style="margin:0">' + (G.fase === 'gestacao' ? G.semanas + ' semanas e ' + G.dias + ' dia' + (G.dias === 1 ? '' : 's') : 'Pós-parto: ' + G.diasPuerperio + 'º dia') + '</h2>'
    + (G.fase === 'gestacao' ? '<p style="margin:0">Data provável do parto: <b>' + fmtD(G.dpp) + '</b>' + (G.proximaConsulta ? '. Próxima consulta recomendada até <b>' + fmtD(G.proximaConsulta) + '</b>' : '') + '.</p>' : '<p style="margin:0">Até 42 dias depois do parto você tem direito à consulta de puerpério e à visita do agente de saúde.</p>');
  if (G.itens.length) h += '<div class="list">' + G.itens.map(i => '<div class="item"><span aria-hidden="true">' + (i.feito ? '✓' : '○') + '</span><div class="grow small' + (i.feito ? '' : ' muted') + '">' + esc(i.titulo) + '</div></div>').join('') + '</div>';
  if (G.registros.length) h += '<details class="det"><summary>Vacinas, testes e consultas registrados (' + G.registros.length + ')</summary><div class="list">' + G.registros.map(r => '<div class="item"><span class="grow small">' + esc(r.tipo) + '</span><span class="small muted">' + dataBR(r.data) + '</span></div>').join('') + '</div></details>';
  return h + '<p class="small muted" style="margin:0">Leve também a sua caderneta da gestante às consultas. Se algo estiver errado aqui, fale com a sua unidade.</p></section>';
}
function blocoDuvidas(P) {
  const C = P.config || {}; if (!C.canalDuvidas) return '';
  const d = UI.draft.duv || (UI.draft.duv = { tema: P.prenatal ? (P.prenatal.fase === 'gestacao' ? 'gestacao' : 'puerperio') : 'outro', sinais: [], texto: '' });
  if (S.duvEnviada) return '<section class="card"><h2>Dúvida enviada</h2><p style="margin:0">' + esc(S.duvEnviada) + '</p><div><button class="btn ghost sm" data-act="duv-nova">Enviar outra dúvida</button></div></section>';
  return '<section class="card"><h2>Tirar uma dúvida com a equipe</h2><p class="small muted" style="margin:0">A equipe da sua unidade responde em até 48 horas. Não é para emergência: com sinal de perigo, vá à maternidade ou ligue 192.</p><form id="formduv" class="stack">'
    + '<label class="f">Assunto<select class="in" data-bind="duv.tema">' + Object.entries(C.temasDuvida || {}).map(([k, l]) => '<option value="' + k + '"' + (d.tema === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>'
    + '<fieldset><legend>Está sentindo algum destes sinais?</legend><div class="chips">' + (C.sinaisAlerta || []).map(s => '<button type="button" class="chipbtn" data-act="duv-sinal" data-v="' + esc(s) + '" aria-pressed="' + d.sinais.includes(s) + '">' + esc(s) + '</button>').join('') + '</div></fieldset>'
    + (d.sinais.length ? '<div class="banner urg small"><span><b>Procure atendimento agora.</b> ' + (d.sinais.includes('Pensamentos de se machucar') ? 'Você não está sozinha: ligue 188 (CVV, 24 horas) ou 192, ou vá à emergência mais próxima. ' : 'Vá à maternidade de referência ou ligue 192 (SAMU). ') + 'A equipe também será avisada com prioridade.</span></div>' : '')
    + '<label class="f">Sua dúvida<textarea class="in" rows="3" maxlength="600" data-bind="duv.texto">' + esc(d.texto) + '</textarea></label>'
    + '<div class="erro" role="alert">' + esc(S.duvErro || '') + '</div><div><button class="btn primary" type="submit">Enviar à equipe</button></div></form></section>';
}
async function enviarDuvida() {
  const d = UI.draft.duv; S.duvErro = '';
  try { const r = await api('POST', 'portal/duvida', d); S.duvEnviada = r && r.urgente ? 'Recebemos. A equipe foi avisada com prioridade. Se piorar, não espere: vá à maternidade ou ligue 192.' : 'Recebemos sua dúvida. A resposta chega em Avisos em até 48 horas.'; UI.draft.duv = null; await carregarPortal(); }
  catch (e) { S.duvErro = msgErro(e); }
  render();
}
function blocoMeusDados(P) {
  const L = (P.config || {}).lgpd || {};
  const d = UI.draft.dir || (UI.draft.dir = { tipo: 'correcao', texto: '' });
  return '<section class="card"><h2>Meus dados</h2><p class="small" style="margin:0">Responsável pelos dados: <b>' + esc(L.controlador || 'Secretaria Municipal de Saúde') + '</b>' + (L.encarregado ? '. Encarregada(o) de proteção de dados: ' + esc(L.encarregado) + (L.contato ? ' (' + esc(L.contato) + ')' : '') : '') + '.</p>'
    + '<div class="row" style="gap:8px"><a class="btn outline sm" href="api/portal/meus-dados" download="meus-dados.json">Baixar uma cópia dos meus dados</a><button class="btn ghost sm" data-act="portal-aba" data-v="privacidade">Como usamos seus dados</button></div>'
    + '<form id="formdir" class="stack"><b>Pedir correção, informação ou exclusão</b><label class="f">O que você precisa<select class="in" data-bind="dir.tipo">' + [['correcao', 'Corrigir um dado'], ['acesso', 'Saber como meus dados são usados'], ['exclusao', 'Excluir meus dados'], ['outro', 'Outro pedido']].map(([k, l]) => '<option value="' + k + '"' + (d.tipo === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
    + '<label class="f">Explique em poucas palavras<textarea class="in" rows="2" maxlength="800" data-bind="dir.texto">' + esc(d.texto) + '</textarea></label>' + (d.tipo === 'exclusao' ? '<p class="small muted" style="margin:0">Registros de atendimento de saúde precisam ser guardados pelo prazo legal (prontuário). A unidade explica o que pode ser excluído.</p>' : '')
    + '<div class="erro" role="alert">' + esc(S.dirErro || '') + '</div><div><button class="btn outline sm" type="submit">Enviar pedido</button></div></form></section>';
}
async function enviarDireitos() {
  const d = UI.draft.dir; S.dirErro = '';
  try { await api('POST', 'portal/direitos', d); UI.draft.dir = null; toast('Pedido enviado. A resposta chega em Avisos.'); await carregarPortal(); }
  catch (e) { S.dirErro = msgErro(e); }
  render();
}
/* Aviso de privacidade (rascunho para revisão jurídica do município) */
function viewPrivacidade(lgpd) {
  const L = lgpd || (S.portal && S.portal.config && S.portal.config.lgpd) || (S.publico && S.publico.lgpd) || {};
  const sec = (t, x) => '<h2 style="font-size:18px;margin:14px 0 4px">' + t + '</h2><p style="margin:0">' + x + '</p>';
  return '<section class="card"><span class="eyebrow">Rascunho em revisão jurídica</span><h1 style="margin:0">Como usamos seus dados</h1>'
    + sec('Quem é responsável', esc(L.controlador || 'As Secretarias Municipais de Saúde') + ' são as controladoras dos dados do Conecta Pajeú Mulher.' + (L.encarregado ? ' Encarregada(o): ' + esc(L.encarregado) + (L.contato ? ', ' + esc(L.contato) : '') + '.' : ''))
    + sec('Para que usamos', 'Para o seu atendimento na atenção primária: cadastro, agenda, resultados de exames, acompanhamento da gestação e da prevenção, contato da equipe e teleconsultas. Base legal: tutela da saúde e execução de políticas públicas (Lei 13.709/2018, arts. 7º e 11).')
    + sec('Quem vê', 'Só a equipe da sua unidade e os profissionais que participam do seu cuidado. Cada acesso fica registrado. Pedidos de ajuda sigilosos ficam só com a unidade.')
    + sec('Com quem compartilhamos', 'Com o prontuário do município (e-SUS APS) e, quando houver integração oficial, com a Rede Nacional de Dados em Saúde do Ministério da Saúde e com a Secretaria Estadual de Saúde, para a continuidade do seu cuidado. Não vendemos nem usamos seus dados para propaganda.')
    + sec('Por quanto tempo', 'Registros de saúde seguem os prazos legais do prontuário. Pedidos feitos sem cadastro são apagados dois anos depois de resolvidos.')
    + sec('Seus direitos', 'Você pode pedir uma cópia, a correção ou informações sobre o uso dos seus dados no Portal (Meus dados) ou na sua unidade.')
    + '</section>';
}

/* ---------- Gestão: configurações do cuidado, LGPD, segurança, RNDS, gov.br e feriados ---------- */
function blocoCuidadoCfg(I) {
  const C = I.cuidado || {}, Sg = I.seguranca || {};
  const d = UI.draft.cfgc || (UI.draft.cfgc = { agendaModo: C.agendaModo, canalDuvidas: !!C.canalDuvidas, mensagensGestacao: !!C.mensagensGestacao, paPrazoUrgenteMin: C.paPrazoUrgenteMin, paPrazoAtencaoH: C.paPrazoAtencaoH, exigir2fa: !!Sg.exigir2fa, gravacaoPermitida: !!C.gravacaoPermitida, lgpdControlador: (C.lgpd || {}).controlador || '', lgpdEncarregado: (C.lgpd || {}).encarregado || '', lgpdContato: (C.lgpd || {}).contato || '' });
  const cb = (k, l, hint) => '<label class="check"><input type="checkbox" data-bind="cfgc.' + k + '"' + (d[k] ? ' checked' : '') + '>' + l + '</label>' + (hint ? '<span class="hint" style="margin:-4px 0 4px 28px">' + hint + '</span>' : '');
  const I0 = integrado();
  return '<section class="card"><h2>Cuidado, LGPD e segurança</h2><form id="formcfgc" class="stack">'
    + (I0 ? '<div class="banner info small"><span><b>Modo integrado.</b> Agenda, avisos, exames e cartão da gestante ficam no Meu SUS Digital; o acompanhamento da gestante, no Colo de Mãe; o registro clínico, no PEC e no e-SUS Território. Para voltar ao Portal próprio (protótipo), use MODO_INTEGRADO=0 no servidor.</span></div>' : '')
    + '<div class="grid g2" style="gap:10px">' + (I0 ? '' : '<label class="f">Agenda das unidades<select class="in" data-bind="cfgc.agendaModo"><option value="conecta"' + (d.agendaModo !== 'pec' ? ' selected' : '') + '>Agenda no Conecta (consultas presenciais e teleconsultas)</option><option value="pec"' + (d.agendaModo === 'pec' ? ' selected' : '') + '>Agenda presencial no PEC (o Conecta agenda só teleconsultas)</option></select><span class="hint">Com o PEC, a cidadã é orientada a usar o Meu SUS Digital para consultas presenciais.</span></label>')
    + '<div class="grid g2" style="gap:10px"><label class="f">Alerta urgente de pressão: contato em (min)<input class="in num" inputmode="numeric" data-bind="cfgc.paPrazoUrgenteMin" value="' + esc(d.paPrazoUrgenteMin) + '"></label><label class="f">Alerta de atenção: contato em (horas)<input class="in num" inputmode="numeric" data-bind="cfgc.paPrazoAtencaoH" value="' + esc(d.paPrazoAtencaoH) + '"></label></div></div>'
    + (I0 ? '' : cb('canalDuvidas', 'Permitir que as cidadãs enviem dúvidas pelo Portal', 'Vai para a fila de pedidos da unidade com prazo de 48 h; com sinal de alerta, prazo de 2 h.')
    + cb('mensagensGestacao', 'Enviar mensagens semanais de orientação às gestantes que autorizaram'))
    + cb('gravacaoPermitida', 'Permitir gravar teleconsultas', 'Desligado por padrão. Gravar exige consentimento de todos, RIPD atualizado e local definido para guardar as cópias.')
    + cb('exigir2fa', 'Exigir segundo fator (código do celular) de toda a equipe', 'Cada profissional ativa em Minha conta no próximo acesso.')
    + '<div class="grid g3" style="gap:10px"><label class="f">Controlador dos dados<input class="in" data-bind="cfgc.lgpdControlador" value="' + esc(d.lgpdControlador) + '"></label><label class="f">Encarregado (DPO)<input class="in" data-bind="cfgc.lgpdEncarregado" value="' + esc(d.lgpdEncarregado) + '"></label><label class="f">Contato do encarregado<input class="in" data-bind="cfgc.lgpdContato" value="' + esc(d.lgpdContato) + '" placeholder="e-mail ou telefone"></label></div>'
    + '<div class="erro" role="alert">' + esc((S.integRes || {}).cfgc || '') + '</div><div><button class="btn primary sm" type="submit">Salvar</button></div></form>'
    + '<div class="list" style="margin-top:8px">'
    + statusLinha('Segredos das integrações cifrados', Sg.segredosCifrados, Sg.segredosCifrados ? 'Senhas e tokens guardados com AES-256-GCM (CHAVE_SEGREDOS).' : 'Defina CHAVE_SEGREDOS no servidor para cifrar senhas e tokens no banco.')
    + statusLinha('Cópia de segurança cifrada', Sg.backupCifrado, Sg.backupCifrado ? 'Última: ' + (Sg.backupUltimo ? fmtDH(Sg.backupUltimo) : 'ainda não feita') + '.' : 'Defina CHAVE_BACKUP no servidor.')
    + statusLinha('Cópia fora do servidor', Sg.backupExterno && !Sg.backupExternoErro, Sg.backupExterno ? (Sg.backupExternoErro ? 'Falhou: ' + esc(Sg.backupExternoErro) : 'Última: ' + (Sg.backupExternoUltimo ? fmtDH(Sg.backupExternoUltimo) : 'ainda não feita') + '.') : 'Defina BACKUP_EXTERNO (pasta de rede ou disco do data center da prefeitura).')
    + '</div></section>';
}
const statusLinha = (t, ok, txt) => '<div class="item"><span class="tag ' + (ok ? 't-pec' : 't-alta') + '">' + (ok ? 'Ok' : 'Pendente') + '</span><div class="grow"><div class="t">' + esc(t) + '</div><div class="small muted">' + txt + '</div></div></div>';
async function salvarCfgCuidado() {
  const d = UI.draft.cfgc; S.integRes = Object.assign({}, S.integRes, { cfgc: '' });
  try { await api('PUT', 'integracoes/geral', { gravacaoPermitida: !!d.gravacaoPermitida, agendaModo: d.agendaModo, canalDuvidas: !!d.canalDuvidas, mensagensGestacao: !!d.mensagensGestacao, paPrazoUrgenteMin: d.paPrazoUrgenteMin, paPrazoAtencaoH: d.paPrazoAtencaoH, exigir2fa: !!d.exigir2fa, lgpdControlador: d.lgpdControlador, lgpdEncarregado: d.lgpdEncarregado, lgpdContato: d.lgpdContato }); toast('Configurações salvas.'); S.integ = null; UI.draft.cfgc = null; }
  catch (e) { S.integRes.cfgc = msgErro(e); }
  render();
}
async function carregarRnds() { try { S.rnds = await api('GET', 'rnds'); } catch (e) { S.rnds = { erro: msgErro(e) }; } scheduleRender(); }
function blocoRnds() {
  if (!S.rnds) { carregarRnds(); return '<section class="card"><h2>RNDS · Ministério da Saúde</h2><p class="muted">Carregando…</p></section>'; }
  const R = S.rnds; if (R.erro) return '<section class="card"><h2>RNDS · Ministério da Saúde</h2><div class="banner warn">' + esc(R.erro) + '</div></section>';
  const d = UI.draft.rnds || (UI.draft.rnds = { ambiente: R.ambiente, solicitante: R.solicitante || '', senha: '', perfilRati: R.perfis.RATI || '', perfilRacTc: R.perfis['RAC-TC'] || '' });
  const c = R.certificado || {};
  const ST = { pendente: ['t-agendado', 'Na fila'], enviado: ['t-pec', 'Enviado'], erro: ['t-alta', 'Erro (nova tentativa)'], recusado: ['t-urg', 'Recusado'], descartado: ['t-baixa', 'Descartado'] };
  return '<section class="card"><div class="row between"><h2>RNDS · Ministério da Saúde</h2><span class="tag ' + (R.configurado ? 't-pec' : 't-baixa') + '">' + (R.configurado ? 'Configurada · ' + (R.ambiente === 'producao' ? 'produção' : 'homologação') : 'Não configurada') + '</span></div>'
    + '<p class="small muted" style="margin:0">Envia à Rede Nacional de Dados em Saúde o registro de cada teleinterconsulta assinada (RATI) e de cada teleconsulta realizada (RAC-TC). Antes: credenciamento do município no Portal de Serviços do DATASUS, certificado digital e-CNPJ A1 e validação dos documentos em homologação.</p>'
    + '<form id="formrnds" class="stack"><div class="grid g2" style="gap:10px">'
    + '<label class="f">Ambiente<select class="in" data-bind="rnds.ambiente"><option value="homologacao"' + (d.ambiente !== 'producao' ? ' selected' : '') + '>Homologação</option><option value="producao"' + (d.ambiente === 'producao' ? ' selected' : '') + '>Produção</option></select></label>'
    + '<label class="f">Identificador do solicitante<input class="in num" data-bind="rnds.solicitante" value="' + esc(d.solicitante) + '"><span class="hint">Recebido no credenciamento.</span></label>'
    + '<label class="f">Perfil do RATI (URL)<input class="in" data-bind="rnds.perfilRati" value="' + esc(d.perfilRati) + '" placeholder="http://www.saude.gov.br/fhir/r4/StructureDefinition/…"></label>'
    + '<label class="f">Perfil do RAC-TC (URL)<input class="in" data-bind="rnds.perfilRacTc" value="' + esc(d.perfilRacTc) + '"></label>'
    + '<div class="f"><span>Certificado digital (.pfx)</span>' + (c.presente ? '<span class="small">' + (c.senhaOk ? '<span class="tag t-pec">Instalado</span>' : '<span class="tag t-alta">' + esc(c.erro || 'Senha incorreta') + '</span>') + '</span>' : '') + '<input class="in" type="file" accept=".pfx,.p12,application/x-pkcs12" data-act="rnds-cert" style="padding:9px"></div>'
    + '<label class="f">Senha do certificado<input class="in" type="password" autocomplete="new-password" data-bind="rnds.senha" value="' + esc(d.senha) + '" placeholder="' + (c.presente ? 'guardada (preencha só para trocar)' : '') + '"></label></div>'
    + '<div class="erro" role="alert">' + esc(R.msg || '') + '</div><div class="row"><button class="btn primary sm" type="submit">Salvar</button>' + (R.configurado ? '<button class="btn outline sm" type="button" data-act="rnds-testar">Testar autenticação</button><button class="btn ghost sm" type="button" data-act="rnds-processar">Enviar a fila agora</button>' : '') + '</div></form>'
    + (R.fila.length ? '<div class="tablebox" style="border:0"><table><thead><tr><th>Documento</th><th>Situação</th><th>Quando</th><th></th></tr></thead><tbody>' + R.fila.slice(0, 30).map(e => '<tr><td>' + esc(e.tipo) + ' <span class="small muted num">' + esc(e.ref) + '</span></td><td><span class="tag ' + (ST[e.status] || ST.pendente)[0] + '">' + (ST[e.status] || ST.pendente)[1] + '</span>' + (e.erro ? '<div class="small muted">' + esc(e.erro) + '</div>' : '') + '</td><td class="small">' + fmtDH(e.enviado || e.ultima || e.criado) + '</td><td>' + (['erro', 'recusado', 'descartado'].includes(e.status) ? '<button class="btn ghost sm" data-act="rnds-reenviar" data-id="' + e.id + '">Reenviar</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '')
    + '</section>';
}
async function salvarRnds() {
  const d = UI.draft.rnds;
  try { S.rnds = await api('PUT', 'rnds', { ambiente: d.ambiente, solicitante: d.solicitante, senha: d.senha || undefined, perfilRati: d.perfilRati, perfilRacTc: d.perfilRacTc }); d.senha = ''; toast('Configuração da RNDS salva.'); }
  catch (e) { S.rnds.msg = msgErro(e); }
  render();
}
async function enviarCertRnds(file) {
  if (!file) return;
  try { const r = await fetch('api/rnds/certificado', { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': 'application/x-pkcs12' }, body: file }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status); S.rnds = j; toast('Certificado instalado.'); }
  catch (e) { toast('Certificado não instalado: ' + e.message); }
  render();
}
function blocoGovbr(I) {
  const G = I.govbr || {};
  return '<section class="card"><div class="row between"><h2>Login gov.br</h2><span class="tag ' + (G.ativo ? 't-pec' : 't-baixa') + '">' + (G.ativo ? 'Ativo · ' + (G.ambiente === 'producao' ? 'produção' : 'homologação') : 'Não configurado') + '</span></div><p class="small muted" style="margin:0">Cidadãs e profissionais entram com a conta gov.br (o CPF identifica a pessoa). Exige a adesão do município ao Login Único no Portal de Serviços do Governo Federal; as credenciais vão nas variáveis GOVBR_CLIENT_ID e GOVBR_CLIENT_SECRET do servidor, com o endereço de retorno ' + esc((I.enderecoPublico || I.enderecoDetectado || 'https://…') + '/api/govbr/retorno') + '.</p></section>';
}
async function carregarFeriados() { try { S.feriados = await api('GET', 'feriados?ano=' + (UI.ferAno || new Date().getFullYear())); } catch (e) { S.feriados = { erro: msgErro(e) }; } scheduleRender(); }
function blocoFeriados() {
  if (!S.feriados) { carregarFeriados(); return ''; }
  const F = S.feriados; if (F.erro) return '';
  const ano = UI.ferAno || new Date().getFullYear();
  const d = UI.draft.fer || (UI.draft.fer = { data: '', nome: '', ibge: '', anual: true });
  const mun = {}; for (const u of Object.values(UNIDADES)) mun[u.ibge] = u.municipio;
  return '<section class="card"><div class="row between"><h2>Feriados ' + ano + '</h2><div class="row" style="gap:6px"><button class="btn ghost sm" data-act="fer-ano" data-v="' + (ano - 1) + '">‹ ' + (ano - 1) + '</button><button class="btn ghost sm" data-act="fer-ano" data-v="' + (ano + 1) + '">' + (ano + 1) + ' ›</button></div></div><p class="small muted" style="margin:0">A agenda não abre horários nos feriados. Os nacionais entram sozinhos; cadastre aqui os estaduais (Pernambuco) e os municipais.</p>'
    + '<div class="list">' + F.nacionais.map(f => '<div class="item"><span class="num small" style="min-width:84px">' + dataBR(f.data) + '</span><span class="grow">' + esc(f.nome) + '</span><span class="small muted">nacional</span></div>').join('')
    + F.cadastrados.map(f => '<div class="item"><span class="num small" style="min-width:84px">' + dataBR(f.data) + '</span><span class="grow">' + esc(f.nome) + '</span><span class="small muted">' + (f.ibge ? esc(mun[f.ibge] || f.ibge) : 'estadual') + (f.anual ? ' · todo ano' : '') + '</span><button class="btn ghost sm" data-act="fer-remover" data-id="' + f.id + '">Remover</button></div>').join('') + '</div>'
    + '<form id="formfer" class="row" style="gap:8px;align-items:flex-end"><label class="f">Data<input class="in" type="date" data-bind="fer.data" value="' + esc(d.data) + '"></label><label class="f" style="flex:1;min-width:160px">Nome<input class="in" data-bind="fer.nome" value="' + esc(d.nome) + '" placeholder="Ex.: Data Magna de Pernambuco"></label><label class="f">Onde<select class="in" data-bind="fer.ibge"><option value="">Todo o estado</option>' + Object.entries(mun).map(([k, n]) => '<option value="' + k + '"' + (d.ibge === k ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label><label class="check"><input type="checkbox" data-bind="fer.anual"' + (d.anual ? ' checked' : '') + '>Todo ano</label><button class="btn outline sm" type="submit">Cadastrar</button></form>'
    + (S.ferErro ? '<div class="erro" role="alert">' + esc(S.ferErro) + '</div>' : '') + '</section>';
}

/* Volta do login gov.br com erro */
(function () {
  try {
    const q = new URLSearchParams(location.search).get('govbr'); if (!q) return;
    S.loginErro = { erro: 'Não foi possível entrar com o gov.br. Tente de novo ou use a senha.', 'sem-cadastro': 'Seu CPF não tem cadastro no Portal. Procure a sua unidade de saúde para se cadastrar.', 'sem-cadastro-equipe': 'Este CPF não está cadastrado na equipe. Peça à administração para incluir o CPF na sua conta.' }[q] || '';
    history.replaceState(null, '', location.pathname + location.hash);
  } catch (e) {}
})();

/* ---------- Eventos deste módulo ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act, id = t.dataset.id, v = t.dataset.v;
  switch (act) {
    case 'cd-novo': UI.draft.cd = novoCuidado(id); render(); break;
    case 'cd-cancelar': UI.draft.cd = null; render(); break;
    case 'cd-editar': { const c = get('cuidados', id); if (c) { UI.draft.cd = editarCuidado(Object.assign({ id }, c)); render(); } break; }
    case 'cd-todos': UI.sel.cdTodos = id; render(); break;
    case 'sel-c3': e.preventDefault(); UI.sel.c3 = UI.sel.c3 === id ? null : id; render(); break;
    case 'desf-g': UI.draft.desfG = { pac: id, tipo: 'parto', data: isoHoje(), local: '', erro: '' }; render(); break;
    case 'desf-g-cancelar': UI.draft.desfG = null; render(); break;
    case 'notif-abrir': UI.sel.notif = id; UI.draft.notif = null; render(); break;
    case 'notif-fechar': UI.sel.notif = null; UI.draft.notif = null; render(); break;
    case 'notif-tipo': { const d = UI.draft.notif; if (d) { d.tipos = d.tipos.includes(v) ? d.tipos.filter(x => x !== v) : d.tipos.concat(v); render(); } break; }
    case 'notif-feita': await salvarNotificacao(id, true); break;
    case 'visita-abrir': UI.draft.visita = { pac: id, resultado: 'realizada' }; render(); break;
    case 'visita-cancelar': UI.draft.visita = null; render(); break;
    case 'visita-salvar': await salvarVisitaRapida(id, v); break;
    case 'duv-sinal': { const d = UI.draft.duv; if (d) { d.sinais = d.sinais.includes(v) ? d.sinais.filter(x => x !== v) : d.sinais.concat(v); render(); } break; }
    case 'duv-nova': S.duvEnviada = ''; render(); break;
    case 'rnds-testar': try { await api('POST', 'rnds/testar', {}); toast('Autenticação na RNDS funcionando.'); } catch (er) { toast(msgErro(er)); } break;
    case 'rnds-processar': try { const r = await api('POST', 'rnds/processar', {}); toast(r.enviados + ' documento(s) enviado(s).'); S.rnds = null; render(); } catch (er) { toast(msgErro(er)); } break;
    case 'rnds-reenviar': try { await api('POST', 'rnds/reenviar/' + id, {}); toast('Na fila para reenvio.'); setTimeout(() => { S.rnds = null; render(); }, 1500); } catch (er) { toast(msgErro(er)); } break;
    case 'fer-ano': UI.ferAno = +v; S.feriados = null; render(); break;
    case 'fer-remover': try { await api('DELETE', 'feriados/' + id); S.feriados = null; toast('Feriado removido.'); render(); } catch (er) { toast(msgErro(er)); } break;
    case 'usr-2fa-off': try { await api('DELETE', 'usuarios/' + id + '/2fa'); S.usuarios = null; toast('Segundo fator removido. A pessoa precisa entrar de novo.'); render(); } catch (er) { toast(msgErro(er)); } break;
  }
});
document.addEventListener('change', async e => {
  const t = e.target, act = t.dataset && t.dataset.act;
  if (act === 'colo-importar') { await importarColo(t.files && t.files[0]); t.value = ''; }
  else if (act === 'rnds-cert') { await enviarCertRnds(t.files && t.files[0]); t.value = ''; }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.act === 'rerender-in') { clearTimeout(t._rr); t._rr = setTimeout(() => { setBind(t.dataset.bind, t.value); render(); const el = document.querySelector('[data-bind="' + t.dataset.bind + '"]'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (er) {} } }, 500); } });
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'formcd') await salvarCuidado();
  else if (f.id === 'formdesfg') await salvarDesfechoGestacao();
  else if (f.id === 'formnotif') await salvarNotificacao(f.dataset.id, false);
  else if (f.id === 'formduv') await enviarDuvida();
  else if (f.id === 'formdir') await enviarDireitos();
  else if (f.id === 'formcfgc') await salvarCfgCuidado();
  else if (f.id === 'formrnds') await salvarRnds();
  else if (f.id === 'formfer') { const d = UI.draft.fer; S.ferErro = ''; try { await api('POST', 'feriados', { data: d.data, nome: d.nome, ibge: d.ibge || null, anual: !!d.anual }); UI.draft.fer = null; S.feriados = null; toast('Feriado cadastrado.'); } catch (er) { S.ferErro = msgErro(er); } render(); }
});
