'use strict';
/* Conecta Pajeú Mulher — Portal da Cidadã: área pública (sem login) e Portal da Mulher (com login) */

/* Conteúdos educativos: vêm do servidor (lib/conteudos.js), revisados pela coordenação em Gestão > Conteúdos */
const conteudos = () => (S.eu && S.portal ? S.portal.conteudos : S.publico && S.publico.conteudos) || [];

/* ====================== Área pública (sem login) ====================== */
const casa = (o) => '<' + (o.tag || 'button type="button"') + ' class="casa ' + (o.larga ? 'larga ' : '') + 'c-' + o.cor + '"' + (o.act ? ' data-act="' + o.act + '"' : '') + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + (o.id ? ' data-id="' + esc(o.id) + '"' : '') + '><span class="tp ' + (o.forma || 'stp') + '"></span><span class="fr">' + (o.ico ? ico(o.ico, 36) : '') + (o.n ? '<span class="dotc">' + o.n + '</span>' : '') + '<' + (o.h || 'h2') + '>' + o.titulo + '</' + (o.h || 'h2') + '>' + (o.texto ? '<p>' + o.texto + '</p>' : '') + (o.acoes ? '<span class="acoes">' + o.acoes + '</span>' : '') + '</span></' + (o.tag ? o.tag.split(' ')[0] : 'button') + '>';
const FORMAS = ['stp', 'arc', 'tri'];
function topoPortal(sub, direita, nav) {
  return faixaTopo(direita) + '<header class="topbar portal-top" style="display:flex"><div class="topo-in">' + marca('<div style="min-width:0"><b>' + (integrado() ? 'Saúde da Mulher' : 'Portal da Mulher') + '</b><span>' + sub + '</span></div>') + (nav || '') + botaoLetra() + botaoTema() + '<button class="sairrapido" data-act="sair-rapido" title="Fecha esta página na hora">Sair rápido</button></div></header>';
}
const linkProfissional = '<button class="linkbtn" data-act="login-modo" data-v="equipe">Sou profissional de saúde</button>';
/* Modo integrado: a página pública só aponta para os canais oficiais; não há Portal com login */
function viewPublicoIntegrado() {
  const m = S.loginModo, P = S.publico, C = (P && P.canais) || {};
  const topo = topoPortal(esc(P ? P.servico : 'Conecta Pajeú Mulher'), linkProfissional);
  const voltar = '<button class="btn ghost sm" data-act="login-modo" data-v="paciente" style="align-self:flex-start">‹ Voltar</button>';
  let corpo;
  if (m === 'ajuda') corpo = '<div class="coluna">' + voltar + viewAjuda(false) + '</div>';
  else if (m === 'unidades') corpo = voltar + viewUnidades(null);
  else if (m === 'privacidade') corpo = '<div class="coluna">' + voltar + viewPrivacidade(P && P.lgpd) + '</div>';
  else if (m === 'rede') corpo = '<div class="coluna">' + voltar + viewRedeDireitos(false) + '</div>';
  else if (m === 'participe') corpo = '<div class="coluna">' + voltar + viewParticipe() + '</div>';
  else {
    const ms = C.meuSus || { url: 'https://meususdigital.saude.gov.br' }, cm = C.coloDeMae || { telefone: '155' };
    corpo = '<div class="home"><div class="home-txt"><h1 class="ola">Saúde da mulher no Pajeú</h1><p class="muted">Os serviços digitais do SUS ficam no Meu SUS Digital, com a sua conta gov.br. Gestante tem também o acompanhamento do Colo de Mãe, do Governo de Pernambuco.</p></div>'
      + '<div class="casas pubgrid">'
      + casa({ tag: 'a href="' + esc(ms.url) + '" target="_blank" rel="noopener"', larga: true, cor: 'anil', forma: 'stp', ico: 'agenda', titulo: 'Meu SUS Digital', texto: 'Marcar consulta na sua unidade, ver exames, vacinas e a Caderneta da Gestante.' })
      + casa({ tag: 'a href="tel:' + esc(cm.telefone) + '"', cor: 'rosa', forma: 'arc', ico: 'cuidados', titulo: 'Gestante: Colo de Mãe', texto: 'Ligue ' + esc(cm.telefone) + ' ou use o app PE.GOV. Acompanha a gestação, o pós-parto e o bebê até 2 anos.' })
      + casa({ cor: 'agua', forma: 'arc', ico: 'unidades', titulo: 'Unidades de saúde', texto: 'Endereços, telefones e horários em Tabira e Solidão.', act: 'login-modo', v: 'unidades' })
      + casa({ cor: 'rosa', forma: 'tri', ico: 'direitos', titulo: 'Direitos e rede de proteção', texto: 'CRAS, CREAS, delegacia, Defensoria e Ministério Público: qual porta procurar.', act: 'login-modo', v: 'rede' })
      + casa({ cor: 'agua', forma: 'stp', ico: 'participacao', titulo: 'Participe', texto: 'Avalie os serviços, mande propostas e veja as respostas da gestão.', act: 'login-modo', v: 'participe' })
      + casa({ larga: true, cor: 'telha', forma: 'tri', ico: 'ajuda', titulo: 'Preciso de ajuda', texto: 'Telefones de emergência, apoio psicológico pelo SUS e contato com sigilo.', act: 'login-modo', v: 'ajuda' })
      + casa({ tag: 'a href="cooperacao.html"', larga: true, cor: 'ocre', forma: 'stp', ico: 'indicadores', titulo: 'Sala de Cooperação Social do Pajeú', texto: 'Dados, mapa, diagnóstico e plano popular das 17 cidades do Pajeú.' })
      + '</div></div>';
  }
  return '<div class="portal">' + topo + '<main class="main fadein portal-main">' + corpo + (m === 'privacidade' ? '' : '<p class="small" style="text-align:center;margin:18px 0 0"><button class="linkbtn" data-act="login-modo" data-v="privacidade">Como usamos seus dados</button></p>') + '</main>' + CREDITOS + '</div>';
}
/* Modo completo: o Conecta é um recurso a mais, ao lado dos canais oficiais do SUS (a mulher escolhe por onde) */
function canaisSUS(logada) {
  const C = (S.publico && S.publico.canais) || {}, ms = C.meuSus || { url: 'https://meususdigital.saude.gov.br' }, cm = C.coloDeMae || { telefone: '155' };
  return '<section class="canais-sus" aria-labelledby="canais-sus-t"><h2 id="canais-sus-t">Também pelos canais oficiais do SUS</h2>'
    + '<p class="small muted" style="margin:0">' + (logada ? 'Você pode usar o Conecta, ir à sua unidade ou usar os canais oficiais. Vale o que for mais fácil para você.' : 'O Conecta é mais um caminho. Você também pode usar os canais oficiais, com a sua conta gov.br, ou ir direto à sua unidade.') + '</p>'
    + '<div class="casas pubgrid">'
    + casa({ tag: 'a href="' + esc(ms.url) + '" target="_blank" rel="noopener"', cor: 'anil', forma: 'stp', ico: 'agenda', titulo: 'Meu SUS Digital', texto: 'Consultas na sua unidade, exames, vacinas e a Caderneta da Gestante.' })
    + casa({ tag: 'a href="tel:' + esc(cm.telefone) + '"', cor: 'rosa', forma: 'arc', ico: 'cuidados', titulo: 'Gestante: Colo de Mãe', texto: 'Ligue ' + esc(cm.telefone) + ' ou use o app PE.GOV. Gestação, pós-parto e bebê até 2 anos.' })
    + '</div></section>';
}
const PARCEIROS = '<section class="parceiros" aria-label="Realização e plataforma">'
  + '<div class="grupo-p"><span class="rot-p">Realização</span><div class="logos-p">'
  + '<a href="https://agora.fiocruz.br/picaps" target="_blank" rel="noopener" class="lk-p" aria-label="PICAPS, Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde (abre em nova aba)"><img src="img/parceiros/picaps_logo.png" alt="" class="lg-picaps" width="592" height="341"></a>'
  + '<a href="https://www.fiocruzbrasilia.fiocruz.br/" target="_blank" rel="noopener" class="lk-p" aria-label="Fiocruz (abre em nova aba)"><img src="img/parceiros/fiocruz_logo.png" alt="" class="lg-fiocruz" width="900" height="254"></a></div></div>'
  + '<div class="grupo-p"><span class="rot-p">Plataforma</span><div class="logos-p"><a href="https://agora.fiocruz.br/" target="_blank" rel="noopener" class="lk-p" aria-label="Plataforma Ágora, da Fiocruz (abre em nova aba)"><img src="img/parceiros/agora_logo.png" alt="" class="lg-agora" width="900" height="152"></a></div></div></section>';
