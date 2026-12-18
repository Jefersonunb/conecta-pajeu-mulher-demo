/* v1.18: nome social, raça/cor autodeclarada (categorias do IBGE), povo ou comunidade e deficiência no cadastro */
const RACA_COR = { branca: 'Branca', preta: 'Preta', parda: 'Parda', amarela: 'Amarela', indigena: 'Indígena', nao_declarada: 'Não quis declarar' };
const COMUNIDADES = { quilombola: 'Quilombola', indigena: 'Indígena', cigana: 'Cigana', campo: 'Do campo ou agricultura familiar', ribeirinha: 'Ribeirinha ou pescadora' };
const nomeDe = p => p ? (p.nomeSocial || p.nome) : '';
'use strict';
/* Conecta Pajeú Mulher — telas de entrada, estrutura e telas da equipe de saúde */

/* ====================== Entrada ====================== */
function viewLogin() {
  if (S.loginModo !== 'equipe') return viewPublico();
  return '<div class="login-wrap">' + faixaTopo('<button class="linkbtn" data-act="login-modo" data-v="paciente">Sou paciente: Portal da Mulher</button>' + botaoTema('tema tema-util')) + '<div class="login"><div class="card">' + marca('<div><b>Conecta Pajeú Mulher</b><div class="small muted">Acesso da equipe de saúde</div></div>', '', 'display:flex;gap:10px;align-items:center')
    + (S.loginCodigo ? '<form class="stack" id="formlogin2fa" autocomplete="off"><p style="margin:0"><b>Segundo fator</b></p><p class="small muted" style="margin:0">Abra o aplicativo autenticador do seu celular e digite o código de 6 números de <b>' + esc(S.loginCodigo.login) + '</b>.</p>'
      + '<label class="f" for="lg-codigo">Código<input id="lg-codigo" name="codigo" class="in num" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]*" required autofocus></label>'
      + '<div class="erro" role="alert">' + esc(S.loginErro || '') + '</div><div class="row"><button class="btn primary" type="submit" style="min-height:48px">Confirmar</button><button class="btn ghost" type="button" data-act="login-cancelar-2fa">Voltar</button></div>'
      + '<p class="small muted">Perdeu o celular? A administração pode remover o segundo fator da sua conta.</p></form>' : '')
    + (S.loginCodigo ? '' : '<form class="stack" id="formlogin" autocomplete="on">'
    + '<label class="f" for="lg-login">Login<input id="lg-login" name="login" class="in" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>'
    + '<label class="f" for="lg-senha">Senha<input id="lg-senha" name="senha" type="password" class="in" autocomplete="current-password" required></label>'
    + '<div class="erro" role="alert">' + esc(S.loginErro || '') + '</div><button class="btn primary" type="submit" style="min-height:48px">Entrar</button>'
    + '<p class="small muted">Cada profissional entra com o próprio login. O sistema registra quem acessou os dados de cada mulher (LGPD). Esqueceu a senha? Fale com a coordenação.</p></form>')
    + (S.publico && S.publico.govbr ? '<div class="stack" style="margin-top:12px"><a class="btn outline" href="api/govbr/entrar?lado=equipe" style="min-height:48px">Entrar com gov.br</a><p class="small muted" style="margin:0">Use o CPF cadastrado no seu perfil.</p></div>' : '')
    + '</div></div></div>';
}
function viewSenha(obrigatoria) {
  const min = 8;
  return (obrigatoria ? '<div class="login">' : '') + '<form class="card" id="formsenha"><h1 style="font-size:22px;margin:0">' + (obrigatoria ? 'Crie sua senha' : 'Trocar senha') + '</h1>'
    + (obrigatoria ? '<p class="muted">Olá, ' + esc(S.eu.nome) + '. Sua senha é provisória: troque antes de continuar.</p>' : '')
    + '<label class="f" for="sn-atual">Senha atual<input id="sn-atual" name="atual" type="password" class="in" autocomplete="current-password" required></label>'
    + '<label class="f" for="sn-nova">Nova senha (mínimo ' + min + ' caracteres)<input id="sn-nova" name="nova" type="password" class="in" autocomplete="new-password" minlength="' + min + '" required></label>'
    + '<label class="f" for="sn-nova2">Repita a nova senha<input id="sn-nova2" name="nova2" type="password" class="in" autocomplete="new-password" minlength="' + min + '" required></label>'
    + '<div class="erro" role="alert">' + esc(S.senhaErro || '') + '</div>'
    + '<div class="row"><button class="btn primary" type="submit">Salvar senha</button>' + (obrigatoria ? '<button class="btn ghost" type="button" data-act="sair">Sair</button>' : '') + '</div></form>' + (obrigatoria ? '</div>' : '');
}
const iniciaisU = n => (n || '?').replace(/^(Enf\.|Dra?\.)\s*/, '').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();

/* ====================== Estrutura ====================== */
function badges() {
  const pacIds = new Set(all('pacientes').filter(p => p.un === UI.ubs).map(p => p.id));
  const ab = all('alertas').filter(a => a.status === 'aberto' && pacIds.has(a.pac));
  const sols = all('solicitacoes').filter(x => x.un === UI.ubs && x.status === 'nova').length;
  const msgs = all('conversas').filter(c => c.aguardando && pacIds.has(c.id)).length + sols;
  return { alertas: ab.length, urg: ab.filter(a => a.nivel === 'urgente').length, msgs, sols };
}
function render() {
  pend = false;
  const app = document.getElementById('app');
  if (S.precisaLogin) { app.innerHTML = viewLogin(); return; }
  if (S.semServidor) { app.innerHTML = '<div class="login"><div class="card"><h1 style="font-size:22px;margin:0">Servidor não encontrado</h1><p>O aparelho não conseguiu falar com o servidor do Conecta Pajeú. Verifique a internet ou a rede. Tentando de novo a cada 10 segundos…</p><div><button class="btn outline" data-act="tentar">Tentar agora</button></div></div></div>'; return; }
  if (!S.eu) { app.innerHTML = '<div class="login"><div class="loading" role="status">Conectando…</div></div>'; return; }
  if (S.eu.trocarSenha) { app.innerHTML = viewSenha(true); return; }
  if (S.eu.perfil !== 'cidada' && S.exigir2fa && !S.eu.segundoFator) { app.innerHTML = '<div class="login"><div class="card stack"><h1 style="font-size:22px;margin:0">Ative o segundo fator</h1><p class="muted" style="margin:0">A administração exige um código do celular, além da senha, para entrar no Conecta.</p>' + blocoSegundoFator() + '<button class="btn ghost" data-act="sair">Sair</button></div></div>'; return; }
  if (S.eu.perfil === 'cidada') { app.innerHTML = viewPortal() + (UI.modal ? viewModal() : ''); const cb = document.getElementById('chatbody'); if (cb) cb.scrollTop = cb.scrollHeight; return; }
  const b = badges();
  const role = ROLES[UI.role];
  const permitidos = rolesPermitidos();
  if (typeof RD !== 'undefined' && !RD.pend && S.online && permitidos.includes('rede')) rdCarregar('pend', 'rede/pendencias');
  const rdP = (typeof RD !== 'undefined' && RD.pend && !RD.pend.erro) ? RD.pend : {};
  const cnt = (k, v) => k === 'rede' && v === 'recebidos' && rdP.aReceber ? rdP.aReceber : k === 'rede' && v === 'comunicacoes' && rdP.comunicacoesPendentes ? rdP.comunicacoesPendentes : k === 'enfermeira' && v === 'alertas' && b.alertas ? b.alertas : k === 'enfermeira' && v === 'mensagens' && b.msgs ? b.msgs : 0;
  const roleNav = Object.entries(ROLES).filter(([k]) => permitidos.includes(k)).map(([k, r]) => {
    const on = k === UI.role;
    const tot = k === 'enfermeira' ? b.alertas + b.msgs : k === 'rede' ? (rdP.aReceber || 0) + (rdP.comunicacoesAtrasadas || 0) : 0;
    let html = '<button class="navbtn role" data-act="role" data-v="' + k + '"' + (on ? ' aria-current="true"' : '') + '><span>' + esc(r.label) + '</span>' + (tot ? '<span class="count">' + tot + '</span>' : '') + '</button>';
    if (on) html += viewsDe(k).map(([v, l]) => '<button class="navbtn sub" data-act="view" data-v="' + v + '"' + (UI.view === v ? ' aria-current="page"' : '') + '>' + esc(l) + (cnt(k, v) ? '<span class="count">' + cnt(k, v) + '</span>' : '') + '</button>').join('');
    return html;
  }).join('');
  const nPend = minhas().length;
  const modeChip = S.online ? '<span class="chip l-pn">Conectado · ao vivo</span>' : '<span class="chip t-offline">Sem conexão' + (nPend ? ' · ' + nPend + ' guardada' + (nPend > 1 ? 's' : '') + ' no aparelho' : '') + '</span>';
  const local = naUnidadeF() && UNIDADES[S.eu.unidade] ? unNome(S.eu.unidade) + (S.eu.perfil === 'acs' && S.eu.microarea ? ' · microárea ' + S.eu.microarea : '') : S.eu.perfil === 'especialista' ? (S.eu.area || '') : '';
  const userbox = '<div class="userbox"><div class="row" style="gap:8px;flex-wrap:nowrap"><span class="uav" aria-hidden="true">' + esc(iniciaisU(S.eu.nome)) + '</span><div style="min-width:0"><b style="display:block">' + esc(S.eu.nome) + '</b><span class="small muted">' + esc(PERFIL_NOME[S.eu.perfil] + (local ? ' · ' + local : '')) + '</span></div></div><div class="row" style="gap:6px"><button class="btn ghost sm" data-act="conta">Trocar senha</button><button class="btn ghost sm" data-act="sair">Sair</button>' + botaoTema('tema so-icone') + '</div></div>';
  const servico = CFG && CFG.servico ? CFG.servico : 'Conecta Pajeú Mulher';
  const side = '<aside class="side" aria-label="Telas">' + marca('<div><b>' + esc(servico) + '</b><span>Saúde da mulher no Pajeú</span></div>')
    + '<nav class="roles" aria-label="Áreas"><div class="rl">' + (permitidos.length > 1 ? 'Áreas' : 'Telas') + '</div>' + roleNav + '</nav>'
    + '<nav class="roles" aria-label="Território"><div class="rl">Território</div><a class="navbtn" href="cooperacao.html" target="_blank" rel="noopener">Sala de Cooperação Social do Pajeú</a></nav>'
    + '<nav class="roles" aria-label="Ajuda"><div class="rl">Ajuda</div><a class="navbtn" href="guia.html#' + ({ enfermeira: 'unidade', regulacao: 'regulacao', especialista: 'especialista', gestao: 'gestao', rede: 'rede' }[UI.role] || 'unidade') + '" target="_blank" rel="noopener">Guia de navegação</a>' + (window.TOUR_CONECTA ? TOUR_CONECTA.botao('navbtn').replace('>Tour<', '>Fazer o tour<') : '') + (window.GUIA_CONECTA ? GUIA_CONECTA.botaoDicas('navbtn') : '') + '</nav>'
    + '<div class="side-foot">' + modeChip + userbox + '</div></aside>';
  const top = '<header class="topbar">' + marca('<div style="min-width:0"><b>Conecta Pajeú</b><span>' + esc(S.online ? 'Conectado' : 'Sem conexão') + '</span></div>')
    + (permitidos.length > 1 ? '<label class="sr" style="position:absolute;left:-9999px" for="rolesel">Área</label><select id="rolesel" data-act="rolesel" aria-label="Área">'
    + Object.entries(ROLES).filter(([k]) => permitidos.includes(k)).map(([k, r]) => '<option value="' + k + '"' + (k === UI.role ? ' selected' : '') + '>' + esc(r.curto) + '</option>').join('') + '</select>' : '')
    + '<a class="tema so-icone" href="guia.html" target="_blank" rel="noopener" aria-label="Guia de navegação" data-dica="Abre o guia de navegação, que explica cada tela e funcionalidade." style="font-weight:800;text-decoration:none;display:inline-grid;place-items:center">?</a>' + botaoTema('tema so-icone') + '<button class="uav" data-act="conta" aria-label="Minha conta: ' + esc(S.eu.nome) + '">' + esc(iniciaisU(S.eu.nome)) + '</button></header>';
  const bottom = viewsDe(UI.role).length > 1 ? '<nav class="bottomnav" aria-label="Telas">' + viewsDe(UI.role).slice(0, 5).map(([v, l]) => '<button data-act="view" data-v="' + v + '"' + (UI.view === v ? ' aria-current="page"' : '') + '>' + ico(v) + '<span>' + esc(l.replace(' regional', '').replace(' (LGPD)', '')) + '</span>' + (cnt(UI.role, v) ? '<span class="dot">' + cnt(UI.role, v) + '</span>' : '') + '</button>').join('') + '</nav>' : '';
  let body;
  if (!ready() || !CFG) body = '<div class="loading" role="status">Carregando…</div>';
  else if (S.pend && S.pend.bloqueado) body = viewBloqueio();
  else body = UI.view === 'teleconsultas' ? viewTeleconsultas() : ({ enfermeira: viewEnfermeira, regulacao: viewRegulacao, especialista: viewEspecialista, gestao: viewGestao, rede: viewRede }[UI.role])();
  const offBanner = !S.online && ready() ? '<div class="banner warn" role="status"><b>Sem conexão.</b>&nbsp;O que você fizer fica guardado neste aparelho e é enviado quando a rede voltar' + (nPend ? ' (' + nPend + ' pendente' + (nPend > 1 ? 's' : '') + ')' : '') + '.</div>' : '';
  app.innerHTML = '<div class="shell">' + side + '<div style="min-width:0">' + top + '<main class="main fadein" id="main">' + offBanner + body + '</main></div></div>' + bottom + (UI.modal ? viewModal() : '');
  const tb = document.getElementById('threadbody'); if (tb) tb.scrollTop = tb.scrollHeight;
}
const vazio = (titulo, txt, botao) => '<div class="empty"><h2>' + esc(titulo) + '</h2><p>' + txt + '</p>' + (botao || '') + '</div>';

