'use strict';
/* Conecta Pajeú Mulher — ações e eventos */

/* ---------- Pedidos ---------- */
async function enviarNovo() {
  const d = UI.draft.novo; d.erros = {};
  if (!d.pac) d.erros.pac = 'Escolha a mulher.';
  if ((d.motivo || '').trim().length < 10) d.erros.motivo = 'Descreva em poucas palavras o que você precisa (pelo menos 10 letras).';
  if (!d.consent) d.erros.consent = 'Registre o consentimento da mulher antes de enviar.';
  if (S.enviandoAnexo) d.erros.consent = 'Espere o envio dos anexos terminar.';
  if (Object.keys(d.erros).length) { render(); return; }
  const ped = { pac: d.pac, linha: d.linha, motivo: d.motivo.trim(), risco: d.risco, vuln: d.vuln.slice(), consent: true, anexos: d.anexos.filter(a => a && a.id), status: 'fila', criadoEm: now(), criadoPor: S.eu.nome, un: UI.ubs };
  const id = 'r' + sid();
  const semConexao = !S.online;
  try { await put('pedidos', id, ped); } catch (e) { d.erros.consent = 'Não foi possível enviar: ' + msgErro(e); render(); return; }
  toast(semConexao ? 'Guardado no aparelho. Será enviado quando houver conexão.' : 'Pedido enviado para a fila regional.');
  UI.draft.novo = freshDraft().novo; saveUI(); go('enfermeira', 'inicio');
}
async function enviarAnexos(files) {
  const d = UI.draft.novo;
  if (!d.pac) { toast('Escolha a mulher antes de anexar.'); return; }
  if (!S.online) { toast('Anexos precisam de conexão com o servidor.'); return; }
  S.enviandoAnexo = true; render();
  for (const f of Array.from(files || []).slice(0, 5)) {
    try {
      const r = await fetch('api/anexos?pac=' + encodeURIComponent(d.pac) + '&nome=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status);
      d.anexos.push({ id: j.id, nome: j.nome, tipo: j.tipo });
    } catch (e) { toast('“' + f.name + '” não foi enviado: ' + e.message); }
  }
  S.enviandoAnexo = false; saveUI(); render();
}
async function agendar(id) {
  const p = get('pedidos', id); if (!p || p.status !== 'fila') return;
  const ag = UI.draft.ag[id] || {};
  const quando = ag.quando ? new Date(ag.quando).getTime() : 0;
  if (!ESPEC[ag.esp]) { toast('Escolha o especialista.'); return; }
  if (!quando || quando < now() - 5 * MIN) { toast('Escolha data e hora futuras.'); return; }
  const pac = S.data.pacientes[p.pac], un = UNIDADES[pac.un] || {}, esp = ESPEC[ag.esp];
  p.status = 'agendado'; p.esp = ag.esp; p.quando = quando;
  try { await put('pedidos', id, p, { exigirServidor: true }); } catch (e) { toast('Não foi possível agendar: ' + msgErro(e)); return; }
  api('POST', 'contato/' + p.pac + '/mensagem', { txt: 'Olá, ' + primeiroNome(pac.nome) + '. Sua consulta por vídeo com ' + esp.area.toLowerCase() + ' foi marcada para ' + fmtDH(quando) + ', na ' + (un.ubs || 'sua unidade') + '. A enfermeira vai estar com você. Por favor, confirme sua presença aqui no Portal.' }).catch(() => toast('Agendado, mas o aviso à mulher não foi enviado. Avise pela UBS.'));
  delete UI.draft.ag[id]; UI.sel.fila = null; toast('Agendado. A UBS e a mulher foram avisadas.'); render();
}
async function resolver(aid) {
  const a = get('alertas', aid); if (!a) return;
  const ds = UI.draft.desf[aid] || {};
  if (!ds.desfecho) { toast('Escolha o desfecho do contato.'); return; }
  try {
    await api('POST', 'contato/' + a.pac + '/registro', { canal: ds.canal || 'telefone', desfecho: ds.desfecho, alerta: aid });
    a.status = 'resolvido'; a.desfecho = ds.desfecho;
    await put('alertas', aid, a, { exigirServidor: true });
  } catch (e) { toast('Não foi possível registrar: ' + msgErro(e)); return; }
  delete UI.draft.desf[aid]; saveUI();
  if (ds.desfecho === 'Teleinterconsulta pedida') { UI.draft.novo = Object.assign(freshDraft().novo, { pac: a.pac, linha: 'pn', risco: a.nivel === 'urgente' ? 'alto' : 'medio', motivo: 'Alerta de pressão ' + a.s + '/' + a.d + (a.sintoma ? ' com ' + a.sintoma.toLowerCase() : '') + '. ' }); go('enfermeira', 'novo'); return; }
  toast('Contato registrado.'); render();
}

/* ---------- Cadastro da mulher ---------- */
async function salvarPaciente() {
  const d = UI.draft.pac; d.erro = '';
  const cns = d.cns.replace(/\D/g, ''), cpf = d.cpf.replace(/\D/g, '');
  if (d.nome.trim().split(/\s+/).length < 2) d.erro = 'Informe o nome completo.';
  else if (!d.nasc) d.erro = 'Informe a data de nascimento.';
  else if (!cns && !cpf) d.erro = 'Informe o CNS ou o CPF.';
  else if (cns && !cnsValido(cns)) d.erro = 'CNS inválido: confira os 15 números.';
  else if (cpf && !cpfValido(cpf)) d.erro = 'CPF inválido.';
  else if (d.tel && !telDig(d.tel)) d.erro = 'Celular inválido: use DDD + número.';
  else if (d.gestante && !d.dum) d.erro = 'Informe a DUM da gestante.';
  if (d.erro) { render(); return; }
  const id = d.id || 'p' + sid();
  const atual = d.id ? get('pacientes', d.id) || {} : {};
  const doc = Object.assign({}, atual, { nome: d.nome.trim(), nomeSocial: (d.nomeSocial || '').trim() || null, racaCor: d.racaCor || null, comunidade: d.comunidade || null, deficiencia: !!d.deficiencia, nasc: d.nasc, cns, cpf, tel: telDig(d.tel), local: d.local.trim(), un: d.id ? atual.un : UI.ubs, gestante: d.gestante ? Object.assign({}, atual.gestante && atual.gestante.desfecho ? { desfecho: atual.gestante.desfecho } : {}, { dum: new Date(d.dum + 'T12:00:00').getTime(), risco: d.risco, motivo: d.motivo.trim() }) : null, monitorarPA: d.monitorarPA, coloDeMae: d.gestante && d.coloDeMae, autoriza: d.autoriza, lgpd: d.lgpd, microarea: d.microarea || null });
  try { await put('pacientes', id, doc, { exigirServidor: true }); }
  catch (e) { d.erro = msgErro(e); render(); return; }
  if (d.solicitacao) { const x = get('solicitacoes', d.solicitacao); if (x) put('solicitacoes', d.solicitacao, Object.assign(x, { pac: id, status: x.status === 'nova' ? 'em_contato' : x.status }), { exigirServidor: true }).catch(() => {}); }
  UI.draft.pac = null; UI.sel.pac = id; saveUI(); toast('Cadastro salvo.'); render();
}

/* ---------- Contato ---------- */
async function enviarMensagem(pac) {
  const txt = (UI.draft.msg[pac] || '').trim(); if (!txt) return;
  try { await api('POST', 'contato/' + pac + '/mensagem', { txt }); UI.draft.msg[pac] = ''; saveUI(); toast('Mensagem enviada pelo Portal.'); }
  catch (e) { toast('Não foi possível enviar: ' + msgErro(e)); }
  render();
}
async function abrirVideo(pac) {
  const w = window.open('', '_blank');
  try { const r = await api('POST', 'contato/' + pac + '/video', {}); if (w) w.location = r.link; toast('Teleconsulta aberta. A mulher recebeu o aviso no Portal. Para avisar por SMS ou WhatsApp, use Teleconsultas > Reenviar convite.'); S.salas = null; }
  catch (e) { if (w) w.close(); toast('Não foi possível abrir a teleconsulta: ' + msgErro(e)); }
}
async function registrarContato() {
  const r = UI.draft.reg, m = UI.modal;
  if (!r.desfecho) { r.erro = 'Escolha o desfecho.'; render(); return; }
  try { await api('POST', 'contato/' + m.pac + '/registro', { canal: r.canal, desfecho: r.desfecho, obs: r.obs, alerta: m.alerta }); }
  catch (e) { r.erro = msgErro(e); render(); return; }
  UI.modal = null; UI.draft.reg = freshDraft().reg; toast('Contato registrado.'); render();
}
async function gerarConvite(pac) {
  try { const r = await api('POST', 'pacientes/' + pac + '/convite', {}); UI.modal = { tipo: 'convite', pac, codigo: r.codigo, expira: r.expira }; }
  catch (e) { toast(msgErro(e)); }
  render();
}

/* ---------- Pedidos das mulheres, exames e unidade móvel ---------- */
async function solAtualizar(id, mudanca) {
  const x = get('solicitacoes', id); if (!x) return;
  try { await put('solicitacoes', id, Object.assign(x, mudanca), { exigirServidor: true }); } catch (e) { toast(msgErro(e)); }
  render();
}
async function salvarExame() {
  const d = UI.draft.ex; d.erro = '';
  if (!d.data) { d.erro = 'Informe a data do exame.'; render(); return; }
  if (S.enviandoAnexo) { d.erro = 'Espere o envio do laudo terminar.'; render(); return; }
  const id = d.id || 'e' + sid();
  if (d.tipo === 'dnahpv' && d.hpv) { d.conclusao = d.hpv === 'negativo' ? 'normal' : d.hpv === 'invalido' ? 'inconclusivo' : 'alterado'; } else d.hpv = null;
  try { await put('exames', id, { pac: d.pac, tipo: d.tipo, data: d.data, conclusao: d.conclusao, hpv: d.hpv || null, resultado: d.resultado, orientacao: d.orientacao, liberado: d.conclusao !== 'aguardando' && !!d.liberado, anexo: d.anexo }, { exigirServidor: true }); }
  catch (e) { d.erro = msgErro(e); render(); return; }
  toast(d.liberado && d.conclusao !== 'aguardando' ? 'Exame salvo e liberado no Portal da Mulher.' : 'Exame salvo.');
  UI.draft.ex = null; render();
}
async function anexoExame(file) {
  const d = UI.draft.ex; if (!file || !d) return;
  if (!S.online) { toast('O laudo precisa de conexão com o servidor.'); return; }
  S.enviandoAnexo = true; render();
  try {
    const r = await fetch('api/anexos?pac=' + encodeURIComponent(d.pac) + '&nome=' + encodeURIComponent(file.name), { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status);
    d.anexo = { id: j.id, nome: j.nome, tipo: j.tipo };
  } catch (e) { toast('O laudo não foi enviado: ' + e.message); }
  S.enviandoAnexo = false; render();
}
async function salvarAcao() {
  const d = UI.draft.acao; d.erro = '';
  const id = d.id || 'ac' + sid();
  const atual = d.id ? get('acoes', d.id) || {} : {};
  try { await put('acoes', id, Object.assign({}, atual, { data: d.data, hora: d.hora, ibge: d.ibge, local: d.local, servicos: d.servicos, vagas: d.vagas, publico: d.publico, obs: d.obs, status: d.status || 'agendada' }), { exigirServidor: true }); }
  catch (e) { d.erro = msgErro(e); render(); return; }
  UI.draft.acao = null; toast('Ação salva. Ela já aparece para as mulheres do município.'); render();
}
async function enviarPedido(f, tipo) {
  const d = UI.draft.sol; S.solErro = '';
  try {
    if (tipo === 'publico') await api('POST', 'publico/solicitacao', { un: d.un, nome: d.nome, nasc: d.nasc, tel: d.tel, assunto: f.dataset.sigiloso ? 'violencia' : d.assunto, obs: d.obs, horario: d.horario, sigiloso: !!f.dataset.sigiloso, lgpd: d.lgpd, site: f.elements.site ? f.elements.site.value : '' });
    else if (tipo === 'portal') await api('POST', 'portal/solicitacao', { assunto: d.assunto, obs: d.obs, horario: d.horario });
    else await api('POST', 'portal/solicitacao', { assunto: 'violencia', sigiloso: true, telSeguro: d.tel, horario: d.horario });
    S.solEnviada = true; UI.draft.sol = freshDraft().sol;
    if (tipo !== 'publico') await carregarPortal().catch(() => {});
  } catch (e) { S.solErro = msgErro(e); }
  render(); window.scrollTo(0, 0);
}
async function inscreverPublico(f) {
  const id = f.dataset.id, d = UI.draft.insc[id];
  try { await api('POST', 'publico/acao/' + id + '/inscrever', { nome: d.nome, tel: d.tel, lgpd: d.lgpd, site: f.elements.site ? f.elements.site.value : '' }); UI.draft.insc[id] = { ok: true }; carregarPublico(); }
  catch (e) { d.erro = msgErro(e); }
  render();
}

/* ---------- Gestão ---------- */
async function criarUsuario() {
  const d = UI.draft.usr; S.usrErro = '';
  const corpo = { nome: d.nome.trim(), login: d.login.trim().toLowerCase(), perfil: d.perfil, senha: d.senha, cns: d.cns, cpf: d.cpf, cbo: d.cbo, area: d.area, vinculo: d.vinculo, linhas: d.linhas, telefone: d.telefone, unidade: ['supervisor', 'medico', 'enfermeira', 'dentista', 'emulti', 'tecenf', 'saudebucal', 'recepcao', 'acs', 'ace'].includes(d.perfil) ? d.unidade : null, microarea: d.microarea, municipio: d.municipio };
  try {
    const u = await api('POST', 'usuarios', corpo);
    S.usrMsg = '<b>Profissional cadastrado: ' + esc(u.login) + '</b><span>Senha provisória: <b class="num">' + esc(d.senha) + '</b>. Entregue à pessoa por um canal seguro; ela troca no primeiro acesso.</span>';
    UI.draft.usr = freshDraft().usr; saveUI(); S.usuarios = null;
  } catch (e) { S.usrErro = msgErro(e); }
  render();
}
async function usuarioAcao(id, corpo, txtOk) {
  try { const u = await api('PUT', 'usuarios/' + id, corpo); S.usrMsg = txtOk(u); S.usuarios = null; }
  catch (e) { S.usrMsg = '<b>Não foi possível:</b> ' + esc(msgErro(e)); }
  render();
}
async function salvarUsuarioEd() {
  const d = UI.draft.usrEd; d.erro = '';
  try { await api('PUT', 'usuarios/' + d.id, { dados: { nome: d.nome, perfil: d.perfil, unidade: ['supervisor', 'medico', 'enfermeira', 'dentista', 'emulti', 'tecenf', 'saudebucal', 'recepcao', 'acs', 'ace'].includes(d.perfil) ? d.unidade : null, cns: d.cns, cpf: d.cpf, cbo: d.cbo, area: d.area, vinculo: d.vinculo, linhas: d.linhas, telefone: d.telefone, microarea: d.microarea, municipio: d.municipio } }); UI.modal = null; S.usuarios = null; toast('Cadastro atualizado.'); }
  catch (e) { d.erro = msgErro(e); }
  render();
}
async function salvarUnidade(editar) {
  const d = editar ? UI.draft.unEd : UI.draft.un; d.erro = '';
  try {
    if (editar) await api('PUT', 'unidades/' + d.id, { nome: d.nome, municipio: d.municipio, ibge: d.ibge, cnes: d.cnes, ine: d.ine, telefone: d.telefone, ativo: d.ativo !== false });
    else await api('POST', 'unidades', d);
    await carregarConfig(); aplicarPerfil();
    if (editar) UI.modal = null; else UI.draft.un = freshDraft().un;
    S.integ = null; toast('Unidade salva.');
  } catch (e) { d.erro = msgErro(e); }
  saveUI(); render();
}
async function salvarIntegracao(tipo, ibge) {
  const d = UI.draft.integ; S.integRes = S.integRes || {};
  try {
    if (tipo === 'geral') { await api('PUT', 'integracoes/geral', { servico: d.servico, enderecoPublico: d.enderecoPublico }); S.integRes.geral = ''; }
    else if (tipo === 'ledi') { await api('PUT', 'integracoes/ledi', { cnpj: d.cnpj, razaoSocial: d.razaoSocial, contraChave: d.contraChave }); S.integRes.ledi = ''; }
    else { const pd = d.pec[ibge]; const r = await api('PUT', 'integracoes/pec/' + ibge, pd); S.integRes['pec' + ibge] = { ok: true, txt: 'Configuração salva.' + (r.aviso ? ' ' + r.aviso : '') }; }
    await carregarConfig(); S.integ = null; toast('Configuração salva.');
  } catch (e) { if (tipo === 'pec') S.integRes['pec' + ibge] = { ok: false, txt: msgErro(e) }; else S.integRes[tipo] = msgErro(e); }
  render();
}
async function pecTestar(ibge) {
  S.integRes = S.integRes || {}; S.integRes['pec' + ibge] = { ok: true, txt: 'Testando…' }; render();
  try { const r = await api('POST', 'integracoes/pec/' + ibge + '/testar', {}); S.integRes['pec' + ibge] = r.ok ? { ok: true, txt: 'Conexão e login no PEC funcionando (HTTP ' + r.http + ').' } : { ok: false, txt: 'Falhou: ' + (r.erro || 'HTTP ' + r.http) }; }
  catch (e) { S.integRes['pec' + ibge] = { ok: false, txt: msgErro(e) }; }
  render();
}

/* ---------- Portal (cidadã) ---------- */
async function entrarPortal(f) {
  S.loginErro = '';
  try { const r = await api('POST', 'portal/entrar', { documento: f.elements.documento.value, senha: f.elements.senha.value }); await aposEntrar(r.usuario); }
  catch (e) { S.loginErro = msgErro(e); render(); }
}
async function ativarPortal(f) {
  const e = f.elements; S.loginErro = '';
  if (e.senha.value.length < 6) S.loginErro = 'A senha precisa de pelo menos 6 caracteres.';
  else if (e.senha.value !== e.senha2.value) S.loginErro = 'As duas senhas não são iguais.';
  if (S.loginErro) { render(); return; }
  try { const r = await api('POST', 'portal/ativar', { documento: e.documento.value, nascimento: e.nascimento.value, codigo: e.codigo.value, senha: e.senha.value }); await aposEntrar(r.usuario); }
  catch (er) { S.loginErro = msgErro(er); render(); }
}
async function enviarPortalMsg() {
  const txt = (UI.draft.portalMsg || '').trim(); if (!txt) return;
  try { await api('POST', 'portal/mensagem', { txt }); UI.draft.portalMsg = ''; saveUI(); await carregarPortal(); }
  catch (e) { toast('Não foi possível enviar: ' + msgErro(e)); }
  render(); const i = document.getElementById('pmsg'); if (i) i.focus();
}
async function enviarPA() {
  const d = UI.draft.pa; S.paErro = ''; S.paRes = null;
  const s = parseInt(d.s, 10), di = parseInt(d.d, 10);
  if (!s || !di) { S.paErro = 'Preencha os dois números.'; render(); return; }
  try { S.paRes = await api('POST', 'portal/pressao', { s, d: di, sintomas: d.sint }); UI.draft.pa = freshDraft().pa; saveUI(); await carregarPortal(); }
  catch (e) { S.paErro = msgErro(e); }
  render();
}

/* ---------- Arquivos ---------- */
async function salvarArquivo() {
  const m = UI.modal; const data = conteudoModal(); if (!data) return;
  const nome = (m.aba === 'fhir' ? 'fhir-' : 'ledi-ficha-') + m.id + '.json';
  try {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const el = document.createElement('a'); el.href = url; el.download = nome; document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (e) { toast('Não foi possível baixar. Use “Copiar”.'); }
}
async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); toast('Copiado.'); }
  catch (er) { const pre = document.querySelector('pre.code'); if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } toast('Selecione e copie pelo aparelho.'); }
}

