/* Conecta Pajeú Mulher — página do Guia de navegação (v1.20).
   Desenho: barra superior, menu lateral recolhível, cabeçalho da tela com "Sobre esta tela", cartão do tour,
   mapa da aplicação, funções presentes em todas as telas e, para cada seção do menu, as subseções com
   "Para que serve", imagens da tela e a explicação de cada parte. Os textos vêm de js/guia.js (GUIA_CONECTA). */
(function () {
  'use strict';
  const G = window.GUIA_CONECTA; if (!G) return;
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const AREA = Object.fromEntries(G.GUIA.map(a => [a.id, a]));

  /* ---------- Ícones (traço, 24×24) ---------- */
  const P = {
    bussola: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    casa: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
    estet: '<path d="M6 3v6a5 5 0 0 0 10 0V3"/><path d="M11 14v2a5 5 0 0 0 10 0v-2"/><circle cx="21" cy="12" r="2"/>',
    ficha: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
    engr: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    fila: '<path d="M4 6h16M4 12h10M4 18h6"/><path d="M17 15l3 3-3 3"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    camera: '<circle cx="12" cy="13" r="4"/><path d="M4 8h3l2-3h6l2 3h3v11H4z"/>',
    grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    mapa: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    letra: '<path d="M4 19l5-14 5 14M6 14h6M17 9v6M14 12h6"/>',
    lua: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    telefone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    sair: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
    nuvem: '<path d="M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/><path d="M3 3l18 18"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    lampada: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    recolher: '<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/>',
    imprimir: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/>'
  };
  const ic = (n, cls) => '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (P[n] || P.info) + '</svg>';

  /* ---------- Organização do menu, imagens e atalhos ---------- */
  const GRUPOS = [
    { id: 'mulher', t: 'Para a mulher', ic: 'pessoa', areas: ['publico', 'portal'],
      lead: 'O que a mulher encontra sem login (pedir atendimento, unidades, folhetos, rede de proteção e participação) e o Portal da Mulher, com agenda, avisos e cuidados.' },
    { id: 'equipe', t: 'Equipe da unidade', ic: 'estet', areas: ['login', 'unidade', 'ficha', 'conta'],
      lead: 'Onde a equipe da Atenção Primária acompanha as mulheres do território: agenda, pedidos, cadastro, ficha, lista do dia e indicadores.' },
    { id: 'tele', t: 'Teleatendimento', ic: 'video', areas: ['regulacao', 'especialista', 'teleconsultas', 'sala'],
      lead: 'Teleinterconsulta com a especialista, fila regional da regulação, teleconsultas com a mulher e a sala de vídeo.' },
    { id: 'gestao', t: 'Gestão e rede de proteção', ic: 'escudo', areas: ['gestao', 'rede'],
      lead: 'Painel da gestão, cadastros, protocolos e registro de acessos; e a rede de proteção: CRAS, CREAS, delegacia, Defensoria e Ministério Público.' },
    { id: 'territorio', t: 'Território', ic: 'mapa', areas: ['coop'],
      lead: 'A Sala de Cooperação Social do Pajeú: dados públicos, mapas, cartografia social, diagnóstico e plano popular, só para consulta.' }
  ];
  const ICONE = { publico: 'casa', portal: 'pessoa', login: 'chave', unidade: 'estet', ficha: 'ficha', conta: 'engr', regulacao: 'fila', especialista: 'estet', teleconsultas: 'video', sala: 'camera', gestao: 'grafico', rede: 'escudo', coop: 'mapa' };
  const ABRIR = { publico: './#portal', portal: './#portal-entrar', login: './#equipe', unidade: './#enfermeira-inicio', ficha: './#enfermeira-mulheres', conta: './#enfermeira-inicio', regulacao: './#regulacao-fila', especialista: './#especialista-consultas', teleconsultas: './#teleconsultas', gestao: './#gestao-painel', rede: './#rede-recebidos', coop: 'cooperacao.html' };
  const IMGS = {
    publico: [['publico-inicio', 'Página inicial'], ['publico-pedir', 'Pedir atendimento'], ['publico-rede', 'Direitos e rede de proteção'], ['publico-participe', 'Participe'], ['publico-unidades', 'Unidades de saúde']],
    portal: [['portal-inicio', 'Início do Portal'], ['portal-agenda', 'Minha agenda'], ['portal-cuidados', 'Meus cuidados'], ['portal-mensagens', 'Avisos da unidade'], ['portal-conta', 'Meus dados e avisos']],
    login: [['login-equipe', 'Entrar como profissional']],
    unidade: [['unidade-inicio', 'Início da unidade'], ['unidade-mulheres', 'Mulheres acompanhadas'], ['unidade-mensagens', 'Pedidos das cidadãs'], ['unidade-indicadores', 'Indicadores do cuidado'], ['unidade-agenda', 'Agenda da unidade']],
    ficha: [['ficha', 'Ficha da mulher'], ['ficha2', 'Acompanhamento e rede de proteção']],
    conta: [['conta', 'Minha conta']],
    regulacao: [['regulacao-fila', 'Fila regional']],
    especialista: [['especialista-consultas', 'Consultas'], ['especialista-atendimento', 'Atendimento']],
    teleconsultas: [['unidade-teleconsultas', 'Teleconsultas e reuniões'], ['unidade-novo', 'Novo pedido de teleinterconsulta']],
    gestao: [['gestao-painel', 'Painel da gestão'], ['gestao-protocolos', 'Protocolos clínicos'], ['gestao-unidades', 'Unidades de saúde'], ['gestao-usuarios', 'Profissionais'], ['gestao-acessos', 'Registro de acessos']],
    rede: [['rede-recebidos', 'Encaminhamentos recebidos'], ['rede-comunicacoes', 'Comunicação à autoridade policial'], ['rede-servicos', 'Rede de serviços'], ['rede-participacao', 'Participação social'], ['rede-relatorio', 'Relatório da rede']],
    coop: [['coop-painel', 'Painel'], ['coop-dados', 'Dados e inteligência'], ['coop-mapa', 'Estúdio de mapas'], ['coop-mulher', 'Pajeú Mulher'], ['coop-sinais', 'Sinais']]
  };
  const COMUNS = [
    ['info', 'Caixas de informação', 'Pare o cursor sobre qualquer seção, subseção, aba, cartão ou botão: uma caixa explica para que serve. Ela fica aberta enquanto o cursor estiver sobre o item ou sobre a própria caixa. Pelo teclado, a caixa aparece ao focar o item com Tab.'],
    ['play', 'Tour interativo', 'O botão "Tour", no alto das telas, destaca cada parte da tela e explica para que serve. Setas do teclado avançam e voltam; Esc sai. Na primeira visita, um convite oferece o tour.'],
    ['bussola', 'Guia de navegação', 'O link "Guia", no alto de todas as telas, abre este guia. Na área da equipe, o item "Guia de navegação" do menu já abre na área em que você está.'],
    ['telefone', 'Telefones de emergência', 'SAMU 192 e Central de Atendimento à Mulher 180 ficam sempre no alto da página. No celular, um toque já liga.'],
    ['sair', 'Sair rápido', 'No Portal, fecha o Conecta na hora, apaga o que ficou guardado no aparelho e abre uma página de previsão do tempo.'],
    ['lua', 'Conforto de leitura', '"A+" aumenta o texto; "Escuro/Claro" troca o tema. As escolhas ficam salvas neste aparelho.'],
    ['nuvem', 'Sem internet', 'O que já foi carregado continua na tela. Na equipe, o que você registra sem conexão fica guardado no aparelho e é enviado quando a conexão voltar.'],
    ['cadeado', 'Privacidade e acessos', 'Cada perfil vê só o que lhe cabe. Aberturas de ficha ficam registradas, e a administração informa o motivo do acesso. A mulher pode ver e pedir correção dos seus dados.'],
    ['menu', 'Menu da equipe', 'No computador, as áreas e telas ficam no menu lateral. No celular, a barra inferior dá acesso às telas da área.']
  ];

  /* ---------- Desenho da página ---------- */
  const raiz = document.getElementById('guia'), menu = document.getElementById('g-menu-lista');
  const nomes = r => r.split('|')[0];
  const contagem = { areas: G.GUIA.length, secoes: G.GUIA.reduce((m, a) => m + a.secoes.length, 0), itens: G.GUIA.reduce((m, a) => m + a.secoes.reduce((n, s) => n + s.itens.length, 0), 0) };
  const textoBusca = a => G.norm([a.titulo, a.quem, a.intro, ...a.secoes.map(s => s.t + ' ' + s.d + ' ' + s.itens.map(i => i.join(' ')).join(' '))].join(' '));

  function figura([arq, leg]) {
    const src = 'img/guia/' + arq + '.webp';
    return '<figure><a href="' + src + '" target="_blank" rel="noopener" data-dica="Abre a imagem em tamanho maior, numa nova aba." data-dica-titulo="' + e(leg) + '"><img src="' + src + '" alt="Tela: ' + e(leg) + '" width="960" height="600" loading="lazy" decoding="async"></a><figcaption>' + e(leg) + '</figcaption></figure>';
  }
  function artigo(id) {
    const a = AREA[id]; if (!a) return '';
    const imgs = IMGS[id] || [];
    const txt = '<div class="gu-txt"><h4 class="gu-h4">Quem usa</h4><p>' + e(a.quem) + '</p>'
      + a.secoes.map(s => '<div class="gu-bloco" data-busca="' + e(G.norm(s.t + ' ' + s.d + ' ' + s.itens.map(i => i.join(' ')).join(' '))) + '"><h4 class="gu-h4">' + e(s.t) + '</h4>' + (s.d ? '<p class="gu-d">' + e(s.d) + '</p>' : '')
        + (s.itens.length ? '<ul>' + s.itens.map(([r, d]) => '<li data-busca="' + e(G.norm(r + ' ' + d)) + '"><b>' + e(nomes(r)) + ':</b> ' + e(d) + '</li>').join('') + '</ul>' : '') + '</div>').join('') + '</div>';
    return '<article class="card gu-s" id="gu-s-' + id + '" data-busca="' + e(textoBusca(a)) + '"><div class="gu-sh"><h3 data-dica="' + e(a.intro) + '">' + e(a.titulo) + '</h3>'
      + (ABRIR[id] ? '<a class="hbtn sm line" href="' + ABRIR[id] + '" data-dica="Abre esta parte do Conecta." data-dica-titulo="Abrir">Abrir ' + ic('seta') + '</a>' : '') + '</div>'
      + '<p class="gu-serve"><b>Para que serve:</b> ' + e(a.intro) + '</p>'
      + '<div class="gu-corpo' + (imgs.length ? '' : ' so-texto') + '">' + (imgs.length ? '<div class="gu-imgs" data-n="' + imgs.length + '">' + imgs.map(figura).join('') + '</div>' : '') + txt + '</div></article>';
  }

  let h = '<header class="page-head" id="topo"><div class="ph-ic">' + ic('bussola') + '</div><div class="ph-tx"><span class="ph-sec">Apresentação</span><h1>Guia de navegação</h1><p>Seções, subseções e funções explicadas, com tour interativo</p></div>'
    + '<div class="ph-acoes"><button type="button" class="ph-info" id="g-sobre" aria-expanded="false" aria-controls="g-sobre-tx" data-dica="Mostra o que este guia apresenta, de onde vêm as imagens e como ler." data-dica-titulo="Sobre esta tela">' + ic('lampada') + 'Sobre esta tela</button>'
    + '<button type="button" class="ph-info" id="imprimir-guia" data-dica="Imprime o guia inteiro ou salva em PDF." data-dica-titulo="Imprimir">' + ic('imprimir') + 'Imprimir</button></div></header>'
    + '<div class="ph-about" id="g-sobre-tx" hidden><p class="lead">Este guia explica cada seção do Conecta Pajeú Mulher, as subseções de cada uma e o que cada botão faz. As imagens mostram as telas com dados fictícios da versão de demonstração. <span id="conta-guia"></span> Para ler: escolha uma seção no menu ou no mapa da aplicação; em cada subseção, "Para que serve" resume a tela, as imagens mostram como ela é e, ao lado, cada parte é explicada.</p></div>'
    + '<div class="card gu-tour"><div><h3>Tour interativo</h3><p>Em cerca de um minuto, o tour destaca cada parte da tela e explica para que serve. Use as setas do teclado para avançar e Esc para sair.</p>'
    + '<p class="gu-tour-em">Também há tour nas telas do Conecta: <a href="./#portal" data-tour-em="publico">Página inicial</a> · <a href="./#portal-entrar" data-tour-em="portal">Portal da Mulher</a> · <a href="./#equipe" data-tour-em="equipe">Área da equipe</a> · <a href="cooperacao.html" data-tour-em="coop">Sala de Cooperação</a></p></div>'
    + '<button type="button" id="guTour" class="hbtn fill" data-act="tour" data-v="guia" data-dica="Começa o tour por esta página." data-dica-titulo="Fazer o tour">' + ic('play') + 'Fazer o tour</button></div>'
    + '<div class="card gu-busca"><label for="busca-guia">' + ic('busca') + 'Procurar uma funcionalidade</label><input id="busca-guia" type="search" placeholder="Ex.: remarcar, pressão, CNES, gravação" autocomplete="off"><span id="busca-info" role="status"></span></div>';
  // Mapa da aplicação
  h += '<section id="gu-mapa" class="gu-sec"><h2>Mapa da aplicação</h2><p class="sm muted">Cada coluna é uma seção do menu; clique numa subseção para ver a explicação detalhada.</p><div class="gu-arv">'
    + GRUPOS.map(g => '<div class="gu-col"><a class="gu-col-h" href="#gu-' + g.id + '" data-dica="' + e(g.lead) + '" data-dica-titulo="' + e(g.t) + '"><span class="gu-ic">' + ic(g.ic) + '</span>' + e(g.t) + '</a>'
      + g.areas.map(id => '<a class="gu-no" href="#gu-s-' + id + '" data-dica="' + e(AREA[id].intro) + '" data-dica-titulo="' + e(AREA[id].titulo) + '">' + e(AREA[id].titulo) + '</a>').join('') + '</div>').join('') + '</div></section>';
  // Funções comuns
  h += '<section id="gu-comuns" class="gu-sec"><h2>Funções presentes em todas as telas</h2><div class="gu-grid">'
    + COMUNS.map(([i, t, d]) => '<div class="card gu-f"><span class="gu-ic">' + ic(i) + '</span><div><h3>' + e(t) + '</h3><p>' + e(d) + '</p></div></div>').join('') + '</div></section>';
  // Seções
  h += GRUPOS.map(g => '<section id="gu-' + g.id + '" class="gu-sec"><h2 data-dica="' + e(g.lead) + '"><span class="gu-ic">' + ic(g.ic) + '</span>' + e(g.t) + '</h2><p class="lead sm">' + e(g.lead) + '</p>'
    + '<p class="gu-lista sm">Subseções: ' + g.areas.map(id => '<a href="#gu-s-' + id + '">' + e(AREA[id].titulo) + '</a>').join(' · ') + '</p>'
    + g.areas.map(artigo).join('') + '</section>').join('');
  h += '<p class="gu-fim sm muted">Conecta Pajeú Mulher. Versão de demonstração: use só dados fictícios. <a href="#topo">Voltar ao topo</a></p>';
  raiz.innerHTML = h;

  // Menu lateral
  if (menu) menu.innerHTML = '<div class="g-grupo"><div class="g-gt">Apresentação</div>'
      + '<a href="#topo" class="on" data-dica="Esta página: seções, subseções e funções explicadas, com tour interativo." data-dica-titulo="Guia de navegação">' + ic('bussola') + '<span>Guia de navegação</span></a>'
      + '<a href="#gu-mapa" data-dica="Todas as seções do Conecta numa só vista." data-dica-titulo="Mapa da aplicação">' + ic('mapa') + '<span>Mapa da aplicação</span></a>'
      + '<a href="#gu-comuns" data-dica="Caixas de informação, tour, emergência, sair rápido, conforto de leitura, uso sem internet e privacidade." data-dica-titulo="Funções em todas as telas">' + ic('info') + '<span>Funções em todas as telas</span></a></div>'
    + GRUPOS.map(g => '<div class="g-grupo"><div class="g-gt">' + e(g.t) + '</div>' + g.areas.map(id => '<a href="#gu-s-' + id + '" data-dica="' + e(AREA[id].intro) + '" data-dica-titulo="' + e(AREA[id].titulo) + '">' + ic(ICONE[id]) + '<span>' + e(AREA[id].titulo) + '</span></a>').join('') + '</div>').join('');

  const ct = document.getElementById('conta-guia');
  if (ct) ct.textContent = contagem.areas + ' áreas, ' + contagem.secoes + ' seções e ' + contagem.itens + ' funcionalidades explicadas.';

  /* ---------- Comportamentos ---------- */
  const corpo = document.body;
  const sobre = document.getElementById('g-sobre'), sobreTx = document.getElementById('g-sobre-tx');
  sobre.addEventListener('click', () => { const ab = sobreTx.hidden; sobreTx.hidden = !ab; sobre.setAttribute('aria-expanded', String(ab)); });
  document.getElementById('imprimir-guia').addEventListener('click', () => window.print());

  // Busca (botão da barra e Ctrl + K)
  const q = document.getElementById('busca-guia'), info = document.getElementById('busca-info');
  const focarBusca = () => { q.scrollIntoView({ block: 'center' }); q.focus(); };
  const bb = document.getElementById('g-buscar'); if (bb) bb.addEventListener('click', focarBusca);
  document.addEventListener('keydown', ev => { if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K')) { ev.preventDefault(); focarBusca(); } });
  q.addEventListener('input', () => {
    const t = G.norm(q.value); let n = 0;
    raiz.querySelectorAll('.gu-s').forEach(a => {
      let achou = false;
      a.querySelectorAll('li').forEach(li => { const ok = !t || li.dataset.busca.includes(t); li.hidden = !ok; if (ok && t) { n++; achou = true; } });
      a.querySelectorAll('.gu-bloco').forEach(b => { b.hidden = !!t && !b.querySelector('li:not([hidden])') && !b.dataset.busca.includes(t); });
      a.hidden = !!t && !achou && !a.dataset.busca.includes(t);
    });
    raiz.querySelectorAll('.gu-sec[id^="gu-"]').forEach(s => { if (s.id === 'gu-mapa' || s.id === 'gu-comuns') { s.hidden = !!t; return; } s.hidden = !!t && !s.querySelector('.gu-s:not([hidden])'); });
    info.textContent = t ? (n ? n + ' funcionalidade(s) encontrada(s).' : 'Nada encontrado. Tente outra palavra.') : '';
  });

  // Letra maior
  const raizDoc = document.documentElement, bl = document.getElementById('g-letra');
  const aplicarLetra = g => { raizDoc.dataset.letra = g ? 'grande' : ''; if (bl) bl.setAttribute('aria-pressed', String(g)); };
  let letra = false; try { letra = localStorage.getItem('cpm-letra') === 'grande'; } catch (er) { /* nada */ }
  aplicarLetra(letra);
  if (bl) bl.addEventListener('click', () => { letra = !letra; aplicarLetra(letra); try { localStorage.setItem('cpm-letra', letra ? 'grande' : ''); } catch (er) { /* nada */ } });

  // Tema (o mesmo botão do Conecta)
  const tb = document.getElementById('g-tema');
  const desenharTema = () => { if (tb && window.TEMA) tb.innerHTML = TEMA.botao('gbtn'); };
  desenharTema(); addEventListener('temamudou', desenharTema);
  document.addEventListener('click', ev => { if (ev.target.closest('[data-act="modo-tema"]') && window.TEMA && TEMA.alternar) TEMA.alternar(); });

  // Menu recolhível e menu do celular
  const rec = document.getElementById('g-recolher');
  const recolher = v => { corpo.classList.toggle('menu-recolhido', v); rec.setAttribute('aria-expanded', String(!v)); rec.setAttribute('aria-label', v ? 'Abrir o menu' : 'Recolher o menu'); };
  let recolhido = false; try { recolhido = localStorage.getItem('cpm-guia-menu') === 'recolhido'; } catch (er) { /* nada */ }
  recolher(recolhido);
  rec.addEventListener('click', () => { recolhido = !recolhido; recolher(recolhido); try { localStorage.setItem('cpm-guia-menu', recolhido ? 'recolhido' : ''); } catch (er) { /* nada */ } });
  const mb = document.getElementById('g-menu-bt');
  if (mb) mb.addEventListener('click', () => { const ab = !corpo.classList.contains('menu-aberto'); corpo.classList.toggle('menu-aberto', ab); mb.setAttribute('aria-expanded', String(ab)); });
  document.getElementById('g-menu').addEventListener('click', ev => { if (ev.target.closest('a')) { corpo.classList.remove('menu-aberto'); if (mb) mb.setAttribute('aria-expanded', 'false'); } });

  // Item do menu da seção que está na tela
  const links = [...document.querySelectorAll('#g-menu a[href^="#"]')];
  const alvos = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const vis = new Map();
    const io = new IntersectionObserver(ents => {
      ents.forEach(en => vis.set(en.target, en.isIntersecting ? en.boundingClientRect.top : null));
      const ativo = alvos.filter(t => vis.get(t) != null).sort((a, b) => Math.abs(vis.get(a)) - Math.abs(vis.get(b)))[0];
      if (ativo) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + ativo.id));
    }, { rootMargin: '-80px 0px -55% 0px' });
    alvos.forEach(t => io.observe(t));
  }
  // Abre já na seção pedida (guia.html#unidade, #coop, ...)
  const pedido = location.hash.replace('#', '');
  if (pedido && AREA[pedido]) setTimeout(() => { const el = document.getElementById('gu-s-' + pedido); if (el) el.scrollIntoView(); }, 50);
})();
