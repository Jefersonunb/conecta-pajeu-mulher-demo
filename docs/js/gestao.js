'use strict';
/* Conecta Pajeú Mulher — gestão, assinatura, registros (LEDI/FHIR) e janelas */

function viewGestao() {
  const fn = { painel: gPainel, movel: gMovel, conteudos: gConteudos, protocolos: gProtocolos, unidades: gUnidades, usuarios: gUsuarios, integracoes: gIntegracoes, registros: gRegistros, acessos: gAcessos }[UI.view] || gPainel;
  return fn();
}
const kpi = (v, l) => '<div class="kpi"><span class="v">' + esc(v) + '</span><span class="l">' + esc(l) + '</span></div>';
function primeirosPassos() {
  const temUn = Object.keys(UNIDADES).length > 0;
  const temCnpj = CFG && CFG.ledi && CFG.ledi.remetenteOk;
  const temPec = CFG && CFG.ledi && Object.values(CFG.ledi.municipios || {}).some(m => m.configurado);
  const profs = Object.values(PROF);
  const temEnf = profs.some(p => p.perfil === 'enfermeira'), temEsp = profs.some(p => p.perfil === 'especialista'), temReg = profs.some(p => p.perfil === 'regulacao');
  const passos = [[temUn, 'Cadastrar as unidades de saúde (nome, CNES, INE e código IBGE do município)', 'unidades'], [temCnpj, 'Informar o CNPJ e a razão social do consórcio para o envio ao e-SUS APS', 'integracoes'], [temPec, 'Configurar o PEC de cada município (URL e credencial de integração)', 'integracoes'], [temEnf && temReg && temEsp, 'Cadastrar enfermeiras, regulação e especialistas (com CNS e CBO)', 'usuarios']];
  if (passos.every(p => p[0])) return '';
  return '<section class="card"><h2>Primeiros passos</h2><div class="list">' + passos.map(([ok, t, v]) => '<div class="item"><span class="tag ' + (ok ? 't-pec' : 't-baixa') + '">' + (ok ? 'Feito' : 'Pendente') + '</span><div class="grow">' + esc(t) + '</div>' + (ok ? '' : '<button class="btn outline sm" data-act="view" data-v="' + v + '">Abrir</button>') + '</div>').join('') + '</div><p class="small muted">Depois disso, as enfermeiras cadastram as mulheres da unidade e dão a elas o acesso ao Portal.</p></section>';
}
function gPainel() {
  const peds = all('pedidos'), al = all('alertas');
  const fila = peds.filter(p => p.status === 'fila');
  const media = fila.length ? (fila.reduce((a, p) => a + (now() - p.criadoEm) / DAY, 0) / fila.length) : 0;
  const conc = peds.filter(p => p.status === 'concluido');
  const res = al.filter(a => a.status !== 'aberto'); const em24 = res.filter(a => a.resolvidoEm - a.at <= DAY).length;
  const pacs = all('pacientes'), gest = pacs.filter(p => p.gestante);
  const monit = new Set(all('medidas').filter(m => now() - m.at < 7 * DAY).map(m => m.pac));
  const portal = pacs.filter(p => p.portal && p.portal.status === 'ativo').length;
  const porLinha = Object.keys(LINHAS).map(k => [k, peds.filter(p => p.linha === k).length]); const mx = Math.max(1, ...porLinha.map(x => x[1]));
  const exs = all('exames');
  const rast = id => { const el = pacs.map(p => situacaoCuidados(p, exs.filter(e => e.pac === p.id)).itens.find(i => i.id === id)).filter(i => i && i.status !== 'conversar'); return el.length ? Math.round(el.filter(i => i.status === 'em_dia' || i.status === 'acompanhar').length / el.length * 100) + '% de ' + el.length : '—'; };
  const sols = all('solicitacoes').filter(x => x.status !== 'resolvida');
  const prox = all('acoes').filter(a => a.status !== 'cancelada' && acaoInicio(a) > now());
  let h = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">' + esc(CFG.servico) + '</span><h1>Painel da gestão</h1><p>Calculado na hora a partir dos registros do sistema.</p></div></div>';
  h += primeirosPassos();
  h += '<div class="kpis">'
    + kpi(pacs.length, 'mulheres cadastradas') + kpi(portal + ' de ' + pacs.length, 'com acesso ao Portal')
    + kpi(rast('mama'), 'mamografia em dia (50 a 74 anos)') + kpi(rast('colo'), 'prevenção do colo em dia (25 a 64 anos)')
    + kpi(sols.length + (sols.some(x => x.sigiloso) ? ' (' + sols.filter(x => x.sigiloso).length + ' sigiloso)' : ''), 'pedidos das mulheres em aberto') + kpi(prox.length + ' · ' + prox.reduce((a, x) => a + (x.inscritas || []).length, 0) + ' inscritas', 'ações da unidade móvel marcadas')
    + kpi(fila.length, 'pedidos na fila') + kpi(media.toFixed(1).replace('.', ',') + ' d', 'espera média na fila') + kpi(conc.length, 'teleinterconsultas concluídas')
    + kpi(al.filter(a => a.status === 'aberto').length, 'alertas de pressão abertos') + kpi(res.length ? Math.round(em24 / res.length * 100) + '%' : '—', 'alertas respondidos em 24 h')
    + kpi(monit.size + ' de ' + gest.length, 'gestantes com pressão nos últimos 7 dias') + kpi(conc.filter(p => p.envios && p.envios.pec && p.envios.pec.status === 'enviado').length + ' de ' + conc.length, 'fichas recebidas pelo PEC') + '</div>';
  h += '<div class="grid g2"><section class="card"><h2>Pedidos por linha de cuidado</h2><div class="bars">' + porLinha.map(([k, n]) => '<div class="bar"><span>' + esc(LINHAS[k].nome) + '</span><span class="track"><span class="fill" style="display:block;width:' + Math.round(n / mx * 100) + '%"></span></span><b class="num" style="text-align:right">' + n + '</b></div>').join('') + '</div></section>';
  h += '<section class="card"><h2>Por unidade</h2>' + (Object.keys(UNIDADES).length ? '<div class="tablebox" style="border:0"><table><thead><tr><th>Unidade</th><th style="text-align:right">Mulheres</th><th style="text-align:right">Na fila</th><th style="text-align:right">Concluídos</th></tr></thead><tbody>' + Object.entries(UNIDADES).map(([k, u]) => { const pids = new Set(pacs.filter(p => p.un === k).map(p => p.id)); return '<tr><td><b>' + esc(u.ubs) + '</b><div class="small muted">' + esc(u.municipio) + ' · CNES ' + esc(u.cnes) + '</div></td><td class="num" style="text-align:right">' + pids.size + '</td><td class="num" style="text-align:right">' + peds.filter(p => pids.has(p.pac) && p.status === 'fila').length + '</td><td class="num" style="text-align:right">' + peds.filter(p => pids.has(p.pac) && p.status === 'concluido').length + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">Nenhuma unidade cadastrada.</p>') + '</section></div>';
  return h;
}

/* ---------- Unidade móvel ---------- */
function rascunhoAcao(a) { return a ? { id: a.id, data: a.data, hora: a.hora, ibge: a.ibge, local: a.local, servicos: (a.servicos || []).slice(), vagas: a.vagas || '', publico: a.publico || '', obs: a.obs || '', status: a.status, erro: '' } : { id: null, data: '', hora: '08:00', ibge: '', local: '', servicos: ['mamografia', 'preventivo'], vagas: '', publico: 'Mulheres de 50 a 74 anos sem mamografia nos últimos 2 anos; mulheres de 25 a 64 anos para o preventivo', obs: '', status: 'agendada', erro: '' }; }
function gMovel() {
  const mun = {}; Object.values(UNIDADES).forEach(u => { mun[u.ibge] = u.municipio; });
  const lista = all('acoes').sort((a, b) => acaoInicio(b) - acaoInicio(a));
  const futuras = lista.filter(a => acaoInicio(a) > now() - 6 * H).reverse(), passadas = lista.filter(a => acaoInicio(a) <= now() - 6 * H).slice(0, 10);
  const d = UI.draft.acao;
  const SV = CFG.servicosAcao || {};
  let h = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Rastreamento itinerante</span><h1>Unidade móvel</h1><p>As ações marcadas aqui aparecem para as mulheres do município no Portal e na área pública, com inscrição e lembrete automático.</p></div>' + (d ? '' : '<button class="btn primary" data-act="nova-acao">Marcar ação</button>') + '</div>';
  if (d) {
    const opt = (v, l, sel) => '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(l) + '</option>';
    h += '<form class="card stack" id="formacao"><h2>' + (d.id ? 'Editar ação' : 'Nova ação da unidade móvel') + '</h2><div class="grid g2" style="gap:10px">'
      + '<label class="f">Data<input class="in" type="date" data-bind="acao.data" value="' + esc(d.data) + '" min="' + dataInput(now()) + '"></label>'
      + '<label class="f">Início<input class="in" type="time" data-bind="acao.hora" value="' + esc(d.hora) + '"></label>'
      + '<label class="f">Município<select class="in" data-bind="acao.ibge"><option value="">Escolha…</option>' + Object.entries(mun).map(([k, n]) => opt(k, n, d.ibge)).join('') + '</select></label>'
      + '<label class="f">Vagas (vazio = sem limite)<input class="in num" inputmode="numeric" data-bind="acao.vagas" value="' + esc(d.vagas) + '"></label></div>'
      + '<label class="f">Local<input class="in" data-bind="acao.local" value="' + esc(d.local) + '" placeholder="Ex.: Escola do Sítio Caldeirão"></label>'
      + '<fieldset><legend>Serviços</legend><div class="chips">' + Object.entries(SV).map(([k, l]) => '<button type="button" class="chipbtn" data-act="acao-servico" data-v="' + k + '" aria-pressed="' + d.servicos.includes(k) + '">' + esc(l) + '</button>').join('') + '</div></fieldset>'
      + '<label class="f">Para quem (aparece para as mulheres)<input class="in" data-bind="acao.publico" value="' + esc(d.publico) + '"></label>'
      + '<label class="f">Observações para as mulheres<input class="in" data-bind="acao.obs" value="' + esc(d.obs) + '" placeholder="Ex.: leve o último exame, se tiver"></label>'
      + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary" type="submit">Salvar</button><button class="btn ghost" type="button" data-act="cancelar-acao-form">Cancelar</button></div></form>';
  }
  const linha = a => { const ins = a.inscritas || []; return '<section class="card"><div class="row between"><div><span class="eyebrow">' + esc(a.municipio) + (a.status === 'cancelada' ? ' · cancelada' : '') + '</span><h2 style="margin:0">' + esc(fmtDH(acaoInicio(a))) + ' · ' + esc(a.local) + '</h2><div class="small muted">' + esc(a.servicos.map(x => SV[x] || x).join(', ')) + ' · ' + ins.length + ' inscrita' + (ins.length === 1 ? '' : 's') + (a.vagas ? ' de ' + a.vagas + ' vagas' : '') + '</div></div><div class="row" style="gap:6px"><button class="btn ghost sm" data-act="ver-inscritas" data-id="' + a.id + '">' + (UI.sel.inscritas === a.id ? 'Ocultar inscritas' : 'Inscritas') + '</button>' + (a.status !== 'cancelada' && acaoInicio(a) > now() ? '<button class="btn ghost sm" data-act="editar-acao" data-id="' + a.id + '">Editar</button><button class="btn ghost sm" data-act="cancelar-acao" data-id="' + a.id + '">' + (S.confirmCanc === a.id ? 'Confirmar cancelamento' : 'Cancelar') + '</button>' : '') + '</div></div>' + (UI.sel.inscritas === a.id ? listaInscritas(ins) : '') + '</section>'; };
  h += futuras.length ? futuras.map(linha).join('') : (d ? '' : '<div class="empty">Nenhuma ação marcada.</div>');
  if (passadas.length) h += '<h2 style="margin:12px 0 0">Realizadas</h2>' + passadas.map(linha).join('');
  return h;
}

/* ---------- Unidades ---------- */
function gUnidades() {
  const lista = Object.entries(CFG.unidades || {});
  const d = UI.draft.un;
  return '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Cadastros</span><h1>Unidades de saúde</h1><p>Os códigos CNES e INE vão em cada ficha enviada ao e-SUS APS. Use os códigos oficiais do CNES.</p></div></div>'
    + (lista.length ? '<div class="tablebox"><table><thead><tr><th>Unidade</th><th>Município (IBGE)</th><th>CNES</th><th>INE</th><th>Telefone</th><th></th></tr></thead><tbody>' + lista.map(([id, u]) => '<tr><td><b>' + esc(u.nome) + '</b>' + (u.ativo ? '' : ' <span class="tag t-baixa">Inativa</span>') + '</td><td>' + esc(u.municipio) + ' <span class="small muted num">' + esc(u.ibge) + '</span></td><td class="num">' + esc(u.cnes) + '</td><td class="num">' + esc(u.ine || '—') + '</td><td>' + esc(u.telefone || '—') + '</td><td><button class="btn ghost sm" data-act="editar-un" data-id="' + id + '">Editar</button></td></tr>').join('') + '</tbody></table></div>' : '')
    + cardTerritorio()
    + '<section class="card"><h2>Nova unidade</h2>' + formUnidade(d, 'formun') + '</section>';
}
// Território (v1.18): o cadastro de estabelecimentos é dado, não código. A administração amplia o cadastro importando
// uma planilha do CNES (modelo do Conecta ou o arquivo tbEstabelecimento da base do CNES, filtrado pelo Pajeú).
function cardTerritorio() {
  if (S.territorio === undefined) { S.territorio = null; api('GET', 'unidades/territorio').then(r => { S.territorio = r; render(); }).catch(() => { S.territorio = { erro: true }; render(); }); }
  const t = S.territorio, r = S.territorioRes;
  const faltam = t && t.municipios ? t.municipios.filter(m => !m.estabelecimentos) : [];
  return '<section class="card stack"><h2>Território e importação do CNES</h2>'
    + '<p class="small muted">O cadastro de estabelecimentos fica num arquivo de dados e no banco, não no código. Para incluir as unidades de outra cidade do Pajeú, importe uma planilha do CNES: o modelo do Conecta (separado por ponto e vírgula) ou o arquivo tbEstabelecimento da base de dados do CNES. Só entram estabelecimentos públicos dos 17 municípios do Pajeú. Campos vazios na planilha não apagam o que já foi conferido (horário, serviços, equipes).</p>'
    + (!t ? '<p class="muted small">Carregando…</p>' : t.erro ? '<p class="small">Não foi possível carregar o resumo do território.</p>'
      : '<div class="tablebox" style="border:0"><table><thead><tr><th>Município</th><th style="text-align:right">Estabelecimentos</th></tr></thead><tbody>' + t.municipios.map(m => '<tr><td>' + esc(m.municipio) + ' <span class="small muted num">' + esc(m.ibge) + '</span></td><td class="num" style="text-align:right">' + (m.estabelecimentos || '<span class="muted">a importar</span>') + '</td></tr>').join('') + '</tbody></table></div>'
        + '<p class="small muted">' + esc(t.fonte) + (faltam.length ? '. Faltam ' + faltam.length + ' município(s).' : '.') + '</p>')
    + '<div class="row" style="flex-wrap:wrap;gap:8px"><label class="btn outline sm" style="cursor:pointer">Importar planilha do CNES<input type="file" id="cnes-arquivo" accept=".csv,text/csv,text/plain" style="position:absolute;width:1px;height:1px;opacity:0"></label><a class="btn ghost sm" href="api/unidades/modelo.csv" download>Baixar o modelo</a></div>'
    + (r ? '<div class="banner ' + (r.ok ? 'ok' : 'warn') + ' small" role="status">' + r.html + '</div>' : '')
    + '</section>';
}
const MOTIVOS_CNES = { foraDoTerritorio: 'fora do Pajeú', privado: 'privados', tipoNaoAtendido: 'de tipo que não entra no Portal', semCnes: 'sem CNES', semNome: 'sem nome' };
document.addEventListener('change', async ev => {
  const inp = ev.target; if (!inp || inp.id !== 'cnes-arquivo' || !inp.files || !inp.files[0]) return;
  const arq = inp.files[0]; S.territorioRes = { ok: true, html: 'Importando ' + esc(arq.name) + '…' }; render();
  try {
    const resp = await fetch('api/unidades/importar-cnes', { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': 'text/csv' }, body: arq });
    const j = await resp.json().catch(() => ({}));
    const ign = Object.entries(j.ignorados || {}).map(([k, n]) => n + ' ' + (MOTIVOS_CNES[k] || k)).join(', ');
    if (!resp.ok) S.territorioRes = { ok: false, html: esc(j.erro || 'Erro ' + resp.status) + (ign ? '<br>Linhas ignoradas: ' + esc(ign) + '.' : '') };
    else { S.territorioRes = { ok: true, html: '<b>' + j.importados + ' estabelecimento(s) importado(s); ' + j.unidadesNovas + ' unidade(s) nova(s) no cadastro.</b>' + (ign ? '<br>Linhas ignoradas: ' + esc(ign) + '.' : '') + '<br>Confira INE e telefone de cada unidade nova na tabela acima.' }; S.territorio = j.resumo; await carregarConfig(); }
  } catch (e) { S.territorioRes = { ok: false, html: 'Sem conexão com o servidor.' }; }
  inp.value = ''; render();
});
function formUnidade(d, idForm) {
  const p = idForm === 'formun' ? 'un' : 'unEd';
  return '<form id="' + idForm + '" class="stack"><div class="grid g2" style="gap:10px">'
    + '<label class="f">Nome da unidade<input class="in" data-bind="' + p + '.nome" value="' + esc(d.nome) + '" placeholder="USF Centro" required></label>'
    + '<label class="f">Município<input class="in" data-bind="' + p + '.municipio" value="' + esc(d.municipio) + '" placeholder="Solidão" required></label>'
    + '<label class="f">Código IBGE do município (7 dígitos)<input class="in num" inputmode="numeric" data-bind="' + p + '.ibge" value="' + esc(d.ibge) + '" required></label>'
    + '<label class="f">CNES (7 dígitos)<input class="in num" inputmode="numeric" data-bind="' + p + '.cnes" value="' + esc(d.cnes) + '" required></label>'
    + '<label class="f">INE da equipe (10 dígitos)<input class="in num" inputmode="numeric" data-bind="' + p + '.ine" value="' + esc(d.ine || '') + '"></label>'
    + '<label class="f">Telefone da unidade<input class="in" inputmode="tel" data-bind="' + p + '.telefone" value="' + esc(d.telefone || '') + '"></label></div>'
    + (idForm === 'formunEd' ? '<label class="check"><input type="checkbox" data-bind="unEd.ativo"' + (d.ativo !== false ? ' checked' : '') + '>Unidade ativa</label>' : '')
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary" type="submit">Salvar</button></div></form>';
}

/* ---------- Usuários ---------- */
async function carregarUsuarios() {
  if (S.usrCarregando) return; S.usrCarregando = true;
  try { S.usuarios = await api('GET', 'usuarios'); } catch (e) { S.usuarios = { erro: msgErro(e) }; }
  S.usrCarregando = false; scheduleRender();
}
function senhaTemp() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; const r = new Uint32Array(10); crypto.getRandomValues(r); return Array.from(r, x => a[x % a.length]).join(''); }
const CBO_SUG = [['223505', 'Enfermeiro(a)'], ['225250', 'Médico(a) ginecologista e obstetra'], ['225255', 'Médico(a) mastologista'], ['225125', 'Médico(a) clínico'], ['225142', 'Médico(a) da estratégia de saúde da família'], ['251510', 'Psicólogo(a) clínico'], ['223565', 'Enfermeiro(a) da estratégia de saúde da família'], ['223545', 'Enfermeiro(a) obstétrico']];
function camposProfissional(d, p) {
  const pf = d.perfil;
  const opt = (v, l, sel) => '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(l) + '</option>';
  let h = '';
  const UBS = ['supervisor', 'medico', 'enfermeira', 'dentista', 'emulti', 'tecenf', 'saudebucal', 'recepcao', 'acs', 'ace'];
  if (UBS.includes(pf)) h += '<label class="f">Unidade de saúde<select class="in" data-bind="' + p + '.unidade"><option value="">Escolha…</option>' + Object.entries(UNIDADES).map(([k, u]) => opt(k, u.ubs + ', ' + u.municipio, d.unidade)).join('') + '</select></label>';
  if (pf === 'acs') h += '<label class="f">Microárea (2 dígitos)<input class="in num" inputmode="numeric" maxlength="2" data-bind="' + p + '.microarea" value="' + esc(d.microarea || '') + '" placeholder="01"><span class="hint">As pessoas cadastradas nesta microárea e os pedidos diretos delas vão para este ACS.</span></label>';
  if (pf === 'secretario') { const mun = {}; for (const u of Object.values(UNIDADES)) mun[u.ibge] = u.municipio; h += '<label class="f">Município<select class="in" data-bind="' + p + '.municipio"><option value="">Escolha…</option>' + Object.entries(mun).map(([k, n]) => opt(k, n, d.municipio)).join('') + '</select></label>'; }
  if (['enfermeira', 'especialista', 'medico', 'dentista', 'supervisor', 'emulti', 'tecenf', 'saudebucal', 'acs', 'ace'].includes(pf)) {
    const cns = String(d.cns || '').replace(/\D/g, '');
    h += '<label class="f">CNS do profissional<input class="in num" inputmode="numeric" data-bind="' + p + '.cns" value="' + esc(d.cns || '') + '">' + (cns ? '<span class="hint">' + (cnsValido(cns) ? 'CNS válido' : '<span class="err">CNS inválido</span>') + '</span>' : '') + '</label>'
      + '<label class="f">CBO (ocupação)<input class="in num" list="cbos" inputmode="numeric" data-bind="' + p + '.cbo" value="' + esc(d.cbo || '') + '" placeholder="' + ({ enfermeira: '223505', medico: '225142', dentista: '223293', tecenf: '322205', saudebucal: '322430', acs: '515105', ace: '515140' }[pf] || '225250') + '"><datalist id="cbos">' + CBO_SUG.map(c => '<option value="' + c[0] + '">' + esc(c[1]) + '</option>').join('') + '</datalist></label>';
  }
  if (pf === 'assistencia') { const svs = RD.svTodos && RD.svTodos.servicos ? RD.svTodos.servicos.filter(s => s.tipo === 'cras' || s.tipo === 'creas') : null; if (!svs) rdCarregar('svTodos', 'rede/servicos/todos'); h += '<label class="f">CRAS ou CREAS em que trabalha<select class="in" data-bind="' + p + '.area" required><option value="">' + (svs ? 'Escolha…' : 'Carregando…') + '</option>' + (svs || []).map(s => opt(s.id, s.nome + ' (' + rdMunNome(s.mun) + ')', d.area)).join('') + '</select><span class="hint">Vê só os encaminhamentos feitos a este serviço, com autorização da mulher. Não vê prontuário.</span></label>'; }
  if (pf === 'emulti') h += '<label class="f">Categoria (aparece para a mulher)<input class="in" data-bind="' + p + '.area" value="' + esc(d.area || '') + '" placeholder="Psicologia, Nutrição, Fisioterapia"></label>';
  if (pf === 'especialista') {
    h += '<label class="f">Especialidade (aparece para a mulher)<input class="in" data-bind="' + p + '.area" value="' + esc(d.area || '') + '" placeholder="Obstetrícia"></label>'
      + '<label class="f">Vínculo<input class="in" data-bind="' + p + '.vinculo" value="' + esc(d.vinculo || '') + '" placeholder="UPE, consórcio, município"></label>'
      + '<fieldset style="grid-column:1/-1"><legend>Linhas de cuidado que atende</legend><div class="chips">' + Object.entries(LINHAS).map(([k, l]) => '<button type="button" class="chipbtn" data-act="usr-linha" data-p="' + p + '" data-v="' + k + '" aria-pressed="' + (d.linhas || []).includes(k) + '">' + esc(l.nome) + '</button>').join('') + '</div></fieldset>';
  }
  if (pf !== 'cidada') { const cpf = String(d.cpf || '').replace(/\D/g, ''); h += '<label class="f">CPF (para entrar com gov.br)<input class="in num" inputmode="numeric" data-bind="' + p + '.cpf" value="' + esc(d.cpf || '') + '">' + (cpf ? '<span class="hint">' + (cpfValido(cpf) ? 'CPF válido' : '<span class="err">CPF inválido</span>') + '</span>' : '<span class="hint">Opcional. Com o CPF, a pessoa pode entrar pela conta gov.br.</span>') + '</label>'; }
  h += '<label class="f">Telefone<input class="in" inputmode="tel" data-bind="' + p + '.telefone" value="' + esc(d.telefone || '') + '"></label>';
  return h;
}
function gUsuarios() {
  if (!S.usuarios) carregarUsuarios();
  const d = UI.draft.usr; if (!d.senha) d.senha = senhaTemp();
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Cadastros</span><h1>Profissionais</h1><p>Só a administração do sistema inclui, exclui ou altera funções (perfis) e códigos (CNS, CBO, unidade, microárea). Cada profissional entra com o próprio login, que pode ser o e-mail. CNS e CBO são exigidos para médicos, enfermeiros, dentistas e especialistas porque vão nas fichas do e-SUS APS.</p></div></div>';
  const msg = S.usrMsg ? '<div class="banner info" role="status"><div class="stack" style="gap:4px;flex:1">' + S.usrMsg + '</div><button class="btn ghost sm" data-act="usr-msg-ok">Ok</button></div>' : '';
  let lista;
  if (!S.usuarios) lista = '<div class="loading" role="status">Carregando…</div>';
  else if (S.usuarios.erro) lista = '<div class="banner warn">' + esc(S.usuarios.erro) + '</div>';
  else lista = '<div class="tablebox"><table><thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>CNS · CBO</th><th>Situação</th><th></th></tr></thead><tbody>' + S.usuarios.map(u => {
    const onde = u.unidade ? unNome(u.unidade) + (u.perfil === 'acs' && u.microarea ? ' · microárea ' + u.microarea : '') : u.perfil === 'secretario' ? (Object.values(UNIDADES).find(x => x.ibge === u.municipio) || {}).municipio || u.municipio : u.perfil === 'especialista' ? (u.area || '') + ((u.linhas || []).length ? ' · ' + u.linhas.map(l => LINHAS[l] ? LINHAS[l].nome : l).join(', ') : '') : '';
    const eu = u.id === S.eu.id, bloq = u.perfil === 'admin' && S.eu.perfil !== 'admin';
    const pend = ['enfermeira', 'especialista', 'medico', 'dentista'].includes(u.perfil) && !(u.cns && u.cbo);
    return '<tr><td><b>' + esc(u.nome) + '</b>' + (eu ? ' <span class="small muted">(você)</span>' : '') + '</td><td class="num">' + esc(u.login) + '</td><td>' + esc(PERFIL_NOME[u.perfil] || u.perfil) + (onde ? '<div class="small muted">' + esc(onde) + '</div>' : '') + '</td><td class="num small">' + (u.cns ? esc(fmtCns(u.cns)) : '—') + (u.cbo ? ' · ' + esc(u.cbo) : '') + (pend ? ' <span class="tag t-alta">Completar</span>' : '') + '</td><td>' + (u.ativo ? '<span class="tag t-pec">Ativo</span>' : '<span class="tag t-baixa">Desativado</span>') + (u.trocarSenha ? '<div class="small muted">senha provisória</div>' : u.ultimoAcesso ? '<div class="small muted">último acesso ' + ago(u.ultimoAcesso) + '</div>' : '') + '</td><td style="white-space:nowrap">'
      + (bloq ? '' : '<button class="btn ghost sm" data-act="editar-usr" data-id="' + u.id + '">Editar</button>') + (eu || bloq ? '' : '<button class="btn ghost sm" data-act="usr-ativo" data-id="' + u.id + '" data-v="' + (u.ativo ? '0' : '1') + '">' + (u.ativo ? 'Desativar' : 'Reativar') + '</button><button class="btn ghost sm" data-act="usr-senha" data-id="' + u.id + '">Nova senha</button>') + (u.segundoFator && !eu && !bloq ? '<button class="btn ghost sm" data-act="usr-2fa-off" data-id="' + u.id + '">Remover 2º fator</button>' : '') + '</td></tr>';
  }).join('') + '</tbody></table></div>';
  const opt = (v, l, sel) => '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(l) + '</option>';
  const perfis = ['admin', 'secretario', 'gestao', 'supervisor', 'medico', 'enfermeira', 'dentista', 'emulti', 'tecenf', 'saudebucal', 'recepcao', 'acs', 'ace', 'regulacao', 'especialista', 'assistencia'];
  const form = '<section class="card"><h2>Novo profissional</h2><form id="formusuario" class="stack">'
    + '<div class="grid g2" style="gap:10px"><label class="f" for="us-nome">Nome completo<input id="us-nome" class="in" data-bind="usr.nome" value="' + esc(d.nome) + '" required></label>'
    + '<label class="f" for="us-login">Login<input id="us-login" class="in" data-bind="usr.login" value="' + esc(d.login) + '" autocapitalize="none" spellcheck="false" placeholder="nome.sobrenome ou e-mail" required></label>'
    + '<label class="f" for="us-perfil">Perfil<select id="us-perfil" class="in" data-bind="usr.perfil" data-act="rerender">' + perfis.map(k => opt(k, PERFIL_NOME[k], d.perfil)).join('') + '</select></label>'
    + camposProfissional(d, 'usr')
    + '<label class="f" for="us-senha">Senha provisória<input id="us-senha" class="in num" data-bind="usr.senha" value="' + esc(d.senha) + '" minlength="8" required></label></div>'
    + '<div class="erro" role="alert">' + esc(S.usrErro || '') + '</div>'
    + '<div class="row"><button class="btn primary" type="submit">Cadastrar</button><span class="small muted">No primeiro acesso, a pessoa troca a senha provisória.</span></div></form></section>';
  return head + msg + lista + form;
}

/* ---------- Integrações ---------- */
async function carregarInteg() {
  if (S.integCarregando) return; S.integCarregando = true;
  try { S.integ = await api('GET', 'integracoes'); UI.draft.integ = { servico: S.integ.servico, enderecoPublico: S.integ.enderecoPublico || '', cnpj: S.integ.ledi.cnpj, razaoSocial: S.integ.ledi.razaoSocial, contraChave: S.integ.ledi.contraChave, pec: Object.fromEntries(S.integ.pec.map(p => [p.ibge, { url: p.url || '', usuario: p.usuario || '', senha: '' }])) }; }
  catch (e) { S.integ = { erro: msgErro(e) }; }
  S.integCarregando = false; scheduleRender();
}
function gIntegracoes() {
  if (!S.integ) { carregarInteg(); return '<div class="loading" role="status">Carregando…</div>'; }
  if (S.integ.erro) return '<div class="banner warn">' + esc(S.integ.erro) + '</div>';
  const d = UI.draft.integ, I = S.integ, fh = S.fhir;
  const res = S.integRes || {};
  let h = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Interoperabilidade</span><h1>Integrações</h1><p>Como o sistema se conecta ao e-SUS APS de cada município, ao Ministério da Saúde e aos canais de contato com as mulheres.</p></div></div>';
  h += '<section class="card"><h2>Serviço</h2><form id="formgeral" class="stack"><div class="grid g2" style="gap:10px"><label class="f">Nome do serviço<input class="in" data-bind="integ.servico" value="' + esc(d.servico) + '" placeholder="Conecta Pajeú Mulher"></label>'
    + '<label class="f">Endereço público do sistema<input class="in" data-bind="integ.enderecoPublico" value="' + esc(d.enderecoPublico) + '" placeholder="https://conecta.consorcio.pe.gov.br"><span class="hint">Usado nos links enviados às mulheres. Deve ser acessível pela internet, com HTTPS.' + (I.enderecoDetectado ? ' Detectado automaticamente: <b>' + esc(I.enderecoDetectado) + '</b>' + (d.enderecoPublico ? '' : ' (em uso enquanto este campo estiver vazio)') + '.' : '') + '</span></label></div>'
    + '<div class="erro">' + esc(res.geral || '') + '</div><div><button class="btn primary sm" type="submit">Salvar</button></div></form></section>';
  h += '<section class="card"><h2>e-SUS APS · identificação do sistema (LEDI ' + esc(CFG.ledi.versao) + ')</h2><p class="small muted">Vai como remetente em cada ficha enviada aos PEC dos municípios.</p><form id="formledi" class="stack"><div class="grid g2" style="gap:10px">'
    + '<label class="f">CNPJ do consórcio<input class="in num" inputmode="numeric" data-bind="integ.cnpj" value="' + esc(d.cnpj) + '" required></label>'
    + '<label class="f">Razão social<input class="in" data-bind="integ.razaoSocial" value="' + esc(d.razaoSocial) + '" required></label>'
    + '<label class="f">Contra-chave<input class="in" data-bind="integ.contraChave" value="' + esc(d.contraChave) + '"></label>'
    + '<label class="f">UUID da instalação<input class="in num" value="' + esc(I.ledi.uuidInstalacao) + '" readonly></label></div>'
    + '<div class="erro">' + esc(res.ledi || '') + '</div><div><button class="btn primary sm" type="submit">Salvar</button></div></form></section>';
  h += '<section class="card"><h2>PEC do e-SUS APS por município</h2><p class="small muted">Cada município cria, no PEC dele, uma credencial de integração para o consórcio. O PEC precisa estar com HTTPS. As fichas assinadas vão para o PEC do município da unidade da mulher.</p>'
    + (I.pec.length ? I.pec.map(m => { const pd = d.pec[m.ibge] || {}; const r = res['pec' + m.ibge]; return '<form class="stack conn" data-form="pec" data-ibge="' + m.ibge + '" style="border-top:1px solid var(--line);padding-top:10px"><div class="row between"><b>' + esc(m.municipio) + ' <span class="small muted num">IBGE ' + m.ibge + '</span></b>' + (m.configurado ? '<span class="tag t-pec">Configurado' + (m.origem === 'ambiente' ? ' (variável de ambiente)' : '') + '</span>' : '<span class="tag t-baixa">Não configurado</span>') + '</div>'
      + '<div class="grid g2" style="gap:10px"><label class="f">URL da instalação do PEC<input class="in" data-bind="integ.pec.' + m.ibge + '.url" value="' + esc(pd.url) + '" placeholder="https://pec.' + esc(m.municipio.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')) + '.pe.gov.br"></label>'
      + '<label class="f">Usuário da integração<input class="in" data-bind="integ.pec.' + m.ibge + '.usuario" value="' + esc(pd.usuario) + '" autocomplete="off"></label>'
      + '<label class="f">Senha da integração<input class="in" type="password" data-bind="integ.pec.' + m.ibge + '.senha" value="' + esc(pd.senha) + '" autocomplete="new-password" placeholder="' + (m.configurado ? 'guardada (preencha só para trocar)' : '') + '"></label></div>'
      + (r ? '<div class="banner ' + (r.ok ? 'info' : 'warn') + ' small">' + esc(r.txt) + '</div>' : '')
      + '<div class="row"><button class="btn primary sm" type="submit">Salvar</button>' + (m.configurado ? '<button class="btn outline sm" type="button" data-act="pec-testar" data-v="' + m.ibge + '">Testar conexão</button>' + (m.origem === 'cadastro' ? '<button class="btn ghost sm" type="button" data-act="pec-remover" data-v="' + m.ibge + '">Remover</button>' : '') : '') + '</div></form>'; }).join('') : '<p class="muted">Cadastre as unidades primeiro: os municípios aparecem aqui.</p>') + '</section>';
  const linha = (titulo, sub, tag, cls, txt) => '<div class="conn"><div class="row between"><div><b>' + esc(titulo) + '</b><div class="small muted">' + esc(sub) + '</div></div><span class="tag ' + cls + '">' + esc(tag) + '</span></div><p class="small">' + txt + '</p></div>';
  h += '<section class="card"><h2>Outras conexões</h2>'
    + linha('Repositório FHIR', 'FHIR R4 · Registro de Atendimento Clínico', !fh ? 'Verificando' : !fh.configurado ? 'Não configurado' : fh.online ? 'Online' : 'Fora do ar', fh && fh.online ? 't-pec' : 't-baixa', fh && fh.configurado ? esc(fh.publico || fh.url) + (fh.software ? ' · ' + esc(fh.software) : '') + '. Os especialistas enviam cada atendimento assinado como transação FHIR.' : 'Definido no servidor pela variável FHIR_URL. Pode ser um repositório do estado ou do consórcio.')
    + linha('Contato com as mulheres', 'Portal da Mulher, WhatsApp, SMS e ligação', 'Em uso', 't-pec', 'Mensagens pelo Portal da Mulher (dentro do sistema). Com os canais abaixo configurados, SMS, WhatsApp oficial e ligação saem pelo servidor e ficam registrados; sem eles, abrem no aparelho do profissional.')
    + linha('Assinatura do atendimento', 'Login individual + carimbo SHA-256', 'Em uso', 't-pec', 'Certificado ICP-Brasil do profissional não está configurado.')
    + '<div><button class="btn outline sm" data-act="checar-fhir">Verificar repositório FHIR</button></div></section>';
  h += tlIntegracoes(I.canais);
  h += blocoRnds() + blocoGovbr(I) + blocoCuidadoCfg(I) + blocoFeriados();
  return h;
}
const pecTag = p => { const e = p.envios && p.envios.pec; return e && e.status === 'enviado' ? '<span class="tag t-pec">Recebida</span>' : e && e.status === 'recusado' ? '<span class="tag t-alta">Recusada</span>' : '<span class="tag t-baixa">A enviar</span>'; };
/* ---------- Conteúdos educativos (revisão da coordenação) ---------- */
async function carregarConteudos() {
  if (S.ctCarregando) return; S.ctCarregando = true;
  try { S.conteudosEq = await api('GET', 'conteudos'); } catch (e) { S.conteudosEq = { erro: msgErro(e) }; }
  S.ctCarregando = false; scheduleRender();
}
const corpoParaTexto = corpo => corpo.map(x => x && x.estrofe ? x.estrofe.map(i => '> ' + i).join('\n') : Array.isArray(x) ? x.map(i => '- ' + i).join('\n') : x).join('\n\n');
function textoParaCorpo(t) {
  return String(t || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const ls = b.split('\n').map(l => l.trim()).filter(Boolean);
    if (ls.every(l => /^>\s?/.test(l))) return { estrofe: ls.map(l => l.replace(/^>\s?/, '')) };
    return ls.every(l => /^[-•*]\s+/.test(l)) ? ls.map(l => l.replace(/^[-•*]\s+/, '')) : ls.join(' ');
  });
}
function gConteudos() {
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Portal da Mulher</span><h1>Conteúdos educativos</h1><p>Textos que as mulheres leem em "Saiba mais". Revise cada um com a equipe técnica, ajuste ao fluxo do município e marque como revisado. A data da revisão aparece para a mulher.</p></div><div><button class="btn primary sm" data-act="ct-novo">' + ico('novo', 16) + ' Novo conteúdo</button></div></div>';
  if (!S.conteudosEq) { carregarConteudos(); return head + '<div class="loading" role="status">Carregando…</div>'; }
  if (S.conteudosEq.erro) return head + '<div class="banner warn">' + esc(S.conteudosEq.erro) + '</div>';
  const d = UI.draft.ct;
  let h = head;
  const pend = S.conteudosEq.filter(c => c.ativo !== false && !c.revisadoEm).length;
  if (pend) h += '<div class="banner warn small">' + pend + ' conteúdo' + (pend > 1 ? 's' : '') + ' publicado' + (pend > 1 ? 's' : '') + ' ainda sem revisão da coordenação.</div>';
  if (d) {
    h += '<section class="card"><h2>' + (d.id ? 'Editar: ' + esc(d.tituloOrig || d.titulo) : 'Novo conteúdo') + '</h2><form id="formct" class="stack">'
      + (d.id ? '' : '<label class="f">Identificador (curto, sem espaços)<input class="in" data-bind="ct.novoId" value="' + esc(d.novoId || '') + '" placeholder="sifilis-gestacao" pattern="[a-z0-9-]{3,40}" required></label>')
      + '<label class="f">Título<input class="in" data-bind="ct.titulo" value="' + esc(d.titulo) + '" required maxlength="120"></label>'
      + '<label class="f">Resumo (aparece na lista)<input class="in" data-bind="ct.resumo" value="' + esc(d.resumo) + '" maxlength="200"></label>'
      + '<label class="f">Texto<textarea class="in" rows="14" data-bind="ct.texto">' + esc(d.texto) + '</textarea><span class="hint">Separe os parágrafos com uma linha em branco. Para uma lista, comece cada linha com "- ". Para uma estrofe em verso, comece cada verso com "> ".</span></label>'
      + '<label class="f">Tema (agrupa os folhetos no Saiba mais)<select class="in" data-bind="ct.tema">' + Object.entries((S.publico && S.publico.temasConteudo) || TEMAS_PADRAO).map(([k, n]) => '<option value="' + k + '"' + (k === (d.tema || 'vida') ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>'
      + '<label class="f">Fontes consultadas<textarea class="in" rows="3" data-bind="ct.fontes" placeholder="Nota técnica do Ministério da Saúde | https://www.gov.br/saude/...">' + esc(d.fontes || '') + '</textarea><span class="hint">Uma fonte por linha: título, uma barra vertical e o link (https). Aparecem no rodapé do folheto.</span></label>'
      + '<label class="f">Autoria (opcional)<input class="in" data-bind="ct.autoria" value="' + esc(d.autoria || '') + '" maxlength="160" placeholder="Ex.: Versos de Fulana de Tal, poetisa de Tabira"><span class="hint">Aparece na capa do folheto. Combine a autoria e o uso dos versos com a poetisa ou o poeta.</span></label>'
      + (d.id ? '<div class="stack" style="gap:6px"><b class="small">Áudio declamado</b>' + (d.audio ? '<div class="row">' + vozHtml('api/publico/audio/' + esc(d.id) + '?v=' + d.audio.at, 'ct-ed-' + d.id, 0).replace('<span class="dur">0:00</span>', '') + '<button class="btn ghost sm" type="button" data-act="ct-audio-remover">Remover áudio</button></div>' : '<span class="small muted">Sem áudio. Sem ele, o Portal lê o texto com a voz do celular.</span>') + '<label class="btn outline sm" style="align-self:flex-start">' + (d.audio ? 'Trocar áudio' : 'Enviar áudio (MP3, M4A, OGG)') + '<input type="file" accept="audio/*" data-act="ct-audio" hidden></label></div>' : '')
      + '<label class="row" style="gap:8px"><input type="checkbox" data-bind="ct.ativo"' + (d.ativo ? ' checked' : '') + '> Publicado no Portal</label>'
      + '<label class="row" style="gap:8px"><input type="checkbox" data-bind="ct.revisado"' + (d.revisado ? ' checked' : '') + '> Revisei o conteúdo e ele está de acordo com os protocolos do município</label>'
      + '<div class="erro">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary sm" type="submit">Salvar</button><button class="btn ghost sm" type="button" data-act="ct-cancelar">Cancelar</button></div></form></section>';
  }
  h += '<div class="tablebox"><table><thead><tr><th>Conteúdo</th><th>Situação</th><th>Revisão</th><th></th></tr></thead><tbody>' + S.conteudosEq.map(c => '<tr><td><b>' + esc(c.titulo) + '</b><div class="small muted">' + esc(c.resumo || '') + '</div></td><td>' + (c.ativo === false ? '<span class="tag t-baixa">Fora do Portal</span>' : '<span class="tag t-pec">Publicado</span>') + '</td><td>' + (c.revisadoEm ? '<span class="small">' + esc(c.revisadoPor) + '<br>' + new Date(c.revisadoEm).toLocaleDateString('pt-BR') + '</span>' : '<span class="tag t-media">Aguardando revisão</span>') + '</td><td><button class="btn outline sm" data-act="ct-editar" data-id="' + esc(c.id) + '">Revisar</button></td></tr>').join('') + '</tbody></table></div>';
  return h;
}
const fontesParaTexto = f => (f || []).map(x => x.titulo + ' | ' + x.url).join('\n');
const textoParaFontes = t => String(t || '').split('\n').map(l => { const i = l.lastIndexOf('|'); return i > 0 ? { titulo: l.slice(0, i).trim(), url: l.slice(i + 1).trim() } : null; }).filter(x => x && x.titulo && /^https:\/\//i.test(x.url));
async function salvarConteudo() {
  const d = UI.draft.ct; if (!d) return;
  const id = d.id || String(d.novoId || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(id)) { d.erro = 'Identificador: de 3 a 40 letras minúsculas, números ou hífen.'; render(); return; }
  if (!d.id && S.conteudosEq.some(c => c.id === id)) { d.erro = 'Já existe um conteúdo com esse identificador.'; render(); return; }
  try {
    await api('PUT', 'conteudos/' + id, { titulo: d.titulo, resumo: d.resumo, corpo: textoParaCorpo(d.texto), ativo: !!d.ativo, revisado: !!d.revisado, autoria: d.autoria || '', tema: d.tema || 'vida', fontes: textoParaFontes(d.fontes) });
    UI.draft.ct = null; S.conteudosEq = null; toast('Conteúdo salvo.'); carregarPublico && carregarPublico();
  } catch (e) { d.erro = msgErro(e); }
  render();
}

function gRegistros() {
  const co = all('pedidos').filter(p => p.status === 'concluido' && S.data.pacientes[p.pac]).sort((a, b) => b.concluidoEm - a.concluidoEm);
  return '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Interoperabilidade</span><h1>Registros gerados</h1><p>Cada teleinterconsulta assinada gera a ficha para o e-SUS APS e o documento FHIR.</p></div></div>'
    + (co.length ? '<div class="tablebox"><table><thead><tr><th>Assinado</th><th>Mulher</th><th>Especialista</th><th>CID-10</th><th>PEC</th><th></th></tr></thead><tbody>' + co.map(p => { const pac = S.data.pacientes[p.pac]; return '<tr><td class="num">' + fmtDH(p.concluidoEm) + '</td><td>' + esc(nomeDe(pac)) + '</td><td>' + esc(p.assinadoPor || espNome(p.esp)) + '</td><td>' + esc(p.registro.cid) + '</td><td>' + pecTag(p) + '</td><td><button class="btn ghost sm" data-act="ver-interop" data-id="' + p.id + '">Ver</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Nenhum atendimento assinado ainda.</div>');
}
async function carregarAud() {
  if (S.audCarregando) return; S.audCarregando = true;
  try { S.aud = await api('GET', 'auditoria?limite=500'); } catch (e) { S.aud = { erro: msgErro(e) }; }
  S.audEm = now(); S.audCarregando = false; scheduleRender();
}
function gAcessos() {
  if (!S.aud || now() - (S.audEm || 0) > 20000) carregarAud();
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">LGPD</span><h1>Registro de acessos</h1><p>Gravado pelo servidor a cada login, leitura de ficha, alteração, mensagem e envio, com o nome de quem fez. Ninguém altera este registro pelo sistema.</p></div><div><button class="btn outline sm" data-act="atualizar-aud">Atualizar</button></div></div>';
  if (!S.aud) return head + '<div class="loading" role="status">Carregando…</div>';
  if (S.aud.erro) return head + '<div class="banner warn">' + esc(S.aud.erro) + '</div>';
  if (S.trilha === undefined) { S.trilha = null; api('GET', 'auditoria/verificar').then(r => { S.trilha = r; render(); }).catch(() => { S.trilha = { erro: true }; render(); }); }
  const tr = S.trilha;
  const blocoTrilha = !tr ? '' : tr.erro ? '<div class="banner warn small">Não foi possível verificar a trilha de auditoria.</div>'
    : tr.integra ? '<div class="banner ok small" role="status"><span><b>Trilha de auditoria íntegra:</b> ' + tr.total + ' registros encadeados, nenhum alterado ou apagado. Resumo do último: <span class="num">' + esc(String(tr.ultimo).slice(0, 16)) + '…</span></span></div>'
    : '<div class="banner urg" role="alert"><span><b>A trilha de auditoria foi alterada por fora do sistema</b> a partir do registro ' + tr.quebraEm + ' (' + fmtDH(tr.quando) + '). Avise a administração e o encarregado de dados (DPO).</span></div>';
  return head + blocoTrilha + '<div class="tablebox"><table><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Mulher</th></tr></thead><tbody>' + S.aud.map(x => '<tr><td class="num" style="white-space:nowrap">' + fmtDH(x.at) + '</td><td>' + esc(x.nome || 'Não identificado') + (x.perfil ? '<div class="small muted">' + esc(x.perfil === 'cidada' ? 'Paciente (Portal)' : PERFIL_NOME[x.perfil] || x.perfil) + '</div>' : '') + '</td><td>' + esc(x.acao) + (x.alvo ? '<div class="small muted">' + esc(x.alvo) + '</div>' : '') + '</td><td>' + esc(x.paciente || '—') + '</td></tr>').join('') + '</tbody></table></div>';
}

/* ====================== Assinatura e registros ====================== */
function gerarFHIR(p, pac, esp, un, reg, ultimaPA, quando) {
  const u = k => 'urn:uuid:' + reg.ids[k];
  const iso = ts => new Date(ts).toISOString();
  const cid = CIDS.find(c => c[0] === reg.cid) || [reg.cid, ''];
  const enf = PROF[p.criadoPorId] || { nome: p.criadoPor };
  const entries = [
    { fullUrl: u('comp'), resource: { resourceType: 'Composition', status: 'final', type: { text: 'Registro de Atendimento Clínico (RAC) · teleinterconsulta' }, subject: { reference: u('pac') }, encounter: { reference: u('enc') }, date: iso(quando), author: [{ reference: u('esp') }, { reference: u('enf') }], title: 'Teleinterconsulta · ' + LINHAS[p.linha].nome,
      section: [{ title: 'Avaliação', entry: [{ reference: u('cond') }] }].concat(ultimaPA ? [{ title: 'Sinais vitais', entry: [{ reference: u('obs') }] }] : []).concat([{ title: 'Plano', text: { status: 'generated', div: '<div xmlns="http://www.w3.org/1999/xhtml">' + esc(reg.p || '') + '</div>' } }]) } },
    { fullUrl: u('pac'), resource: { resourceType: 'Patient', identifier: [].concat(pac.cns ? [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns', value: pac.cns }] : []).concat(pac.cpf ? [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cpf', value: pac.cpf }] : []), name: [{ text: pac.nome }], gender: 'female', birthDate: pac.nasc, address: [{ city: un.municipio, state: 'PE' }] } },
    { fullUrl: u('esp'), resource: { resourceType: 'Practitioner', identifier: [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns', value: reg.espCns }], name: [{ text: esp.nome }], qualification: [{ code: { coding: [{ system: 'http://www.saude.gov.br/fhir/r4/CodeSystem/BRCBO', code: esp.cbo }] } }] } },
    { fullUrl: u('enf'), resource: { resourceType: 'Practitioner', identifier: reg.enfCns ? [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns', value: reg.enfCns }] : [], name: [{ text: enf.nome }], qualification: [{ code: { coding: [{ system: 'http://www.saude.gov.br/fhir/r4/CodeSystem/BRCBO', code: enf.cbo || '223505' }] } }] } },
    { fullUrl: u('org'), resource: { resourceType: 'Organization', identifier: [{ system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cnes', value: un.cnes }], name: un.ubs + ' · ' + un.municipio } },
    { fullUrl: u('enc'), resource: { resourceType: 'Encounter', status: 'finished', class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'VR', display: 'virtual' }, type: [{ text: 'Teleinterconsulta (presencial na UBS + especialista remoto)' }], subject: { reference: u('pac') }, participant: [{ individual: { reference: u('enf') } }, { individual: { reference: u('esp') } }], period: { start: iso(p.quando && p.quando <= quando ? p.quando : quando - 20 * MIN), end: iso(quando) }, serviceProvider: { reference: u('org') } } },
    { fullUrl: u('cond'), resource: { resourceType: 'Condition', clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }] }, code: { coding: [{ system: 'http://www.saude.gov.br/fhir/r4/CodeSystem/BRCID10', code: cid[0], display: cid[1] }] }, subject: { reference: u('pac') }, encounter: { reference: u('enc') }, note: reg.s || reg.o ? [{ text: [reg.s, reg.o].filter(Boolean).join(' | ') }] : undefined } },
    { fullUrl: u('proc'), resource: { resourceType: 'Procedure', status: 'completed', code: { coding: [{ system: 'http://www.saude.gov.br/fhir/r4/CodeSystem/BRTabelaSUS', code: '0301010250', display: 'Teleconsulta na Atenção Primária' }] }, subject: { reference: u('pac') }, encounter: { reference: u('enc') }, performedDateTime: iso(quando) } }
  ];
  if (ultimaPA) entries.splice(7, 0, { fullUrl: u('obs'), resource: { resourceType: 'Observation', status: 'final', category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs' }] }], code: { coding: [{ system: 'http://loinc.org', code: '85354-9', display: 'Blood pressure panel' }] }, subject: { reference: u('pac') }, effectiveDateTime: iso(ultimaPA.at),
    component: [{ code: { coding: [{ system: 'http://loinc.org', code: '8480-6', display: 'Systolic blood pressure' }] }, valueQuantity: { value: ultimaPA.s, unit: 'mm[Hg]', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' } }, { code: { coding: [{ system: 'http://loinc.org', code: '8462-4', display: 'Diastolic blood pressure' }] }, valueQuantity: { value: ultimaPA.d, unit: 'mm[Hg]', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' } }] } });
  return { resourceType: 'Bundle', id: reg.ids.bundle, identifier: { system: 'urn:ietf:rfc:3986', value: 'urn:uuid:' + reg.ids.bundle }, meta: { lastUpdated: iso(quando) }, type: 'document', timestamp: iso(quando), entry: entries };
}
async function selo(obj) {
  const txt = JSON.stringify(obj);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).catch(() => null);
  if (buf) return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  let h = 0; for (let i = 0; i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) >>> 0; return 'local-' + h.toString(16);
}
async function assinar(id) {
  const p = get('pedidos', id), pac = S.data.pacientes[p.pac], esp = ESPEC[p.esp], un = UNIDADES[pac.un];
  const sd = UI.draft.soap[id] || {};
  const err = document.getElementById('soaperr');
  if (!(sd.p || '').trim()) { if (err) err.textContent = 'Escreva o plano e a conduta antes de assinar.'; return; }
  if (!S.online) { if (err) err.textContent = 'Sem conexão: a assinatura precisa do servidor. Tente de novo quando a rede voltar.'; return; }
  if (!esp || !un) { if (err) err.textContent = 'Cadastro do especialista ou da unidade incompleto.'; return; }
  const quando = now();
  const ult = all('medidas').filter(m => m.pac === p.pac && m.at <= quando).sort((a, b) => b.at - a.at)[0] || null;
  const enf = PROF[p.criadoPorId];
  const reg = { s: sd.s || '', o: sd.o || '', cid: sd.cid, p: sd.p, ids: { bundle: uid(), comp: uid(), pac: uid(), esp: uid(), enf: uid(), org: uid(), enc: uid(), cond: uid(), obs: uid(), proc: uid(), ficha: uid() }, espCns: esp.cns, enfCns: enf ? enf.cns : null };
  const fhir = gerarFHIR(p, pac, esp, un, reg, ult, quando);
  const hash = await selo({ fhir, registro: reg });
  p.status = 'concluido'; p.registro = reg; p.assinatura = { por: S.eu.nome, at: quando, sha256: hash, tipo: 'Login individual + carimbo SHA-256' };
  p.interop = { fhir };
  try { await put('pedidos', id, p, { exigirServidor: true }); }
  catch (e) { if (err) err.textContent = 'Não foi possível assinar: ' + msgErro(e); return; }
  api('POST', 'contato/' + p.pac + '/mensagem', { txt: 'Olá, ' + primeiroNome(pac.nome) + '. Sua consulta com ' + esp.area.toLowerCase() + ' foi registrada. A equipe da ' + un.ubs + ' vai combinar os próximos passos com você.' }).catch(() => {});
  delete UI.draft.soap[id]; saveUI();
  toast('Atendimento assinado. Ficha LEDI pronta para o PEC de ' + un.municipio + '.');
  abrirInterop(id, 'ledi');
}
function envioFhirHtml(p) {
  const f = p.envios && p.envios.fhir;
  if (!S.fhir || !S.fhir.configurado) return '<div class="banner info small">Nenhum repositório FHIR configurado no servidor.</div>';
  if (!f) return '<div class="banner info small">Repositório FHIR ' + (S.fhir.online ? 'disponível' : 'fora do ar') + ': ' + esc(S.fhir.publico || S.fhir.url) + '. Este atendimento ainda não foi enviado.</div>';
  if (f.status === 'enviado') {
    const base = (S.fhir.publico || f.servidor || '').replace(/\/+$/, '');
    return '<div class="banner info small"><div class="stack" style="gap:6px;flex:1"><b>Enviado ao repositório FHIR em ' + fmtDH(f.at) + '.</b><div class="row" style="gap:6px">' + (f.recursos || []).map(r => '<a class="chip l-pn" href="' + esc(base + '/' + r.recurso) + '" target="_blank" rel="noopener">' + esc(r.recurso) + '</a>').join('') + '</div></div></div>';
  }
  return '<div class="banner warn small"><div class="stack" style="gap:4px"><b>O repositório FHIR recusou o envio (HTTP ' + esc(f.http) + ').</b><span>' + esc(f.detalhe || '') + '</span></div></div>';
}
function abrirInterop(id, aba) { UI.modal = { tipo: 'interop', id, aba: aba || 'ledi' }; if (UI.modal.aba === 'ledi') carregarPrevia(id); render(); }
async function carregarPrevia(id, forcar) {
  const c = S.lediPrev[id]; if (c && (c.carregando || (c.dados && !forcar))) return;
  S.lediPrev[id] = { carregando: true };
  try { S.lediPrev[id] = { dados: await api('GET', 'ledi/previa/' + id) }; }
  catch (e) { S.lediPrev[id] = { erro: e.status ? e.message : 'Sem conexão com o servidor: a ficha é montada pelo servidor.' }; }
  scheduleRender();
}
function envioPecHtml(p, pac, prev) {
  const e = p.envios && p.envios.pec;
  const un = pac && UNIDADES[pac.un];
  const m = un && CFG.ledi.municipios[un.ibge];
  const mun = un ? un.municipio : '';
  let h = '';
  if (e && e.status === 'enviado') h = '<div class="banner info small"><b>Recebida pelo PEC de ' + esc(mun) + ' em ' + fmtDH(e.at) + ' (HTTP ' + esc(e.http) + ').</b></div>';
  else if (e && e.status === 'recusado') h = '<div class="banner warn small"><div class="stack" style="gap:4px"><b>O PEC de ' + esc(mun) + ' recusou ' + (e.etapa === 'login' ? 'o login' : 'a ficha') + (e.http ? ' (HTTP ' + esc(e.http) + ')' : '') + '.</b><span style="white-space:pre-wrap">' + esc(e.detalhe || '') + '</span></div></div>';
  else if (m && !m.configurado) h = '<div class="banner info small">O PEC de ' + esc(mun) + ' ainda não está configurado. A coordenação configura em Gestão &gt; Integrações. Enquanto isso, baixe o arquivo .esus para importar no PEC.</div>';
  if (prev && prev.dados && prev.dados.erros && prev.dados.erros.length) h += '<div class="banner warn small"><div class="stack" style="gap:4px"><b>A ficha ainda não pode ser enviada:</b><span>' + prev.dados.erros.map(esc).join('<br>') + '</span></div></div>';
  return h;
}
async function enviarPec(id) {
  try { const r = await api('POST', 'ledi/enviar/' + id); toast('Ficha recebida pelo PEC (HTTP ' + r.http + ').'); }
  catch (e) { toast(e.status ? 'PEC: ' + e.message : 'Sem conexão com o servidor.'); if (e.status === 422) carregarPrevia(id, true); }
  render();
}
async function enviarFhir(id) {
  try { const r = await api('POST', 'fhir/enviar/' + id); toast('Enviado: ' + (r.recursos || []).length + ' recursos gravados no repositório FHIR.'); }
  catch (e) { toast(e.status ? 'Repositório FHIR: ' + e.message : 'Sem conexão com o servidor.'); }
  render();
}
function conteudoModal() {
  const m = UI.modal; const p = m && S.data.pedidos[m.id]; if (!p) return '';
  if (m.aba === 'fhir') return JSON.stringify(p.interop.fhir, null, 2);
  const c = S.lediPrev[m.id]; if (!c || !c.dados) return '';
  const { erros, nomeArquivo, bytes, ...ficha } = c.dados; return JSON.stringify(ficha, null, 2);
}

/* ====================== Janelas ====================== */
const janela = (titulo, sub, corpo) => '<div class="modalwrap" data-act="fechar-fundo"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt"><div class="row between"><div><h2 id="mt">' + titulo + '</h2>' + (sub ? '<div class="small muted">' + sub + '</div>' : '') + '</div><button class="btn ghost sm" data-act="fechar" aria-label="Fechar">Fechar</button></div>' + corpo + '</div></div>';
function blocoTema() {
  if (!window.TEMA) return '';
  const t = TEMA.ler(), op = (v, txt) => '<label><input type="radio" name="escolha-tema" value="' + v + '"' + (t === v ? ' checked' : '') + '>' + txt + '</label>';
  return '<section class="card"><h2>Aparência</h2><p class="small muted" style="margin:0 0 10px">Vale para este aparelho, em todas as telas do Conecta e na Sala de Cooperação Social.</p><div class="escolha-tema" role="radiogroup" aria-label="Tema">' + op('auto', 'Igual ao aparelho') + op('claro', 'Claro') + op('escuro', 'Escuro') + '</div></section>';
}
function viewModal() {
  const m = UI.modal;
  if (m.tipo === 'conta') return janela(esc(S.eu.nome), esc(S.eu.perfil === 'cidada' ? 'Portal da Mulher' : S.eu.login + ' · ' + PERFIL_NOME[S.eu.perfil]), (S.eu.perfil !== 'cidada' ? '<section class="card"><h2>Segundo fator de login</h2>' + blocoSegundoFator() + '</section>' + blocoCacheLocal() + blocoAvisos(false) : '') + blocoTema() + viewSenha(false) + '<div class="row"><button class="btn outline" data-act="sair">Sair</button></div>');
  if (m.tipo === 'rd-oficio') return janela('Ofício à autoridade policial', 'Lei 10.778/2003, art. 1º, § 4º', m.html + '<div class="row" style="margin-top:12px"><button class="btn primary" data-act="rd-print-oficio">Imprimir</button><button class="btn ghost" data-act="fechar">Fechar</button></div>');
  if (m.tipo === 'motivo-acesso') {
    const p = S.data.pacientes[m.pac];
    const ops = [['regulacao', 'Regulação ou acompanhamento do caso'], ['qualidade', 'Auditoria ou qualidade do cuidado'], ['suporte', 'Suporte técnico pedido pela unidade'], ['lgpd', 'Pedido da própria mulher (LGPD)'], ['outro', 'Outro motivo']];
    return janela('Motivo do acesso', p ? esc(nomeDe(p)) : '', '<p class="small" style="margin-top:0">Você vê os dados de todas as unidades. Para abrir esta ficha, informe o motivo. Ele fica no registro de acessos (LGPD).</p><div class="stack" style="gap:6px">' + ops.map(([k, l]) => '<label class="check"><input type="radio" name="motivo-acesso" value="' + k + '">' + l + '</label>').join('') + '</div><label class="f" style="margin-top:8px">Detalhe (se escolheu outro)<input class="in" id="motivo-detalhe" maxlength="120"></label><div class="row" style="margin-top:12px"><button class="btn primary" data-act="motivo-ok">Abrir a ficha</button><button class="btn ghost" data-act="fechar">Cancelar</button></div>');
  }
  if (m.tipo === 'registro') {
    const p = S.data.pacientes[m.pac]; const r = UI.draft.reg;
    return janela('Registrar contato', esc(p ? p.nome : ''), '<form id="formreg" class="stack"><div class="grid g2" style="gap:10px"><label class="f">Canal<select class="in" data-bind="reg.canal">' + Object.entries(CANAIS).filter(([k]) => k !== 'portal' && k !== 'video').map(([k, l]) => '<option value="' + k + '"' + (r.canal === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      + '<label class="f">Desfecho<select class="in" data-bind="reg.desfecho"><option value="">Escolha…</option>' + DESFECHOS.concat(r.desfecho && !DESFECHOS.includes(r.desfecho) ? [r.desfecho] : []).map(x => '<option' + (x === r.desfecho ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label></div>'
      + '<label class="f">Observação<textarea class="in" rows="2" data-bind="reg.obs" placeholder="O que foi combinado">' + esc(r.obs) + '</textarea></label><div class="erro" role="alert">' + esc(r.erro || '') + '</div>'
      + '<div class="row"><button class="btn primary" type="submit">Registrar</button><button class="btn ghost" type="button" data-act="fechar">Não houve contato</button></div></form>');
  }
  if (m.tipo === 'convite') {
    const p = pacById(m.pac); const n = primeiroNome(p.nome);
    const link = enderecoPortal() + '-ativar';
    const instr = 'Olá, ' + n + '. Este é o seu acesso ao Portal da Mulher (' + CFG.servico + '). Entre em ' + link + ' , toque em "Primeiro acesso" e use: seu CNS ou CPF, sua data de nascimento e o código ' + m.codigo + ' (vale até ' + fmtD(m.expira) + ').';
    const aut = p.autoriza || {};
    return janela('Código de acesso ao Portal', esc(nomeDe(p)), '<div class="stack" style="align-items:center;gap:6px;background:var(--surface-2);border-radius:14px;padding:16px"><span class="small muted">Código</span><b class="num" style="font-size:34px;letter-spacing:4px">' + esc(m.codigo) + '</b><span class="small muted">Vale até ' + fmtDH(m.expira) + ' e só pode ser usado uma vez.</span></div>'
      + '<p class="small">Entregue o código à própria mulher. Ela entra em <b>' + esc(link) + '</b>, toca em <b>Primeiro acesso</b> e informa o CNS ou CPF, a data de nascimento e o código. Depois cria uma senha.</p>'
      + (/localhost|127\.0\.0\.1|192\.168\.|10\./.test(link) ? '<div class="banner warn small">O endereço do sistema ainda é local (' + esc(link.split('/#')[0]) + '): ele só funciona na rede da unidade. A coordenação define o endereço público em Gestão &gt; Integrações.</div>' : '')
      + '<div class="row">' + (p.tel && aut.whatsapp ? '<a class="btn primary sm" href="' + esc(waLink(p.tel, instr)) + '" target="_blank" rel="noopener" data-act="contato-ext" data-canal="whatsapp" data-id="' + p.id + '" data-desfecho="Código do Portal enviado">' + ico('whatsapp', 18) + ' Enviar por WhatsApp</a>' : '') + (p.tel && aut.sms ? '<a class="btn outline sm" href="' + esc(smsLink(p.tel, instr)) + '" data-act="contato-ext" data-canal="sms" data-id="' + p.id + '" data-desfecho="Código do Portal enviado">' + ico('sms', 18) + ' Enviar por SMS</a>' : '') + '<button class="btn outline sm" data-act="copiar-texto" data-v="' + esc(instr) + '">Copiar instruções</button></div>');
  }
  if (m.tipo === 'usuario') {
    const d = UI.draft.usrEd;
    return janela('Editar profissional', esc(d.login + ' · ' + PERFIL_NOME[d.perfil]), '<form id="formusrEd" class="stack"><div class="grid g2" style="gap:10px"><label class="f">Nome completo<input class="in" data-bind="usrEd.nome" value="' + esc(d.nome) + '"></label><label class="f">Função (perfil)<select class="in" data-bind="usrEd.perfil" data-act="rerender">' + ['admin', 'secretario', 'gestao', 'supervisor', 'medico', 'enfermeira', 'dentista', 'emulti', 'tecenf', 'saudebucal', 'recepcao', 'acs', 'ace', 'regulacao', 'especialista'].map(k => '<option value="' + k + '"' + (k === d.perfil ? ' selected' : '') + '>' + esc(PERFIL_NOME[k]) + '</option>').join('') + '</select></label>' + camposProfissional(d, 'usrEd') + '</div><div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary" type="submit">Salvar</button></div></form>');
  }
  if (m.tipo === 'unidade') return janela('Editar unidade', '', formUnidade(UI.draft.unEd, 'formunEd'));
  // registros do atendimento
  const p = S.data.pedidos[m.id]; if (!p || !p.interop) { UI.modal = null; return ''; }
  const pac = S.data.pacientes[p.pac];
  const aba = m.aba || 'ledi';
  const prev = S.lediPrev[m.id];
  const json = conteudoModal();
  const un = pac && UNIDADES[pac.un];
  const pecOk = un && CFG.ledi.municipios[un.ibge] && CFG.ledi.municipios[un.ibge].configurado;
  return janela('Registros do atendimento', esc((pac ? pac.nome : '') + ' · ' + fmtDH(p.concluidoEm) + ' · ' + (p.assinadoPor || espNome(p.esp))), pipeline(p)
    + '<div class="tabs" role="group" aria-label="Formato"><button data-act="aba" data-v="ledi" aria-pressed="' + (aba === 'ledi') + '">e-SUS APS · LEDI</button><button data-act="aba" data-v="fhir" aria-pressed="' + (aba === 'fhir') + '">FHIR R4</button></div>'
    + '<p class="small muted">' + (aba === 'ledi' ? 'Ficha de Atendimento Individual no layout LEDI ' + esc(CFG.ledi.versao) + ', em Thrift binário, como o PEC recebe' + (prev && prev.dados ? ' (' + prev.dados.bytes + ' bytes, ' + esc(prev.dados.nomeArquivo) + ')' : '') + '. Abaixo, a leitura dos campos. É ela que conta a produção no SISAB e os indicadores da Rede Alyne.' : 'Documento FHIR R4 no formato do Registro de Atendimento Clínico, com o encontro virtual. O envio à RNDS depende do credenciamento do consórcio no DATASUS.') + '</p>'
    + (aba === 'fhir' ? envioFhirHtml(p) : envioPecHtml(p, pac, prev))
    + (aba === 'ledi' && (!prev || prev.carregando) ? '<div class="loading" role="status">Montando a ficha no servidor…</div>' : aba === 'ledi' && prev.erro ? '<div class="banner warn small">' + esc(prev.erro) + '</div>' : '<pre class="code" tabindex="0" aria-label="Conteúdo">' + esc(json) + '</pre>')
    + '<div class="row"><button class="btn outline sm" data-act="copiar"' + (json ? '' : ' disabled') + '>Copiar</button><button class="btn outline sm" data-act="baixar"' + (json ? '' : ' disabled') + '>Baixar .json</button>'
    + (aba === 'ledi' && prev && prev.dados ? '<a class="btn outline sm" href="api/ledi/arquivo/' + esc(m.id) + '" download="' + esc(prev.dados.nomeArquivo) + '">Baixar .esus</a>' : '')
    + (aba === 'ledi' && prev && prev.dados && pecOk && S.eu.perfil !== 'regulacao' ? '<button class="btn primary sm" data-act="enviar-pec" data-id="' + m.id + '"' + (prev.dados.erros.length ? ' disabled title="Corrija os pontos acima antes"' : '') + '>' + (p.envios && p.envios.pec && p.envios.pec.status === 'enviado' ? 'Reenviar' : 'Enviar') + ' ao PEC de ' + esc(un.municipio) + '</button>' : '')
    + (aba === 'fhir' && S.fhir && S.fhir.configurado && (ehCoord() || (S.eu.perfil === 'especialista' && p.esp === S.eu.esp)) ? '<button class="btn primary sm" data-act="enviar-fhir" data-id="' + m.id + '"' + (S.fhir.online ? '' : ' disabled title="Repositório fora do ar"') + '>Enviar ao repositório FHIR</button>' : '')
    + '<span class="small muted">SHA-256: <span class="num" style="font-family:var(--mono)">' + esc((p.assinatura && p.assinatura.sha256 || '').slice(0, 16)) + '…</span></span></div>');
}

async function audioConteudo(arquivo) {
  const d = UI.draft.ct; if (!d || !d.id) return;
  try {
    if (arquivo) {
      if (arquivo.size > 12 * 1024 * 1024) throw new Error('O áudio pode ter no máximo 12 MB.');
      const tipo = arquivo.type === 'audio/x-m4a' ? 'audio/mp4' : (arquivo.type || 'audio/mpeg');
      const r = await fetch('api/conteudos/' + d.id + '/audio', { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': tipo }, body: arquivo });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status);
      d.audio = j.audio; toast('Áudio enviado.');
    } else { const j = await api('DELETE', 'conteudos/' + d.id + '/audio'); d.audio = j.audio || null; toast('Áudio removido.'); }
    S.conteudosEq = null; carregarPublico && carregarPublico();
  } catch (e) { toast(e.status ? msgErro(e) : e.message); }
  render();
}

/* ---------- Minha conta: segundo fator (TOTP) e cópia local ---------- */
function blocoSegundoFator() {
  const t = S.tfa;
  if (!t) { carregarTfa(); return '<p class="small muted">Carregando…</p>'; }
  if (t.ativo) return '<p class="small" style="margin:0"><span class="tag t-pec">Ativo</span> Além da senha, o login pede o código do aplicativo autenticador do seu celular.</p>'
    + (t.exigido ? '<p class="small muted">A administração exige o segundo fator para toda a equipe.</p>' : '<form id="formtfaoff" class="row" style="gap:8px;align-items:flex-end"><label class="f" style="flex:1;min-width:160px">Senha para desativar<input class="in" type="password" name="senha" autocomplete="current-password" required></label><button class="btn ghost sm" type="submit">Desativar</button></form>')
    + '<div class="erro" role="alert">' + esc(t.erro || '') + '</div>';
  if (!t.prep) return '<p class="small" style="margin:0">Protege a conta mesmo se alguém descobrir a sua senha. Você vai precisar de um aplicativo autenticador no celular (Google Authenticator, Microsoft Authenticator ou FreeOTP, todos gratuitos).</p><div class="row"><button class="btn primary sm" data-act="tfa-preparar">Ativar o segundo fator</button></div><div class="erro" role="alert">' + esc(t.erro || '') + '</div>';
  return '<ol class="small" style="margin:0;padding-left:18px"><li>No aplicativo autenticador, escolha <b>adicionar conta</b> e depois <b>inserir chave manualmente</b>.</li><li>Nome da conta: <b>' + esc(S.eu.login) + '</b>. Chave: <code style="font-size:15px;user-select:all">' + esc(t.prep.segredo) + '</code> (tipo: baseado em tempo).</li><li>Digite abaixo o código de 6 números que o aplicativo mostrar.</li></ol>'
    + '<p class="small muted" style="margin:0">No celular, você também pode tocar em <a href="' + esc(t.prep.uri) + '">abrir no aplicativo</a>.</p>'
    + '<form id="formtfa" class="row" style="gap:8px;align-items:flex-end"><label class="f" style="flex:1;min-width:140px">Código<input class="in num" name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label><button class="btn primary sm" type="submit">Confirmar e ativar</button></form>'
    + '<div class="erro" role="alert">' + esc(t.erro || '') + '</div>';
}
async function carregarTfa() { try { S.tfa = await api('GET', 'eu/2fa'); } catch (e) { S.tfa = { ativo: false, erro: msgErro(e) }; } scheduleRender(); }
function blocoCacheLocal() {
  const seguro = !!(window.crypto && crypto.subtle);
  return '<section class="card"><h2>Uso sem internet neste aparelho</h2>'
    + (seguro ? '<p class="small" style="margin:0">Os dados ficam guardados neste aparelho de forma cifrada e só enquanto esta aba estiver aberta. Em um celular ou computador <b>só seu</b>, você pode mantê-los para usar sem internet depois de fechar o navegador. Nunca ative em computador compartilhado da unidade.</p>'
      + '<label class="check"><input type="checkbox" data-act="cache-pessoal"' + (cachePessoalAtivo() ? ' checked' : '') + '>Este aparelho é só meu: manter os dados cifrados para uso sem internet</label>'
      : '<p class="small" style="margin:0">Este endereço não usa HTTPS, então nenhum dado fica guardado neste aparelho.</p>') + '</section>';
}

/* ---------- Protocolos clínicos versionados (v1.18) ---------- */
// Cada regra que gera alerta, conduta ou indicador tem versão, fontes e parâmetros. A coordenação de saúde da mulher
// valida cada versão com nome e registro profissional; quando a versão muda, a validação precisa ser refeita.
const NOME_PARAM = { atencaoSist: 'Atenção: sistólica a partir de', atencaoDiast: 'Atenção: diastólica a partir de', urgenteSist: 'Urgente: sistólica a partir de', urgenteDiast: 'Urgente: diastólica a partir de', pontoDeCorte: 'Ponto de corte (escore)' };
function gProtocolos() {
  if (S.protocolos === undefined) { S.protocolos = null; api('GET', 'protocolos').then(r => { S.protocolos = r; render(); }).catch(e => { S.protocolos = { erro: msgErro(e) }; render(); }); }
  const lista = S.protocolos, coord = S.eu && ['admin', 'gestao'].includes(S.eu.perfil);
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Cuidado</span><h1>Protocolos clínicos</h1><p>As regras que geram alertas, condutas e indicadores, com versão, fontes e parâmetros. Cada alerta e cada registro guarda a versão em vigor. Uma regra só deve ser usada com a população depois de validada pela coordenação de saúde da mulher.</p></div></div>';
  if (!lista) return head + '<div class="loading" role="status">Carregando…</div>';
  if (lista.erro) return head + '<div class="banner warn">' + esc(lista.erro) + '</div>';
  const pend = lista.filter(x => !x.validacao).length;
  return head + (pend ? '<div class="banner warn small" role="status"><span><b>' + pend + ' de ' + lista.length + ' protocolos ainda sem validação clínica.</b> Até a validação, trate os alertas como apoio à decisão, nunca como conduta.</span></div>' : '<div class="banner ok small"><span>Todos os protocolos têm validação clínica na versão em vigor.</span></div>')
    + lista.map(x => '<section class="card stack" id="prot-' + esc(x.id) + '"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><h2 style="margin:0">' + esc(x.nome) + '</h2><span class="tag ' + (x.validacao ? 't-pec' : 't-baixa') + '">' + (x.validacao ? 'Validado' : 'A validar') + '</span></div>'
      + '<p class="small muted" style="margin:0">Versão <b class="num">' + esc(x.versao) + '</b> · em vigor desde ' + esc(x.vigenteDesde.split('-').reverse().join('/')) + ' · código <span class="num">' + esc(x.id + '@' + x.versao) + '</span></p>'
      + '<p style="margin:0">' + esc(x.resumo) + '</p>'
      + '<details><summary class="small">Parâmetros e fontes</summary><ul class="small">' + Object.entries(x.parametros).map(([k, v]) => '<li>' + esc(NOME_PARAM[k] || k) + ': <b class="num">' + esc(String(v)) + '</b></li>').join('') + '</ul><p class="small" style="margin:0">Fontes: ' + x.fontes.map(esc).join('; ') + '.</p></details>'
      + (x.validacao ? '<p class="small" style="margin:0">Validado por <b>' + esc(x.validacao.responsavel) + '</b> (' + esc(x.validacao.registro) + ') em ' + fmtDH(x.validacao.em) + (x.validacao.obs ? '. Observação: ' + esc(x.validacao.obs) : '') + '.</p>'
        : (x.validacaoAnterior ? '<p class="small" style="margin:0">A versão ' + esc(x.validacaoAnterior.versao) + ' tinha sido validada por ' + esc(x.validacaoAnterior.responsavel) + '. A versão nova precisa de nova validação.</p>' : ''))
      + (coord && !x.validacao ? '<form class="grid g2" data-form="prot" data-id="' + esc(x.id) + '" style="gap:10px;align-items:end"><label class="f">Responsável clínica (nome completo)<input class="in" name="responsavel" required minlength="5" maxlength="120"></label><label class="f">Registro profissional<input class="in" name="registro" required minlength="3" maxlength="40" placeholder="CRM-PE 00000 ou Coren-PE 000000"></label><label class="f" style="grid-column:1/-1">Observação (opcional)<input class="in" name="obs" maxlength="500"></label><div><button class="btn primary sm" type="submit">Registrar validação</button></div></form>' : '')
      + '</section>').join('');
}
document.addEventListener('submit', async e => {
  const f = e.target; if (!f || f.dataset.form !== 'prot') return;
  try { await api('POST', 'protocolos/' + f.dataset.id + '/validar', { responsavel: f.elements.responsavel.value, registro: f.elements.registro.value, obs: f.elements.obs.value }); S.protocolos = undefined; toast('Validação registrada.'); }
  catch (er) { toast(msgErro(er)); }
  render();
});
