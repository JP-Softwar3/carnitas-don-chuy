/* Service worker de Carnitas Don Chuy: permite instalar la página como app (iPhone y Android)
   y abrirla sin conexión con lo último que se vio. Los datos (/api/) siempre
   se piden en vivo. */
const CACHE = 'donchuy-v3';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Fotos del menú y portada (nombre único: nunca cambian) y el logo: salen de lo guardado al instante
  const photo = u.pathname.includes('/storage/v1/object/public/');
  if (photo || (u.origin === location.origin && u.pathname.includes('/assets/img/'))) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(r);
      const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()).catch(() => {}); return res; });
      if (hit) { if (!photo) e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })());
    return;
  }
  // La letra (Google Fonts) casi nunca cambia: sale de lo guardado y se revisa en segundo plano
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(r);
      const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()).catch(() => {}); return res; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })());
    return;
  }
  if (u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // Archivos con versión (?v=…) nunca cambian: salen de lo guardado al instante
  if (/[?&]v=\d+/.test(u.search)) {
    e.respondWith((async () => {
      const hit = await caches.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)).catch(() => {}); }
      return res;
    })());
    return;
  }
  // Las páginas (inicio y panel): salen al instante de lo guardado y se actualizan en segundo plano
  // (la próxima vez que se abran ya traen lo nuevo). La primera vez o sin copia, de la red.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const key = r.mode === 'navigate' ? new Request(u.origin + u.pathname) : r;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(r).then(async (res) => {
      if (res.ok && res.type === 'basic') {
        // Si llegó una versión nueva de la página, se guarda y se avisa (la página decide si se actualiza ya)
        const fresh = await res.clone().text();
        const old = hit ? await hit.clone().text() : null;
        await c.put(key, res.clone()).catch(() => {});
        if (old !== null && old !== fresh) {
          const list = await self.clients.matchAll({ type: 'window' });
          list.forEach((cl) => cl.postMessage({ type: 'page-updated' }));
        }
      }
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
// Aviso que manda el servidor (cita nueva, cambiada o cancelada), aunque la app esté cerrada
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  const url = new URL(d.url || './admin', self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(d.title || 'Carnitas Don Chuy', {
    body: d.body || '',
    tag: d.tag,
    renotify: !!d.tag,
    icon: new URL('assets/img/apple-touch-icon.png', self.registration.scope).href,
    badge: new URL('assets/img/badge-96.png', self.registration.scope).href,
    data: { url },
  }));
});

// Al tocar un aviso se abre (o se enfoca) la app en el panel
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || self.registration.scope;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const panel = list.find((c) => /\/admin/.test(c.url)) || list[0];
    if (panel) {
      if (!/\/admin/.test(panel.url) && 'navigate' in panel) { try { await panel.navigate(url); } catch { /* sin permiso */ } }
      return panel.focus();
    }
    return self.clients.openWindow(url);
  })());
});