/* ====================== Enfermagem da UBS ====================== */
function saudacao() { const h = +new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Recife' }).format(now()); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function pacsDaUnidade() { return all('pacientes').filter(p => p.un === UI.ubs).sort((a, b) => a.nome.localeCompare(b.nome)); }
const primeiroNome = n => String(n || '').split(' ')[0];
function viewEnfermeira() {
  if (!UNIDADES[UI.ubs]) return ehCoord() ? vazio('Nenhuma unidade cadastrada', 'Cadastre as unidades de saúde (CNES e INE) em Gestão &gt; Unidades.', '<button class="btn primary" data-act="ir" data-v="gestao-unidades">Cadastrar unidade</button>') : vazio('Unidade não encontrada', 'Sua unidade não está ativa no sistema. Fale com a coordenação.');
  const un = UNIDADES[UI.ubs];
  const titulos = { inicio: saudacao() + ', ' + esc(primeiroNome(naUnidadeF() ? S.eu.nome : 'equipe')), agenda: 'Agenda da unidade', novo: 'Novo pedido de teleinterconsulta', mulheres: S.eu.perfil === 'acs' ? 'Pessoas da minha microárea' : 'Mulheres acompanhadas', mensagens: S.eu.perfil === 'acs' ? 'Pedidos diretos da minha área' : 'Pedidos das cidadãs e mensagens', alertas: 'Alertas de pressão', dia: 'Lista do dia', indicadores: 'Indicadores do cuidado' };
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">' + esc(un.ubs) + ' · ' + esc(un.municipio) + '</span><h1>' + titulos[UI.view] + '</h1></div>'
    + (naUnidadeF() ? '' : '<label class="f" style="flex-direction:row;align-items:center;gap:8px;max-width:100%;min-width:0" for="ubssel"><span class="small muted">Unidade</span><select id="ubssel" class="in" style="width:auto;max-width:100%;min-width:0;min-height:40px" data-act="ubs">' + Object.entries(UNIDADES).filter(([, x]) => S.eu.perfil !== 'secretario' || x.ibge === S.eu.municipio).map(([k, u]) => '<option value="' + k + '"' + (k === UI.ubs ? ' selected' : '') + '>' + esc(u.ubs + ', ' + u.municipio) + '</option>').join('') + '</select></label>') + '</div>';
  return head + ({ inicio: enfInicio, agenda: viewAgenda, novo: enfNovo, mulheres: enfMulheres, mensagens: enfMensagens, alertas: enfAlertas, dia: viewListaDia, indicadores: viewIndicadores }[UI.view] || enfInicio)();
}
function enfInicio() {
  const pacIds = new Set(pacsDaUnidade().map(p => p.id));
  const urg = all('alertas').filter(a => a.status === 'aberto' && a.nivel === 'urgente' && pacIds.has(a.pac)).sort((a, b) => b.at - a.at);
  const conv = all('conversas').filter(c => c.aguardando && pacIds.has(c.id)).sort((a, b) => (b.ultimaDaMulher || 0) - (a.ultimaDaMulher || 0));
  const peds = all('pedidos').filter(p => pacIds.has(p.pac));
  const ag = peds.filter(p => p.status === 'agendado').sort((a, b) => a.quando - b.quando);
  const off = minhas().filter(o => o.col === 'pedidos').length;
  const gest = pacsDaUnidade().filter(p => p.gestante && p.gestante.risco !== 'baixo');
  let h = '';
  urg.forEach(a => { const p = S.data.pacientes[a.pac]; h += '<div class="banner urg"><div class="grow stack" style="gap:4px;flex:1"><span class="eyebrow" style="color:var(--urg-fg)">Alerta urgente · ' + ago(a.at) + '</span><b style="font-size:17px">' + esc(nomeDe(p)) + ' · PA ' + a.s + '/' + a.d + '</b><span class="small">' + (a.sintoma ? 'Relatou: ' + esc(a.sintoma.toLowerCase()) + '. ' : '') + 'O Portal orientou procurar a maternidade ou ligar 192.</span></div><button class="btn danger sm" data-act="view" data-v="alertas">Ver alerta</button></div>'; });
  const sols = all('solicitacoes').filter(x => x.un === UI.ubs && x.status === 'nova');
  const sig = sols.filter(x => x.sigiloso);
  if (sig.length) h += '<div class="banner urg"><div class="stack" style="gap:2px;flex:1"><b>' + sig.length + ' pedido' + (sig.length > 1 ? 's' : '') + ' de ajuda sigiloso' + (sig.length > 1 ? 's' : '') + '</b><span class="small">Acolhimento com sigilo: ligue só no horário indicado e confirme se ela pode falar.</span></div><button class="btn danger sm" data-act="view" data-v="mensagens">Ver</button></div>';
  if (sols.length - sig.length) h += '<div class="banner info"><div class="stack" style="gap:2px;flex:1"><b>' + (sols.length - sig.length) + ' pedido' + (sols.length - sig.length > 1 ? 's' : '') + ' de atendimento pelo Portal</b><span class="small muted">Mulheres pedindo contato, exame ou acesso ao Portal.</span></div><button class="btn outline sm" data-act="view" data-v="mensagens">Ver</button></div>';
  conv.slice(0, 3).forEach(c => { const p = S.data.pacientes[c.id]; const ult = (c.msgs || []).filter(m => m.de === 'mulher').slice(-1)[0]; h += '<div class="banner info"><div class="stack" style="gap:2px;flex:1;min-width:0"><b>' + esc(nomeDe(p)) + ' mandou mensagem</b><span class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(ult ? ult.txt : '') + '</span></div><button class="btn outline sm" data-act="abrir-conversa" data-id="' + c.id + '">Responder</button></div>'; });
  if (conv.length > 3) h += '<button class="btn ghost sm" data-act="view" data-v="mensagens">Ver todas as ' + conv.length + ' mensagens</button>';
  h += '<div class="row"><button class="btn primary" style="min-height:54px;font-size:16px;flex:1" data-act="view" data-v="novo">' + ico('novo', 20) + ' Novo pedido de teleinterconsulta</button><button class="btn outline" style="min-height:54px" data-act="nova-mulher">Cadastrar mulher</button></div>';
  h += '<div class="grid g2"><section class="card"><h2>Próximas teleinterconsultas</h2>' + (ag.length ? '<div class="list">' + ag.map(p => { const pac = S.data.pacientes[p.pac]; return '<div class="item"><div class="when"><b class="num">' + fmtH(p.quando) + '</b><span>' + fmtDia(p.quando) + '</span></div><div class="grow"><div class="t">' + esc(nomeDe(pac)) + '</div><div class="small muted">' + esc(LINHAS[p.linha].nome) + ' · ' + esc(espNome(p.esp)) + (p.confirmado ? ' · <b>confirmada</b>' : '') + '</div></div><a class="btn outline sm" href="' + sala(p.id) + '" target="_blank" rel="noopener" data-act="sala" data-id="' + p.id + '">Sala</a></div>'; }).join('') + '</div>' : '<p class="muted">Nenhuma teleinterconsulta marcada para esta unidade.</p>') + '<div><button class="btn ghost sm" data-act="view" data-v="teleconsultas">' + ico('video', 16) + ' Todas as teleconsultas e reuniões</button></div></section>';
  const acao = all('acoes').filter(a => a.status !== 'cancelada' && a.ibge === (UNIDADES[UI.ubs] || {}).ibge && acaoInicio(a) > now() - 6 * H).sort((a, b) => acaoInicio(a) - acaoInicio(b))[0];
  if (acao) { const ins = acao.inscritas || []; h += '<section class="card"><div class="row between"><div><span class="eyebrow">Unidade móvel no município</span><h2 style="margin:0">' + esc(fmtDH(acaoInicio(acao))) + ' · ' + esc(acao.local) + '</h2><div class="small muted">' + esc(acao.servicos.map(x => (CFG.servicosAcao || {})[x] || x).join(', ')) + ' · ' + ins.length + ' inscrita' + (ins.length === 1 ? '' : 's') + (acao.vagas ? ' de ' + acao.vagas + ' vagas' : '') + '</div></div><button class="btn ghost sm" data-act="ver-inscritas" data-id="' + acao.id + '">' + (UI.sel.inscritas === acao.id ? 'Ocultar' : 'Ver inscritas') + '</button></div>' + (UI.sel.inscritas === acao.id ? listaInscritas(ins) : '') + '</section>'; }
  h += '<section class="card"><h2>Meus pedidos</h2><div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">'
    + '<div class="kpi"><span class="v">' + peds.filter(p => p.status === 'fila').length + '</span><span class="l">na fila</span></div>'
    + '<div class="kpi"><span class="v">' + ag.length + '</span><span class="l">agendados</span></div>'
    + '<div class="kpi" style="' + (off ? 'background:var(--warn-bg);border-color:var(--warn-line)' : '') + '"><span class="v">' + off + '</span><span class="l">aguardando conexão</span></div></div>'
    + '<button class="item clickable" style="border:1px solid var(--line);border-radius:12px;background:transparent;text-align:left;width:100%" data-act="view" data-v="mulheres"><div class="grow"><div class="t">Gestantes de alto e médio risco</div><div class="small muted">' + gest.length + ' acompanhadas nesta unidade</div></div><span aria-hidden="true">›</span></button></section></div>';
  return h;
}
function enfNovo() {
  const d = UI.draft.novo, e = d.erros || {};
  const pacs = pacsDaUnidade();
  const sel = d.pac && S.data.pacientes[d.pac];
  let h = '<form class="card" id="formnovo" novalidate>';
  if (sel) {
    h += '<div class="stack" style="gap:6px"><span style="font-weight:600;font-size:14px">Mulher</span><div class="item" style="border:1.5px solid var(--accent);border-radius:12px;padding:10px 12px"><span class="avatar">' + esc(iniciais(sel.nome)) + '</span><div class="grow"><div class="t">' + esc(sel.nome) + '</div><div class="small muted">' + idade(sel.nasc) + ' anos · ' + docPac(sel) + (sel.gestante ? ' · ' + igSem(sel.gestante.dum) + ' semanas' : '') + '</div></div><button type="button" class="btn ghost sm" data-act="trocar-pac">Trocar</button></div></div>';
  } else {
    h += '<label class="f" for="busca">Mulher<input id="busca" class="in" type="search" autocomplete="off" placeholder="Nome, CNS ou CPF" value="' + esc(d.busca) + '" data-bind="novo.busca" data-live="busca"><span class="hint">Busca nas mulheres cadastradas na unidade. Não achou? <button type="button" class="linkbtn" data-act="nova-mulher">Cadastrar mulher</button></span></label><div id="buscares" class="list">' + buscaRes(pacs, d.busca, 'escolher-pac') + '</div>' + (e.pac ? '<span class="err">' + esc(e.pac) + '</span>' : '');
  }
  h += '<fieldset><legend>Linha de cuidado</legend><div class="chips">' + Object.entries(LINHAS).map(([k, l]) => '<button type="button" class="chipbtn" data-act="set-novo" data-k="linha" data-v="' + k + '" aria-pressed="' + (d.linha === k) + '">' + esc(l.nome) + '</button>').join('') + '</div></fieldset>';
  h += '<label class="f" for="motivo">O que você precisa do especialista?<textarea id="motivo" class="in" rows="3" data-bind="novo.motivo" placeholder="Ex.: 26 semanas, PA 142/92 hoje. Ajuste de conduta e quando encaminhar.">' + esc(d.motivo) + '</textarea>' + (e.motivo ? '<span class="err">' + esc(e.motivo) + '</span>' : '') + '</label>';
  h += '<fieldset><legend>Risco clínico</legend><div class="seg">' + [['baixo', 'Baixo'], ['medio', 'Médio'], ['alto', 'Alto']].map(([k, l]) => '<button type="button" data-act="set-novo" data-k="risco" data-v="' + k + '" aria-pressed="' + (d.risco === k) + '">' + l + '</button>').join('') + '</div></fieldset>';
  h += '<fieldset><legend>Vulnerabilidade (aumenta a prioridade na fila)</legend>' + Object.entries(VULN).map(([k, l]) => '<label class="check"><input type="checkbox" data-act="vuln" data-v="' + k + '"' + (d.vuln.includes(k) ? ' checked' : '') + '>' + esc(l) + '</label>').join('') + '</fieldset>';
  h += '<div class="f"><span>Exames, laudos ou cartão da gestante (foto ou PDF, até 10 MB)</span>'
    + (sel ? '<input id="anexo" class="in" type="file" accept="image/*,application/pdf" multiple data-act="anexo" style="padding:9px">' : '<span class="hint">Escolha a mulher antes de anexar.</span>')
    + (d.anexos.length ? '<div class="row" style="gap:6px">' + d.anexos.map((a, i) => '<span class="chip l-gin">' + esc(a.nome || a) + ' <button type="button" class="linkbtn" data-act="tirar-anexo" data-v="' + i + '" aria-label="Remover ' + esc(a.nome || a) + '">×</button></span>').join('') + '</div>' : '')
    + (S.enviandoAnexo ? '<span class="hint">Enviando arquivo…</span>' : '') + '</div>';
  h += '<label class="check"><input type="checkbox" data-act="consent"' + (d.consent ? ' checked' : '') + '>A mulher concordou com a teleinterconsulta e o termo foi registrado</label>' + (e.consent ? '<span class="err">' + esc(e.consent) + '</span>' : '');
  h += '<button type="submit" class="btn primary block" style="min-height:52px">' + (S.online ? 'Enviar para a fila regional' : 'Guardar e enviar quando houver conexão') + '</button></form>';
  return h;
}
function buscaRes(pacs, q, acao) {
  q = (q || '').trim().toLowerCase(); const dig = q.replace(/\D/g, '');
  const r = pacs.filter(p => !q || p.nome.toLowerCase().includes(q) || (dig.length > 3 && ((p.cns || '').includes(dig) || (p.cpf || '').includes(dig)))).slice(0, acao === 'escolher-pac' ? 6 : 200);
  if (!r.length) return '<p class="muted small">' + (pacs.length ? 'Ninguém encontrado nesta unidade.' : 'Nenhuma mulher cadastrada nesta unidade ainda.') + '</p>';
  return r.map(p => '<button type="button" class="item clickable" style="width:100%;text-align:left;background:' + (acao === 'sel-pac' && p.id === UI.sel.pac ? 'var(--accent-soft)' : 'transparent') + ';border:0;border-top:1px solid var(--line)" data-act="' + acao + '" data-id="' + p.id + '"><span class="avatar">' + esc(iniciais(p.nome)) + '</span><span class="grow"><span class="t" style="display:block">' + esc(nomeDe(p)) + '</span><span class="small muted">' + idade(p.nasc) + ' anos' + (p.gestante ? ' · ' + igSem(p.gestante.dum) + ' semanas' : '') + ' · ' + docPac(p) + '</span></span>' + (p.gestante ? '<span class="chip l-pn">' + (p.gestante.risco === 'alto' ? 'Alto risco' : 'Gestante') + '</span>' : '') + '</button>').join('');
}
function enfMulheres() {
  const pacs = pacsDaUnidade();
  const editando = UI.draft.pac;
  const sel = UI.sel.pac && S.data.pacientes[UI.sel.pac] && S.data.pacientes[UI.sel.pac].un === UI.ubs ? UI.sel.pac : null;
  const lista = '<section class="card"><div class="row between"><h2>' + pacs.length + ' cadastrada' + (pacs.length === 1 ? '' : 's') + '</h2><button class="btn primary sm" data-act="nova-mulher">Cadastrar</button></div>'
    + '<input class="in" type="search" placeholder="Buscar por nome, CNS ou CPF" value="' + esc(UI.draft.busca) + '" data-bind="busca" data-live="lista" aria-label="Buscar mulher">'
    + '<div class="list" id="listares">' + buscaRes(pacs, UI.draft.busca, 'sel-pac') + '</div></section>';
  if (editando) return '<div class="split"><div class="narrow">' + lista + '</div><div class="wide">' + formPaciente(editando) + '</div></div>';
  if (!sel) return '<div class="split"><div class="wide">' + lista + '</div><div class="narrow"><div class="empty">Escolha uma mulher para ver a ficha, a pressão enviada, os pedidos e o contato.</div></div></div>';
  return '<div class="split"><div class="narrow">' + lista + '</div><div class="wide">' + fichaPaciente(sel) + '</div></div>';
}
function rascunhoPaciente(p) {
  return p ? { id: p.id, nome: p.nome, nomeSocial: p.nomeSocial || '', racaCor: p.racaCor || '', comunidade: p.comunidade || '', deficiencia: !!p.deficiencia, nasc: p.nasc, cns: p.cns || '', cpf: p.cpf || '', tel: fmtTel(p.tel), local: p.local || '', gestante: !!p.gestante, dum: p.gestante ? dataInput(p.gestante.dum) : '', risco: p.gestante ? p.gestante.risco : 'medio', motivo: p.gestante ? p.gestante.motivo || '' : '', monitorarPA: !!p.monitorarPA, coloDeMae: !!p.coloDeMae, autoriza: Object.assign({ whatsapp: false, sms: false, ligacao: true, educativas: false }, p.autoriza || {}), lgpd: !!p.lgpd, microarea: p.microarea || '', erro: '' }
    : { id: null, nome: '', nomeSocial: '', racaCor: '', comunidade: '', deficiencia: false, nasc: '', cns: '', cpf: '', tel: '', local: '', gestante: false, dum: '', risco: 'medio', motivo: '', monitorarPA: false, coloDeMae: false, autoriza: { whatsapp: true, sms: true, ligacao: true, educativas: false }, lgpd: false, microarea: '', erro: '' };
}
function formPaciente(d) {
  const cb = (k, l) => '<label class="check"><input type="checkbox" data-bind="pac.' + k + '"' + (k.split('.').reduce((o, x) => o && o[x], d) ? ' checked' : '') + '>' + l + '</label>';
  const cns = d.cns.replace(/\D/g, ''), cpf = d.cpf.replace(/\D/g, '');
  return '<form class="card" id="formpac" novalidate><h2>' + (d.id ? 'Editar cadastro' : 'Cadastrar mulher') + '</h2>'
    + '<label class="f" for="pc-nome">Nome completo (como no documento)<input id="pc-nome" class="in" data-bind="pac.nome" value="' + esc(d.nome) + '" autocomplete="off" required></label>'
    + '<label class="f" for="pc-social">Nome social (opcional)<input id="pc-social" class="in" data-bind="pac.nomeSocial" value="' + esc(d.nomeSocial || '') + '" autocomplete="off" maxlength="80"><span class="hint">Como ela quer ser chamada. Aparece na ficha e nas listas no lugar do nome do documento.</span></label>'
    + '<div class="grid g2" style="gap:10px"><label class="f" for="pc-raca">Raça/cor (autodeclarada)<select id="pc-raca" class="in" data-bind="pac.racaCor"><option value="">Perguntar à mulher…</option>' + Object.entries(RACA_COR).map(([k, l]) => '<option value="' + k + '"' + (d.racaCor === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
    + '<label class="f" for="pc-com">Povo ou comunidade (opcional)<select id="pc-com" class="in" data-bind="pac.comunidade"><option value="">Nenhum ou não informado</option>' + Object.entries(COMUNIDADES).map(([k, l]) => '<option value="' + k + '"' + (d.comunidade === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div>'
    + cb('deficiencia', 'Pessoa com deficiência')
    + '<div class="grid g2" style="gap:10px"><label class="f" for="pc-nasc">Data de nascimento<input id="pc-nasc" type="date" class="in" data-bind="pac.nasc" value="' + esc(d.nasc) + '" max="' + dataInput(now()) + '" required></label>'
    + '<label class="f" for="pc-tel">Celular com DDD (WhatsApp)<input id="pc-tel" class="in" inputmode="tel" data-bind="pac.tel" value="' + esc(d.tel) + '" placeholder="(87) 9 9999-9999"></label>'
    + '<label class="f" for="pc-cns">CNS (cartão do SUS)<input id="pc-cns" class="in num" inputmode="numeric" data-bind="pac.cns" value="' + esc(d.cns) + '">' + (cns ? '<span class="hint">' + (cnsValido(cns) ? 'CNS válido' : '<span class="err">CNS inválido</span>') + '</span>' : '') + '</label>'
    + '<label class="f" for="pc-cpf">CPF<input id="pc-cpf" class="in num" inputmode="numeric" data-bind="pac.cpf" value="' + esc(d.cpf) + '">' + (cpf ? '<span class="hint">' + (cpfValido(cpf) ? 'CPF válido' : '<span class="err">CPF inválido</span>') + '</span>' : '<span class="hint">Informe o CNS, o CPF ou os dois.</span>') + '</label></div>'
    + (function () { const un = d.id ? (S.data.pacientes[d.id] || {}).un : UI.ubs; const acs = Object.entries(PROF).filter(([, p]) => p.perfil === 'acs' && p.unidade === un).sort((a, b) => (a[1].microarea || '').localeCompare(b[1].microarea || '')); return S.eu.perfil === 'acs' ? '<p class="small muted" style="margin:0">Cadastro na sua microárea (' + esc(S.eu.microarea || '') + ').</p>' : '<label class="f" for="pc-ma">Microárea (agente comunitário responsável)<select id="pc-ma" class="in" data-bind="pac.microarea"><option value="">Sem microárea definida (pedidos diretos vão à unidade)</option>' + acs.map(([, p]) => '<option value="' + esc(p.microarea) + '"' + (d.microarea === p.microarea ? ' selected' : '') + '>Microárea ' + esc(p.microarea) + ' · ' + esc(nomeDe(p)) + '</option>').join('') + (d.microarea && !acs.some(([, p]) => p.microarea === d.microarea) ? '<option value="' + esc(d.microarea) + '" selected>Microárea ' + esc(d.microarea) + ' (sem ACS cadastrado)</option>' : '') + '</select></label>'; })()
    + '<label class="f" for="pc-local">Endereço ou comunidade<input id="pc-local" class="in" data-bind="pac.local" value="' + esc(d.local) + '" placeholder="Rua, número, sítio ou comunidade"></label>'
    + '<fieldset><legend>Acompanhamento</legend>' + cb('gestante', 'Gestante')
    + (d.gestante ? '<div class="grid g2" style="gap:10px"><label class="f" for="pc-dum">Data da última menstruação (DUM)<input id="pc-dum" type="date" class="in" data-bind="pac.dum" value="' + esc(d.dum) + '" max="' + dataInput(now()) + '"></label><label class="f" for="pc-risco">Risco gestacional<select id="pc-risco" class="in" data-bind="pac.risco">' + [['baixo', 'Habitual'], ['medio', 'Médio'], ['alto', 'Alto']].map(([k, l]) => '<option value="' + k + '"' + (d.risco === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div><label class="f" for="pc-mot">Motivo do risco<input id="pc-mot" class="in" data-bind="pac.motivo" value="' + esc(d.motivo) + '" placeholder="Ex.: hipertensão, diabetes, idade"></label>' + cb('coloDeMae', 'Inscrita no programa Colo de Mãe (SES-PE)') : '')
    + cb('monitorarPA', 'Acompanhar pressão arterial pelo Portal') + '</fieldset>'
    + '<fieldset><legend>A mulher autorizou contato por</legend>' + cb('autoriza.ligacao', 'Ligação') + cb('autoriza.whatsapp', 'WhatsApp') + cb('autoriza.sms', 'SMS') + (d.gestante && !integrado() ? cb('autoriza.educativas', 'Mensagens semanais de orientação da gestação e do pós-parto') : '') + '</fieldset>'
    + cb('lgpd', 'A mulher foi informada sobre o uso dos seus dados pela equipe de saúde (LGPD)')
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div>'
    + '<div class="row"><button class="btn primary" type="submit">Salvar cadastro</button><button class="btn ghost" type="button" data-act="cancelar-pac">Cancelar</button></div></form>';
}
function bpChart(meds) {
  if (!meds.length) return '<p class="muted small">Nenhuma medida registrada ainda.</p>';
  const W = 520, Hh = 170, L = 34, R = 12, T = 12, B = 26;
  const xs = meds.map((m, i) => L + (meds.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (meds.length - 1)));
  const lo = 70, hi = 180, y = v => T + (hi - Math.min(hi, Math.max(lo, v))) / (hi - lo) * (Hh - T - B);
  const line = (k, col) => '<polyline fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round" points="' + meds.map((m, i) => xs[i].toFixed(1) + ',' + y(m[k]).toFixed(1)).join(' ') + '"/>';
  const ref = (v, col, lab) => '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + col + '" stroke-dasharray="4 4" stroke-width="1.25"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + lab + '</text>';
  const dots = meds.map((m, i) => { const c = m.nivel === 'urgente' ? 'var(--urg-solid)' : m.nivel === 'atencao' ? 'var(--warn-line)' : 'var(--accent)'; return '<circle cx="' + xs[i] + '" cy="' + y(m.s) + '" r="' + (i === meds.length - 1 ? 6 : 4) + '" fill="' + c + '"><title>' + m.s + '/' + m.d + ' em ' + fmtDH(m.at) + '</title></circle><circle cx="' + xs[i] + '" cy="' + y(m.d) + '" r="3" fill="var(--muted)"/>'; }).join('');
  const labs = meds.map((m, i) => (meds.length <= 8 || i % 2 === 0 || i === meds.length - 1) ? '<text x="' + xs[i] + '" y="' + (Hh - 6) + '" text-anchor="middle">' + fmtDia(m.at) + '</text>' : '').join('');
  return '<div style="overflow-x:auto"><svg class="svgchart" viewBox="0 0 ' + W + ' ' + Hh + '" width="100%" style="min-width:300px;max-width:100%" role="img" aria-label="Pressão arterial: última ' + meds[meds.length - 1].s + '/' + meds[meds.length - 1].d + '">'
    + ref(160, 'var(--urg-solid)', '160') + ref(140, 'var(--warn-line)', '140') + ref(90, 'var(--line-strong)', '90')
    + line('d', 'var(--muted)') + line('s', 'var(--accent)') + dots + labs + '</svg></div><p class="small muted">Linha verde: sistólica · cinza: diastólica · tracejados: limites de atenção (140/90) e urgência (160/110).</p>';
}
function fichaPaciente(id) {
  const p = pacById(id);
  const meds = all('medidas').filter(m => m.pac === id).sort((a, b) => a.at - b.at).slice(-12);
  const peds = all('pedidos').filter(x => x.pac === id).sort((a, b) => b.criadoEm - a.criadoEm);
  let h = '<section class="card"><div class="row between"><div class="stack" style="gap:4px"><h2>' + esc(nomeDe(p)) + '</h2>' + (p.nomeSocial ? '<span class="muted small">Nome no documento: ' + esc(p.nome) + '</span>' : '') + '<span class="muted small">' + idade(p.nasc) + ' anos (' + nasc2data(p.nasc) + ') · ' + docPac(p) + (p.cns && p.cpf ? ' · CPF ' + fmtCpf(p.cpf) : '') + (p.tel ? ' · ' + esc(fmtTel(p.tel)) : '') + '</span>' + (p.local ? '<span class="muted small">' + esc(p.local) + '</span>' : '') + '</div><div class="row" style="gap:6px"><button class="btn ghost sm" data-act="editar-pac" data-id="' + id + '">Editar</button><button class="btn primary sm" data-act="novo-para" data-id="' + id + '">Novo pedido</button></div></div>';
  if (p.gestante) h += '<div class="row"><span class="chip l-pn">' + igSem(p.gestante.dum) + ' semanas · risco ' + ({ alto: 'alto', medio: 'médio', baixo: 'habitual' }[p.gestante.risco] || '') + '</span>' + (p.gestante.motivo ? '<span class="chip l-gin">' + esc(p.gestante.motivo) + '</span>' : '') + (p.coloDeMae ? '<span class="chip l-gin">Inscrita no Colo de Mãe</span>' : '<span class="chip t-offline">Inscrever no Colo de Mãe: app PE.GOV ou 155</span>') + '</div>';
  if (!p.lgpd) h += '<p class="small"><span class="tag t-alta">Pendente</span> Registrar que a mulher foi informada sobre o uso dos dados (LGPD).</p>';
  h += '</section>';
  h += painelContato(p);
  h += blocoAcompanhamento(p);
  if (typeof blocoRedePaciente === 'function') h += blocoRedePaciente(Object.assign({ id }, p));
  h += examesPaciente(p);
  if (p.gestante || p.monitorarPA || meds.length) h += '<section class="card"><h2>Pressão arterial</h2>' + bpChart(meds) + '</section>';
  h += '<section class="card"><h2>Pedidos de teleinterconsulta</h2>' + (peds.length ? '<div class="list">' + peds.map(x => '<div class="item"><div class="grow"><div class="t">' + esc(LINHAS[x.linha].nome) + '</div><div class="small muted">' + fmtD(x.criadoEm) + (x.quando && x.status === 'agendado' ? ' · marcado ' + fmtDH(x.quando) + (x.confirmado ? ' · confirmado pela mulher' : '') : '') + '</div>' + anexosHtml(x.anexos) + '</div>' + (pendente('pedidos', x.id) ? statusTag('offline') : statusTag(x.status)) + (x.status === 'concluido' ? '<button class="btn ghost sm" data-act="ver-interop" data-id="' + x.id + '">Registro</button>' : '') + '</div>').join('') + '</div>' : '<p class="muted">Sem pedidos.</p>') + '</section>';
  return h;
}
const anexosHtml = an => (an || []).length ? '<div class="row" style="gap:6px;margin-top:4px">' + an.map(a => a && a.id ? '<a class="chip l-gin" href="api/anexos/' + esc(a.id) + '" target="_blank" rel="noopener">' + esc(a.nome) + '</a>' : '<span class="chip t-offline">' + esc(a) + '</span>').join('') + '</div>' : '';

function listaInscritas(ins) {
  if (!ins.length) return '<p class="muted small">Ninguém inscrito ainda.</p>';
  return '<div class="tablebox" style="border:0"><table><thead><tr><th>Nome</th><th>Celular</th><th>Origem</th><th>Inscrição</th></tr></thead><tbody>' + ins.map(i => '<tr><td>' + esc(i.nome) + (i.pac && S.data.pacientes[i.pac] ? ' <button class="linkbtn" data-act="abrir-ficha" data-id="' + i.pac + '">ficha</button>' : '') + '</td><td class="num">' + (i.tel ? '<a href="' + esc(telLink(i.tel)) + '">' + esc(fmtTel(i.tel)) + '</a>' : '—') + '</td><td>' + (i.origem === 'portal' ? 'Portal' : 'Área pública') + '</td><td class="small">' + fmtDH(i.at) + '</td></tr>').join('') + '</tbody></table></div>';
}
const ST_SOL = { nova: ['t-alta', 'Nova'], em_contato: ['t-agendado', 'Em contato'], encaminhada: ['t-media', 'Encaminhada à unidade'], resolvida: ['t-pec', 'Resolvida'] };
function prazoHtml(x) {
  if (x.status !== 'nova') return x.respondidaEm ? '<div class="small muted">Respondida ' + ago(x.respondidaEm) + (x.respondidaPor ? ' por ' + esc(x.respondidaPor) : '') + '</div>' : '';
  const prazo = x.prazo || x.at + 48 * H, falta = prazo - now();
  return '<div class="banner ' + (falta < 0 ? 'urg' : falta < 12 * H ? 'warn' : 'info') + ' small" role="status"><span>' + (falta < 0 ? '<b>Prazo vencido há ' + ago(prazo).replace(/^há /, '') + '.</b> Responda para liberar a ferramenta.' : 'Responda até <b>' + fmtDH(prazo) + '</b> (prazo de resposta à cidadã).') + '</span></div>';
}
function cartaoSolicitacao(id, x) {
  const ass = (CFG.assuntos || {})[x.assunto] || x.assunto;
  const st = ST_SOL[x.status] || ['t-baixa', x.status];
  const pac = x.pac && S.data.pacientes[x.pac];
  const desf = UI.draft.solDesf[id] || '';
  return '<article class="card" style="' + (x.sigiloso ? 'border:2px solid var(--urg-solid)' : '') + '"><div class="row between"><div><span class="eyebrow" style="' + (x.sigiloso ? 'color:var(--urg-fg)' : '') + '">' + (x.sigiloso ? 'Pedido de ajuda sigiloso' : esc(ass)) + '</span><h2 style="margin:0">' + esc(x.nome) + '</h2><div class="small muted">' + ({ portal: 'Pelo Portal', whatsapp: 'Pelo WhatsApp', publico: 'Pela área pública' }[x.origem] || 'Pedido') + ' · ' + ago(x.at) + (x.nasc ? ' · nasc. ' + dataBR(x.nasc) : '') + (x.acsNome ? ' · ACS: ' + esc(x.acsNome) : '') + '</div></div><span class="tag ' + st[0] + '">' + st[1] + '</span></div>' + prazoHtml(x)
    + (x.sigiloso ? '<div class="banner warn small">Ligue só no horário indicado. Comece perguntando se ela pode falar agora. Não deixe recado nem mande mensagem de texto. Se houver violência sexual recente, oriente atendimento imediato (até 72 horas).</div>' : '')
    + '<div class="small"><b>Celular:</b> ' + (x.tel ? '<a href="' + esc(telLink(x.tel)) + '" data-act="sol-ligou" data-id="' + id + '">' + esc(fmtTel(x.tel)) + '</a>' : '—') + (x.horario ? ' · <b>Horário:</b> ' + esc(x.horario) : '') + '</div>'
    + (x.obs ? '<p style="background:var(--surface-2);border-radius:10px;padding:8px 10px;margin:0">' + esc(x.obs) + '</p>' : '')
    + (x.sigiloso ? blocoNotificacao(id, x) : '')
    + (x.desfecho ? '<div class="small muted">Desfecho: ' + esc(x.desfecho) + (x.porNome ? ' · ' + esc(x.porNome) : '') + '</div>' : '')
    + (x.status !== 'resolvida' ? '<div class="row" style="gap:6px">' + (x.tel ? '<a class="btn outline sm" href="' + esc(telLink(x.tel)) + '" data-act="sol-ligou" data-id="' + id + '">' + ico('telefone', 16) + ' Ligar</a>' + (x.sigiloso ? '' : '<a class="btn outline sm" target="_blank" rel="noopener" href="' + esc(waLink(x.tel, 'Olá, ' + primeiroNome(x.nome) + '. Aqui é ' + S.eu.nome + ', da equipe de saúde da ' + ((UNIDADES[x.un] || {}).ubs || 'unidade') + '. Recebemos seu pedido pelo Portal da Mulher.')) + '" data-act="sol-ligou" data-id="' + id + '">' + ico('whatsapp', 16) + ' WhatsApp</a>') : '')
      + (pac ? '<button class="btn ghost sm" data-act="abrir-ficha" data-id="' + x.pac + '">Abrir ficha</button>' : '<button class="btn ghost sm" data-act="sol-cadastrar" data-id="' + id + '">Cadastrar</button>') + '</div>'
      + '<div class="row" style="gap:6px;align-items:flex-end"><label class="f" style="flex:1;min-width:180px">Desfecho (a cidadã recebe)<input class="in" data-bind="solDesf.' + id + '" value="' + esc(desf) + '" placeholder="Ex.: agendado preventivo para 12/11"></label>' + (x.status === 'nova' ? '<button class="btn outline sm" data-act="sol-contato" data-id="' + id + '">Avisar que recebi</button>' : '') + (x.acs && S.eu.perfil === 'acs' && x.status !== 'encaminhada' ? '<button class="btn outline sm" data-act="sol-encaminhar" data-id="' + id + '">Encaminhar à unidade</button>' : '') + (S.eu.perfil !== 'acs' || !x.acs || x.status !== 'encaminhada' ? '<button class="btn primary sm" data-act="sol-resolver" data-id="' + id + '">Resolver</button>' : '') + '</div>' : '')
    + '</article>';
}

/* ---------- Exames e cuidados (equipe) ---------- */
function examesPaciente(p) {
  const exs = all('exames').filter(e => e.pac === p.id).sort((a, b) => b.data.localeCompare(a.data));
  const c = situacaoCuidados(p, exs);
  const T = CFG.tiposExame || {};
  const pode = servicoLocalF();
  const d = UI.draft.ex && UI.draft.ex.pac === p.id ? UI.draft.ex : null;
  let h = '<section class="card"><div class="row between"><h2>Exames e prevenção</h2>' + (pode && !d ? '<button class="btn outline sm" data-act="novo-exame" data-id="' + p.id + '">Registrar exame</button>' : '') + '</div>'
    + (c.itens.length ? '<div class="row" style="gap:10px">' + c.itens.map(i => '<div class="stack" style="gap:2px;border:1px solid var(--line);border-radius:12px;padding:8px 12px"><span class="small muted">' + esc(i.titulo) + '</span>' + tagCuidado(i.status) + (i.proximo ? '<span class="small muted">próximo: ' + fmtMesAno(i.proximo) + '</span>' : '') + '</div>').join('') + '</div>' : '');
  if (d) {
    const opt = (v, l, sel) => '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(l) + '</option>';
    h += '<form id="formexame" class="stack" style="border:1px solid var(--line);border-radius:12px;padding:12px"><div class="grid g2" style="gap:10px">'
      + '<label class="f">Exame<select class="in" data-bind="ex.tipo">' + Object.entries(T).map(([k, l]) => opt(k, l, d.tipo)).join('') + '</select></label>'
      + '<label class="f">Data da coleta ou do exame<input class="in" type="date" data-bind="ex.data" value="' + esc(d.data) + '" max="' + dataInput(now()) + '"></label>'
      + '<label class="f">Conclusão<select class="in" data-bind="ex.conclusao" data-act="rerender">' + [['aguardando', 'Aguardando resultado'], ['normal', 'Normal'], ['alterado', 'Alterado'], ['inconclusivo', 'Inconclusivo / repetir']].map(([k, l]) => opt(k, l, d.conclusao)).join('') + '</select></label>'
      + '<div class="f"><span>Laudo (foto ou PDF)</span>' + (d.anexo ? '<span class="chip l-gin">' + esc(d.anexo.nome) + ' <button type="button" class="linkbtn" data-act="ex-tirar-anexo">×</button></span>' : '<input class="in" type="file" accept="image/*,application/pdf" data-act="ex-anexo" style="padding:9px">') + '</div></div>'
      + (d.tipo === 'dnahpv' ? '<label class="f">Resultado do DNA-HPV<select class="in" data-bind="ex.hpv" data-act="rerender"><option value="">Aguardando / não informado</option>' + Object.entries(RC.RESULTADOS_HPV).map(([k, l]) => opt(k, l, d.hpv)).join('') + '</select><span class="hint">Define a conclusão e a conduta (Diretrizes INCA/MS 2025).</span></label>' : '')
      + '<label class="f">Resultado (para a ficha e para a mulher)<textarea class="in" rows="2" data-bind="ex.resultado" placeholder="Ex.: DNA-HPV oncogênico não detectado">' + esc(d.resultado) + '</textarea></label>'
      + '<label class="f">Orientação para a mulher<textarea class="in" rows="2" data-bind="ex.orientacao" placeholder="Ex.: repetir o exame em 5 anos">' + esc(d.orientacao) + '</textarea></label>'
      + (d.conclusao !== 'aguardando' && !integrado() ? '<label class="check"><input type="checkbox" data-bind="ex.liberado"' + (d.liberado ? ' checked' : '') + '>Liberar o resultado no Portal da Mulher (ela recebe um aviso)</label>' : '')
      + (d.conclusao === 'alterado' ? '<div class="banner warn small">Resultado alterado: prefira conversar com a mulher antes de liberar no Portal, e registre o encaminhamento.</div>' : '')
      + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary sm" type="submit">Salvar exame</button><button class="btn ghost sm" type="button" data-act="cancelar-exame">Cancelar</button></div></form>';
  }
  const cd = RC.condutaHpv(exs, now()); if (cd) h += '<div class="banner ' + (cd.pendente ? 'warn' : 'info') + ' small"><span><b>Conduta do rastreamento:</b> ' + esc(cd.texto) + (cd.proximo ? ' Próximo: ' + fmtMesAno(cd.proximo) + '.' : '') + '</span></div>';
  h += exs.length ? '<div class="list">' + exs.map(e => '<div class="item" style="align-items:flex-start"><div class="grow"><div class="t">' + esc(T[e.tipo] || e.tipo) + ' · ' + dataBR(e.data) + '</div><div class="small muted">' + esc(e.resultado || '') + (e.orientacao ? ' · Orientação: ' + esc(e.orientacao) : '') + '</div>' + (e.anexo ? anexosHtml([e.anexo]) : '') + '</div>'
    + '<span class="tag ' + ({ normal: 't-pec', alterado: 't-urg', inconclusivo: 't-alta', aguardando: 't-agendado' }[e.conclusao]) + '">' + ({ normal: 'Normal', alterado: 'Alterado', inconclusivo: 'Inconclusivo', aguardando: 'Aguardando' }[e.conclusao]) + '</span>'
    + (e.liberado ? '<span class="tag t-pec" title="' + esc('Liberado por ' + (e.liberadoPor || '') + ' em ' + (e.liberadoEm ? fmtDH(e.liberadoEm) : '')) + '">No Portal</span>' : '') + (pode ? '<button class="btn ghost sm" data-act="editar-exame" data-id="' + e.id + '">Editar</button>' : '') + '</div>').join('') + '</div>' : (d ? '' : '<p class="muted small" style="margin:0">Nenhum exame registrado.</p>');
  return h + '</section>';
}

/* ---------- Contato com a mulher ---------- */
function modelosMsg(p) {
  const n = primeiroNome(p.nome), un = UNIDADES[p.un] || {};
  const ag = all('pedidos').filter(x => x.pac === p.id && x.status === 'agendado').sort((a, b) => a.quando - b.quando)[0];
  return [
    ['pressao', 'Pedir a pressão', 'Olá, ' + n + '. Por favor, meça sua pressão hoje e envie pelo Portal, na aba Pressão. Sente, descanse 5 minutos e meça no braço.'],
    ['consulta', 'Lembrete de consulta', ag ? 'Olá, ' + n + '. Lembrete: sua consulta por vídeo com ' + (ESPEC[ag.esp] ? ESPEC[ag.esp].area.toLowerCase() : 'o especialista') + ' é ' + fmtDH(ag.quando) + ', na ' + (un.ubs || 'unidade') + '. Chegue 15 minutos antes e traga seus documentos' + (p.gestante ? ' e o cartão da gestante' : '') + '.' : 'Olá, ' + n + '. Você não tem consulta marcada no momento. Qualquer dúvida, fale com a equipe por aqui.'],
    ['resultado', 'Resultado de exame', 'Olá, ' + n + '. O resultado do seu exame chegou. Venha à ' + (un.ubs || 'unidade') + ' para conversar com a equipe.'],
    ['retorno', 'Pedir retorno', 'Olá, ' + n + '. A equipe da ' + (un.ubs || 'unidade') + ' precisa falar com você. Pode responder por aqui ou passar na unidade?'],
    ['faltou', 'Faltou à consulta', 'Olá, ' + n + '. Sentimos sua falta na consulta. Vamos remarcar? Responda por aqui ou ligue para a unidade' + (un.telefone ? ' (' + un.telefone + ')' : '') + '.']
  ];
}
function portalStatus(p) {
  const st = p.portal || {};
  if (st.status === 'ativo') return '<span class="tag t-pec">Portal ativo</span> <span class="small muted">desde ' + fmtD(st.ativadoEm) + '</span>';
  if (st.status === 'convidada') return st.expira > now() ? '<span class="tag t-agendado">Código entregue</span> <span class="small muted">vale até ' + fmtDH(st.expira) + '</span>' : '<span class="tag t-baixa">Código expirado</span>';
  if (st.status === 'bloqueado') return '<span class="tag t-alta">Acesso bloqueado</span>';
  return '<span class="tag t-baixa">Sem acesso ao Portal</span>';
}
function threadHtml(c, compacto) {
  const msgs = (c && c.msgs || []).slice(compacto ? -30 : -200);
  if (!msgs.length) return '<div class="sys">Nenhuma mensagem ainda.</div>';
  return msgs.map(m => {
    const tm = '<span class="tm">' + fmtDia(m.at) + ' ' + fmtH(m.at) + (m.de === 'equipe' && m.lidaEm ? ' · lida' : '') + '</span>';
    const link = m.sala ? '<a class="btn outline sm" style="margin-top:6px;display:flex;width:fit-content" href="sala.html#' + esc(m.sala) + '" target="_blank" rel="noopener">' + ico('video', 16) + ' Entrar na sala</a>' : m.link ? '<a class="btn outline sm" style="margin-top:6px" href="' + esc(m.link) + '" target="_blank" rel="noopener">Abrir videochamada</a>' : '';
    const voz = m.audio ? vozHtml('api/anexos/' + m.audio.id, 'v-' + m.audio.id, m.audio.dur) : '';
    if (m.de === 'mulher') return '<div class="msg in">' + (m.canal === 'whatsapp' ? '<span class="who">pelo WhatsApp</span>' : '') + (voz || esc(m.txt)) + tm + '</div>';
    if (m.de === 'sistema') return '<div class="sys' + (m.urg ? ' urgsys' : '') + '">' + esc(m.txt) + '<br><span class="tm">' + fmtDia(m.at) + ' ' + fmtH(m.at) + '</span></div>';
    return '<div class="msg out"><span class="who">' + esc((m.quem || 'Equipe') + (m.funcao ? ' · ' + m.funcao : '')) + '</span>' + (voz || esc(m.txt)) + link + tm + '</div>';
  }).join('');
}
function composer(p) {
  if (integrado()) return ''; // sem Portal da cidadã: o contato é por telefone, WhatsApp ou SMS da unidade
  const ativo = p.portal && p.portal.status === 'ativo';
  return '<form id="formmsg" data-id="' + p.id + '" class="stack" style="gap:8px"><label class="f" for="mdl-' + p.id + '">Modelo<select id="mdl-' + p.id + '" class="in" data-act="modelo" data-id="' + p.id + '"><option value="">Escrever do zero</option>' + modelosMsg(p).map(m => '<option value="' + m[0] + '">' + esc(m[1]) + '</option>').join('') + '</select></label>'
    + '<label class="f" for="msg-' + p.id + '">Mensagem pelo Portal<textarea id="msg-' + p.id + '" class="in" rows="3" data-bind="msg.' + p.id + '" placeholder="Escreva para ' + esc(primeiroNome(p.nome)) + '. Não escreva diagnóstico por mensagem.">' + esc(UI.draft.msg[p.id] || '') + '</textarea></label>'
    + (ativo ? '' : '<p class="small muted" style="margin:0">' + esc(primeiroNome(p.nome)) + ' ainda não usa o Portal: a mensagem fica guardada e aparece quando ela entrar. Para avisar agora, use WhatsApp, SMS ou ligação.</p>')
    + (gravandoPara(p.id) ? '<div class="row" role="status"><span class="gravacao"><span class="bolinha"></span>Gravando <span id="gravtempo">0:00</span></span><button class="btn primary sm" type="button" data-act="grav-parar">Parar e enviar</button><button class="btn ghost sm" type="button" data-act="grav-cancelar">Cancelar</button></div>'
      : '<div class="row"><button class="btn primary sm" type="submit">Enviar pelo Portal</button>' + (podeGravar() && servicoLocalF() ? '<button class="btn outline sm" type="button" data-act="gravar" data-v="' + p.id + '">' + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg> Gravar mensagem de voz</button>' : '') + '</div>') + '</form>';
}
function botoesContato(p, alerta) {
  const aut = p.autoriza || {};
  const n = primeiroNome(p.nome), un = UNIDADES[p.un] || {};
  const txt = 'Olá, ' + n + '. Aqui é ' + S.eu.nome + ', da equipe de saúde ' + (un.ubs ? 'da ' + un.ubs : '') + '.';
  const b = (canal, rot, href, ok, motivo) => ok && href ? '<a class="btn outline sm" href="' + esc(href) + '" ' + (canal === 'whatsapp' ? 'target="_blank" rel="noopener" ' : '') + 'data-act="contato-ext" data-canal="' + canal + '" data-id="' + p.id + '"' + (alerta ? ' data-alerta="' + alerta + '"' : '') + '>' + ico(canal, 18) + ' ' + rot + '</a>' : '<span class="btn outline sm" aria-disabled="true" style="opacity:.5" title="' + esc(motivo) + '">' + ico(canal, 18) + ' ' + rot + '</span>';
  const semTel = 'Sem celular no cadastro';
  const C = S.canais || {};
  // canal oficial configurado: envio pelo servidor (registrado); senão, abre no aparelho do profissional
  const oficial = (canal, rot, ok, motivo) => ok && p.tel ? '<button class="btn outline sm" data-act="canal-enviar" data-canal="' + canal + '" data-id="' + p.id + '">' + ico(canal, 18) + ' ' + rot + '</button>' : '<span class="btn outline sm" aria-disabled="true" style="opacity:.5" title="' + esc(p.tel ? motivo : semTel) + '">' + ico(canal, 18) + ' ' + rot + '</span>';
  return '<div class="row" style="gap:6px">'
    + (integrado() ? '' : '<button class="btn primary sm" data-act="video" data-id="' + p.id + '">' + ico('video', 18) + ' Teleconsulta agora</button>')
    + (C.telefonia ? (aut.ligacao !== false && p.tel ? '<button class="btn outline sm" data-act="ligar-central" data-id="' + p.id + '">' + ico('telefone', 18) + ' Ligar pela central</button>' : oficial('telefone', 'Ligar pela central', false, 'A mulher não autorizou ligação')) : b('telefone', 'Ligar', telLink(p.tel), aut.ligacao !== false, p.tel ? 'A mulher não autorizou ligação' : semTel))
    + (C.whatsapp ? oficial('whatsapp', 'WhatsApp oficial', !!aut.whatsapp, 'A mulher não autorizou WhatsApp') + (aut.whatsapp && p.tel ? '<a class="btn outline sm" href="sala.html#wa:' + esc(p.id) + '" target="_blank" rel="noopener">' + ico('telefone', 18) + ' Ligar pelo WhatsApp</a>' : '') : b('whatsapp', 'WhatsApp', waLink(p.tel, txt), !!aut.whatsapp, p.tel ? 'A mulher não autorizou WhatsApp' : semTel))
    + (C.sms ? oficial('sms', 'SMS', !!aut.sms, 'A mulher não autorizou SMS') : b('sms', 'SMS', smsLink(p.tel, txt), !!aut.sms, p.tel ? 'A mulher não autorizou SMS' : semTel))
    + '<button class="btn ghost sm" data-act="registrar-contato" data-id="' + p.id + '"' + (alerta ? ' data-alerta="' + alerta + '"' : '') + '>Registrar contato</button></div>';
}
function painelContato(p) {
  const c = S.data.conversas[p.id];
  const ks = all('contatos').filter(k => k.pac === p.id).sort((a, b) => b.at - a.at).slice(0, 8);
  const podePortal = servicoLocalF();
  const st = p.portal || {};
  return '<section class="card"><div class="row between"><h2>Contato</h2>' + (c && c.aguardando ? '<button class="btn ghost sm" data-act="conversa-lida" data-id="' + p.id + '">Marcar mensagens como resolvidas</button>' : '') + '</div>'
    + botoesContato(p)
    + (integrado() ? '' : '<div class="row between" style="background:var(--surface-2);border-radius:10px;padding:10px 12px"><div>' + portalStatus(p) + '</div>' + (podePortal ? '<div class="row" style="gap:6px"><button class="btn outline sm" data-act="convite" data-id="' + p.id + '">' + ico('chave', 16) + ' ' + (st.status === 'ativo' ? 'Novo código (esqueceu a senha)' : st.status === 'convidada' ? 'Gerar novo código' : 'Dar acesso ao Portal') + '</button>' + (st.status === 'ativo' || st.status === 'convidada' ? '<button class="btn ghost sm" data-act="bloquear-portal" data-id="' + p.id + '">Bloquear</button>' : '') + '</div>' : '') + '</div>')
    + (integrado() && !(c && c.msgs && c.msgs.length) ? '' : '<div class="chat thread"><div class="body" id="threadbody">' + threadHtml(c, true) + '</div></div>')
    + composer(p)
    + (ks.length ? '<div class="stack" style="gap:4px"><b class="small">Últimos contatos</b>' + ks.map(k => '<div class="row between small" style="border-top:1px solid var(--line);padding-top:6px"><span><b>' + esc(CANAIS[k.canal] || k.canal) + '</b> · ' + esc(k.desfecho || '') + (k.obs && k.canal !== 'portal' ? ' · ' + esc(k.obs) : '') + '</span><span class="muted">' + esc(k.por) + ' · ' + fmtDH(k.at) + '</span></div>').join('') + '</div>' : '')
    + '</section>';
}
function enfMensagens() {
  const pacIds = new Set(pacsDaUnidade().map(p => p.id));
  const convs = all('conversas').filter(c => pacIds.has(c.id) && (c.msgs || []).length).sort((a, b) => (b.aguardando ? 1 : 0) - (a.aguardando ? 1 : 0) || ((b.msgs.slice(-1)[0] || {}).at || 0) - ((a.msgs.slice(-1)[0] || {}).at || 0));
  const selId = UI.sel.conv && pacIds.has(UI.sel.conv) ? UI.sel.conv : null;
  const lista = '<section class="card"><h2>Conversas</h2>' + (convs.length ? '<div class="list">' + convs.map(c => { const p = S.data.pacientes[c.id]; const u = c.msgs.slice(-1)[0]; return '<button class="item clickable" style="width:100%;text-align:left;border:0;border-top:1px solid var(--line);background:' + (c.id === selId ? 'var(--accent-soft)' : 'transparent') + '" data-act="sel-conv" data-id="' + c.id + '"><span class="avatar">' + esc(iniciais(p.nome)) + '</span><span class="grow" style="min-width:0"><span class="t" style="display:block">' + esc(nomeDe(p)) + '</span><span class="small muted" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc((u.de === 'mulher' ? '' : u.de === 'equipe' ? 'Você: ' : '') + u.txt) + '</span></span><span class="small muted">' + ago(u.at) + '</span>' + (c.aguardando ? '<span class="count">!</span>' : '') + '</button>'; }).join('') + '</div>' : '<p class="muted">Nenhuma conversa ainda. As mulheres com acesso ao Portal escrevem por lá, e a equipe pode iniciar uma conversa pela ficha de cada uma.</p>') + '</section>';
  const sols = all('solicitacoes').filter(x => x.un === UI.ubs).sort((a, b) => (a.status === 'resolvida') - (b.status === 'resolvida') || (b.sigiloso ? 1 : 0) - (a.sigiloso ? 1 : 0) || b.at - a.at);
  const abertas = sols.filter(x => x.status !== 'resolvida');
  const pedidos = '<section class="card"><div class="row between"><h2>Pedidos de atendimento (' + abertas.length + ')</h2>' + (sols.length > abertas.length ? '<button class="btn ghost sm" data-act="ver-resolvidas">' + (UI.sel.resolvidas ? 'Ocultar resolvidos' : 'Ver resolvidos') + '</button>' : '') + '</div>'
    + ((UI.sel.resolvidas ? sols : abertas).length ? '<div class="grid g2">' + (UI.sel.resolvidas ? sols : abertas).map(x => cartaoSolicitacao(x.id, x)).join('') + '</div>' : '<p class="muted small" style="margin:0">Nenhum pedido aberto. As mulheres pedem atendimento, exame ou acesso pelo Portal e pela área pública.</p>') + '</section>';
  if (!selId) return pedidos + '<div class="split"><div class="wide">' + lista + '</div><div class="narrow"><div class="empty">Escolha uma conversa.</div></div></div>';
  const p = pacById(selId), c = S.data.conversas[selId];
  const conversaCard = '<section class="card"><div class="row between"><div><h2>' + esc(nomeDe(p)) + '</h2><div class="small muted">' + portalStatus(p) + '</div></div><div class="row" style="gap:6px"><button class="btn ghost sm" data-act="abrir-ficha" data-id="' + selId + '">Abrir ficha</button>' + (c && c.aguardando ? '<button class="btn outline sm" data-act="conversa-lida" data-id="' + selId + '">Resolvida sem resposta</button>' : '') + '</div></div>'
    + '<div class="chat thread"><div class="body" id="threadbody" style="max-height:52vh">' + threadHtml(c) + '</div></div>' + composer(p) + botoesContato(p) + '</section>';
  return pedidos + '<div class="split"><div class="narrow">' + lista + '</div><div class="wide">' + conversaCard + '</div></div>';
}
function enfAlertas() {
  const pacIds = new Set(pacsDaUnidade().map(p => p.id));
  const al = all('alertas').filter(a => pacIds.has(a.pac));
  const ab = al.filter(a => a.status === 'aberto').sort((a, b) => (a.nivel === 'urgente' ? 0 : 1) - (b.nivel === 'urgente' ? 0 : 1) || b.at - a.at);
  const fe = al.filter(a => a.status !== 'aberto').sort((a, b) => b.resolvidoEm - a.resolvidoEm).slice(0, 8);
  let h = ab.length ? '' : '<div class="empty">Nenhum alerta aberto nesta unidade. Os alertas aparecem quando uma mulher envia pelo Portal uma pressão acima do limite.</div>';
  h += '<div class="grid g2">' + ab.map(a => { const p = pacById(a.pac);
    const ds = UI.draft.desf[a.id] || {};
    return '<article class="alert ' + a.nivel + '"><div class="hd"><span>' + (a.nivel === 'urgente' ? 'Urgente · agir agora' : 'Atenção · contato hoje') + '</span><span>' + ago(a.at) + '</span></div><div class="bd">' + prazoAlertaHtml(a)
      + '<div class="row between"><div><div class="t" style="font-size:17px;font-weight:700">' + esc(nomeDe(p)) + '</div><div class="small muted">' + (p.gestante ? igSem(p.gestante.dum) + ' semanas · ' : '') + esc(fmtTel(p.tel) || 'sem celular') + '</div></div><span class="bp ' + (a.nivel === 'urgente' ? 'urgent-ink' : 'warn-ink') + '">' + a.s + '/' + a.d + '</span></div>'
      + '<p class="small">' + (a.sintoma ? 'Relatou: ' + esc(a.sintoma.toLowerCase()) + '. ' : 'Sem sintomas relatados. ') + (a.nivel === 'urgente' ? 'O Portal orientou procurar a maternidade ou ligar 192.' : 'O Portal avisou que a equipe vai entrar em contato hoje.') + '</p>'
      + botoesContato(p, a.id)
      + '<div class="grid g2" style="gap:8px"><label class="f" for="dcan-' + a.id + '">Como foi o contato<select id="dcan-' + a.id + '" class="in" data-bind="desf.' + a.id + '.canal">' + Object.entries(CANAIS).filter(([k]) => k !== 'portal' && k !== 'video').map(([k, l]) => '<option value="' + k + '"' + ((ds.canal || 'telefone') === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      + '<label class="f" for="desf-' + a.id + '">Desfecho<select id="desf-' + a.id + '" class="in" data-bind="desf.' + a.id + '.desfecho"><option value="">Escolha…</option>' + DESFECHOS.map(x => '<option' + (x === ds.desfecho ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label></div>'
      + '<button class="btn ' + (a.nivel === 'urgente' ? 'danger' : 'primary') + '" data-act="resolver" data-id="' + a.id + '">Registrar contato e encerrar alerta</button></div></article>'; }).join('') + '</div>';
  if (fe.length) h += '<section class="card"><h2>Resolvidos recentemente</h2><div class="list">' + fe.map(a => { const p = S.data.pacientes[a.pac]; const mins = Math.round((a.resolvidoEm - a.at) / MIN); return '<div class="item"><div class="grow"><div class="t">' + esc(nomeDe(p)) + ' · ' + a.s + '/' + a.d + '</div><div class="small muted">' + esc(a.desfecho || '') + ' · ' + esc(a.por || '') + ' · resposta em ' + (mins < 60 ? mins + ' min' : Math.round(mins / 60) + ' h') + '</div></div><span class="tag t-concluido">Resolvido</span></div>'; }).join('') + '</div></section>';
  return h;
}

/* ====================== Regulação ====================== */
function espDaLinha(linha) { const todos = Object.entries(ESPEC); const da = todos.filter(([, e]) => (e.linhas || []).includes(linha)); return { da, outros: todos.filter(([k]) => !da.some(x => x[0] === k)) }; }
function conflito(esp, quando, ignorar) { return all('pedidos').find(p => p.id !== ignorar && p.esp === esp && p.status === 'agendado' && Math.abs(p.quando - quando) < 40 * MIN); }
function viewRegulacao() {
  if (UI.view === 'agenda') {
    const ag = all('pedidos').filter(p => p.status === 'agendado').sort((a, b) => a.quando - b.quando);
    return '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Regulação regional</span><h1>Agenda dos especialistas</h1></div></div>'
      + (ag.length ? '<div class="tablebox"><table><thead><tr><th>Quando</th><th>Mulher</th><th>Linha</th><th>Especialista</th><th>UBS</th><th>Mulher confirmou</th></tr></thead><tbody>' + ag.map(p => { const pac = S.data.pacientes[p.pac]; return '<tr><td class="num"><b>' + fmtDH(p.quando) + '</b></td><td>' + esc(pac ? pac.nome : '') + '</td><td>' + linhaChip(p.linha) + '</td><td>' + esc(espNome(p.esp)) + '</td><td>' + esc(unNome(pac && pac.un)) + '</td><td>' + (p.confirmado ? '<span class="tag t-pec">Sim</span>' : '<span class="tag t-baixa">Ainda não</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Nenhuma teleinterconsulta agendada.</div>');
  }
  let fila = all('pedidos').filter(p => p.status === 'fila' && S.data.pacientes[p.pac]).map(p => Object.assign(p, { pr: prioridade(p, S.data.pacientes[p.pac]) }));
  if (UI.filtroLinha) fila = fila.filter(p => p.linha === UI.filtroLinha);
  if (UI.filtroUn) fila = fila.filter(p => S.data.pacientes[p.pac].un === UI.filtroUn);
  fila.sort((a, b) => b.pr.total - a.pr.total);
  const media = fila.length ? Math.round(fila.reduce((a, p) => a + (now() - p.criadoEm) / DAY, 0) / fila.length) : 0;
  const selId = UI.sel.fila && S.data.pedidos[UI.sel.fila] && S.data.pedidos[UI.sel.fila].status === 'fila' ? UI.sel.fila : (fila[0] && fila[0].id);
  let h = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Regulação regional</span><h1>Fila regional</h1><p>Ordem por prioridade: risco clínico, vulnerabilidade e tempo de espera. A conta aparece em cada pedido.</p></div>'
    + '<div class="row"><span class="chip l-gin">' + fila.length + ' na fila</span><span class="chip l-gin">Espera média ' + media + ' dias</span></div></div>';
  h += '<div class="row"><label class="f" for="fl">Linha<select id="fl" class="in" data-act="filtro" data-k="filtroLinha"><option value="">Todas</option>' + Object.entries(LINHAS).map(([k, l]) => '<option value="' + k + '"' + (UI.filtroLinha === k ? ' selected' : '') + '>' + esc(l.nome) + '</option>').join('') + '</select></label>'
    + '<label class="f" for="fu">Unidade<select id="fu" class="in" data-act="filtro" data-k="filtroUn"><option value="">Todas</option>' + Object.entries(UNIDADES).map(([k, u]) => '<option value="' + k + '"' + (UI.filtroUn === k ? ' selected' : '') + '>' + esc(u.ubs + ', ' + u.municipio) + '</option>').join('') + '</select></label></div>';
  if (!fila.length) return h + '<div class="empty">A fila está vazia. Novos pedidos das UBS aparecem aqui na hora.</div>';
  h += '<div class="split"><div class="wide"><div class="tablebox"><table><thead><tr><th>Prioridade</th><th>Mulher</th><th>Linha</th><th style="text-align:right">Espera</th></tr></thead><tbody>'
    + fila.map(p => { const pac = S.data.pacientes[p.pac]; return '<tr class="rowbtn' + (p.id === selId ? ' sel' : '') + '" data-act="sel-fila" data-id="' + p.id + '" tabindex="0"><td><span class="tag ' + nivelCls(p.pr.nivel) + '">' + p.pr.nivel + '</span> <span class="small muted num">' + p.pr.total + ' pts</span></td><td><b>' + esc(nomeDe(pac)) + '</b><div class="small muted">' + esc(UNIDADES[pac.un] ? UNIDADES[pac.un].municipio : '') + ' · ' + esc(p.criadoPor) + '</div></td><td>' + linhaChip(p.linha) + '</td><td class="num" style="text-align:right">' + Math.floor((now() - p.criadoEm) / DAY) + ' d</td></tr>'; }).join('')
    + '</tbody></table></div></div>';
  const p = fila.find(x => x.id === selId);
  if (p) {
    const pac = S.data.pacientes[p.pac];
    const { da, outros } = espDaLinha(p.linha);
    const ag = UI.draft.ag[p.id] || (UI.draft.ag[p.id] = { esp: (da[0] || outros[0] || [''])[0], quando: '' });
    const quando = ag.quando ? new Date(ag.quando).getTime() : 0;
    const conf = ag.esp && quando ? conflito(ag.esp, quando, p.id) : null;
    const opts = arr => arr.map(([k, e]) => '<option value="' + k + '"' + (k === ag.esp ? ' selected' : '') + '>' + esc(e.nome + ' · ' + e.area + (e.vinc ? ' (' + e.vinc + ')' : '')) + '</option>').join('');
    const proximos = ag.esp ? all('pedidos').filter(x => x.esp === ag.esp && x.status === 'agendado' && x.quando > now()).sort((a, b) => a.quando - b.quando).slice(0, 5) : [];
    h += '<div class="narrow"><section class="card"><span class="eyebrow">Pedido selecionado</span><h2>' + esc(nomeDe(pac)) + '</h2><div class="small muted">' + idade(pac.nasc) + ' anos · ' + esc(unNome(pac.un)) + (pac.gestante ? ' · ' + igSem(pac.gestante.dum) + ' semanas' : '') + '</div>'
      + '<p style="background:var(--surface-2);border-radius:10px;padding:10px 12px">' + esc(p.motivo) + '</p>' + anexosHtml(p.anexos)
      + '<div class="stack" style="gap:4px"><b class="small">Por que esta prioridade (' + p.pr.total + ' pontos)</b>' + p.pr.partes.map(x => '<div class="row between small"><span>' + esc(x[0]) + '</span><span class="num">+' + x[1] + '</span></div>').join('') + ((p.vuln || []).length ? '<div class="small muted">' + p.vuln.map(v => esc(VULN[v])).join(' · ') + '</div>' : '') + '</div>'
      + (Object.keys(ESPEC).length ? '<label class="f" for="ag-esp">Especialista<select id="ag-esp" class="in" data-bind="ag.' + p.id + '.esp" data-act="rerender">' + (da.length ? '<optgroup label="Atende ' + esc(LINHAS[p.linha].nome) + '">' + opts(da) + '</optgroup>' : '') + (outros.length ? '<optgroup label="Outros especialistas">' + opts(outros) + '</optgroup>' : '') + '</select></label>'
        + '<label class="f" for="ag-q">Data e hora<input id="ag-q" type="datetime-local" class="in" data-bind="ag.' + p.id + '.quando" data-act="rerender" value="' + esc(ag.quando) + '"></label>'
        + (conf ? '<div class="banner warn small">' + esc(espNome(ag.esp)) + ' já tem teleinterconsulta às ' + fmtH(conf.quando) + ' desse dia.</div>' : '')
        + (proximos.length ? '<div class="small muted">Próximas de ' + esc(espNome(ag.esp)) + ': ' + proximos.map(x => fmtDH(x.quando)).join(' · ') + '</div>' : '')
        + '<button class="btn primary" data-act="agendar" data-id="' + p.id + '">Agendar e avisar a UBS e a mulher</button><p class="small muted">A mulher recebe o aviso no Portal; a UBS vê na hora na tela dela.</p>'
        : '<div class="banner warn small">Nenhum especialista cadastrado. A coordenação cadastra em Gestão &gt; Usuários.</div>')
      + '</section></div>';
  }
  return h + '</div>';
}

/* ====================== Especialista ====================== */
function viewEspecialista() {
  if (!ESPEC[UI.esp]) return vazio('Nenhum especialista cadastrado', 'A coordenação cadastra os especialistas em Gestão &gt; Usuários, com CNS, CBO e as linhas de cuidado que atendem.');
  const esp = ESPEC[UI.esp];
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">' + esc(esp.area) + (esp.vinc ? ' · ' + esc(esp.vinc) : '') + '</span><h1>' + (UI.view === 'consultas' ? 'Minhas teleinterconsultas' : 'Atendimento') + '</h1></div>'
    + (S.eu.perfil === 'especialista' ? '' : '<label class="f" style="flex-direction:row;align-items:center;gap:8px" for="espsel"><span class="small muted">Agenda de</span><select id="espsel" class="in" style="width:auto;min-height:40px" data-act="esp">' + Object.entries(ESPEC).map(([k, e]) => '<option value="' + k + '"' + (k === UI.esp ? ' selected' : '') + '>' + esc(e.nome) + '</option>').join('') + '</select></label>') + '</div>';
  const meus = all('pedidos').filter(p => p.esp === UI.esp && S.data.pacientes[p.pac]);
  if (UI.view === 'consultas') {
    const ag = meus.filter(p => p.status === 'agendado').sort((a, b) => a.quando - b.quando);
    const co = meus.filter(p => p.status === 'concluido').sort((a, b) => b.concluidoEm - a.concluidoEm).slice(0, 10);
    return head + '<div class="grid g2"><section class="card"><h2>Agendadas</h2>' + (ag.length ? '<div class="list">' + ag.map(p => { const pac = S.data.pacientes[p.pac]; return '<div class="item"><div class="when"><b class="num">' + fmtH(p.quando) + '</b><span>' + fmtDia(p.quando) + '</span></div><div class="grow"><div class="t">' + esc(nomeDe(pac)) + '</div><div class="small muted">' + esc(unNome(pac.un)) + (p.confirmado ? ' · confirmada' : '') + '</div></div><button class="btn primary sm" data-act="atender" data-id="' + p.id + '">Atender</button></div>'; }).join('') + '</div>' : '<p class="muted">Nenhuma teleinterconsulta agendada.</p>') + '</section>'
      + '<section class="card"><h2>Concluídas</h2>' + (co.length ? '<div class="list">' + co.map(p => { const pac = S.data.pacientes[p.pac]; return '<div class="item"><div class="grow"><div class="t">' + esc(nomeDe(pac)) + '</div><div class="small muted">' + fmtDH(p.concluidoEm) + '</div></div><button class="btn ghost sm" data-act="ver-interop" data-id="' + p.id + '">Registro</button></div>'; }).join('') + '</div>' : '<p class="muted">Nenhuma ainda.</p>') + '</section></div>';
  }
  const id = UI.sel.atend && S.data.pedidos[UI.sel.atend] && S.data.pedidos[UI.sel.atend].esp === UI.esp ? UI.sel.atend : null;
  if (!id) return head + '<div class="empty">Escolha uma teleinterconsulta agendada em “Consultas” para atender.<button class="btn outline" data-act="view" data-v="consultas">Ver consultas</button></div>';
  const p = get('pedidos', id), pac = S.data.pacientes[p.pac], un = UNIDADES[pac.un] || {};
  const meds = all('medidas').filter(m => m.pac === p.pac).sort((a, b) => b.at - a.at).slice(0, 6);
  if (p.status === 'concluido') return head + '<section class="card"><h2>' + esc(nomeDe(pac)) + '</h2><p>Atendimento concluído e assinado em ' + fmtDH(p.concluidoEm) + '.</p>' + pipeline(p) + '<div class="row"><button class="btn primary" data-act="ver-interop" data-id="' + id + '">Ver registros</button><button class="btn outline" data-act="view" data-v="consultas">Voltar às consultas</button></div></section>';
  const sd = UI.draft.soap[id] || { s: '', o: '', cid: p.linha === 'pn' ? 'O13' : p.linha === 'colo' ? 'N87' : p.linha === 'mama' ? 'N63' : p.linha === 'mental' ? 'F53' : 'N95.1', p: '' };
  UI.draft.soap[id] = sd;
  let h = head + '<section class="card"><div class="row between"><div class="stack" style="gap:4px"><h2>' + esc(nomeDe(pac)) + '</h2><span class="small muted">' + idade(pac.nasc) + ' anos' + (pac.gestante ? ' · ' + igSem(pac.gestante.dum) + ' semanas' : '') + ' · ' + docPac(pac) + ' · ' + esc(unNome(pac.un)) + ' · pedido de ' + esc(p.criadoPor) + '</span></div>'
    + '<a class="btn primary" href="' + sala(id) + '" target="_blank" rel="noopener" data-act="sala" data-id="' + id + '">' + ico('atendimento', 20) + ' Entrar na sala de vídeo</a></div><p class="small muted">A sala abre em outra aba. A enfermeira da UBS entra pelo mesmo link, com a mulher presente.</p></section>';
  h += '<div class="split"><div class="narrow"><section class="card"><h2>Pedido da UBS</h2><p>' + esc(p.motivo) + '</p><div class="row">' + linhaChip(p.linha) + '<span class="tag ' + ({ alto: 't-alta', medio: 't-media', baixo: 't-baixa' }[p.risco]) + '">Risco ' + ({ alto: 'alto', medio: 'médio', baixo: 'baixo' }[p.risco]) + '</span></div>' + anexosHtml(p.anexos) + '</section>'
    + (meds.length ? '<section class="card"><h2>Pressão registrada</h2><div class="list">' + meds.map(m => '<div class="item"><span class="grow small muted">' + fmtDH(m.at) + (m.origem === 'portal' ? ' · Portal' : m.origem === 'ubs' ? ' · UBS' : '') + '</span><b class="num ' + (m.nivel === 'urgente' ? 'urgent-ink' : m.nivel === 'atencao' ? 'warn-ink' : '') + '">' + m.s + '/' + m.d + '</b></div>').join('') + '</div></section>' : '') + '</div>';
  h += '<div class="wide"><form class="card" id="formsoap" novalidate><h2>Registro da teleinterconsulta (SOAP)</h2>'
    + '<label class="f" for="ss">Subjetivo<textarea id="ss" class="in" rows="2" data-bind="soap.' + id + '.s" placeholder="Queixas e história relatadas">' + esc(sd.s) + '</textarea></label>'
    + '<label class="f" for="so">Objetivo<textarea id="so" class="in" rows="2" data-bind="soap.' + id + '.o" placeholder="Dados aferidos pela enfermeira">' + esc(sd.o) + '</textarea></label>'
    + '<label class="f" for="sa">Avaliação (CID-10)<select id="sa" class="in" data-bind="soap.' + id + '.cid">' + CIDS.map(c => '<option value="' + c[0] + '"' + (sd.cid === c[0] ? ' selected' : '') + '>' + c[0] + ' · ' + esc(c[1]) + '</option>').join('') + '</select></label>'
    + '<label class="f" for="sp">Plano e conduta<textarea id="sp" class="in" rows="3" data-bind="soap.' + id + '.p" placeholder="Conduta, exames, retorno">' + esc(sd.p) + '</textarea></label>'
    + '<div class="row between small" style="background:var(--surface-2);border-radius:10px;padding:10px 12px"><span>Procedimento: <b>03.01.01.025-0 · Teleconsulta na APS</b></span><span>Termo de consentimento: <b>' + (p.consent ? 'registrado' : 'pendente') + '</b></span></div>'
    + '<span class="err" id="soaperr"></span>'
    + '<button type="submit" class="btn primary" style="min-height:52px">Assinar atendimento</button><p class="small muted">A assinatura registra seu login, a data e um carimbo SHA-256 do conteúdo. Depois de assinado, o registro não pode ser alterado. A ficha vai para o PEC de ' + esc(un.municipio || 'origem') + ' pelo LEDI.</p></form></div></div>';
  return h;
}
function pipeline(p) {
  const e = p.envios || {}; const f = e.fhir, pec = e.pec;
  const passo3 = pec && pec.status === 'enviado' ? '<div class="pipe-ok">PEC (LEDI) · recebida</div>' : pec && pec.status === 'recusado' ? '<div class="t-alta" style="border-radius:9px">PEC (LEDI) · recusada</div>' : '<div class="pipe-next">Ficha LEDI · a enviar</div>';
  const passo4 = f && f.status === 'enviado' ? '<div class="pipe-ok">Repositório FHIR · enviado</div>' : f && f.status === 'recusado' ? '<div class="t-alta" style="border-radius:9px">Repositório FHIR · recusado</div>' : '<div class="pipe-next">RNDS · não conectada</div>';
  return '<div class="pipeline"><div class="pipe-ok">Assinado</div><div class="pipe-ok">Na ficha da UBS</div>' + passo3 + passo4 + '</div>';
}