const CREDITOS = PARCEIROS + '<footer class="creditos">Desenvolvido por: Fernanda Machiner, Maria Eduarda Silva, Jeferson Martins de Castro</footer>';
function viewPublico() {
  if (!S.publico && !S.pubTentou && !lsGet('cpm-integrado', null)) return '<div class="portal"><main class="main portal-main"><div class="loading" role="status">Carregando…</div></main></div>';
  if (integrado()) return viewPublicoIntegrado();
  const m = S.loginModo, P = S.publico;
  const topo = topoPortal(esc(P ? P.servico : 'Conecta Pajeú Mulher'), linkProfissional);
  let corpo;
  const voltar = '<button class="btn ghost sm" data-act="login-modo" data-v="paciente" style="align-self:flex-start">‹ Voltar</button>';
  const col = h => '<div class="coluna">' + voltar + h + '</div>';
  if (m === 'ativar') corpo = col(formAtivar());
  else if (m === 'entrar') corpo = col(formEntrar());
  else if (m === 'pedir') corpo = col(formPedidoPublico(false));
  else if (m === 'ajuda') corpo = col(viewAjuda(false));
  else if (m === 'movel') corpo = col(viewMovelPublico());
  else if (m === 'privacidade') corpo = col(viewPrivacidade(P && P.lgpd));
  else if (m === 'unidades') corpo = voltar + viewUnidades(null);
  else if (m === 'saiba') corpo = (UI.artigo ? '' : voltar) + viewSaiba();
  else if (m === 'rede') corpo = col(viewRedeDireitos(false));
  else if (m === 'participe') corpo = col(viewParticipe());
  else {
    const prox = P && P.acoes && P.acoes[0];
    const jaUsou = lsGet('cpm-portal-usado', false);
    corpo = '<div class="home"><div class="home-txt"><h1 class="ola">Saúde da mulher no Pajeú</h1><p class="muted">Fale com a equipe do seu postinho, acompanhe consultas e exames e saiba onde passa a unidade móvel.</p>'
      + (jaUsou ? formEntrar() : '') + '</div>'
      + '<div class="casas pubgrid">'
      + casa({ larga: true, cor: 'anil', forma: 'stp', ico: 'mensagens', titulo: 'Pedir atendimento', texto: 'A equipe da unidade de saúde mais perto de você entra em contato.', act: 'login-modo', v: 'pedir' })
      + (jaUsou ? '' : casa({ cor: 'rosa', forma: 'arc', ico: 'conta', titulo: 'Entrar no meu Portal', texto: 'Conversa, consultas e exames.', act: 'login-modo', v: 'entrar' }))
      + casa({ cor: 'anil', forma: 'arc', ico: 'unidades', titulo: 'Unidades de saúde', texto: 'Endereços, telefones e horários em Tabira e Solidão.', act: 'login-modo', v: 'unidades' })
      + casa({ cor: 'ocre', forma: 'tri', ico: 'movel', titulo: 'Unidade móvel', texto: prox ? 'Próxima: ' + esc(prox.municipio) + ', ' + esc(fmtDia(acaoInicio(prox))) : 'Datas e inscrição', act: 'login-modo', v: 'movel' })
      + casa({ cor: 'agua', forma: 'stp', ico: 'saiba', titulo: 'Saiba mais', texto: 'Folhetos sobre a sua saúde.', act: 'login-modo', v: 'saiba' })
      + casa({ cor: 'rosa', forma: 'tri', ico: 'direitos', titulo: 'Direitos e rede de proteção', texto: 'CRAS, CREAS, delegacia, Defensoria e Ministério Público: qual porta procurar.', act: 'login-modo', v: 'rede' })
      + casa({ cor: 'agua', forma: 'stp', ico: 'participacao', titulo: 'Participe', texto: 'Avalie os serviços, mande propostas e veja as respostas da gestão.', act: 'login-modo', v: 'participe' })
      + casa({ larga: true, cor: 'telha', forma: 'arc', ico: 'ajuda', titulo: 'Preciso de ajuda', texto: 'Ligar ou pedir contato com sigilo.', act: 'login-modo', v: 'ajuda' })
      + casa({ tag: 'a href="cooperacao.html"', larga: true, cor: 'ocre', forma: 'stp', ico: 'indicadores', titulo: 'Sala de Cooperação Social do Pajeú', texto: 'Dados, mapa, diagnóstico e plano popular das 17 cidades do Pajeú.' })
      + '</div></div>' + canaisSUS(false);
  }
  return '<div class="portal">' + topo + '<main class="main fadein portal-main">' + corpo + (m === 'privacidade' ? '' : '<p class="small" style="text-align:center;margin:18px 0 0"><button class="linkbtn" data-act="login-modo" data-v="privacidade">Como usamos seus dados</button></p>') + '</main>' + CREDITOS + '</div>';
}
function formEntrar() {
  return '<section class="card"><h2 style="margin:0">Entrar no meu Portal</h2>'
    + '<form class="stack" id="formportal" autocomplete="on"><label class="f" for="pt-doc">Cartão do SUS (CNS) ou CPF<input id="pt-doc" name="documento" class="in" inputmode="numeric" autocomplete="username" required></label>'
    + '<label class="f" for="pt-senha">Senha<input id="pt-senha" name="senha" type="password" class="in" autocomplete="current-password" required></label>'
    + '<div class="erro" role="alert">' + esc(S.loginErro || '') + '</div><button class="btn primary" type="submit" style="min-height:50px">Entrar</button>'
    + '<button class="btn outline" type="button" data-act="login-modo" data-v="ativar">Primeiro acesso: tenho um código</button>' + (S.publico && S.publico.govbr ? '<a class="btn outline" href="api/govbr/entrar?lado=portal" style="min-height:48px">Entrar com gov.br</a>' : '') + '</form></section>';
}
function formAtivar() {
  return '<form class="card stack" id="formativar" autocomplete="off"><h2 style="margin:0">Primeiro acesso</h2><p class="small muted" style="margin:0">Use o código que a sua unidade de saúde entregou. Ele vale por 7 dias.</p>'
    + '<label class="f" for="at-doc">CNS (cartão do SUS) ou CPF<input id="at-doc" name="documento" class="in" inputmode="numeric" required></label>'
    + '<label class="f" for="at-nasc">Data de nascimento<input id="at-nasc" name="nascimento" type="date" class="in" required></label>'
    + '<label class="f" for="at-cod">Código<input id="at-cod" name="codigo" class="in" autocapitalize="characters" placeholder="XXXX-XXXX" required></label>'
    + '<label class="f" for="at-s1">Crie uma senha (mínimo 6 caracteres)<input id="at-s1" name="senha" type="password" class="in" autocomplete="new-password" minlength="6" required></label>'
    + '<label class="f" for="at-s2">Repita a senha<input id="at-s2" name="senha2" type="password" class="in" autocomplete="new-password" minlength="6" required></label>'
    + '<div class="erro" role="alert">' + esc(S.loginErro || '') + '</div><button class="btn primary" type="submit" style="min-height:48px">Ativar meu acesso</button>'
    + '<p class="small muted">Não tem código? <button type="button" class="linkbtn" data-act="login-modo" data-v="pedir">Peça acesso à sua unidade</button>.</p></form>';
}
function formPedidoPublico(sigiloso) {
  const d = UI.draft.sol, P = S.publico;
  if (!P) return '<div class="loading">Carregando…</div>';
  if (S.solEnviada) return '<section class="card"><h2>Pedido enviado</h2><p>' + (sigiloso ? 'A equipe vai procurar você com cuidado, no telefone e no horário que você indicou. Se estiver em perigo agora, ligue 190.' : 'A equipe da unidade vai entrar em contato pelo celular que você informou, em horário de funcionamento.') + '</p><button class="btn outline" data-act="login-modo" data-v="paciente">Voltar ao início</button></section>';
  const opt = (v, l, sel) => '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(l) + '</option>';
  return '<form class="card stack" id="formpedido" data-sigiloso="' + (sigiloso ? '1' : '') + '"><h2 style="margin:0">' + (sigiloso ? 'Pedir contato sigiloso' : 'Pedir atendimento ou acesso ao Portal') + '</h2>'
    + '<p class="small muted" style="margin:0">' + (sigiloso ? 'Só a equipe de saúde da unidade vê este pedido. Informe um telefone e um horário em que seja seguro falar com você.' : 'A equipe da sua unidade recebe o pedido e entra em contato. Não é para emergência: em emergência, ligue 192.') + '</p>'
    + '<label class="f">Unidade de saúde mais perto de você<select class="in" data-bind="sol.un" data-act="rerender"><option value="">Escolha…</option>' + gruposUnidades(P.unidades).map(g => '<optgroup label="' + esc(g.rotulo) + '">' + g.itens.map(u => opt(u.id, u.nome + (u.bairro ? ', ' + u.bairro : ''), d.un)).join('') + '</optgroup>').join('') + '</select><span class="hint">' + P.unidades.length + ' unidades de Tabira e Solidão. <button type="button" class="linkbtn" data-act="login-modo" data-v="unidades">Ver endereços e telefones</button></span></label>'
    + (d.un && P.unidades.find(u => u.id === d.un) ? resumoUnidade(P.unidades.find(u => u.id === d.un)) : '')
    + '<label class="f">' + (sigiloso ? 'Nome ou apelido' : 'Nome completo') + '<input class="in" data-bind="sol.nome" value="' + esc(d.nome) + '" autocomplete="' + (sigiloso ? 'off' : 'name') + '"></label>'
    + '<label class="f">' + (sigiloso ? 'Telefone seguro, com DDD' : 'Celular com DDD') + '<input class="in" inputmode="tel" data-bind="sol.tel" value="' + esc(d.tel) + '" autocomplete="' + (sigiloso ? 'off' : 'tel') + '"></label>'
    + (sigiloso ? '' : '<label class="f">Data de nascimento<input class="in" type="date" data-bind="sol.nasc" value="' + esc(d.nasc) + '"></label><label class="f">Assunto<select class="in" data-bind="sol.assunto">' + Object.entries(P.assuntos).filter(([k]) => k !== 'violencia').map(([k, l]) => opt(k, l, d.assunto)).join('') + '</select></label>')
    + '<label class="f">' + (sigiloso ? 'Horário seguro para ligar' : 'Melhor horário para contato') + '<input class="in" data-bind="sol.horario" value="' + esc(d.horario) + '" placeholder="Ex.: de manhã, depois das 14h"></label>'
    + '<label class="f">' + (sigiloso ? 'Quer contar algo? (opcional)' : 'Conte em poucas palavras (opcional)') + '<textarea class="in" rows="3" data-bind="sol.obs">' + esc(d.obs) + '</textarea></label>'
    + '<input type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">'
    + '<label class="check"><input type="checkbox" data-bind="sol.lgpd"' + (d.lgpd ? ' checked' : '') + '>Concordo que a equipe de saúde use estes dados para entrar em contato comigo.</label>'
    + '<div class="erro" role="alert">' + esc(S.solErro || '') + '</div><button class="btn primary" type="submit" style="min-height:48px">Enviar pedido</button></form>';
}
function viewAjuda(logada) {
  const tel = (n, t, d) => '<a class="item clickable" href="tel:' + n + '" style="text-decoration:none;color:inherit;border:1px solid var(--line);border-radius:12px"><b class="num" style="font-size:24px;min-width:64px">' + n + '</b><div class="grow"><div class="t">' + t + '</div><div class="small muted">' + d + '</div></div></a>';
  return '<section class="card" style="border:2px solid var(--urg-solid)"><div class="row between"><h2 style="margin:0">Preciso de ajuda</h2><button class="btn danger sm" data-act="sair-rapido">Sair rápido</button></div>'
    + '<p class="small" style="margin:0">O botão <b>Sair rápido</b> fecha esta página na hora e abre uma busca sobre o tempo.</p>'
    + '<div class="stack" style="gap:8px">' + tel('190', 'Polícia', 'Em perigo agora') + tel('180', 'Central de Atendimento à Mulher', 'Gratuito, 24 horas, não precisa dizer o nome') + tel('192', 'SAMU', 'Emergência de saúde') + tel('188', 'CVV', 'Apoio emocional, 24 horas') + '</div>'
    + '<p class="small" style="margin:0"><b>Ligue 180 por escrito:</b> WhatsApp <a href="https://wa.me/556196100180" target="_blank" rel="noopener noreferrer" class="num">(61) 9610-0180</a> ou e-mail central180@mulheres.gov.br. Também atende em Libras.</p>'
    + '<p class="small" style="margin:0"><b>Violência sexual:</b> procure um serviço de saúde o quanto antes, de preferência em até 72 horas. O atendimento é imediato, gratuito e não depende de boletim de ocorrência.</p>'
    + ('<p class="small" style="margin:0"><b>Apoio psicológico gratuito, a distância:</b> o SUS tem teleatendimento para mulheres em situação de violência. Peça na sua unidade de saúde ou procure no <a href="https://meususdigital.saude.gov.br" target="_blank" rel="noopener">Meu SUS Digital</a>.</p>') + '</section>'
    + planoSeguranca()
    + (logada ? formPedidoSigilosoPortal() : formPedidoPublico(true));
}
/* ---------- Plano de segurança (v1.18) ----------
   Inspirado nos aplicativos de decisão e plano de segurança avaliados em ensaios (myPlan) e nos fatores do Formulário
   Nacional de Avaliação de Risco (Lei 14.149/2021). Fica só na memória desta página: nada é enviado ao servidor nem
   guardado no aparelho, e o "Sair rápido" apaga tudo. Não é avaliação de risco oficial: orienta a procurar a rede. */
