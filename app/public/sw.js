// Guarda a casca do app para abrir sem internet e recebe os avisos (Web Push). A API nunca é guardada em cache.
const CACHE = 'cpm-v1.20.0';
const CASCA = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-maskable.svg', 'js/tema.js', 'js/guia.js', 'js/guia-pagina.js', 'js/tour.js', 'guia.html', 'js/regras-cuidado.js', 'js/base.js', 'js/equipe.js', 'js/gestao.js', 'js/portal.js', 'js/cofre.js', 'js/tele.js', 'js/agenda.js', 'js/cuidado.js', 'js/acoes.js', 'js/rede.js', 'sala.html', 'js/sala.js', 'cooperacao.html', 'js/cooperacao.js',
  'fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'fonts/atkinson-hyperlegible-latin-700-normal.woff2', 'fonts/atkinson-hyperlegible-latin-400-italic.woff2',
  'fonts/archivo-latin-600-normal.woff2', 'fonts/archivo-latin-800-normal.woff2', 'fonts/archivo-latin-900-normal.woff2',
  'fonts/alfa-slab-one-latin-400-normal.woff2', 'fonts/source-serif-4-latin-400-normal.woff2', 'fonts/source-serif-4-latin-400-italic.woff2', 'fonts/source-serif-4-latin-700-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.status === 200 && !e.request.headers.has('range')) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)).catch(() => {}); } return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
// Aviso recebido: mostra a notificação. O texto vem do servidor e nunca traz dado clínico.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (err) { m = { corpo: e.data ? e.data.text() : '' }; }
  const titulo = m.titulo || 'Conecta Pajeú Mulher';
  e.waitUntil(self.registration.showNotification(titulo, { body: m.corpo || 'Você tem um novo aviso.', icon: 'icon.svg', badge: 'icon.svg', tag: m.tag || undefined, renotify: !!m.tag, requireInteraction: m.urgencia === 'high', data: { url: m.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) { c.navigate && c.url !== alvo ? c.navigate(alvo).catch(() => {}) : null; return c.focus(); }
    return self.clients.openWindow(alvo);
  }));
});