/* ====================== Eventos ====================== */
function setBind(path, val) {
  const parts = path.split('.'); let o = UI.draft;
  for (let i = 0; i < parts.length - 1; i++) { if (o[parts[i]] == null) o[parts[i]] = {}; o = o[parts[i]]; }
  o[parts[parts.length - 1]] = val;
}
let saveT = null; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(saveUI, 400); };

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset && t.dataset.bind && t.type !== 'checkbox') {
    setBind(t.dataset.bind, t.value); saveSoon();
    if (t.dataset.live === 'busca') { const el = document.getElementById('buscares'); if (el) el.innerHTML = buscaRes(pacsDaUnidade(), t.value, 'escolher-pac'); }
    if (t.dataset.live === 'unidades') { const el = document.getElementById('unlista'); if (el) el.innerHTML = listaUnidades(S.eu && S.portal ? S.portal.unidade.id : null); }
    if (t.dataset.live === 'lista') { const el = document.getElementById('listares'); if (el) el.innerHTML = buscaRes(pacsDaUnidade(), t.value, 'sel-pac'); }
  }
});
// tema claro/escuro: a página redesenha quando a escolha muda (aqui, em outra aba ou no aparelho)
window.addEventListener('temamudou', () => { try { render(); } catch (e) {} });
document.addEventListener('change', async e => {
  if (e.target.name === 'escolha-tema' && window.TEMA) { TEMA.definir(e.target.value); return; }
  const t = e.target, act = t.dataset && t.dataset.act;
  if (t.dataset && t.dataset.bind) {
    if (t.type === 'checkbox') { setBind(t.dataset.bind, t.checked); saveSoon(); render(); return; }
    if (t.tagName === 'SELECT') { setBind(t.dataset.bind, t.value); saveSoon(); }
  }
  if (!act) return;
  if (act === 'rolesel') go(t.value);
  else if (act === 'rerender') { setBind(t.dataset.bind, t.value); render(); }
  else if (act === 'ubs') { UI.ubs = t.value; UI.sel.pac = null; UI.sel.conv = null; UI.draft.novo = freshDraft().novo; UI.draft.pac = null; saveUI(); render(); }
  else if (act === 'esp') { UI.esp = t.value; UI.sel.atend = null; saveUI(); render(); }
  else if (act === 'vuln') { const d = UI.draft.novo; d.vuln = t.checked ? Array.from(new Set(d.vuln.concat(t.dataset.v))) : d.vuln.filter(x => x !== t.dataset.v); saveSoon(); }
  else if (act === 'consent') { UI.draft.novo.consent = t.checked; if (t.checked && UI.draft.novo.erros) delete UI.draft.novo.erros.consent; saveSoon(); }
  else if (act === 'anexo') { await enviarAnexos(t.files); }
  else if (act === 'ex-anexo') { await anexoExame(t.files && t.files[0]); }
  else if (act === 'ct-audio') { await audioConteudo(t.files && t.files[0]); t.value = ''; }
  else if (act === 'filtro') { UI[t.dataset.k] = t.value; UI.sel.fila = null; saveUI(); render(); }
  else if (act === 'modelo') { const p = pacById(t.dataset.id); const m = modelosMsg(p).find(x => x[0] === t.value); if (m) { UI.draft.msg[p.id] = m[2]; render(); const ta = document.getElementById('msg-' + p.id); if (ta) ta.focus(); } }
  else if (act === 'cache-pessoal') { definirCachePessoal(t.checked); if (t.checked) salvarCache(); toast(t.checked ? 'Os dados ficam cifrados neste aparelho para uso sem internet.' : 'Os dados não ficam mais guardados depois de fechar o navegador.'); }
  else if (act === 'pa-sint') { const d = UI.draft.pa; d.sint = t.checked ? Array.from(new Set(d.sint.concat(t.dataset.v))) : d.sint.filter(x => x !== t.dataset.v); }
});
document.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault();
  const b = f.querySelector('button[type=submit]'); const rotulo = b ? b.textContent : '';
  if (b) { b.disabled = true; b.textContent = 'Aguarde…'; }
  try {
    if (f.id === 'formlogin') await entrar(f.elements.login.value, f.elements.senha.value);
    else if (f.id === 'formlogin2fa') await entrar(S.loginCodigo.login, S.loginCodigo.senha, f.elements.codigo.value);
    else if (f.id === 'formtfa') { try { await api('POST', 'eu/2fa/ativar', { codigo: f.elements.codigo.value }); S.tfa = null; const r = await api('GET', 'eu'); S.eu = r.usuario; lsSet(LS_EU, S.eu); toast('Segundo fator ativado.'); } catch (er) { S.tfa.erro = msgErro(er); } render(); }
    else if (f.id === 'formtfaoff') { try { await api('POST', 'eu/2fa/desativar', { senha: f.elements.senha.value }); S.tfa = null; const r = await api('GET', 'eu'); S.eu = r.usuario; lsSet(LS_EU, S.eu); toast('Segundo fator desativado.'); } catch (er) { S.tfa.erro = msgErro(er); } render(); }
    else if (f.id === 'formportal') await entrarPortal(f);
    else if (f.id === 'formativar') await ativarPortal(f);
    else if (f.id === 'formsenha') await trocarSenha(f);
    else if (f.id === 'formusuario') await criarUsuario();
    else if (f.id === 'formusrEd') await salvarUsuarioEd();
    else if (f.id === 'formun') await salvarUnidade(false);
    else if (f.id === 'formunEd') await salvarUnidade(true);
    else if (f.id === 'formgeral') await salvarIntegracao('geral');
    else if (f.id === 'formct') await salvarConteudo();
    else if (f.id === 'formledi') await salvarIntegracao('ledi');
    else if (f.dataset.form === 'pec') await salvarIntegracao('pec', f.dataset.ibge);
    else if (f.id === 'formnovo') await enviarNovo();
    else if (f.id === 'formpac') await salvarPaciente();
    else if (f.id === 'formsoap') { const id = UI.sel.atend; if (id) await assinar(id); }
    else if (f.id === 'formmsg') await enviarMensagem(f.dataset.id);
    else if (f.id === 'formreg') await registrarContato();
    else if (f.id === 'formportalmsg') { const v = (document.getElementById('pmsg') || {}).value; if (v != null) UI.draft.portalMsg = v; await enviarPortalMsg(); }
    else if (f.id === 'formpa') await enviarPA();
    else if (f.id === 'formpedido') await enviarPedido(f, 'publico');
    else if (f.id === 'formpedidoportal') await enviarPedido(f, 'portal');
    else if (f.id === 'formsigiloso') await enviarPedido(f, 'sigiloso');
    else if (f.dataset.form === 'insc') await inscreverPublico(f);
    else if (f.id === 'formexame') await salvarExame();
    else if (f.id === 'formacao') await salvarAcao();
  } finally { if (b && b.isConnected) { b.disabled = false; b.textContent = rotulo; } }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('tr.rowbtn')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape' && UI.modal) { UI.modal = null; render(); }
});
// Página inicial de cada lado: Portal (público ou logado) ou a primeira tela do perfil da equipe
function irInicio() {
  UI.modal = null; UI.artigo = null;
  if (S.eu && S.eu.perfil === 'cidada') {
    UI.portalAba = 'inicio'; UI.pedirModo = ''; UI.remarcando = null; UI.cancelando = null; UI.vagaSel = null;
    S.paRes = null; S.solEnviada = false; S.solErro = '';
    try { history.replaceState(null, '', '#portal'); } catch (er) {}
    saveUI(); render(); window.scrollTo(0, 0); return;
  }
  if (S.eu) return go(UI.role, viewsDe(UI.role)[0][0]);
  S.loginModo = 'paciente'; S.loginErro = ''; S.solEnviada = false; S.solErro = '';
  carregarPublico();
  try { history.replaceState(null, '', '#portal'); } catch (er) {}
  render(); window.scrollTo(0, 0);
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act, v = t.dataset.v, id = t.dataset.id;
  if (t.tagName === 'A' && act === 'inicio') e.preventDefault();
  if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'button')) return;
  switch (act) {
    case 'login-modo':
      S.loginModo = v; S.loginErro = ''; S.solEnviada = false; S.solErro = ''; UI.artigo = null;
      if (v !== 'equipe') carregarPublico();
      try { history.replaceState(null, '', v === 'equipe' ? '#equipe' : v === 'paciente' ? '#portal' : '#portal-' + v); } catch (er) {}
      render(); window.scrollTo(0, 0); break;
    case 'inicio': irInicio(); break;
    case 'artigo': UI.artigo = v || null; render(); window.scrollTo(0, 0); break;
    case 'saiba-tema': UI.temaSaiba = v || ''; render(); break;
    case 'artigo-portal': UI.portalAba = 'saiba'; UI.artigo = v; render(); window.scrollTo(0, 0); break;
    case 'portal-pedir': UI.draft.sol = Object.assign(freshDraft().sol, { assunto: v }); S.solEnviada = false; UI.pedirModo = ''; UI.portalAba = 'pedir'; render(); window.scrollTo(0, 0); break;
    case 'sair-rapido': sairRapido(); break;
    case 'portal-inscrever': case 'portal-desinscrever':
      try { await api('POST', 'portal/acao/' + id + '/' + (act === 'portal-inscrever' ? 'inscrever' : 'cancelar'), {}); await carregarPortal(); toast(act === 'portal-inscrever' ? 'Inscrição feita. Você recebe um lembrete antes.' : 'Inscrição cancelada.'); } catch (er) { toast(msgErro(er)); }
      render(); break;
    case 'insc-abrir': UI.draft.insc[id] = { nome: '', tel: '', lgpd: false }; render(); break;
    case 'sol-ligou': { const x = S.data.solicitacoes[id]; if (x && x.status === 'nova') setTimeout(() => solAtualizar(id, { status: 'em_contato' }), 300); break; }
    case 'sol-contato': await solAtualizar(id, { status: 'em_contato', desfecho: (UI.draft.solDesf[id] || '').trim() }); break;
    case 'sol-encaminhar': await solAtualizar(id, { status: 'encaminhada', desfecho: (UI.draft.solDesf[id] || '').trim() || 'Encaminhado pelo ACS' }); delete UI.draft.solDesf[id]; toast('Encaminhado à unidade. A cidadã foi avisada.'); break;
    case 'sol-resolver': { const ds = (UI.draft.solDesf[id] || '').trim(); if (!ds) { toast('Escreva o desfecho antes de resolver.'); break; } await solAtualizar(id, { status: 'resolvida', desfecho: ds }); delete UI.draft.solDesf[id]; break; }
    case 'sol-cadastrar': { const x = S.data.solicitacoes[id]; UI.draft.pac = Object.assign(rascunhoPaciente(null), { nome: x.nome, nasc: x.nasc || '', tel: fmtTel(x.tel), solicitacao: id }); UI.sel.pac = null; go('enfermeira', 'mulheres'); break; }
    case 'ver-resolvidas': UI.sel.resolvidas = !UI.sel.resolvidas; render(); break;
    case 'ver-inscritas': UI.sel.inscritas = UI.sel.inscritas === id ? null : id; render(); break;
    case 'novo-exame': UI.draft.ex = { id: null, pac: id, tipo: 'dnahpv', data: dataInput(now()), conclusao: 'aguardando', resultado: '', orientacao: '', liberado: false, anexo: null, erro: '' }; render(); break;
    case 'editar-exame': { const e2 = S.data.exames[id]; UI.draft.ex = Object.assign({ id, erro: '' }, clone(e2)); render(); break; }
    case 'cancelar-exame': UI.draft.ex = null; render(); break;
    case 'ex-tirar-anexo': UI.draft.ex.anexo = null; render(); break;
    case 'nova-acao': UI.draft.acao = rascunhoAcao(null); render(); break;
    case 'editar-acao': UI.draft.acao = rascunhoAcao(Object.assign({ id }, S.data.acoes[id])); render(); window.scrollTo(0, 0); break;
    case 'cancelar-acao-form': UI.draft.acao = null; render(); break;
    case 'acao-servico': { const d = UI.draft.acao; d.servicos = d.servicos.includes(v) ? d.servicos.filter(x => x !== v) : d.servicos.concat(v); render(); break; }
    case 'cancelar-acao':
      if (S.confirmCanc !== id) { S.confirmCanc = id; render(); break; }
      S.confirmCanc = null;
      try { const a = get('acoes', id); await put('acoes', id, Object.assign(a, { status: 'cancelada' }), { exigirServidor: true }); toast('Ação cancelada.'); } catch (er) { toast(msgErro(er)); }
      render(); break;
    case 'tentar': initStore(); break;
    case 'role': go(v); break;
    case 'view': go(UI.role, v); break;
    case 'ir': { const [r, vw] = v.split('-'); go(r, vw); break; }
    case 'modo-tema': if (window.TEMA) TEMA.alternar(); break;
    case 'conta': S.senhaErro = ''; S.tfa = null; UI.modal = { tipo: 'conta' }; render(); break;
    case 'sair': await sair(); break;
    case 'login-cancelar-2fa': S.loginCodigo = null; S.loginErro = ''; render(); break;
    case 'tfa-preparar': try { const r = await api('POST', 'eu/2fa/preparar', {}); S.tfa = Object.assign({}, S.tfa, { prep: r, erro: '' }); } catch (er) { S.tfa = Object.assign({}, S.tfa, { erro: msgErro(er) }); } render(); break;
    case 'fechar': UI.modal = null; render(); break;
    case 'fechar-fundo': if (e.target === t) { UI.modal = null; render(); } break;
    case 'set-novo': UI.draft.novo[t.dataset.k] = v; saveSoon(); render(); break;
    case 'escolher-pac': UI.draft.novo.pac = id; UI.draft.novo.busca = ''; if (UI.draft.novo.erros) delete UI.draft.novo.erros.pac; { const pc = S.data.pacientes[id]; if (pc && pc.gestante) { UI.draft.novo.linha = 'pn'; UI.draft.novo.risco = pc.gestante.risco === 'alto' ? 'alto' : 'medio'; } } saveSoon(); render(); break;
    case 'trocar-pac': UI.draft.novo.pac = ''; UI.draft.novo.anexos = []; render(); break;
    case 'tirar-anexo': UI.draft.novo.anexos.splice(+v, 1); saveSoon(); render(); break;
    case 'novo-para': UI.draft.novo = Object.assign(freshDraft().novo, { pac: id }); { const pc = S.data.pacientes[id]; if (pc && pc.gestante) { UI.draft.novo.linha = 'pn'; UI.draft.novo.risco = pc.gestante.risco === 'alto' ? 'alto' : 'medio'; } } go('enfermeira', 'novo'); break;
    case 'nova-mulher': UI.draft.pac = rascunhoPaciente(null); UI.sel.pac = null; go('enfermeira', 'mulheres'); break;
    case 'editar-pac': UI.draft.pac = rascunhoPaciente(Object.assign({ id }, S.data.pacientes[id])); render(); break;
    case 'cancelar-pac': UI.draft.pac = null; saveUI(); render(); break;
    case 'sel-pac': if (pedirMotivo(id, 'sel')) break; UI.sel.pac = id; UI.draft.pac = null; logar('Abriu a ficha', id); render(); break;
    case 'abrir-ficha': if (pedirMotivo(id, 'abrir')) break; UI.sel.pac = id; UI.draft.pac = null; logar('Abriu a ficha', id); go('enfermeira', 'mulheres'); break;
    case 'motivo-ok': { const m = UI.modal; const mot = (document.querySelector('input[name="motivo-acesso"]:checked') || {}).value; if (!m || !mot) { toast('Escolha o motivo.'); break; } const det = (document.getElementById('motivo-detalhe') || {}).value || ''; MOTIVO_ACESSO[m.pac] = mot; UI.modal = null; UI.sel.pac = m.pac; UI.draft.pac = null; if (S.eu && S.online) api('POST', 'auditoria', { acao: 'Abriu a ficha', pac: m.pac, motivo: mot, detalhe: det }).catch(() => {}); if (m.depois === 'abrir') go('enfermeira', 'mulheres'); else render(); break; }
    case 'abrir-conversa': UI.sel.conv = id; go('enfermeira', 'mensagens'); break;
    case 'sel-conv': UI.sel.conv = id; logar('Abriu a conversa', id); render(); break;
    case 'conversa-lida': try { await api('POST', 'contato/' + id + '/lida', {}); } catch (er) { toast(msgErro(er)); } render(); break;
    case 'resolver': await resolver(id); break;
    case 'contato-ext': {
      UI.draft.reg = { canal: t.dataset.canal, desfecho: t.dataset.desfecho || '', obs: '', erro: '' };
      const al = t.dataset.alerta;
      setTimeout(() => { UI.modal = { tipo: 'registro', pac: id, alerta: al }; render(); }, 400);
      break;
    }
    case 'registrar-contato': UI.draft.reg = { canal: 'presencial', desfecho: '', obs: '', erro: '' }; UI.modal = { tipo: 'registro', pac: id, alerta: t.dataset.alerta }; render(); break;
    case 'video': await abrirVideo(id); break;
    case 'convite': await gerarConvite(id); break;
    case 'bloquear-portal':
      if (S.confirmBloq !== id) { S.confirmBloq = id; t.textContent = 'Confirmar bloqueio'; t.classList.add('danger'); break; }
      S.confirmBloq = null;
      try { await api('POST', 'pacientes/' + id + '/portal', {}); toast('Acesso ao Portal bloqueado.'); } catch (er) { toast(msgErro(er)); }
      render(); break;
    case 'copiar-texto': await copiar(v); break;
    case 'sel-fila': UI.sel.fila = id; render(); break;
    case 'agendar': t.disabled = true; await agendar(id); break;
    case 'atender': UI.sel.atend = id; logar('Abriu o atendimento', S.data.pedidos[id] && S.data.pedidos[id].pac); go('especialista', 'atendimento'); break;
    case 'sala': logar('Entrou na sala de vídeo da teleinterconsulta', S.data.pedidos[id] && S.data.pedidos[id].pac); break;
    case 'ver-interop': abrirInterop(id, 'ledi'); break;
    case 'aba': UI.modal.aba = v; if (v === 'ledi') carregarPrevia(UI.modal.id); render(); break;
    case 'enviar-pec': t.disabled = true; t.textContent = 'Enviando…'; await enviarPec(id); break;
    case 'enviar-fhir': t.disabled = true; t.textContent = 'Enviando…'; await enviarFhir(id); break;
    case 'copiar': await copiar(conteudoModal()); break;
    case 'baixar': await salvarArquivo(); break;
    case 'checar-fhir': S.fhir = null; render(); await verificarFhir(); break;
    case 'atualizar-aud': S.aud = null; S.trilha = undefined; render(); break;
    case 'avisos-ativar': t.disabled = true; await ativarAvisos(); break;
    case 'avisos-desativar': await desativarAvisos(); break;
    case 'ct-novo': UI.draft.ct = { id: null, novoId: '', titulo: '', resumo: '', texto: '', ativo: true, revisado: true, tema: 'vida', fontes: '' }; render(); break;
    case 'ct-editar': { const c = (S.conteudosEq || []).find(x => x.id === id); if (c) { UI.draft.ct = { id: c.id, tituloOrig: c.titulo, titulo: c.titulo, resumo: c.resumo || '', texto: corpoParaTexto(c.corpo || []), ativo: c.ativo !== false, revisado: false, autoria: c.autoria || '', audio: c.audio || null, tema: c.tema || 'vida', fontes: fontesParaTexto(c.fontes) }; render(); window.scrollTo(0, 0); } break; }
    case 'ct-cancelar': UI.draft.ct = null; render(); break;
    case 'ct-audio-remover': await audioConteudo(null); break;
    case 'usr-msg-ok': S.usrMsg = null; render(); break;
    case 'usr-linha': { const d = UI.draft[t.dataset.p]; d.linhas = (d.linhas || []).includes(v) ? d.linhas.filter(x => x !== v) : (d.linhas || []).concat(v); render(); break; }
    case 'editar-usr': { const u = (S.usuarios || []).find(x => x.id === id); if (u) { UI.draft.usrEd = { id: u.id, login: u.login, perfil: u.perfil, nome: u.nome, unidade: u.unidade || '', cns: u.cns || '', cpf: u.cpf || '', segundoFator: !!u.segundoFator, cbo: u.cbo || '', area: u.area || '', vinculo: u.vinculo || '', linhas: u.linhas || [], telefone: u.telefone || '', microarea: u.microarea || '', municipio: u.municipio || '', erro: '' }; UI.modal = { tipo: 'usuario' }; render(); } break; }
    case 'usr-ativo': await usuarioAcao(id, { ativo: v === '1' }, u => '<b>' + esc(u.login) + (v === '1' ? ' reativado.' : ' desativado. As sessões abertas foram encerradas.') + '</b>'); break;
    case 'usr-senha': { const sn = senhaTemp(); await usuarioAcao(id, { senha: sn }, u => '<b>Nova senha provisória de ' + esc(u.login) + ': <span class="num">' + esc(sn) + '</span></b><span>As sessões abertas foram encerradas; a pessoa troca a senha no próximo acesso.</span>'); break; }
    case 'editar-un': { const u = CFG.unidades[id]; UI.draft.unEd = Object.assign({}, u, { erro: '' }); UI.modal = { tipo: 'unidade' }; render(); break; }
    case 'pec-testar': await pecTestar(v); break;
    case 'pec-remover': try { await api('DELETE', 'integracoes/pec/' + v); await carregarConfig(); S.integ = null; toast('Configuração removida.'); } catch (er) { toast(msgErro(er)); } render(); break;
    case 'portal-aba': UI.portalAba = v; if (v === 'pedir') UI.pedirModo = ''; if (v === 'agenda') { UI.remarcando = null; UI.cancelando = null; } S.paRes = null; S.solEnviada = false; S.solErro = ''; if (t.closest('.portal-nav')) UI.artigo = null; saveUI(); render(); window.scrollTo(0, 0); break;
    case 'portal-nao-posso': { const c = S.portal && S.portal.consultas.find(x => x.id === id); UI.draft.sol = Object.assign(freshDraft().sol, { assunto: 'outro', obs: 'Não vou poder ir à teleinterconsulta' + (c ? ' de ' + fmtDH(c.quando) : '') + '. Preciso remarcar.' }); S.solEnviada = false; UI.pedirModo = 'direto'; UI.portalAba = 'pedir'; render(); window.scrollTo(0, 0); break; }
    case 'letra': alternarLetra(); break;
    case 'un-filtro': UI[t.dataset.k] = v || ''; saveUI(); render(); break;
    case 'falar': falar(t.dataset.txt, t.dataset.k); break;
    case 'tocar': tocar(t.dataset.src, id); break;
    case 'gravar': await iniciarGravacao(v); break;
    case 'grav-parar': pararGravacao(false); break;
    case 'grav-cancelar': pararGravacao(true); toast('Gravação descartada.'); break;
    case 'portal-confirmar': try { await api('POST', 'portal/confirmar/' + id, {}); await carregarPortal(); toast('Presença confirmada. Obrigada!'); } catch (er) { toast(msgErro(er)); } render(); break;
  }
});
window.addEventListener('hashchange', () => { if (S.precisaLogin) { modoPeloHash(); carregarPublico(); render(); return; } parseHash(); render(); });

/* ====================== Início ====================== */
parseHash();
render();
initStore();
if ('serviceWorker' in navigator && window.isSecureContext) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
setInterval(() => { if (!typing() && !UI.modal) render(); }, 60000);

/* v1.18: administração e coordenação veem todos os dados; ao abrir a ficha de uma mulher, informam o motivo
   (fica no registro de acessos). Vale para a sessão desta aba: o mesmo motivo não é pedido de novo para a mesma ficha. */
const MOTIVO_ACESSO = {};
function pedirMotivo(pac, depois) {
  if (!S.eu || !['admin', 'gestao'].includes(S.eu.perfil) || MOTIVO_ACESSO[pac]) return false;
  UI.modal = { tipo: 'motivo-acesso', pac, depois }; render(); return true;
}
