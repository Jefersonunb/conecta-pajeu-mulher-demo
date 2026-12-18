/* Conecta Pajeú Mulher — tour interativo (v1.20).
   Destaca, uma a uma, as partes da tela e explica para que servem. Setas do teclado avançam e voltam; Esc sai.
   Há um roteiro para cada tela: guia de navegação, página inicial pública, Portal da Mulher, área da equipe e
   Sala de Cooperação. Na primeira visita a cada uma, um convite no canto da tela oferece o tour.
   Abre por: botão "Tour" (data-act="tour") no alto das páginas, "Fazer o tour" no guia e o convite. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  /* ---------- Roteiros ---------- */
  // Cada passo: [seletor (o primeiro visível vale), título, texto]
  const ROTEIROS = {
    guia: {
      nome: 'Guia de navegação',
      passos: [
        ['.gtop .gmarca', 'Marca do Conecta', 'Clique aqui a qualquer momento para abrir o Conecta Pajeú Mulher.'],
        ['#g-menu nav', 'Menu de seções', 'As seções estão em grupos: Para a mulher, Equipe da unidade, Teleatendimento, Gestão e rede de proteção e Território. Cada item leva à explicação daquela parte do Conecta.'],
        ['#g-menu nav a[href="#gu-s-unidade"]', 'Caixas de informação', 'Pare o cursor sobre um título de seção ou qualquer item do menu: uma caixa explica o que há ali e fica aberta enquanto o cursor estiver sobre o item ou sobre a própria caixa.'],
        ['#g-buscar', 'Busca', 'Procure uma funcionalidade pelo nome: remarcar, pressão, CNES, gravação. Atalho: Ctrl + K.'],
        ['#g-letra', 'Tamanho do texto', 'Aumente o texto do guia.'],
        ['.gtop [data-act="modo-tema"]', 'Tema', 'Alterne entre o tema claro e o escuro.'],
        ['#g-abrir', 'Abrir o Conecta', 'Volta para a página inicial do Conecta Pajeú Mulher.'],
        ['.page-head', 'Cabeçalho da tela', 'Mostra onde você está. O botão "Sobre esta tela" explica o que o guia apresenta e como ler.'],
        ['#g-recolher', 'Recolher o menu', 'Ganhe espaço recolhendo o menu; os ícones continuam visíveis.']
      ]
    },
    publico: {
      nome: 'Página inicial',
      passos: [
        ['.portal-top .brand', 'Portal da Mulher', 'Clique aqui a qualquer momento para voltar à página inicial.'],
        ['.util-tel', 'Telefones de emergência', 'SAMU 192 e Central de Atendimento à Mulher 180 ficam sempre no alto. No celular, um toque já liga.'],
        ['.casa', 'Cartões', 'Cada cartão abre uma parte do Conecta: pedir atendimento, entrar no Portal, unidades de saúde, unidade móvel, folhetos, rede de proteção e participação.'],
        ['.util-dir a.util-guia', 'Guia de navegação', 'Explica cada tela e cada função do Conecta, com imagens.'],
        ['[data-act="dicas"]', 'Caixas de informação', 'Pare o cursor sobre um cartão ou botão: uma caixa explica para que serve. Este botão liga ou desliga as caixas.'],
        ['[data-act="login-modo"][data-v="equipe"]', 'Área dos profissionais', 'Entrada da equipe de saúde, da regulação, das especialistas, da gestão e da rede de proteção.'],
        ['[data-act="letra"]', 'Tamanho do texto', 'Aumente o texto de todas as telas.'],
        ['[data-act="modo-tema"]', 'Tema', 'Alterne entre o tema claro e o escuro.'],
        ['[data-act="sair-rapido"]', 'Sair rápido', 'Fecha o Conecta na hora e abre uma página de previsão do tempo. Use se alguém se aproximar.']
      ]
    },
    portal: {
      nome: 'Portal da Mulher',
      passos: [
        ['.portal-top .brand', 'Portal da Mulher', 'Volta para o início do seu Portal.'],
        ['.portal-top nav, [data-act="portal-aba"]', 'Abas do Portal', 'Início, Agenda, Avisos da unidade, Cuidados, Saiba mais e Ajuda. O número vermelho mostra o que há de novo.'],
        ['[data-act="portal-aba"][data-v="ajuda"]', 'Ajuda', 'Telefones de emergência, plano de segurança e a rede de proteção, num só lugar.'],
        ['[data-act="portal-aba"][data-v="conta"]', 'Meus dados e avisos', 'Seus dados, os avisos no celular e os seus direitos sobre os dados (LGPD).'],
        ['.util-dir a.util-guia', 'Guia de navegação', 'Explica cada tela e cada função do Portal, com imagens.'],
        ['[data-act="dicas"]', 'Caixas de informação', 'Pare o cursor sobre uma aba ou botão: uma caixa explica para que serve. Este botão liga ou desliga as caixas.'],
        ['[data-act="letra"]', 'Tamanho do texto', 'Aumente o texto de todas as telas.'],
        ['[data-act="modo-tema"]', 'Tema', 'Alterne entre o tema claro e o escuro.'],
        ['[data-act="sair-rapido"]', 'Sair rápido', 'Fecha o Portal na hora, apaga o que ficou guardado neste aparelho e abre uma página de previsão do tempo.']
      ]
    },
    equipe: {
      nome: 'Área da equipe',
      passos: [
        ['.side .brand, .topbar .brand', 'Marca do Conecta', 'Clique aqui a qualquer momento para voltar à primeira tela da sua área.'],
        ['.side nav.roles, #rolesel, .bottomnav', 'Áreas e telas', 'As áreas que o seu perfil pode usar: Unidade de saúde, Regulação, Especialista, Gestão e Rede de proteção. A área aberta mostra as telas dela logo abaixo.'],
        ['.side .navbtn[aria-current="page"], .side .navbtn', 'Caixas de informação', 'Pare o cursor sobre uma área, tela, título ou botão: uma caixa explica o que há ali e fica aberta enquanto o cursor estiver sobre o item ou sobre a própria caixa.'],
        ['.side nav[aria-label="Território"]', 'Sala de Cooperação', 'Abre, numa nova aba, os dados públicos do território: indicadores, mapas, cartografia social e plano popular.'],
        ['.side nav[aria-label="Ajuda"], .topbar a[href^="guia.html"]', 'Guia e dicas', 'O Guia de navegação explica cada tela com imagens. O botão Dicas liga ou desliga as caixas de informação.'],
        ['#ubssel', 'Unidade', 'Mostra a unidade em que você está trabalhando. A secretaria pode trocar entre as unidades do município.'],
        ['.side-foot .chip, .topbar .chip', 'Conexão', 'Mostra se o Conecta está conectado. Sem internet, o que você registra fica guardado no aparelho e é enviado quando a conexão voltar.'],
        ['.side-foot .userbox, .topbar [data-act="conta"]', 'Minha conta', 'Seu nome e perfil. Por aqui você troca a senha, ativa o segundo fator, escolhe o tema e sai.']
      ]
    },
    coop: {
      nome: 'Sala de Cooperação',
      passos: [
        ['.topo .brand', 'Marca do Conecta', 'Volta para a página inicial do Conecta Pajeú Mulher.'],
        ['[data-act="recorte"]', 'Escolher o território', 'Tabira e Solidão ou o Pajeú inteiro: a escolha vale para todas as telas da Sala.'],
        ['[data-act="aba"]', 'Abas', 'Situação (painel, dados, mapas, linha do tempo), Ciclo (sinais, resposta, ciclo) e o recorte Pajeú Mulher.'],
        ['[data-act="aba"][data-v="mulher"]', 'Pajeú Mulher', 'O território visto pela vida das mulheres: trabalho e renda, educação, saúde, violência e a escuta no território.'],
        ['[data-act="dicas"]', 'Caixas de informação', 'Pare o cursor sobre uma aba, subseção, cartão ou botão: uma caixa explica para que serve. Este botão liga ou desliga as caixas.'],
        ['.topo a[href^="guia.html"]', 'Guia de navegação', 'Explica cada aba e subseção da Sala, com imagens.'],
        ['[data-act="letra"]', 'Tamanho do texto', 'Aumente o texto de todas as telas.'],
        ['[data-act="modo-tema"]', 'Tema', 'Alterne entre o tema claro e o escuro.']
      ]
    }
  };

  /* ---------- Em que tela estamos ---------- */
  function contexto() {
    const esc = document.body && document.body.dataset.escopo;
    if (esc === 'guia' || esc === 'coop') return esc;
    if (esc === 'sala') return null;
    if (document.querySelector('.side, .bottomnav') && document.querySelector('[data-act="conta"]')) return 'equipe';
    if (document.querySelector('.portal [data-act="portal-aba"]')) return 'portal';
    if (document.querySelector('.portal .casa')) return 'publico';
    return null;
  }
  const visivel = el => { if (!el || !el.getClientRects().length) return false; const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  function achar(sel) {
    for (const parte of sel.split(/,\s*(?![^\[]*\])/)) { const el = [...document.querySelectorAll(parte)].find(visivel); if (el) return el; }
    return null;
  }

  /* ---------- Estilo (cores de cada página, com reserva) ---------- */
  let estilo = false;
  function injetarEstilo() {
    if (estilo) return; estilo = true;
    const st = document.createElement('style');
    st.textContent = ''
      + '.tour{position:fixed;inset:0;z-index:2147483100}'
      + '.tour-hl{position:fixed;border-radius:8px;box-shadow:0 0 0 9999px rgba(8,18,32,.62);outline:2px solid var(--tour-cor,#4FB39E);transition:all .2s;pointer-events:none}'
      + '.tour-card{position:fixed;width:330px;max-width:calc(100vw - 24px);background:var(--surface,var(--card,#fff));color:var(--fg,var(--ink,#1F2328));border:1px solid var(--line,#DADEE4);border-top:3px solid var(--tour-cor,#4FB39E);border-radius:0 0 10px 10px;box-shadow:0 6px 18px rgba(16,24,40,.22);padding:14px 16px;font:15px/1.45 "Atkinson Hyperlegible",system-ui,sans-serif;transition:top .2s,left .2s}'
      + '.tour-card:focus{outline:none}'
      + '.tour-n{font-size:12px;font-variant-numeric:tabular-nums;letter-spacing:.02em;color:var(--muted,#535C66)}'
      + '.tour-card h3{margin:4px 0 6px;font-size:17px;line-height:1.25}'
      + '.tour-card p{margin:0 0 12px;font-size:14.5px;color:var(--fg,#1F2328)}'
      + '.tour-b{display:flex;gap:6px;align-items:center}.tour-b span{flex:1}'
      + '.tour-b button,.tour-convite button{font:inherit;font-size:14px;font-weight:700;min-height:36px;padding:5px 14px;border-radius:999px;cursor:pointer;border:1.5px solid var(--line-strong,#858D98);background:transparent;color:inherit}'
      + '.tour-b button.pri,.tour-convite button.pri{background:var(--accent,#23409A);border-color:var(--accent,#23409A);color:#fff}'
      + '.tour-b button:focus-visible,.tour-convite button:focus-visible{outline:3px solid var(--focus,#23409A);outline-offset:2px}'
      + '.tour-convite{position:fixed;right:20px;bottom:20px;z-index:2147482900;max-width:360px;background:var(--surface,var(--card,#fff));color:var(--fg,var(--ink,#1F2328));border:1px solid var(--line,#DADEE4);border-left:3px solid var(--tour-cor,#4FB39E);border-radius:0 10px 10px 0;box-shadow:0 6px 18px rgba(16,24,40,.22);padding:14px 16px;display:flex;flex-direction:column;gap:6px;font:14.5px/1.45 "Atkinson Hyperlegible",system-ui,sans-serif}'
      + '.tour-convite b{font-size:16px}.tour-convite div{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}'
      + ':root[data-theme="dark"] .tour-b button.pri,:root[data-theme="dark"] .tour-convite button.pri{background:#3554B8;border-color:#3554B8}'
      + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .tour-b button.pri,:root:not([data-theme="light"]) .tour-convite button.pri{background:#3554B8;border-color:#3554B8}}'
      + '@media (max-width:760px){.tour-convite{left:12px;right:12px;bottom:84px}}'
      + '@media (prefers-reduced-motion:reduce){.tour-hl,.tour-card{transition:none}}'
      + '@media print{.tour,.tour-convite{display:none}}';
    document.head.appendChild(st);
  }

  /* ---------- Tour ---------- */
  let T = null; // { ctx, passos, i, raiz, hl, card, voltarFoco }
  function marcarVisto(ctx) { try { localStorage.setItem('cpm-tour-' + ctx, '1'); } catch (e) { /* sem armazenamento */ } }
  function fecharConvite() { const c = document.getElementById('tour-convite'); if (c) c.remove(); }

  function iniciar(ctx) {
    ctx = ctx || contexto(); const R = ROTEIROS[ctx]; if (!R) return false;
    const passos = R.passos.filter(p => achar(p[0]));
    if (!passos.length) return false;
    sair(true); fecharConvite(); injetarEstilo(); marcarVisto(ctx);
    const pop = document.getElementById('dica-pop'); if (pop) { pop.hidden = true; pop.classList.remove('on'); }
    const raiz = document.createElement('div'); raiz.className = 'tour';
    raiz.innerHTML = '<div class="tour-hl"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-t" tabindex="-1"><div class="tour-n" aria-live="polite"></div><h3 id="tour-t"></h3><p></p>'
      + '<div class="tour-b"><button type="button" data-tour="sair">Sair do tour</button><span></span><button type="button" data-tour="ant">Anterior</button><button type="button" class="pri" data-tour="prox">Próximo</button></div></div>';
    document.body.appendChild(raiz);
    T = { ctx, passos, i: 0, raiz, hl: raiz.querySelector('.tour-hl'), card: raiz.querySelector('.tour-card'), voltarFoco: document.activeElement };
    raiz.addEventListener('click', e => {
      const b = e.target.closest('[data-tour]');
      if (b) { const a = b.dataset.tour; if (a === 'sair') sair(); else if (a === 'ant') ir(T.i - 1); else ir(T.i + 1); return; }
      if (!e.target.closest('.tour-card')) e.preventDefault();
    });
    ir(0);
    return true;
  }
  function ir(i) {
    if (!T) return;
    if (i >= T.passos.length) { sair(); return; }
    if (i < 0) i = 0;
    T.i = i;
    const [sel, titulo, texto] = T.passos[i], el = achar(sel);
    if (!el) { ir(i + 1); return; }
    const r0 = el.getBoundingClientRect();
    if (r0.top < 70 || r0.bottom > innerHeight - 20) el.scrollIntoView({ block: r0.height > innerHeight - 160 ? 'start' : 'center' });
    T.el = el;
    T.card.querySelector('.tour-n').textContent = (i + 1) + ' de ' + T.passos.length;
    T.card.querySelector('h3').textContent = titulo;
    T.card.querySelector('p').textContent = texto;
    T.card.querySelector('[data-tour="ant"]').disabled = i === 0;
    T.card.querySelector('[data-tour="prox"]').textContent = i === T.passos.length - 1 ? 'Concluir' : 'Próximo';
    posicionar(); setTimeout(posicionar, 260); setTimeout(posicionar, 520);
    T.card.querySelector('[data-tour="prox"]').focus({ preventScroll: true });
  }
  function posicionar() {
    if (!T || !T.el) return;
    const r = T.el.getBoundingClientRect(), p = 4, m = 12;
    Object.assign(T.hl.style, { left: (r.left - p) + 'px', top: (r.top - p) + 'px', width: (r.width + 2 * p) + 'px', height: (r.height + 2 * p) + 'px' });
    const w = T.card.offsetWidth, h = T.card.offsetHeight, W = innerWidth, H = innerHeight;
    let x, y;
    if (r.bottom + p + m + h <= H) { y = r.bottom + p + m; x = r.left; }               // abaixo
    else if (r.top - p - m - h >= 0) { y = r.top - p - m - h; x = r.left; }             // acima
    else if (r.right + p + m + w <= W) { x = r.right + p + m; y = r.top; }              // à direita
    else if (r.left - p - m - w >= 0) { x = r.left - p - m - w; y = r.top; }            // à esquerda
    else { x = (W - w) / 2; y = H - h - m; }
    x = Math.min(Math.max(m, x), W - w - m); y = Math.min(Math.max(m, y), H - h - m);
    T.card.style.left = Math.round(x) + 'px'; T.card.style.top = Math.round(y) + 'px';
  }
  function sair(silencioso) {
    if (!T) return;
    const voltar = T.voltarFoco; T.raiz.remove(); T = null;
    if (!silencioso && voltar && voltar.focus && voltar.isConnected) try { voltar.focus({ preventScroll: true }); } catch (e) { /* nada */ }
  }
  document.addEventListener('keydown', e => {
    if (!T) return;
    if (e.key === 'Escape') { e.preventDefault(); sair(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); ir(T.i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(T.i - 1); }
    else if (e.key === 'Tab') { // o foco fica dentro do cartão
      const bs = [...T.card.querySelectorAll('button:not([disabled])')]; if (!bs.length) return;
      const k = bs.indexOf(document.activeElement);
      if (e.shiftKey && k <= 0) { e.preventDefault(); bs[bs.length - 1].focus(); } else if (!e.shiftKey && k === bs.length - 1) { e.preventDefault(); bs[0].focus(); }
    }
  }, true);
  addEventListener('resize', () => posicionar());
  addEventListener('scroll', () => posicionar(), { passive: true, capture: true });

  /* ---------- Convite na primeira visita ---------- */
  function convidar() {
    const ctx = contexto(); if (!ctx || T || document.getElementById('tour-convite')) return;
    let visto = true; try { visto = localStorage.getItem('cpm-tour-' + ctx) === '1'; } catch (e) { /* sem armazenamento */ }
    if (visto || !ROTEIROS[ctx].passos.some(p => achar(p[0]))) return;
    injetarEstilo();
    const c = document.createElement('div'); c.id = 'tour-convite'; c.className = 'tour-convite'; c.setAttribute('role', 'region'); c.setAttribute('aria-label', 'Convite para o tour');
    c.innerHTML = '<b>Primeira vez por aqui?</b><span>O tour mostra, em cerca de um minuto, onde fica cada coisa nesta tela. Use as setas do teclado para avançar e Esc para sair.</span>'
      + '<div><button type="button" class="pri" data-tour-c="sim">Fazer o tour</button><button type="button" data-tour-c="nao">Agora não</button></div>';
    c.addEventListener('click', e => {
      const b = e.target.closest('[data-tour-c]'); if (!b) return;
      marcarVisto(ctx); fecharConvite(); if (b.dataset.tourC === 'sim') iniciar(ctx);
    });
    document.body.appendChild(c);
  }

  /* ---------- Pedido de tour vindo de outra página (guia: "Fazer o tour no Portal") ---------- */
  function pedidoPendente() {
    let alvo = null; try { alvo = sessionStorage.getItem('cpm-tour-iniciar'); } catch (e) { return; }
    if (!alvo) return;
    const ctx = contexto();
    if (ctx === alvo) { try { sessionStorage.removeItem('cpm-tour-iniciar'); } catch (e) { /* nada */ } setTimeout(() => iniciar(alvo), 300); }
  }

  // Botões "Tour" (data-act="tour") e links que pedem o tour em outra página (data-tour-em="portal" etc.)
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-act="tour"],[data-tour-em]'); if (!b) return;
    if (b.dataset.tourEm) { try { sessionStorage.setItem('cpm-tour-iniciar', b.dataset.tourEm); } catch (er) { /* nada */ } return; }
    e.preventDefault(); e.stopPropagation();
    if (!iniciar(b.dataset.v || null) && window.GUIA_CONECTA) location.href = 'guia.html';
  }, true);

  // A tela muda sem recarregar (render); confere de tempos em tempos se cabe convite ou pedido pendente
  let n = 0;
  const vigiar = () => { pedidoPendente(); if (n++ > 1) convidar(); };
  setTimeout(vigiar, 1200);
  setInterval(() => { if (!T && document.visibilityState === 'visible') vigiar(); }, 1500);

  const botao = cls => '<button type="button" class="' + (cls || 'dicas-bt') + '" data-act="tour" data-dica="Mostra, passo a passo, onde fica cada coisa nesta tela. Setas do teclado avançam; Esc sai.">Tour</button>';
  window.TOUR_CONECTA = { ROTEIROS, contexto, iniciar, sair, botao, convidar };
})();
