/* Conecta Pajeú Mulher — demonstração estática (GitHub Pages).
   O próprio servidor do sistema roda dentro desta aba: o SQLite é o sql.js (WebAssembly) e os dados
   ficam só neste navegador (localStorage). Não há servidor, cadastro real nem banco de dados externo.
   Este arquivo troca o fetch e o EventSource das rotas /api/ por chamadas ao servidor da página. */
(function () {
  'use strict';
  var BASE = new URL('.', document.currentScript.src).href;
  var CH_DB = 'cpm-demo-banco-v1', CH_CK = 'cpm-demo-cookies-v1';
  var DEMO = { email: 'demo@conecta-pajeu.exemplo', servico: 'demo-servico', cidada: 'demo-cidada' };
  window.__DEMO_ESTATICA = true;

  /* ---------- armazenamento local ---------- */
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function deB64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  var cookies = {}; try { cookies = JSON.parse(lsGet(CH_CK) || '{}') || {}; } catch (e) { cookies = {}; }
  function guardarCookies(setCookie) {
    [].concat(setCookie || []).forEach(function (c) {
      var p = String(c).split(';'), kv = p[0].split('='), nome = kv.shift().trim(), valor = kv.join('=');
      var expira = /max-age=0\b/i.test(c) || valor === '';
      if (expira) delete cookies[nome]; else cookies[nome] = valor;
    });
    lsSet(CH_CK, JSON.stringify(cookies));
  }
  function cabecalhoCookie() { return Object.keys(cookies).map(function (k) { return k + '=' + cookies[k]; }).join('; '); }

  var salvarT = null;
  function salvarBanco() {
    salvarT = null;
    try { var bytes = window.__demoBanco.exportar(); if (!lsSet(CH_DB, b64(bytes))) console.warn('Demonstração: sem espaço para guardar os dados neste navegador.'); } catch (e) { console.warn('Demonstração: falha ao guardar', e); }
  }
  window.__demoAlterou = function () { if (!salvarT) salvarT = setTimeout(salvarBanco, 700); };
  window.addEventListener('pagehide', function () { if (salvarT) { clearTimeout(salvarT); salvarBanco(); } });

  /* ---------- inicia o servidor dentro da página ---------- */
  function carregarScript(src) { return new Promise(function (ok, falha) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = falha; document.head.appendChild(s); }); }
  var pronto = (async function () {
    await carregarScript(BASE + 'vendor/sql-wasm.js');
    window.__SQL = await window.initSqlJs({ locateFile: function (f) { return BASE + 'vendor/' + f; } });
    var salvo = lsGet(CH_DB);
    if (salvo) { try { window.__DB_BYTES = deB64(salvo); } catch (e) { window.__DB_BYTES = null; } }
    // CRAS e CREAS do Censo SUAS: a rede de proteção lê do território (v1.15)
    try { var tr = await fetch(BASE + 'territorio/pajeu.json'); if (tr.ok) window.__CPM_EMBUTIDOS = { 'pajeu.json': await tr.text() }; } catch (e) {}
    await import(BASE + 'servidor.js');
    for (var i = 0; i < 100 && !window.__demoAtender; i++) await new Promise(function (r) { setTimeout(r, 20); });
    if (!salvo) salvarBanco();
  })();
  pronto.catch(function (e) { console.error('Demonstração: o servidor da página não iniciou', e); });

  /* ---------- requisição falsa (req/res do Node) ---------- */
  function emBytes(corpo) {
    if (corpo == null) return Promise.resolve(new Uint8Array(0));
    if (typeof corpo === 'string') return Promise.resolve(new TextEncoder().encode(corpo));
    if (corpo instanceof Blob) return corpo.arrayBuffer().then(function (a) { return new Uint8Array(a); });
    if (corpo instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(corpo));
    if (ArrayBuffer.isView(corpo)) return Promise.resolve(new Uint8Array(corpo.buffer, corpo.byteOffset, corpo.byteLength));
    if (corpo instanceof URLSearchParams) return Promise.resolve(new TextEncoder().encode(corpo.toString()));
    return Promise.resolve(new TextEncoder().encode(String(corpo)));
  }
  function chamar(metodo, caminho, cabecalhos, corpo, aoEscrever) {
    return new Promise(function (resolver) {
      var ouv = {}, fechado = false, partes = [];
      var hdr = { host: location.host, 'x-forwarded-proto': 'https', 'x-forwarded-host': location.host };
      Object.keys(cabecalhos || {}).forEach(function (k) { hdr[k.toLowerCase()] = cabecalhos[k]; });
      var ck = cabecalhoCookie(); if (ck) hdr.cookie = ck;
      var req = {
        method: metodo, url: caminho, headers: hdr, socket: { remoteAddress: '127.0.0.1' }, connection: {},
        on: function (ev, f) {
          ouv[ev] = f;
          if (ev === 'end') setTimeout(function () { if (corpo.length && ouv.data) ouv.data(corpo); if (ouv.end) ouv.end(); }, 0);
          return req;
        },
        once: function (ev, f) { return req.on(ev, f); }, removeListener: function () { return req; }, destroy: function () {}
      };
      var res = {
        statusCode: 200, headersSent: false, writableEnded: false, _h: {},
        setHeader: function (k, v) { res._h[k.toLowerCase()] = v; }, getHeader: function (k) { return res._h[k.toLowerCase()]; }, removeHeader: function (k) { delete res._h[k.toLowerCase()]; },
        writeHead: function (s, a, b) { res.statusCode = s; var h = typeof a === 'object' ? a : b; if (h) Object.keys(h).forEach(function (k) { res._h[k.toLowerCase()] = h[k]; }); res.headersSent = true; if (res._h['set-cookie']) guardarCookies(res._h['set-cookie']); if (aoEscrever) aoEscrever('abrir', res); return res; },
        flushHeaders: function () {},
        write: function (c) { if (!res.headersSent) res.writeHead(res.statusCode); if (c == null) return true; var u = typeof c === 'string' ? new TextEncoder().encode(c) : new Uint8Array(c); if (aoEscrever) aoEscrever('dados', u); else partes.push(u); return true; },
        end: function (c) { if (fechado) return; if (c != null) res.write(c); else if (!res.headersSent) res.writeHead(res.statusCode); fechado = true; res.writableEnded = true; if (aoEscrever) aoEscrever('fim'); resolver({ status: res.statusCode, cabecalhos: res._h, partes: partes }); },
        on: function () { return res; }, once: function () { return res; }
      };
      res.fecharCliente = function () { if (ouv.close) ouv.close(); };
      req._res = res;
      try { var r = window.__demoAtender(req, res); if (r && r.catch) r.catch(function (e) { console.error(e); }); } catch (e) { console.error(e); }
      if (aoEscrever) resolver({ req: req, res: res });
    });
  }

  /* ---------- fetch ---------- */
  var fetchOriginal = window.fetch.bind(window);
  function rotaApi(url) {
    var u = new URL(url, location.href);
    if (u.origin !== location.origin) return null;
    var i = u.pathname.indexOf('/api/');
    return i < 0 ? null : u.pathname.slice(i) + u.search;
  }
  window.fetch = async function (entrada, op) {
    op = op || {};
    var url = typeof entrada === 'string' || entrada instanceof URL ? String(entrada) : entrada.url;
    var caminho = rotaApi(url);
    if (!caminho) return fetchOriginal(entrada, op);
    await pronto;
    var metodo = String(op.method || (entrada && entrada.method) || 'GET').toUpperCase();
    var cab = {}; new Headers(op.headers || (entrada && entrada.headers) || {}).forEach(function (v, k) { cab[k] = v; });
    var corpo = await emBytes(op.body);
    var r = await chamar(metodo, caminho, cab, corpo);
    var h = new Headers(); Object.keys(r.cabecalhos).forEach(function (k) { if (k !== 'set-cookie') { try { h.set(k, String(r.cabecalhos[k])); } catch (e) {} } });
    var semCorpo = r.status === 204 || r.status === 304 || metodo === 'HEAD';
    return new Response(semCorpo ? null : new Blob(r.partes, { type: h.get('content-type') || '' }), { status: r.status, headers: h });
  };

  /* ---------- EventSource (avisos ao vivo) ---------- */
  var ESOriginal = window.EventSource;
  function EventSourceDemo(url) {
    var es = this; var alvo = document.createElement('span');
    es.url = url; es.readyState = 0; es.withCredentials = false;
    es.onopen = null; es.onmessage = null; es.onerror = null;
    es.addEventListener = alvo.addEventListener.bind(alvo); es.removeEventListener = alvo.removeEventListener.bind(alvo);
    function emitir(tipo, ev) { alvo.dispatchEvent(ev); var f = es['on' + tipo]; if (typeof f === 'function') f.call(es, ev); }
    var resto = '', dec = new TextDecoder(), ctx = null;
    function bloco(b) {
      var tipo = 'message', dados = [];
      b.split('\n').forEach(function (l) { if (!l || l[0] === ':') return; var i = l.indexOf(':'), k = i < 0 ? l : l.slice(0, i), v = i < 0 ? '' : l.slice(i + 1).replace(/^ /, ''); if (k === 'event') tipo = v; else if (k === 'data') dados.push(v); });
      if (dados.length) emitir(tipo, new MessageEvent(tipo, { data: dados.join('\n') }));
    }
    pronto.then(function () {
      if (es.readyState === 2) return;
      return chamar('GET', rotaApi(url), { accept: 'text/event-stream' }, new Uint8Array(0), function (tipo, x) {
        if (es.readyState === 2) return;
        if (tipo === 'abrir') {
          if (x.statusCode !== 200) { es.readyState = 2; emitir('error', new Event('error')); return; }
          es.readyState = 1; setTimeout(function () { emitir('open', new Event('open')); }, 0);
        } else if (tipo === 'dados') {
          resto += dec.decode(x, { stream: true }).replace(/\r\n/g, '\n');
          var p = resto.split('\n\n'); resto = p.pop(); p.forEach(bloco);
        } else if (tipo === 'fim') { es.readyState = 2; emitir('error', new Event('error')); }
      }).then(function (c) { ctx = c; });
    });
    es.close = function () { es.readyState = 2; if (ctx && ctx.res) ctx.res.fecharCliente(); };
  }
  EventSourceDemo.CONNECTING = 0; EventSourceDemo.OPEN = 1; EventSourceDemo.CLOSED = 2;
  window.EventSource = function (url, op) { return rotaApi(url) ? new EventSourceDemo(url) : new ESOriginal(url, op); };
  window.EventSource.CONNECTING = 0; window.EventSource.OPEN = 1; window.EventSource.CLOSED = 2;

  /* ---------- áudio, imagens e links de arquivo (src/href para /api/) ---------- */
  function blobDe(href) { return window.fetch(href).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return URL.createObjectURL(b); }); }
  function trocarSrc(el) {
    var s = el.getAttribute('src'); if (!s || !rotaApi(s) || el.dataset.demoSrc === s) return;
    el.dataset.demoSrc = s; blobDe(s).then(function (u) { el.dataset.demoSrc = u; el.src = u; }).catch(function () {});
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'attributes') { if (m.target.matches && m.target.matches('audio,video,img,source')) trocarSrc(m.target); return; }
      m.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.matches('audio[src],video[src],img[src],source[src]')) trocarSrc(n); n.querySelectorAll && n.querySelectorAll('audio[src],video[src],img[src],source[src]').forEach(trocarSrc); });
    });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || !rotaApi(a.getAttribute('href'))) return;
    e.preventDefault(); e.stopPropagation();
    var janela = a.hasAttribute('download') ? null : window.open('', '_blank');
    blobDe(a.getAttribute('href')).then(function (u) {
      if (janela) janela.location = u;
      else { var x = document.createElement('a'); x.href = u; x.download = a.getAttribute('download') || 'arquivo'; document.body.appendChild(x); x.click(); x.remove(); }
    }).catch(function () { if (janela) janela.close(); alert('Arquivo indisponível na demonstração.'); });
  }, true);

  /* ---------- faixa da demonstração: entrar com um toque e recomeçar ---------- */
  async function entrarComo(lado) {
    var cab = { 'X-Cliente': 'demo', 'Content-Type': 'application/json' };
    await window.fetch('api/sair', { method: 'POST', headers: cab, body: '{}' }).catch(function () {});
    var r = lado === 'servico'
      ? await window.fetch('api/entrar', { method: 'POST', headers: cab, body: JSON.stringify({ login: DEMO.email, senha: DEMO.servico }) })
      : await window.fetch('api/portal/entrar', { method: 'POST', headers: cab, body: JSON.stringify({ documento: DEMO.email, senha: DEMO.cidada }) });
    if (!r.ok) { alert('Não foi possível entrar. Tente "Recomeçar".'); return; }
    try { ['cpm-eu-v4', 'cpm-cache-v4', 'cpm-cfg-v4', 'cpm-ui-v4', 'cpm-saida-v4', 'cpm-visto-v4', 'cpm-modo'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
    location.hash = lado === 'servico' ? '' : '#portal'; location.reload();
  }
  function recomecar() {
    if (!confirm('Apagar tudo o que foi feito nesta demonstração e começar de novo?')) return;
    try { Object.keys(localStorage).forEach(function (k) { if (/^cpm/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    salvarT = null; window.__demoAlterou = function () {};
    location.hash = ''; location.reload();
  }
  var BARRA = '<span class="demo-acoes">Entrar direto como: <button type="button" data-demo="servico">Serviço de saúde</button> <button type="button" data-demo="cidada">Cidadã</button> <button type="button" data-demo="recomecar">Recomeçar</button></span>';
  function completarFaixa() {
    var f = document.getElementById('faixa-demo'); if (!f || f.hidden || f.querySelector('.demo-acoes')) return;
    f.insertAdjacentHTML('beforeend', ' ' + BARRA);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-demo]'); if (!b) return;
    var v = b.getAttribute('data-demo'); if (v === 'recomecar') recomecar(); else entrarComo(v);
  });
  document.addEventListener('DOMContentLoaded', function () {
    var f = document.getElementById('faixa-demo'); if (!f) return;
    new MutationObserver(completarFaixa).observe(f, { childList: true, attributes: true });
    completarFaixa();
  });
})();
