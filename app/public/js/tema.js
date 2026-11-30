/* Conecta Pajeú Mulher — tema claro e escuro, igual em todas as páginas.
   Carregado no <head>, antes de a página aparecer, para não piscar.
   A escolha fica neste aparelho (localStorage 'cpm-tema'): 'claro', 'escuro' ou sem valor (segue o aparelho).
   As cores ficam nos tokens de CSS de cada página: :root[data-theme="dark"] (escolha) e
   @media (prefers-color-scheme: dark) com :root:not([data-theme="light"]) (aparelho). */
(function () {
  var K = 'cpm-tema', raiz = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var COR = { claro: '#23409A', escuro: '#12151B' };
  function ler() { try { var v = localStorage.getItem(K); return v === 'claro' || v === 'escuro' ? v : 'auto'; } catch (e) { return 'auto'; } }
  function escuro() { var t = ler(); return t === 'escuro' || (t === 'auto' && !!(mq && mq.matches)); }
  function aplicar() {
    var t = ler();
    if (t === 'auto') raiz.removeAttribute('data-theme'); else raiz.setAttribute('data-theme', t === 'escuro' ? 'dark' : 'light');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m && !m.hasAttribute('data-fixo')) m.setAttribute('content', escuro() ? COR.escuro : COR.claro);
  }
  function avisar() { try { window.dispatchEvent(new CustomEvent('temamudou', { detail: { tema: ler(), escuro: escuro() } })); } catch (e) {} }
  function definir(t) {
    try { if (t === 'claro' || t === 'escuro') localStorage.setItem(K, t); else localStorage.removeItem(K); } catch (e) {}
    aplicar(); avisar();
  }
  // o botão alterna entre claro e escuro a partir do que está na tela
  function alternar() { definir(escuro() ? 'claro' : 'escuro'); }
  // botão pronto para as páginas: lua para escurecer, sol para clarear
  var LUA = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
  var SOL = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  function botao(classe) {
    var e = escuro();
    return '<button type="button" class="' + (classe || 'tema') + '" data-act="modo-tema" aria-pressed="' + e + '" aria-label="' + (e ? 'Usar o modo claro' : 'Usar o modo escuro') + '" title="' + (e ? 'Modo claro' : 'Modo escuro') + '">'
      + '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (e ? SOL : LUA) + '</svg>'
      + '<span class="tema-txt">' + (e ? 'Claro' : 'Escuro') + '</span></button>';
  }
  aplicar();
  if (mq) { var mudou = function () { if (ler() === 'auto') { aplicar(); avisar(); } }; if (mq.addEventListener) mq.addEventListener('change', mudou); else if (mq.addListener) mq.addListener(mudou); }
  // outra aba mudou a escolha
  window.addEventListener('storage', function (e) { if (e.key === K) { aplicar(); avisar(); } });
  window.TEMA = { ler: ler, escuro: escuro, definir: definir, alternar: alternar, botao: botao };
})();