const PLANO_SEG = { aberto: false, riscos: {}, feitos: {} };
const RISCOS_SEG = [
  ['ameaca_arma', 'Ele já ameaçou você com faca, arma de fogo ou outro objeto'], ['ameaca_morte', 'Ele já ameaçou matar você, seus filhos ou alguém da família'],
  ['enforcar', 'Ele já tentou enforcar, sufocar ou afogar você'], ['piorando', 'As agressões estão ficando mais frequentes ou mais graves'],
  ['separacao', 'Você se separou ou quer se separar há pouco tempo'], ['controle', 'Ele tem ciúme excessivo, controla seu celular, seu dinheiro ou aonde você vai'],
  ['medida', 'Ele já descumpriu uma medida protetiva'], ['gravidez', 'Você está grávida ou teve bebê há pouco tempo'], ['alcool', 'Ele usa álcool ou drogas e fica mais violento']
];
const GRAVES_SEG = ['ameaca_arma', 'ameaca_morte', 'enforcar', 'medida'];
const PASSOS_SEG = [
  ['docs', 'Separei os documentos (RG, CPF, cartão do SUS, certidões dos filhos) ou deixei cópias com alguém de confiança'],
  ['codigo', 'Combinei uma palavra ou sinal com uma vizinha, amiga ou parente para chamar ajuda (190)'],
  ['telefones', 'Sei de cor um ou dois telefones importantes e o 180'],
  ['saida', 'Sei para onde ir e como chegar se precisar sair de casa às pressas (casa de alguém, delegacia, CREAS)'],
  ['reserva', 'Guardei um pouco de dinheiro, uma chave reserva e os remédios de uso contínuo num lugar fácil'],
  ['criancas', 'Os filhos sabem ligar 190 e para onde correr'],
  ['celular', 'Mantenho o celular carregado e apago o histórico do navegador depois de usar este site']
];
function planoSeguranca() {
  const P = PLANO_SEG;
  if (!P.aberto) return '<section class="card stack"><h2 style="margin:0">Plano de segurança</h2><p class="small" style="margin:0">Algumas perguntas para pensar na sua segurança e montar um plano. Nada do que você marcar é enviado nem fica guardado.</p><div><button class="btn outline" data-act="plano-seg" data-v="abrir">Montar meu plano</button></div></section>';
  const marcados = Object.keys(P.riscos).filter(k => P.riscos[k]), grave = marcados.some(k => GRAVES_SEG.includes(k));
  return '<section class="card stack" aria-live="polite"><div class="row between"><h2 style="margin:0">Plano de segurança</h2><button class="btn ghost sm" data-act="plano-seg" data-v="fechar">Fechar e apagar</button></div>'
    + '<p class="small muted" style="margin:0">Só nesta tela, sem salvar. Marque o que acontece com você.</p>'
    + '<fieldset class="stack" style="gap:6px;border:0;padding:0;margin:0"><legend class="t" style="margin-bottom:6px">Sinais de perigo</legend>' + RISCOS_SEG.map(([k, t]) => '<label class="check"><input type="checkbox" data-act="plano-seg" data-v="r:' + k + '"' + (P.riscos[k] ? ' checked' : '') + '>' + esc(t) + '</label>').join('') + '</fieldset>'
    + (grave ? '<div class="banner urg" role="alert"><span><b>Há sinais de risco grave para a sua vida.</b> Não espere: ligue 190 se estiver em perigo agora, ou 180 para orientação. Você pode pedir medida protetiva na delegacia, na Defensoria ou no Ministério Público, sem boletim de ocorrência.</span></div>'
      : marcados.length ? '<div class="banner warn" role="status"><span><b>Você marcou ' + marcados.length + ' sinal(is) de perigo.</b> A violência costuma piorar com o tempo. Converse com o CREAS, a equipe de saúde ou o 180 para montar um plano com apoio.</span></div>' : '')
    + '<fieldset class="stack" style="gap:6px;border:0;padding:0;margin:0"><legend class="t" style="margin-bottom:6px">Meu plano</legend>' + PASSOS_SEG.map(([k, t]) => '<label class="check"><input type="checkbox" data-act="plano-seg" data-v="p:' + k + '"' + (P.feitos[k] ? ' checked' : '') + '>' + esc(t) + '</label>').join('') + '</fieldset>'
    + '<p class="small" style="margin:0">Feito ' + PASSOS_SEG.filter(([k]) => P.feitos[k]).length + ' de ' + PASSOS_SEG.length + '. Para encontrar o CREAS, a delegacia e a Defensoria da sua cidade, veja <button class="linkbtn" data-act="' + (S.eu ? 'portal-aba' : 'login-modo') + '" data-v="rede">Direitos e rede de proteção</button>.</p></section>';
}
document.addEventListener('change', e => {
  const t = e.target; if (!t || t.dataset.act !== 'plano-seg') return;
  const v = t.dataset.v || ''; if (v.startsWith('r:')) PLANO_SEG.riscos[v.slice(2)] = t.checked; else if (v.startsWith('p:')) PLANO_SEG.feitos[v.slice(2)] = t.checked;
  render();
});
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button[data-act="plano-seg"]'); if (!t) return;
  if (t.dataset.v === 'abrir') PLANO_SEG.aberto = true; else { PLANO_SEG.aberto = false; PLANO_SEG.riscos = {}; PLANO_SEG.feitos = {}; }
  render();
});
function viewMovelPublico() {
  const P = S.publico; if (!P) return '<div class="loading">Carregando…</div>';
  if (!P.acoes.length) return '<section class="card"><h2>Unidade móvel</h2><p>Nenhuma ação marcada no momento. Acompanhe por aqui ou pergunte na sua unidade.</p></section>';
  return '<section class="card"><h2 style="margin:0">Unidade móvel: próximas datas</h2><p class="small muted" style="margin:0">Mamografia, preventivo e outros exames perto de você. Leve documento com foto e o cartão do SUS.</p></section>' + P.acoes.map(a => cartaoAcao(a, false)).join('');
}
function cartaoAcao(a, logada) {
  const d = UI.draft.insc[a.id];
  const esgotada = a.vagasRestantes === 0;
  let acao = '';
  if (logada) acao = a.inscrita ? '<div class="row"><span class="tag t-pec">Você está inscrita</span><button class="btn ghost sm" data-act="portal-desinscrever" data-id="' + a.id + '">Cancelar inscrição</button></div>' : esgotada ? '<span class="tag t-baixa">Vagas esgotadas</span>' : '<button class="btn primary sm" data-act="portal-inscrever" data-id="' + a.id + '">Quero participar</button>';
  else if (d && d.ok) acao = '<span class="tag t-pec">Inscrição feita. Você recebe confirmação da unidade.</span>';
  else if (d) acao = '<form class="stack" data-form="insc" data-id="' + a.id + '"><label class="f">Nome completo<input class="in" data-bind="insc.' + a.id + '.nome" value="' + esc(d.nome || '') + '"></label><label class="f">Celular com DDD<input class="in" inputmode="tel" data-bind="insc.' + a.id + '.tel" value="' + esc(d.tel || '') + '"></label><label class="check"><input type="checkbox" data-bind="insc.' + a.id + '.lgpd"' + (d.lgpd ? ' checked' : '') + '>Concordo que a equipe use estes dados para a inscrição.</label><input type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px"><div class="erro">' + esc(d.erro || '') + '</div><button class="btn primary sm" type="submit">Confirmar inscrição</button></form>';
  else acao = esgotada ? '<span class="tag t-baixa">Vagas esgotadas</span>' : '<button class="btn primary sm" data-act="insc-abrir" data-id="' + a.id + '">Quero participar</button>';
  return '<section class="card"><span class="eyebrow">' + esc(a.municipio) + '</span><h2 style="margin:0">' + esc(fmtDH(acaoInicio(a))) + '</h2><p style="margin:0">' + esc(a.local) + '</p><div class="row" style="gap:6px">' + a.servicos.map(s => '<span class="chip l-gin">' + esc(s) + '</span>').join('') + '</div>'
    + (a.publico ? '<p class="small muted" style="margin:0">Para: ' + esc(a.publico) + '</p>' : '') + (a.obs ? '<p class="small" style="margin:0">' + esc(a.obs) + '</p>' : '') + (a.vagasRestantes != null ? '<p class="small muted" style="margin:0">' + a.vagasRestantes + ' vagas restantes</p>' : '') + acao + '</section>';
}
/* Saiba mais em folhetos: capa de cordel com xilogravura; versos, autoria e áudio declamado */
const CAPAS = ['var(--capa-rosa)', 'var(--capa-amarela)', 'var(--capa-verde)', 'var(--capa-azul)'];
function xilo(k, fundo) {
  const f = fundo || '#F3B6C3';
  const motivos = [
    // sol e mandacaru
    '<circle cx="54" cy="18" r="9" fill="' + f + '"/><g stroke="' + f + '" stroke-width="2.5"><path d="M54 3v4M54 29v4M39 18h4M65 18h4M43 7l3 3M62 26l3 3M43 29l3-3M62 10l3-3"/></g><path d="M30 70V30q0-6 5-6t5 6v40zM16 52V40q0-5 4-5t4 5v8h6v6H20q-4 0-4-2zM54 58V48q0-5 4-5t4 5v6q0 6-6 6h-10v-6h8z" fill="' + f + '"/><g stroke="#000" stroke-width="1.4"><path d="M35 30v38M20 40v10M58 48v8"/></g><path d="M0 70q18-8 37-3t37 1v6H0z" fill="' + f + '"/>',
    // flor do mandacaru
    '<g fill="' + f + '"><ellipse cx="37" cy="18" rx="6" ry="13"/><ellipse cx="37" cy="18" rx="6" ry="13" transform="rotate(60 37 31)"/><ellipse cx="37" cy="18" rx="6" ry="13" transform="rotate(-60 37 31)"/><ellipse cx="37" cy="18" rx="6" ry="13" transform="rotate(120 37 31)"/><ellipse cx="37" cy="18" rx="6" ry="13" transform="rotate(-120 37 31)"/><ellipse cx="37" cy="18" rx="6" ry="13" transform="rotate(180 37 31)"/></g><circle cx="37" cy="31" r="6" fill="#000"/><circle cx="37" cy="31" r="2.5" fill="' + f + '"/><g stroke="#000" stroke-width="1.3"><path d="M37 7v10M37 45v10M25 24l8 4M49 24l-8 4M25 38l8-4M49 38l-8-4"/></g><path d="M0 66q20-6 37-2t37 0v10H0z" fill="' + f + '"/>',
    // casa de platibanda com sol
    '<circle cx="58" cy="14" r="7" fill="' + f + '"/><path d="M10 66V36h6v-8h8v-8h26v8h8v8h6v30z" fill="' + f + '"/><path d="M31 66V52a6 6 0 0 1 12 0v14z" fill="#000"/><rect x="17" y="42" width="7" height="9" fill="#000"/><rect x="50" y="42" width="7" height="9" fill="#000"/><g stroke="#000" stroke-width="1.2"><path d="M14 60h12M48 60h12M24 30h26"/></g><path d="M0 66h74v8H0z" fill="' + f + '"/>'];
  return '<svg viewBox="0 0 74 74" aria-hidden="true"><rect width="74" height="74" fill="#000"/>' + motivos[k % motivos.length] + '</svg>';
}
const corDaCapa = i => ['#F3B6C3', '#F6D04D', '#B9DDB2', '#BFD6EE'][i % 4];
// Gravações com voz feminina natural (ferramentas/vozes/gerar_vozes.py). Só valem para o texto exato que foi gravado;
// se a coordenação editar o folheto, volta a voz do aparelho até a gravação ser refeita.
let GRAVACOES = null, carregandoGravacoes = false;
function gravacaoDoFolheto(art) {
  if (!GRAVACOES && !carregandoGravacoes) { carregandoGravacoes = true; fetch('audio/folhetos/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => { GRAVACOES = m || { itens: {} }; scheduleRender(); }).catch(() => { GRAVACOES = { itens: {} }; }); }
  const g = GRAVACOES && GRAVACOES.itens && GRAVACOES.itens[art.id];
  if (!g || g.impressao !== impressaoTexto(textoDoConteudo(art))) return null;
  const s = g.segundos || 0;
  return { src: 'audio/folhetos/' + g.arquivo + '?v=' + g.impressao, min: s ? (s >= 60 ? Math.floor(s / 60) + ' min' + (s % 60 >= 10 ? ' ' + (s % 60) + ' s' : '') : s + ' s') : '' };
}
const textoDoConteudo = c => [c.titulo].concat((c.corpo || []).map(x => x && x.estrofe ? x.estrofe.join('. ') : Array.isArray(x) ? x.join('. ') : x)).join('. ');
const TEMAS_PADRAO = { gravidez: 'Gravidez', posparto: 'Depois do parto e o bebê', prevencao: 'Prevenção e vacinas', protecao: 'Direitos e proteção', vida: 'Fases da vida' };
const temasConteudo = () => (S.publico && S.publico.temasConteudo) || TEMAS_PADRAO;
const temaDe = c => Object.hasOwn(temasConteudo(), c.tema) ? c.tema : 'vida';
const capaHtml = (c, i) => '<button class="capa" style="--cp:' + corDaCapa(i) + '" data-act="artigo" data-v="' + esc(c.id) + '">' + xilo(i, corDaCapa(i)) + '<b>' + esc(c.titulo) + '</b><span>' + esc(c.resumo || '') + '</span></button>';
function fontesHtml(art) {
  const f = (art.fontes || []).filter(x => x && x.titulo && /^https:\/\//i.test(x.url || ''));
  if (!f.length) return '';
  return '<div class="fontes"><b>Fontes consultadas</b><ul>' + f.map(x => '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.titulo) + '</a></li>').join('') + '</ul></div>';
}
function viewSaiba() {
  const lista = conteudos();
  const idx = UI.artigo ? lista.findIndex(c => c.id === UI.artigo) : -1;
  const art = idx >= 0 && lista[idx];
  const temas = temasConteudo();
  if (art) {
    const corpo = art.corpo.map(p => p && p.estrofe ? '<p class="estrofe">' + p.estrofe.map(esc).join('<br>') + '</p>' : Array.isArray(p) ? '<ul>' + p.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>' : '<p>' + esc(p) + '</p>').join('');
    const chave = 'ct-' + art.id;
    const grav = gravacaoDoFolheto(art);
    const ouvir = art.audio ? '<button class="tocar" data-act="tocar" data-src="api/publico/audio/' + esc(art.id) + '?v=' + (art.audio.at || 0) + '" data-id="' + chave + '">' + (tocandoId === chave ? '■ Parar' : '▶ Ouvir a declamação') + '</button>'
      : grav ? '<button class="tocar" data-act="tocar" data-src="' + esc(grav.src) + '" data-id="' + chave + '">' + (tocandoId === chave ? '■ Parar' : '▶ Ouvir' + (grav.min ? ' <small>(' + grav.min + ')</small>' : '')) + '</button>'
      : podeFalar() ? '<button class="tocar" data-act="falar" data-k="' + chave + '" data-txt="' + esc(textoDoConteudo(art)) + '">' + (falando === chave ? '■ Parar' : '▶ Ouvir') + '</button>' : '';
    const tema = temaDe(art);
    const irmaos = lista.map((c, i) => [c, i]).filter(([c]) => c.id !== art.id && temaDe(c) === tema).slice(0, 4);
    return '<div class="coluna"><button class="btn ghost sm" data-act="artigo" data-v="" style="align-self:flex-start">‹ Todos os folhetos</button>'
      + '<article class="folheto" style="--cp:' + corDaCapa(idx) + '"><div class="cab">' + xilo(idx, corDaCapa(idx)) + '<div><span class="tema-folheto">' + esc(temas[tema]) + '</span><h1>' + esc(art.titulo) + '</h1>' + (art.autoria ? '<div class="autoria">' + esc(art.autoria) + '</div>' : '') + '</div></div>'
      + '<div class="txt">' + ouvir + corpo + '</div><div class="rodape">'
      + fontesHtml(art)
      + (art.revisadoEm ? '<span><span class="tag t-pec">Revisado pela coordenação em ' + new Date(art.revisadoEm).toLocaleDateString('pt-BR') + '</span></span>' : '')
      + '<span class="muted">Informação geral. Para o seu caso, converse com a equipe da sua unidade.</span></div></article>'
      + (irmaos.length ? '<section class="stack" style="gap:10px"><h2 class="saiba-h">Leia também</h2><div class="folhetos">' + irmaos.map(([c, i]) => capaHtml(c, i)).join('') + '</div></section>' : '')
      + '</div>';
  }
  const filtro = Object.hasOwn(temas, UI.temaSaiba) ? UI.temaSaiba : '';
  const usados = Object.keys(temas).filter(t => lista.some(c => temaDe(c) === t));
  const chip = (v, rot) => '<button type="button" class="chipbtn" data-act="saiba-tema" data-v="' + v + '" aria-pressed="' + (filtro === v) + '">' + esc(rot) + '</button>';
  const grupos = usados.filter(t => !filtro || t === filtro).map(t => {
    const itens = lista.map((c, i) => [c, i]).filter(([c]) => temaDe(c) === t);
    return '<section class="saiba-grupo" aria-labelledby="tema-' + t + '"><h2 class="saiba-h" id="tema-' + t + '">' + esc(temas[t]) + ' <span class="muted">' + itens.length + '</span></h2><div class="folhetos">' + itens.map(([c, i]) => capaHtml(c, i)).join('') + '</div></section>';
  }).join('');
  return '<h1 class="ola">Saiba mais</h1><p class="muted" style="margin:-8px 0 0">' + lista.length + ' folhetos sobre a sua saúde, com as fontes oficiais. Toque para ler ou ouvir.</p>'
    + (usados.length > 1 ? '<div class="chips saiba-chips" role="group" aria-label="Filtrar por tema">' + chip('', 'Todos') + usados.map(t => chip(t, temas[t])).join('') + '</div>' : '')
    + grupos;
}

/* ====================== Unidades de saúde (Tabira e Solidão, dados do CNES) ====================== */
const GRUPOS_TIPO = [['basica', 'Saúde da Família e postos', ['ubs', 'posto']], ['hospital', 'Hospital e urgência', ['hospital', 'mista']], ['especial', 'Especialidades', ['especialidades', 'caps', 'odonto', 'reabilitacao']], ['apoio', 'Apoio e Academia da Saúde', ['emulti', 'academia', 'outra']]];
const grupoDoTipo = t => (GRUPOS_TIPO.find(g => g[2].includes(t)) || GRUPOS_TIPO[3])[0];
function gruposUnidades(lista) {
  const out = [];
  for (const mun of Array.from(new Set(lista.map(u => u.municipio)))) for (const [k, rot, tipos] of GRUPOS_TIPO) {
    const itens = lista.filter(u => u.municipio === mun && (tipos.includes(u.tipo) || (k === 'apoio' && !GRUPOS_TIPO.some(g => g[2].includes(u.tipo)))));
    if (itens.length) out.push({ rotulo: mun + ': ' + rot, itens });
  }
  return out;
}
const linkTel = (t, cls) => '<a class="' + (cls || 'porta') + '" href="' + esc(telLink(t) || 'tel:' + t) + '">' + ico('telefone', 18) + ' ' + esc(t) + '</a>';
const linkMapa = u => u.coords ? 'https://www.google.com/maps/dir/?api=1&destination=' + u.coords[0] + ',' + u.coords[1] : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([u.nome, u.endereco, u.bairro, u.municipio, 'PE'].filter(Boolean).join(', '));
const enderecoUn = u => [u.endereco, u.bairro, u.municipio + '/PE', u.cep ? 'CEP ' + u.cep : ''].filter(Boolean).join(', ');
function contatoMunicipal(u) {
  const m = ((S.publico && S.publico.contatosMunicipais) || []).find(x => x.municipio === u.municipio);
  const c = m && m.contatos[0];
  return c ? '<p class="small" style="margin:0">Sem telefone próprio no CNES. Fale com a ' + esc(c.nome) + ':</p><div class="un-tels">' + c.telefones.map(t => linkTel(t, 'porta vazada')).join('') + '</div>' : '<p class="small muted" style="margin:0">Telefone não informado no CNES. Procure a unidade pessoalmente.</p>';
}
function resumoUnidade(u) {
  return '<div class="un-resumo"><b>' + esc(u.nome) + '</b><span class="small">' + esc(enderecoUn(u)) + '</span>' + (u.horario ? '<span class="small">' + esc(u.horario) + '</span>' : '') + (u.telefones.length ? '<div class="un-tels">' + u.telefones.map(t => linkTel(t, 'porta vazada')).join('') + '</div>' + (u.telefoneObs ? '<span class="small warn-ink">' + esc(u.telefoneObs) + '</span>' : '') : contatoMunicipal(u)) + '</div>';
}
function cartaoUnidade(u, minha) {
  const tipo = (S.publico && S.publico.tiposUnidade && S.publico.tiposUnidade[u.tipo]) || 'Unidade de saúde';
  return '<article class="card un-card' + (minha ? ' minha' : '') + '" data-grupo="' + grupoDoTipo(u.tipo) + '"><div class="un-topo"><span class="un-cor g-' + grupoDoTipo(u.tipo) + '" aria-hidden="true"></span><div style="min-width:0"><h2>' + esc(u.nome) + '</h2><div class="row" style="gap:6px;margin-top:4px"><span class="tag t-baixa">' + esc(tipo) + '</span><span class="tag t-baixa">' + esc(u.municipio) + '</span>' + (minha ? '<span class="tag t-pec">Sua unidade</span>' : '') + '</div></div></div>'
    + '<dl class="un-dados"><dt>Endereço</dt><dd>' + esc(enderecoUn(u)) + ' <a class="linkbtn" href="' + esc(linkMapa(u)) + '" target="_blank" rel="noopener">Como chegar</a></dd>'
    + '<dt>Contato</dt><dd>' + (u.telefones.length ? '<div class="un-tels">' + u.telefones.map(t => linkTel(t)).join('') + '</div>' + (u.telefoneObs ? '<p class="small warn-ink" style="margin:4px 0 0">' + esc(u.telefoneObs) + '</p>' : '') : contatoMunicipal(u)) + '</dd>'
    + '<dt>Horário</dt><dd>' + (u.horario ? esc(u.horario) : '<span class="muted">Não informado no CNES. Confirme por telefone.</span>') + '</dd>'
    + (u.servicos.length ? '<dt>Serviços</dt><dd><div class="chips">' + u.servicos.map(x => '<span class="chip l-gin">' + esc(x) + '</span>').join('') + '</div></dd>' : '') + '</dl>'
    + '<details class="un-mais"><summary>Mais informações</summary><p class="small" style="margin:6px 0 0">CNES <b class="num">' + esc(u.cnes) + '</b></p>' + (u.equipes.length ? '<p class="small" style="margin:4px 0 0">Equipes: ' + u.equipes.map(q => esc(q.nome) + ' (' + esc(q.tipo) + ', INE <span class="num">' + esc(q.ine) + '</span>)').join('; ') + '.</p>' : '') + '</details></article>';
}
function listaUnidades(minhaId) {
  const P = S.publico; if (!P) return '';
  const mun = UI.unMun || '', grp = UI.unGrupo || '', q = String(UI.draft.unBusca || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let lista = P.unidades.filter(u => (!mun || u.municipio === mun) && (!grp || grupoDoTipo(u.tipo) === grp) && (!q || norm([u.nome, u.bairro, u.endereco, (u.servicos || []).join(' ')].join(' ')).includes(q)));
  if (minhaId) lista = lista.filter(u => u.id === minhaId).concat(lista.filter(u => u.id !== minhaId));
  return lista.length ? lista.map(u => cartaoUnidade(u, u.id === minhaId)).join('') : '<div class="empty">Nenhuma unidade encontrada com esse filtro.</div>';
}
function viewUnidades(minhaId) {
  const P = S.publico;
  if (!P) { if (!S.pubPedido) { S.pubPedido = true; carregarPublico().finally(() => { S.pubPedido = false; }); } return '<div class="loading" role="status">Carregando…</div>'; }
  const muns = Array.from(new Set(P.unidades.map(u => u.municipio)));
  const chip = (k, v, rot, atual) => '<button type="button" class="chipbtn" data-act="un-filtro" data-k="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + (atual === v) + '">' + esc(rot) + '</button>';
  const contatos = (P.contatosMunicipais || []).map(m => '<section class="card"><h2>' + esc(m.municipio) + ': Secretaria e prefeitura</h2>' + m.contatos.map(c => '<div class="stack" style="gap:6px"><b>' + esc(c.nome) + '</b><span class="small">' + esc(c.endereco) + '</span><div class="un-tels">' + c.telefones.map(t => linkTel(t, 'porta vazada')).join('') + '</div>' + (c.email ? '<a class="small" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '') + (c.site ? '<a class="small" href="' + esc(c.site) + '" target="_blank" rel="noopener">' + esc(c.site.replace(/^https?:\/\//, '')) + '</a>' : '') + '</div>').join('') + '</section>').join('');
  return '<div class="stack" style="gap:6px"><h1 class="ola">Unidades de saúde</h1><p class="muted" style="margin:0">' + P.unidades.length + (P.unidades.length === 1 ? ' unidade pública' : ' unidades públicas') + ' do SUS em ' + esc(muns.join(' e ')) + ', com endereço, telefone, horário e serviços.</p></div>'
    + '<div class="un-filtros"><label class="f un-busca">Buscar por nome, bairro ou serviço<input class="in" data-bind="unBusca" data-live="unidades" value="' + esc(UI.draft.unBusca || '') + '" placeholder="Ex.: Centro, pré-natal, mamografia" autocomplete="off"></label>'
    + '<div class="chips" role="group" aria-label="Município">' + chip('unMun', '', 'Todas as cidades', UI.unMun || '') + muns.map(m => chip('unMun', m, m, UI.unMun || '')).join('') + '</div>'
    + '<div class="chips" role="group" aria-label="Tipo">' + chip('unGrupo', '', 'Todos os tipos', UI.unGrupo || '') + GRUPOS_TIPO.filter(g => P.unidades.some(u => grupoDoTipo(u.tipo) === g[0])).map(g => chip('unGrupo', g[0], g[1], UI.unGrupo || '')).join('') + '</div></div>'
    + '<div class="un-lista" id="unlista">' + listaUnidades(minhaId) + '</div>'
    + '<div class="un-contatos">' + contatos + '</div>'
    + '<p class="small muted" style="margin:0">Fonte: ' + esc(P.fonteUnidades || 'CNES') + '. Horários e telefones são os informados pela rede municipal ao CNES e podem mudar: confirme antes de ir. Em emergência, ligue 192.</p>';
}

/* ====================== Portal da Mulher (com login) ====================== */
async function carregarPortal() { S.portal = await api('GET', 'portal'); S.portalEm = now(); lsSet('cpm-portal-usado', true); }
async function initPortal() {
  UI.portalAba = 'inicio';
  try { await carregarPortal(); S.online = true; abrirEventos(); }
  catch (e) { if (e.status === 401) return; S.online = false; tentativa = setTimeout(initStore, 10000); }
  render();
}
const vistoAte = () => lsGet(LS_VISTO, 0);
function naoLidas() { const v = vistoAte(); return (S.portal ? S.portal.mensagens : []).filter(m => m.de === 'equipe' && m.at > v).length; }
function viewPortal() {
  const P = S.portal;
  if (!P) return '<div class="login"><div class="loading" role="status">' + (S.online ? 'Carregando…' : 'Sem conexão. Tentando de novo…') + '</div></div>';
  const abas = [['inicio', 'Início', 'inicio'], ['agenda', 'Agenda', 'agenda'], ['mensagens', 'Avisos', 'mensagens'], ['cuidados', 'Cuidados', 'cuidados'], ['saiba', 'Saiba mais', 'saiba'], ['ajuda', 'Ajuda', 'ajuda']];
  if (!['inicio', 'agenda', 'mensagens', 'cuidados', 'unidades', 'saiba', 'conta', 'pressao', 'ajuda', 'pedir', 'movel', 'privacidade', 'rede', 'participe'].includes(UI.portalAba)) UI.portalAba = 'inicio';
  if (UI.portalAba === 'mensagens') lsSet(LS_VISTO, now());
  const nl = naoLidas();
  const corpo = { inicio: portalInicio, agenda: portalAgenda, mensagens: portalMensagens, cuidados: portalCuidados, unidades: () => viewUnidades(P.unidade.id), pressao: portalPressao, saiba: viewSaiba, conta: portalConta, ajuda: () => viewAjuda(true), pedir: portalPedir, movel: portalMovel, privacidade: () => viewPrivacidade(), rede: () => viewRedeDireitos(true), participe: () => viewParticipe() }[UI.portalAba](P);
  const voltar = ['pressao', 'pedir', 'movel', 'conta', 'unidades', 'privacidade', 'rede', 'participe'].includes(UI.portalAba) && UI.portalAba !== 'unidades' ? '<button class="btn ghost sm" data-act="portal-aba" data-v="inicio" style="align-self:flex-start">‹ Início</button>' : '';
  const a = UI.portalAba;
  const conteudo = a === 'inicio' ? '<div class="inicio">' + corpo + '</div>' : a === 'saiba' || a === 'unidades' ? corpo : '<div class="coluna' + (a === 'mensagens' ? ' larga' : '') + '">' + voltar + corpo + '</div>';
  const botaoAba = ([k, l, i], cls) => '<button data-act="portal-aba" data-v="' + k + '"' + (UI.portalAba === k ? ' aria-current="page"' : '') + (k === 'ajuda' ? ' style="color:var(--urg-fg)"' : '') + '>' + ico(i) + '<span>' + l + '</span>' + (k === 'mensagens' && nl ? '<span class="dot">' + nl + '</span>' : '') + (k === 'cuidados' && P.cuidados.itens.some(x => ['atrasado', 'pendente', 'acompanhar'].includes(x.status)) ? '<span class="dot">!</span>' : '') + '</button>';
  const rede = S.online ? '' : '<div class="estado-rede" role="status">Sem internet. Mostrando o que foi carregado ' + (S.portalEm ? 'às ' + fmtH(S.portalEm) : 'antes') + '. As mensagens novas chegam quando a conexão voltar.</div>';
  return '<div class="portal">' + topoPortal(esc(P.unidade.nome || '') + (P.unidade.municipio ? ', ' + esc(P.unidade.municipio) : ''), '<button class="linkbtn" data-act="portal-aba" data-v="conta">Meus dados e avisos</button>', '<nav class="topnav portal-nav" aria-label="Portal">' + abas.map(x => botaoAba(x)).join('') + '</nav>')
    + '<main class="main fadein portal-main">' + rede + conteudo + '</main>'
    + '<nav class="bottomnav portal-nav" aria-label="Portal">' + abas.map(x => botaoAba(x)).join('') + '</nav></div>';
}
const proximaConsulta = P => P.consultas.filter(c => c.status === 'agendado' && c.quando > now() - 2 * H).sort((a, b) => a.quando - b.quando)[0];
function portalInicio(P) {
  const prox = proximaConsulta(P);
  const fila = P.consultas.filter(c => c.status === 'fila');
  const ult = P.medidas[0];
  const nl = naoLidas();
  const video = P.mensagens.filter(m => m.link && now() - m.at < 3 * H).slice(-1)[0];
  const pend = P.cuidados.itens.filter(x => ['atrasado', 'pendente'].includes(x.status));
  const acao = P.acoes.find(a => !a.inscrita) || P.acoes[0];
  const ultEquipe = P.mensagens.filter(m => m.de === 'equipe').slice(-1)[0];
  let h = '<div class="stack" style="gap:2px"><h1 class="ola">' + saudacao() + ', ' + esc(P.primeiroNome) + '</h1>' + (P.gestante ? '<span class="muted">' + P.gestante.semanas + ' semanas de gestação</span>' : '') + '</div>';
  if (video) h += '<section class="card" style="border:3px solid var(--anil)"><h2>A equipe abriu uma videochamada</h2><p class="small">' + esc(video.quem || 'Equipe') + ', ' + ago(video.at) + '</p><a class="btn primary block" href="' + esc(video.link) + '" target="_blank" rel="noopener" style="min-height:52px">' + ico('video', 20) + ' Entrar na videochamada</a></section>';
  // Salas de teleconsulta do Conecta (vídeo direto entre os aparelhos)
  for (const sl of (P.salas || []).slice(0, 2)) h += '<section class="card" style="border:3px solid var(--anil)"><h2>' + esc(sl.tipoNome) + (sl.aberta ? ' aberta' : ': ' + esc(fmtDH(sl.quando))) + '</h2><p class="small" style="margin:0">Com ' + esc(sl.profissional) + '. ' + (sl.aberta ? 'Você já pode entrar.' : 'A sala abre 30 minutos antes.') + ' A chamada é protegida de ponta a ponta: só você e a equipe veem e ouvem.</p>'
    + (sl.aberta ? '<a class="btn primary block" href="sala.html#' + esc(sl.id) + '" style="min-height:52px">' + ico('video', 20) + ' Entrar na sala</a>' : '') + '</section>';
  if (ult && ult.nivel === 'urgente' && now() - ult.at < 12 * H) h += '<div class="banner urg"><div class="stack" style="gap:4px"><b>Sua última pressão (' + ult.s + ' por ' + ult.d + ') está alta.</b><span>Vá à maternidade ou ao pronto-atendimento mais próximo ou ligue <a href="tel:192"><b>192 (SAMU)</b></a>. A equipe da sua unidade foi avisada.</span></div></div>';
  const cs = [];
  if (prox) {
    const quando = fmtDH(prox.quando);
    const txtConsulta = 'Sua consulta é ' + quando + '. ' + prox.linha + (prox.especialidade ? ', ' + prox.especialidade : '') + '. É por vídeo, na ' + (P.unidade.nome || 'sua unidade') + ', com a enfermeira ao seu lado. Chegue 15 minutos antes e leve seus documentos' + (P.gestante ? ' e o cartão da gestante' : '') + '.';
    cs.push({ tag: 'div', larga: true, cor: 'anil', ico: 'agenda', titulo: 'Consulta: ' + esc(quando), texto: esc(prox.linha) + (prox.especialidade ? ', ' + esc(prox.especialidade) : '') + '. Por vídeo, na ' + esc(P.unidade.nome || 'sua unidade') + ', com a enfermeira ao seu lado. Chegue 15 minutos antes.',
      acoes: (prox.confirmado ? '<span class="porta">✓ Presença confirmada</span>' : '<button class="porta" data-act="portal-confirmar" data-id="' + prox.id + '">Vou estar lá</button><button class="porta vazada" data-act="portal-nao-posso" data-id="' + prox.id + '">Não posso ir</button>') + botaoOuvir(txtConsulta, 'consulta', 'Ouvir').replace('class="ouvir"', 'class="porta vazada"') });
  } else if (fila.length) cs.push({ tag: 'div', larga: true, cor: 'anil', ico: 'fila', titulo: 'Aguardando agendamento', texto: 'Seu encaminhamento (' + esc(fila.map(c => c.linha).join(', ')) + ') está na fila regional. O aviso chega aqui quando for marcado.' });
  const proxAg = (P.agenda || []).filter(a => ['solicitado', 'confirmado'].includes(a.status) && a.inicio > now()).sort((a, b) => a.inicio - b.inicio)[0];
  cs.push({ cor: 'anil', ico: 'agenda', titulo: 'Minha agenda', texto: proxAg ? esc(proxAg.tipoNome) + ', ' + esc(fmtDH(proxAg.inicio)) + (proxAg.status === 'solicitado' ? ' (aguardando confirmação)' : '') : 'Atendimentos marcados e realizados.', act: 'portal-aba', v: 'agenda' });
  cs.push({ cor: 'agua', ico: 'mensagens', titulo: 'Avisos da unidade', texto: ultEquipe ? esc((ultEquipe.txt || (ultEquipe.audio ? 'Mensagem de voz' : '')).slice(0, 70)) + ((ultEquipe.txt || '').length > 70 ? '…' : '') : 'Confirmações, lembretes e recados da equipe.', act: 'portal-aba', v: 'mensagens', n: nl || 0 });
  cs.push({ cor: 'rosa', ico: 'cuidados', titulo: pend.length ? 'Hora de cuidar' : 'Meus cuidados', texto: pend.length ? esc(pend.map(x => x.titulo).join(' e ')) : 'Exames, resultados e prevenção.', act: 'portal-aba', v: 'cuidados' });
  if (P.monitorarPressao) cs.push({ cor: 'ocre', ico: 'pressao', titulo: 'Minha pressão', texto: ult ? 'Última: ' + ult.s + ' por ' + ult.d + ', ' + ago(ult.at) : 'Enviar a primeira medida.', act: 'portal-aba', v: 'pressao' });
  if (acao) cs.push({ cor: P.monitorarPressao ? 'anil' : 'ocre', ico: 'movel', titulo: 'Unidade móvel', texto: esc(acao.municipio) + ', ' + esc(fmtDia(acaoInicio(acao))) + (acao.inscrita ? '. Você está inscrita.' : '.'), act: 'portal-aba', v: 'movel' });
  cs.push({ cor: 'agua', ico: 'novo', titulo: 'Pedir atendimento', texto: 'Escolha um horário na agenda da unidade ou peça ao seu agente de saúde.', act: 'portal-aba', v: 'pedir' });
  cs.push({ cor: 'rosa', ico: 'unidades', titulo: 'Unidades de saúde', texto: 'Endereços, telefones e horários.', act: 'portal-aba', v: 'unidades' });
  cs.push({ cor: 'ocre', ico: 'direitos', titulo: 'Direitos e rede de proteção', texto: 'CRAS, CREAS, Defensoria, delegacia e Ministério Público.' + (RD.meus && (RD.meus.encaminhamentos || []).some(e => e.podeRevogar) ? ' Veja os seus encaminhamentos.' : ''), act: 'portal-aba', v: 'rede' });
  cs.push({ cor: 'anil', ico: 'participacao', titulo: 'Participe', texto: 'Avalie os serviços e mande propostas.', act: 'portal-aba', v: 'participe' });
  cs.push({ cor: 'telha', ico: 'ajuda', titulo: 'Preciso de ajuda', texto: 'Ligar ou pedir contato com sigilo.', act: 'portal-aba', v: 'ajuda' });
  h += '<div class="casas">' + cs.map((c, k) => casa({ forma: FORMAS[k % 3], ...c })).join('') + '</div>';
  h += '<div class="inicio-pe">';
  if (S.avisos === undefined || (S.avisos && ['inativo', 'ios', 'erro'].includes(S.avisos.estado))) h += blocoAvisos(true);
  if (P.solicitacoes.length) h += '<p class="small muted" style="margin:0">Seus pedidos: ' + P.solicitacoes.map(s => esc(s.assunto) + ' (' + ({ nova: 'enviado', em_contato: 'em contato', resolvida: 'resolvido' }[s.status] || s.status) + ')').join('; ') + '.</p>';
  h += '<section class="card" style="background:var(--surface-2)"><h2>Em caso de emergência</h2><p class="small" style="margin:0">Sangramento, dor forte, falta de ar, convulsão, dor de cabeça forte com vista embaçada: procure a maternidade ou o pronto-atendimento ou ligue <a href="tel:192"><b>192 (SAMU)</b></a>. Não espere resposta por mensagem.</p>' + (P.unidade.telefone ? '<a class="btn outline sm" style="align-self:flex-start" href="' + esc(telLink(P.unidade.telefone) || 'tel:' + P.unidade.telefone) + '">' + ico('telefone', 18) + ' Ligar para a unidade</a>' : '') + '</section>';
  h += canaisSUS(true);
  h += '</div><button class="linkbtn" style="align-self:center" data-act="portal-aba" data-v="conta">Meus dados, senha e avisos no celular</button>';
  return h;
}
function portalMensagens(P) {
  const msgs = P.mensagens.map(m => {
    const tm = '<span class="tm">' + fmtDia(m.at) + ' ' + fmtH(m.at) + '</span>';
    const link = m.sala ? '<a class="btn primary sm" style="margin-top:8px" href="sala.html#' + esc(m.sala) + '">' + ico('video', 16) + ' Entrar na sala</a>' : m.link ? '<a class="btn primary sm" style="margin-top:8px" href="' + esc(m.link) + '" target="_blank" rel="noopener">Entrar na videochamada</a>' : '';
    const voz = m.audio ? vozHtml('api/portal/anexo/' + m.audio.id, 'v-' + m.audio.id, m.audio.dur) : '';
    if (m.de === 'mulher') return '<div class="msg out">' + (voz || esc(m.txt)) + tm + '</div>';
    if (m.de === 'sistema') return m.urg ? '<div class="msg in urg"><span class="urghd">Precisa de atendimento agora</span>' + esc(m.txt) + '<br>' + botaoOuvir(m.txt, 'm-' + m.id) + tm + '</div>' : '<div class="sys">' + esc(m.txt) + '</div>';
    return '<div class="msg in"><span class="who">' + esc((m.quem || 'Equipe') + (m.funcao ? ', ' + m.funcao : '')) + '</span>' + (voz || esc(m.txt) + '<br>' + botaoOuvir(m.txt, 'm-' + m.id)) + link + tm + '</div>';
  }).join('') || '<div class="sys">Os avisos da equipe da ' + esc(P.unidade.nome || 'sua unidade') + ' aparecem aqui.</div>';
  const prox = proximaConsulta(P);
  const respostas = prox && !prox.confirmado ? '<div class="respostas"><button class="sim" data-act="portal-confirmar" data-id="' + prox.id + '">Vou à consulta de ' + esc(fmtDia(prox.quando)) + '</button><button data-act="portal-nao-posso" data-id="' + prox.id + '">Não vou poder ir</button></div>' : '';
  // Só o serviço envia mensagens: aqui a cidadã lê os avisos e, para falar com a unidade, faz um pedido
  return '<div class="chat prosa" style="margin-bottom:0"><div class="hd">' + MARK.replace('class="mark"', 'class="mark" style="border-radius:50%"') + '<div><b>Avisos da ' + esc(P.unidade.nome || 'unidade') + '</b><small>Confirmações, lembretes e recados da equipe. Em emergência, ligue 192.</small></div></div>'
    + '<div class="body" id="chatbody" aria-live="polite" style="max-height:max(260px,calc(100vh - 420px))">' + msgs + '</div>' + respostas
    + '<div class="composer" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><span class="small" style="flex:1;min-width:200px">O Portal não envia mensagens. Para falar com a unidade, faça um pedido: a resposta vem aqui em até ' + (P.prazoHoras || 48) + ' horas.</span><button type="button" data-act="portal-aba" data-v="pedir">Pedir atendimento</button></div></div>';
}
function portalCuidados(P) {
  const C = P.cuidados;
  let h = '<h1 style="margin:0">Meus cuidados</h1>' + blocoCartaoGestante(P);
  if (C.gestacao) h += '<section class="card"><span class="eyebrow">Gestação</span><h2 style="margin:0">' + C.gestacao.semanas + ' semanas</h2><p style="margin:0">Data provável do parto: <b>' + fmtD(C.gestacao.dpp) + '</b></p>' + (C.gestacao.coloDeMae ? '<span class="tag t-pec">Inscrita no Colo de Mãe</span>' : '<p class="small" style="margin:0">Ainda não se inscreveu no Colo de Mãe? Pelo app PE.GOV ou pelo 155.</p>') + '<div class="row"><button class="btn outline sm" data-act="artigo-portal" data-v="gravidez-alerta">Sinais de alerta</button><button class="btn outline sm" data-act="artigo-portal" data-v="prenatal">Pré-natal</button>' + (P.monitorarPressao ? '<button class="btn primary sm" data-act="portal-aba" data-v="pressao">Enviar pressão</button>' : '') + '</div></section>';
  if (C.itens.length) h += '<section class="card"><h2>Exames de prevenção</h2><div class="list">' + C.itens.map(i => '<div class="item" style="align-items:flex-start"><div class="grow"><div class="row between"><b>' + esc(i.titulo) + '</b>' + tagCuidado(i.status) + '</div><p class="small" style="margin:4px 0 0">' + esc(i.texto) + '</p>' + (['atrasado', 'pendente'].includes(i.status) ? '<button class="btn primary sm" style="margin-top:8px" data-act="portal-pedir" data-v="' + (i.id === 'mama' ? 'mama' : 'preventivo') + '">Pedir para fazer o exame</button>' : '') + '</div></div>').join('') + '</div><p class="small muted" style="margin:0">Conforme as recomendações do Ministério da Saúde para a sua idade (' + C.idade + ' anos).</p></section>';
  else if (!C.gestacao) h += '<section class="card"><p style="margin:0">Na sua idade não há exame de rastreamento programado. Se tiver algum sintoma, fale com a equipe.</p></section>';
  h += '<section class="card"><h2>Resultados de exames</h2>' + (P.exames.length ? '<div class="list">' + P.exames.map(e => '<div class="item" style="align-items:flex-start"><div class="grow"><div class="row between"><b>' + esc(e.tipo) + '</b><span class="small muted">' + dataBR(e.data) + '</span></div>' + (e.resultado ? '<p class="small" style="margin:4px 0 0">' + esc(e.resultado) + '</p>' : '') + (e.orientacao ? '<p class="small" style="margin:4px 0 0"><b>Orientação da equipe:</b> ' + esc(e.orientacao) + '</p>' : '') + (e.anexo ? '<a class="btn outline sm" style="margin-top:6px" href="api/portal/anexo/' + esc(e.anexo.id) + '" target="_blank" rel="noopener">Ver laudo</a>' : '') + '</div></div>').join('') + '</div>' : '<p class="muted small" style="margin:0">Quando a equipe liberar um resultado, ele aparece aqui e você recebe um aviso.</p>') + '</section>';
  h += blocoDuvidas(P);
  if (P.medidas.length) h += '<section class="card"><div class="row between"><h2>Pressão</h2><button class="btn ghost sm" data-act="portal-aba" data-v="pressao">Enviar nova</button></div><div class="list">' + P.medidas.slice(0, 5).map(m => '<div class="item"><span class="grow small muted">' + fmtDH(m.at) + '</span><b class="num">' + m.s + '/' + m.d + '</b></div>').join('') + '</div></section>';
  return h;
}
function portalPressao(P) {
  const d = UI.draft.pa;
  const hist = P.medidas.length ? '<div class="list">' + P.medidas.map(m => '<div class="item"><span class="grow small muted">' + fmtDH(m.at) + '</span><b class="num ' + (m.nivel === 'urgente' ? 'urgent-ink' : m.nivel === 'atencao' ? 'warn-ink' : '') + '">' + m.s + '/' + m.d + '</b><span class="tag ' + (m.nivel === 'urgente' ? 't-urg' : m.nivel === 'atencao' ? 't-alta' : 't-pec') + '">' + (m.nivel === 'urgente' ? 'Alta' : m.nivel === 'atencao' ? 'Atenção' : 'Normal') + '</span></div>').join('') + '</div>' : '<p class="muted small">Nenhuma medida enviada ainda.</p>';
  return '<form class="card" id="formpa"><h2>Enviar minha pressão</h2><p class="small">Sente, descanse 5 minutos e meça no braço, apoiado na altura do coração. Anote os dois números que aparecem no aparelho.</p>'
    + '<div class="grid g2" style="gap:10px;grid-template-columns:1fr 1fr"><label class="f" for="pa-s">Máxima (primeiro número)<input id="pa-s" class="in num" inputmode="numeric" pattern="[0-9]*" data-bind="pa.s" value="' + esc(d.s) + '" placeholder="120" style="font-size:22px;text-align:center"></label>'
    + '<label class="f" for="pa-d">Mínima (segundo número)<input id="pa-d" class="in num" inputmode="numeric" pattern="[0-9]*" data-bind="pa.d" value="' + esc(d.d) + '" placeholder="80" style="font-size:22px;text-align:center"></label></div>'
    + '<fieldset><legend>Está sentindo alguma destas coisas agora?</legend>' + (P.sintomas || []).map(s => '<label class="check"><input type="checkbox" data-act="pa-sint" data-v="' + esc(s) + '"' + (d.sint.includes(s) ? ' checked' : '') + '>' + esc(s) + '</label>').join('') + '</fieldset>'
    + '<div class="erro" role="alert">' + esc(S.paErro || '') + '</div>'
    + (S.paRes ? '<div class="banner ' + (S.paRes.nivel === 'urgente' ? 'urg' : S.paRes.nivel === 'atencao' ? 'warn' : 'info') + '">' + esc(S.paRes.orientacao) + '</div>' : '')
    + '<button class="btn primary block" type="submit" style="min-height:52px">Enviar para a equipe</button></form>'
    + '<section class="card"><h2>Minhas medidas</h2>' + hist + '</section>';
}
function portalPedir(P) {
  const d = UI.draft.sol;
  const acs = P.meuAcs;
  if (S.solEnviada) return '<section class="card"><h2>Pedido enviado</h2><p>' + (acs ? esc(acs.nome.split(' ')[0]) + ', seu agente comunitário de saúde, recebeu' : 'A equipe da ' + esc(P.unidade.nome || 'unidade') + ' recebeu') + ' seu pedido e vai responder em até ' + (P.prazoHoras || 48) + ' horas. A resposta aparece em Avisos e em Minha agenda.</p><button class="btn outline" data-act="portal-aba" data-v="agenda">Ver minha agenda</button></section>';
  const modo = UI.pedirModo || '';
  if (!modo) return '<h1 style="margin:0">Pedir atendimento</h1><p class="muted" style="margin:0">Não é para emergência: em emergência, ligue 192.</p><div class="casas">'
    + casa({ cor: 'anil', forma: FORMAS[0], ico: 'agenda', titulo: 'Escolher um horário', texto: 'Veja os horários livres da ' + esc(P.unidade.nome || 'unidade') + ' e peça um. A unidade confirma em até ' + (P.prazoHoras || 48) + ' horas.', act: 'pt-modo', v: 'agenda' })
    + casa({ cor: 'agua', forma: FORMAS[1], ico: 'mulheres', titulo: acs ? 'Pedir a ' + esc(acs.nome.split(' ')[0]) : 'Pedir sem horário', texto: acs ? 'Seu agente comunitário de saúde (microárea ' + esc(acs.microarea) + ') recebe o pedido e dá seguimento com a unidade.' : 'A equipe da unidade recebe o pedido e entra em contato.', act: 'pt-modo', v: 'direto' })
    + '</div>';
  if (modo === 'agenda') return escolherHorario(P, null);
  return '<button class="btn ghost sm" data-act="pt-modo" data-v="" style="align-self:flex-start">‹ Voltar</button><form class="card stack" id="formpedidoportal"><h2 style="margin:0">' + (acs ? 'Pedido a ' + esc(acs.nome) : 'Pedido à unidade') + '</h2><p class="small muted" style="margin:0">' + (acs ? 'Seu agente comunitário de saúde recebe o pedido, fala com você e leva à equipe da unidade.' : 'A equipe da sua unidade recebe o pedido e entra em contato.') + ' A resposta chega em até ' + (P.prazoHoras || 48) + ' horas, aqui e por mensagem.</p>'
    + '<label class="f">Assunto<select class="in" data-bind="sol.assunto">' + Object.entries(P.assuntos).filter(([k]) => k !== 'violencia' && k !== 'cadastro').map(([k, l]) => '<option value="' + k + '"' + (d.assunto === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>'
    + '<label class="f">Melhor horário para contato<input class="in" data-bind="sol.horario" value="' + esc(d.horario) + '" placeholder="Ex.: de manhã"></label>'
    + '<label class="f">Conte em poucas palavras<textarea class="in" rows="3" data-bind="sol.obs">' + esc(d.obs) + '</textarea></label>'
    + '<div class="erro" role="alert">' + esc(S.solErro || '') + '</div><button class="btn primary" type="submit" style="min-height:48px">Enviar pedido</button></form>';
}
// Escolha de horário publicado pela unidade (pedido novo ou remarcação)
function escolherHorario(P, remarcar) {
  if (!S.vagas) { carregarVagas(); return '<div class="loading" role="status">Carregando os horários…</div>'; }
  if (S.vagas.erro) return '<div class="banner warn">' + esc(S.vagas.erro) + '</div>';
  const tipo = UI.vagaTipo || '';
  const lista = S.vagas.vagas.filter(v => !tipo || v.tipo === tipo).filter(v => !remarcar || v.inicio - now() > 24 * H);
  const tipos = [...new Set(S.vagas.vagas.map(v => v.tipo))];
  const sel = UI.vagaSel && S.vagas.vagas.find(v => v.id === UI.vagaSel);
  let h = '<button class="btn ghost sm" data-act="' + (remarcar ? 'pt-remarcar' : 'pt-modo') + '" data-v="" data-id="" style="align-self:flex-start">‹ Voltar</button><h1 style="margin:0">' + (remarcar ? 'Remarcar: escolha o novo horário' : 'Escolha um horário') + '</h1>'
    + '<p class="muted" style="margin:0">Horários livres da ' + esc(P.unidade.nome || 'unidade') + '. O pedido só vale depois que a unidade confirmar (até ' + (P.prazoHoras || 48) + ' horas).</p>';
  if (tipos.length > 1) h += '<div class="chips" role="group" aria-label="Tipo de atendimento"><button type="button" class="chipbtn" data-act="pt-tipo" data-v="" aria-pressed="' + !tipo + '">Todos</button>' + tipos.map(t => '<button type="button" class="chipbtn" data-act="pt-tipo" data-v="' + t + '" aria-pressed="' + (tipo === t) + '">' + esc(S.vagas.tipos[t] || t) + '</button>').join('') + '</div>';
  if (sel) h += '<section class="card" style="border:3px solid var(--anil)"><h2>' + esc(sel.tipoNome) + '</h2><p style="margin:0"><b>' + esc(fmtDH(sel.inicio)) + '</b> · ' + esc(sel.modalidadeNome) + (sel.profNome ? ' · ' + esc(sel.profNome) : '') + '</p><label class="f">' + (remarcar ? 'Por que precisa remarcar? (opcional)' : 'Quer dizer algo à equipe? (opcional)') + '<input class="in" data-bind="ptObs" value="' + esc(UI.draft.ptObs || '') + '"></label><div class="row"><button class="btn primary" data-act="' + (remarcar ? 'pt-remarcar-ok' : 'pt-agendar') + '" data-id="' + esc(remarcar || '') + '" data-v="' + sel.id + '">' + (remarcar ? 'Pedir remarcação para este horário' : 'Pedir este horário') + '</button><button class="btn ghost" data-act="pt-vaga" data-v="">Escolher outro</button></div></section>';
  const porDia = {}; for (const v of lista) (porDia[diaChaveP(v.inicio)] = porDia[diaChaveP(v.inicio)] || []).push(v);
  h += Object.keys(porDia).length ? Object.values(porDia).map(l => '<section class="card"><h2 style="text-transform:capitalize">' + esc(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(l[0].inicio)) + '</h2><div class="row" style="gap:8px">' + l.map(v => '<button class="chipbtn" data-act="pt-vaga" data-v="' + v.id + '" aria-pressed="' + (UI.vagaSel === v.id) + '" title="' + esc(v.tipoNome) + '">' + fmtH(v.inicio) + (tipo ? '' : ' · ' + esc(v.tipoNome.split(' (')[0])) + (v.modalidade === 'teleconsulta' ? ' · vídeo' : '') + '</button>').join('') + '</div></section>').join('')
    : '<div class="empty"><h2>Nenhum horário livre agora</h2><p>A unidade ainda não publicou horários' + (tipo ? ' deste tipo' : '') + '. Você pode pedir ao seu agente de saúde.</p><button class="btn primary" data-act="pt-modo" data-v="direto">Pedir sem horário</button></div>';
  return h;
}
const diaChaveP = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
async function carregarVagas() { try { S.vagas = await api('GET', 'portal/vagas'); } catch (e) { S.vagas = { erro: msgErro(e) }; } scheduleRender(); }
const ST_AG_P = { solicitado: ['t-alta', 'Aguardando confirmação'], confirmado: ['t-pec', 'Confirmado'], indeferido: ['t-baixa', 'Não confirmado'], cancelado: ['t-baixa', 'Cancelado'], realizado: ['t-agendado', 'Realizado'], faltou: ['t-media', 'Não compareceu'] };
function portalAgenda(P) {
  if (UI.remarcando) return escolherHorario(P, UI.remarcando);
  const ag = P.agenda || [];
  const previstos = ag.filter(a => ['solicitado', 'confirmado'].includes(a.status) && a.inicio + a.duracao * MIN > now()).sort((a, b) => a.inicio - b.inicio);
  const historico = ag.filter(a => !previstos.includes(a)).sort((a, b) => b.inicio - a.inicio);
  const regulados = P.consultas.filter(c => c.status === 'agendado' || c.status === 'concluido');
  const cartao = a => {
    const st = ST_AG_P[a.status] || ['t-baixa', a.status];
    const cancelando = UI.cancelando === a.id;
    return '<article class="card" style="gap:8px"><div class="row between" style="align-items:flex-start"><div><span class="eyebrow">' + esc(a.tipoNome) + '</span><h2 style="margin:2px 0;text-transform:capitalize">' + esc(fmtDH(a.inicio)) + '</h2><div class="small muted">' + esc(a.modalidadeNome) + ' · ' + esc(a.unidade) + (a.profNome ? ' · ' + esc(a.profNome) : '') + '</div></div><span class="tag ' + st[0] + '">' + st[1] + '</span></div>'
      + (a.status === 'solicitado' && !a.pedido ? '<p class="small" style="margin:0">A unidade responde até <b>' + esc(fmtDH(a.prazo)) + '</b>.</p>' : '')
      + (a.pedido ? '<div class="banner info small">Você pediu ' + (a.pedido.tipo === 'cancelamento' ? 'o cancelamento' : 'a remarcação') + '. A unidade responde até ' + esc(fmtDH(a.pedido.prazo)) + '.</div>' : '')
      + (a.motivo && ['indeferido', 'cancelado'].includes(a.status) ? '<p class="small" style="margin:0">Motivo: ' + esc(a.motivo) + '</p>' : '')
      + (a.sala && a.status === 'confirmado' ? '<a class="btn primary" href="sala.html#' + esc(a.sala) + '">' + ico('video', 18) + ' Entrar na sala (abre 30 minutos antes)</a>' : '')
      + (cancelando ? '<label class="f">Por que vai cancelar? (opcional)<input class="in" data-bind="ptObs" value="' + esc(UI.draft.ptObs || '') + '"></label><div class="row"><button class="btn primary sm" data-act="pt-cancelar-ok" data-id="' + a.id + '">' + (a.status === 'solicitado' ? 'Retirar meu pedido' : 'Pedir cancelamento') + '</button><button class="btn ghost sm" data-act="pt-cancelar" data-id="">Voltar</button></div>'
        : a.podeAlterar ? '<div class="row" style="gap:6px"><button class="btn outline sm" data-act="pt-remarcar" data-id="' + a.id + '">Remarcar</button><button class="btn outline sm" data-act="pt-cancelar" data-id="' + a.id + '">Cancelar</button></div>'
        : ['solicitado', 'confirmado'].includes(a.status) && !a.pedido && a.inicio > now() ? '<p class="small muted" style="margin:0">Faltam menos de 24 horas: para cancelar ou remarcar, ligue para a unidade' + (P.unidade.telefone ? ' (' + esc(P.unidade.telefone) + ')' : '') + '.</p>' : '')
      + '</article>';
  };
  let h = '<div class="row between"><h1 style="margin:0">Minha agenda</h1><button class="btn primary sm" data-act="portal-aba" data-v="pedir">Pedir atendimento</button></div>'
    + '<p class="muted" style="margin:0">Cancelamento e remarcação podem ser pedidos até 24 horas antes. A unidade responde em até ' + (P.prazoHoras || 48) + ' horas.</p>';
  if ((P.config || {}).agendaModo === 'pec') h += '<div class="banner info small"><span>Consultas presenciais são marcadas na sua unidade ou pelo aplicativo <b>Meu SUS Digital</b>. Por aqui você agenda as teleconsultas e acompanha os pedidos.</span><a class="btn outline sm" href="https://meususdigital.saude.gov.br" target="_blank" rel="noopener">Abrir o Meu SUS Digital</a></div>';
  h += '<h2 class="saiba-h">Previstos</h2>' + (previstos.length || regulados.some(c => c.status === 'agendado') ? '<div class="grid g2">' + previstos.map(cartao).join('') + regulados.filter(c => c.status === 'agendado').map(c => '<article class="card"><span class="eyebrow">' + esc(c.linha) + (c.especialidade ? ' · ' + esc(c.especialidade) : '') + '</span><h2 style="margin:2px 0">' + esc(fmtDH(c.quando)) + '</h2><div class="small muted">Teleinterconsulta na sua unidade, com a enfermeira ao seu lado.</div>' + (c.confirmado ? '<span class="tag t-pec">Presença confirmada</span>' : '<button class="btn outline sm" data-act="portal-confirmar" data-id="' + c.id + '">Vou estar lá</button>') + '</article>').join('') + '</div>' : '<p class="muted">Nenhum atendimento marcado.</p>');
  const sols = (P.solicitacoes || []);
  if (sols.length) h += '<h2 class="saiba-h">Meus pedidos sem horário</h2><div class="list card">' + sols.map(x => '<div class="item"><div class="grow"><div class="t">' + esc(x.assunto) + '</div><div class="small muted">' + esc(fmtDH(x.at)) + (x.acsNome ? ' · com ' + esc(x.acsNome) : '') + (x.desfecho ? ' · ' + esc(x.desfecho) : '') + (x.status === 'nova' && x.prazo ? ' · resposta até ' + esc(fmtDH(x.prazo)) : '') + '</div></div><span class="tag ' + ({ nova: 't-alta', em_contato: 't-agendado', encaminhada: 't-media', resolvida: 't-pec' }[x.status] || 't-baixa') + '">' + esc(x.statusNome || x.status) + '</span></div>').join('') + '</div>';
  if (historico.length || regulados.some(c => c.status === 'concluido')) h += '<h2 class="saiba-h">Realizados e anteriores</h2><div class="grid g2">' + historico.map(cartao).join('') + regulados.filter(c => c.status === 'concluido').map(c => '<article class="card"><span class="eyebrow">' + esc(c.linha) + '</span><h2 style="margin:2px 0">' + esc(fmtDH(c.concluidoEm || c.quando)) + '</h2><span class="tag t-agendado">Realizado</span></article>').join('') + '</div>';
  return h;
}
async function portalAgendaAcao(caminho, corpo, msg) {
  try { await api('POST', caminho, corpo); toast(msg); UI.vagaSel = null; UI.remarcando = null; UI.cancelando = null; UI.pedirModo = ''; UI.draft.ptObs = ''; S.vagas = null; UI.portalAba = 'agenda'; await carregarPortal(); }
  catch (e) { toast(msgErro(e)); S.vagas = null; }
  render(); window.scrollTo(0, 0);
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act^="pt-"]'); if (!t) return;
  const act = t.dataset.act, v = t.dataset.v, id = t.dataset.id;
  if (act === 'pt-modo') { UI.pedirModo = v || ''; UI.vagaSel = null; S.solEnviada = false; S.solErro = ''; if (v === 'agenda') S.vagas = null; render(); window.scrollTo(0, 0); }
  else if (act === 'pt-tipo') { UI.vagaTipo = v || ''; render(); }
  else if (act === 'pt-vaga') { UI.vagaSel = v || null; render(); if (v) window.scrollTo(0, 0); }
  else if (act === 'pt-agendar') await portalAgendaAcao('portal/agenda', { vaga: v, obs: UI.draft.ptObs || '' }, 'Pedido enviado. A unidade vai confirmar.');
  else if (act === 'pt-cancelar') { UI.cancelando = id || null; UI.draft.ptObs = ''; render(); }
  else if (act === 'pt-cancelar-ok') await portalAgendaAcao('portal/agenda/' + id + '/cancelar', { motivo: UI.draft.ptObs || '' }, 'Pedido enviado à unidade.');
  else if (act === 'pt-remarcar') { UI.remarcando = id || null; UI.vagaSel = null; S.vagas = null; UI.draft.ptObs = ''; render(); window.scrollTo(0, 0); }
  else if (act === 'pt-remarcar-ok') await portalAgendaAcao('portal/agenda/' + id + '/remarcar', { vaga: v, motivo: UI.draft.ptObs || '' }, 'Pedido de remarcação enviado. A unidade responde em até 48 horas.');
});
function formPedidoSigilosoPortal() {
  const d = UI.draft.sol;
  if (S.solEnviada) return '<section class="card"><h2>Pedido enviado</h2><p>A equipe vai procurar você com cuidado, no telefone e no horário que você indicou. Este pedido não aparece nas suas mensagens. Se estiver em perigo agora, ligue 190.</p></section>';
  return '<form class="card stack" id="formsigiloso"><h2 style="margin:0">Pedir contato sigiloso da equipe</h2><p class="small muted" style="margin:0">Só a equipe de saúde vê este pedido. Ele não aparece nas suas mensagens nem no seu histórico.</p>'
    + '<label class="f">Telefone seguro, com DDD (se for diferente do seu cadastro)<input class="in" inputmode="tel" data-bind="sol.tel" value="' + esc(d.tel) + '" autocomplete="off"></label>'
    + '<label class="f">Horário seguro para ligar<input class="in" data-bind="sol.horario" value="' + esc(d.horario) + '" placeholder="Ex.: de manhã, depois das 14h"></label>'
    + '<div class="erro" role="alert">' + esc(S.solErro || '') + '</div><button class="btn primary" type="submit" style="min-height:48px">Pedir contato</button></form>';
}
function portalMovel(P) {
  if (!P.acoes.length) return '<section class="card"><h2>Unidade móvel</h2><p>Nenhuma ação marcada para o seu município no momento.</p></section>';
  return '<h1 style="margin:0">Unidade móvel</h1>' + P.acoes.map(a => cartaoAcao(a, true)).join('');
}
function portalConta(P) {
  return blocoAvisos(true) + '<section class="card"><h2>' + esc(P.nome) + '</h2><p class="small muted">Unidade: ' + esc(P.unidade.nome || '') + (P.unidade.municipio ? ', ' + esc(P.unidade.municipio) : '') + (P.unidade.telefone ? ' · ' + esc(P.unidade.telefone) : '') + '</p><p class="small">Seus dados são usados só pela equipe de saúde que cuida de você. Cada acesso fica registrado. Para corrigir algum dado, fale com a sua unidade.</p></section>'
    + blocoMeusDados(P) + viewSenha(false) + '<button class="btn outline block" data-act="sair">Sair do Portal</button>';
}
