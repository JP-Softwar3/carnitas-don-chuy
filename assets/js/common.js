/* Utilidades compartidas: íconos, API, avisos, ventanas y formatos de fecha. */
(() => {
  'use strict';

  const P = {
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    sliders: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'circle-x': '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
    'zoom-in': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>',
    'zoom-out': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/>',
    'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
    'layout-list': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/><path d="M14 4h7"/><path d="M14 9h7"/><path d="M14 15h7"/><path d="M14 20h7"/>',
    timeline: '<path d="M3 6h7"/><path d="M8 12h10"/><path d="M5 18h9"/><path d="M14 3v18"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
    'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    qr: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    'calendar-plus':'<path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M19 16v6"/><path d="M16 19h6"/>',
    share: '<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>',
    'plus-square': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>',
    'more-v': '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    'more-h': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    'toggle-on': '<rect width="20" height="12" x="2" y="6" rx="6"/><circle cx="16" cy="12" r="2.5" fill="currentColor"/>',
    eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    smartphone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
    'user-x': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5"/><path d="m22 8-5 5"/>',
    'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    minus: '<path d="M5 12h14"/>',
    moto: '<circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 17.5h7.5L19 9"/><path d="M17 9h3.5"/><path d="M3 15.5c.4-2 1.8-3 3.5-3H11l1.5 5"/><rect x="3" y="5" width="7" height="5" rx="1"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    navigation: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 3 2h2Zm0 0v7"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
    'grip': '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
  };
  const icon = (name, size = 18) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  const BASE = document.body.dataset.base || '';
  const CSRF = document.querySelector('meta[name="csrf"]')?.content || '';

  async function api(path, { body, method } = {}) {
    const opts = {
      method: method || (body ? 'POST' : 'GET'),
      headers: { 'X-CSRF-Token': CSRF, Accept: 'application/json' },
      credentials: 'same-origin',
    };
    if (body instanceof FormData) opts.body = body;
    else if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(BASE + path, opts);
    } catch {
      throw new Error('Sin conexión. Revisa tu internet e inténtalo de nuevo.');
    }
    let data = null;
    try { data = await res.json(); } catch { /* respuesta no JSON */ }
    if (res.status === 401 && path.startsWith('/api/admin')) {
      // Versión con Supabase: se vuelve a pedir la sesión ahí mismo
      if (window.SB) window.SB.relogin(data?.error);
      else location.href = BASE + '/admin/login';
    }
    if (!res.ok || !data || data.ok === false) {
      throw Object.assign(new Error(data?.error || 'Ocurrió un error inesperado. Intenta de nuevo.'), { status: res.status });
    }
    return data;
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (m) => pad(Math.floor(m / 60)) + ':' + pad(Math.round(m % 60));
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const label12 = (m) => {
    m = Math.floor(m);
    const h = Math.floor(m / 60) % 24;
    return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? 'am' : 'pm'}`;
  };
  const hourLabel = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const longDate = (s) => { const d = parseDate(s); return `${cap(DIAS[d.getDay()])} ${d.getDate()} de ${MESES[d.getMonth()]}`; };

  // ---------- Avisos ----------
  function toast(msg, type = 'ok', ms = 3200, action = null) {
    let box = document.getElementById('toasts');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toasts';
      box.className = 'toasts';
      document.body.appendChild(box);
    }
    // El mismo aviso no se amontona: el nuevo reemplaza al anterior; y nunca hay más de 3 a la vez
    [...box.children].forEach((x) => { if (x.dataset.msg === msg && !x._gone) x._dismiss?.(); });
    const live = [...box.children].filter((x) => !x._gone);
    if (live.length >= 3) live[0]._dismiss?.();
    const ic = { ok: 'check', error: 'x', accent: 'calendar-plus', info: 'info' }[type] || 'info';
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.dataset.msg = msg;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `${icon(ic, 16)}<span class="msg">${esc(msg)}</span>`;
    if (!action) el.style.paddingRight = '16px';
    const dismiss = () => {
      if (el._gone) return;
      el._gone = true;
      if (reduceMotion) { el.remove(); return; }
      el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px) scale(.94)' }], { duration: 200, easing: FX_IN, fill: 'forwards' }).onfinish = () => flipKids(box, () => el.remove(), el);
    };
    el._dismiss = dismiss;
    if (action) {
      const b = document.createElement('button');
      b.className = 'btn btn-primary btn-sm';
      b.textContent = action.label;
      b.addEventListener('click', () => { dismiss(); action.run(); });
      el.appendChild(b);
    }
    flipKids(box, () => box.appendChild(el), el);
    if (!reduceMotion) el.animate([{ opacity: 0, transform: 'translateY(12px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: FX_OUT });
    setTimeout(dismiss, ms);
  }

  // ---------- Mientras hay una hoja o ventana abierta, lo de atrás no se mueve (también en iPhone) ----------
  let lockN = 0, lockY = 0;
  function lockScroll() {
    if (lockN++ > 0) return;
    lockY = scrollY;
    Object.assign(document.body.style, { position: 'fixed', top: -lockY + 'px', left: '0', right: '0', width: '100%', overflow: 'hidden' });
  }
  function unlockScroll() {
    if (lockN === 0 || --lockN > 0) return;
    Object.assign(document.body.style, { position: '', top: '', left: '', right: '', width: '', overflow: '' });
    scrollTo(0, lockY);
  }

  // ---------- Ventanas (modal y panel lateral) ----------
  let openCount = 0;
  function overlay({ title = '', body = '', footer = '', drawer = false, wide = false, className = '' }) {
    const wrap = document.createElement('div');
    wrap.className = 'overlay' + (drawer ? ' is-drawer' : '');
    const panelCls = (drawer ? 'drawer' : 'modal') + ' glass ' + className;
    wrap.innerHTML = drawer
      ? `<div class="overlay-bg" data-close></div><aside class="${panelCls}" role="dialog" aria-modal="true" aria-label="${esc(title)}">${body}</aside>`
      : `<div class="overlay-bg" data-close></div>
         <div class="${panelCls}" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${wide ? 'style="width:min(720px,100%)"' : ''}>
           <header class="modal-head"><h2>${title}</h2><button class="icon-btn sm" data-close aria-label="Cerrar">${icon('x')}</button></header>
           <div class="modal-body">${body}</div>
           ${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}
         </div>`;
    document.body.appendChild(wrap);
    openCount++;
    lockScroll();
    const prevFocus = document.activeElement;
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));

    let closed = false;
    const api = {
      el: wrap,
      onClose: null,
      close() {
        if (closed) return;
        closed = true;
        openCount--;
        document.removeEventListener('keydown', onKey);
        wrap.classList.remove('open');
        // Se quita hasta que termina de bajar (igual que subió, pero al revés)
        setTimeout(() => { wrap.remove(); unlockScroll(); }, 460); // la página se libera cuando la hoja ya bajó
        if (!isTyping(prevFocus)) prevFocus?.focus?.({ preventScroll: true });
        api.onClose?.();
      },
    };
    const onKey = (e) => { if (e.key === 'Escape' && wrap === document.querySelector('.overlay:last-of-type')) api.close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) api.close(); });
    // El teclado del teléfono nunca se abre solo: el foco va a un botón, no a un campo de texto
    setTimeout(() => (wrap.querySelector('.modal-foot button:not([data-close])') || wrap.querySelector('button:not([data-close])'))?.focus({ preventScroll: true }), 60);
    return api;
  }
  const isTyping = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|file|range|color)$/i.test(el.type)) || el.isContentEditable);

  function confirmDialog(message, { title = '¿Estás seguro?', ok = 'Confirmar', danger = false } = {}) {
    return new Promise((resolve) => {
      let answered = false;
      const m = overlay({
        title,
        body: `<p class="muted" style="margin:0;line-height:1.6">${esc(message)}</p>`,
        footer: `<span class="spacer"></span><button class="btn" data-close>Volver</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok autofocus>${esc(ok)}</button>`,
      });
      m.onClose = () => { if (!answered) resolve(false); };
      m.el.querySelector('[data-ok]').addEventListener('click', () => { answered = true; resolve(true); m.close(); });
    });
  }

  /**
   * Píldora negra que viaja de una opción a otra (como el menú de DelfinTools):
   * sólo el fondo se desliza; textos e íconos se quedan quietos y cambian de color.
   */
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Deslizar pantallas: la anterior sale hacia un lado y la nueva entra del otro ----------
  // dir 1 = adelante (la nueva llega desde la derecha), -1 = atrás.
  const EASE_OUT = 'cubic-bezier(.4, 0, 1, 1)';
  const EASE_IN = 'cubic-bezier(.22, 1, .36, 1)';
  // Cambio de pantalla sin ver dos a la vez: la anterior se va rápido (0.13 s) y la nueva entra
  // justo cuando la otra ya desapareció. Sólo movimiento y transparencia (tarjeta de video).
  const OUT_MS = 130, IN_DELAY = 120;
  /** Saca la pantalla anterior: se queda donde se veía mientras se desliza un poco y se desvanece. */
  function slideOut(el, dir, { abs = false, done, still = false } = {}) {
    if (!el) { done?.(); return; }
    if (reduceMotion || !dir) { done?.(); return; }
    const prev = el.getAttribute('style') || '';
    const r = el.getBoundingClientRect();
    el.classList.add('leaving');
    el.setAttribute('aria-hidden', 'true');
    el.inert = true;
    // Lo que va pegado abajo (barra de Ordenar) se queda exactamente donde se ve mientras la pantalla sale
    const pins = [...el.querySelectorAll('.cbar')].map((b) => [b, b.getBoundingClientRect()]);
    if (abs) Object.assign(el.style, { position: 'absolute', top: `${el.offsetTop - (el.offsetParent?.scrollTop || 0)}px`, left: `${el.offsetLeft}px`, width: `${r.width}px`, margin: 0 });
    else Object.assign(el.style, { position: 'fixed', top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, margin: 0 });
    el.style.pointerEvents = 'none';
    pins.forEach(([b, br]) => Object.assign(b.style, { position: 'absolute', top: `${br.top - r.top}px`, left: `${br.left - r.left}px`, width: `${br.width}px`, bottom: 'auto', margin: '0' }));
    el.animate([{ transform: 'none', opacity: 1 }, { transform: still ? 'none' : `translate3d(${-dir * 28}px, 0, 0)`, opacity: 0 }], { duration: OUT_MS, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' })
      .onfinish = () => { el.classList.remove('leaving'); el.removeAttribute('aria-hidden'); el.inert = false; el.setAttribute('style', prev); el.getAnimations().forEach((a) => a.cancel()); done?.(); };
  }
  // Lo que se anima en cascada al llegar a una pantalla (sólo lo que se ve, máximo 12)
  const CASCADE = '.dash-head, .sec-head, .orders-head, .seg.ofilter, .ocard, .menu-actions, .cpills, .pcard:not([hidden]), .mi:not([hidden]), .card, .stat, .arch-day, .arch-list > li, .arch-orders > .section-t, .cfin > *, .wz-in > *, .hero-free, .cpad > .btn, .row2, .itip, .csec';
  function cascade(root) {
    if (reduceMotion || !root) return;
    const vh = innerHeight;
    const els = [...root.querySelectorAll(CASCADE)].filter((x) => { if (x.parentElement?.closest(CASCADE) && !x.matches('.mi, .pcard, .arch-list > li, .cfin > *, .wz-in > *')) return false; const r = x.getBoundingClientRect(); return r.height > 0 && r.top < vh && r.bottom > 0; }).slice(0, 12);
    els.forEach((x, i) => x.animate([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: IN_DELAY + 40 + i * 32, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }));
  }
  /** Mete la pantalla nueva: entra cuando la anterior ya se fue, y su contenido llega en cascada. */
  function slideIn(el, dir, { stagger = true, still = false } = {}) {
    if (!el || reduceMotion || !dir) return;
    el.animate([{ transform: still ? 'none' : `translate3d(${dir * 32}px, 0, 0)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: still ? 220 : 300, delay: IN_DELAY, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
    if (stagger) cascade(el);
  }  const PILL_MS = 320;
  function slidePill(group, from, to, done) {
    const finish = () => {
      from?.classList.remove('on', 'soltando');
      to.classList.remove('llegando');
      to.classList.add('on');
      done?.();
    };
    if (!from || from === to || reduceMotion || !group) { finish(); return; }
    // Medidas de diseño (sin el "hundido" del toque), así la píldora llega exactamente del tamaño del botón
    const box = (el) => (el.offsetParent === group ? { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight } : null);
    const base = group.getBoundingClientRect();
    const g = getComputedStyle(group).position === 'static' ? null : group;
    const ob0 = g && box(from), ob1 = g && box(to);
    const r0 = ob0 ? { left: ob0.left + base.left - group.scrollLeft, top: ob0.top + base.top - group.scrollTop, width: ob0.width, height: ob0.height } : from.getBoundingClientRect();
    const r1 = ob1 ? { left: ob1.left + base.left - group.scrollLeft, top: ob1.top + base.top - group.scrollTop, width: ob1.width, height: ob1.height } : to.getBoundingClientRect();
    // La píldora ya está donde va a quedar y llega deslizándose con una curva suave (sin rebote)
    const p = document.createElement('span');
    p.className = 'pildora-movil';
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = `left:${r1.left - base.left + group.scrollLeft}px;top:${r1.top - base.top + group.scrollTop}px;` +
      `width:${r1.width}px;height:${r1.height}px;border-radius:${getComputedStyle(to).borderRadius};transition:none;transform-origin:0 0`;
    group.appendChild(p);
    from.classList.add('soltando');
    to.classList.add('llegando');
    p.animate([
      { transform: `translate(${r0.left - r1.left}px, ${r0.top - r1.top}px) scale(${r0.width / r1.width}, ${r0.height / r1.height})` },
      { transform: 'none' },    ], { duration: PILL_MS, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).onfinish = () => { p.remove(); finish(); };
  }

  // ---------- Listas desplegables con diseño propio ----------
  // Se monta sobre el <select> nativo (que sigue guardando el valor) o sobre
  // un campo de texto (combo: se elige de la lista o se escribe).
  let openDD = null;
  function closeDD() { openDD?.(); }
  document.addEventListener('pointerdown', (e) => { if (openDD && !e.target.closest('.dd-pop, .dd')) closeDD(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openDD) { e.stopPropagation(); closeDD(); } }, true);
  addEventListener('resize', closeDD);
  document.addEventListener('scroll', (e) => { if (openDD && !e.target.closest?.('.dd-pop')) closeDD(); }, true);

  /** Abre la lista bajo (o sobre) el ancla. items: [{label, value, disabled}] */
  function popList(anchor, items, current, onPick, opts = {}) {
    closeDD();
    const pop = document.createElement('div');
    pop.className = 'dd-pop' + (opts.menu ? ' menu' : '');
    pop.innerHTML = '';
    pop.setAttribute('role', 'listbox');
    pop.innerHTML = items.map((it, i) => `<button type="button" class="dd-opt ${String(it.value) === String(current) ? 'on' : ''} ${it.danger ? 'danger' : ''}" data-i="${i}" role="option"
      aria-selected="${String(it.value) === String(current)}" ${it.disabled ? 'disabled' : ''}>${it.icon ? icon(it.icon, 16) : ''}<span>${esc(it.label)}</span>${String(it.value) === String(current) ? icon('check', 15) : ''}</button>`).join('');
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    const w = Math.max(r.width, 180);
    const h = Math.min(pop.scrollHeight, 288);
    pop.style.width = w + 'px';
    pop.style.left = Math.max(8, Math.min(opts.menu ? r.right - w : r.left, innerWidth - w - 8)) + 'px';
    if (innerHeight - r.bottom < h + 16 && r.top > innerHeight - r.bottom) { pop.style.top = (r.top - h - 6) + 'px'; pop.classList.add('up'); }
    else pop.style.top = (r.bottom + 6) + 'px';
    const on = pop.querySelector('.on');
    if (on) pop.scrollTop = on.offsetTop - h / 2 + on.offsetHeight / 2;
    requestAnimationFrame(() => pop.classList.add('open'));
    anchor.closest('.dd')?.classList.add('open');
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('.dd-opt');
      if (!b || b.disabled) return;
      onPick(items[+b.dataset.i]);
      closeDD();
    });
    openDD = () => {
      openDD = null;
      anchor.closest('.dd')?.classList.remove('open');
      pop.classList.remove('open');
      setTimeout(() => pop.remove(), 220);
    };
  }

  function enhanceSelect(sel) {
    if (sel._dd) { sel._dd.sync(); return sel._dd; }
    const wrap = document.createElement('div');
    wrap.className = 'dd';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('dd-native');
    sel.tabIndex = -1;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    btn.innerHTML = `${sel.dataset.icon ? icon(sel.dataset.icon, 17) : ''}<span class="dd-val"></span>${icon('chevron-down', 16)}`;
    wrap.appendChild(btn);
    const sync = () => {
      const o = sel.options[sel.selectedIndex];
      btn.querySelector('.dd-val').textContent = o ? o.text : '';
      btn.disabled = sel.disabled;
    };
    btn.addEventListener('click', () => {
      if (wrap.classList.contains('open')) return closeDD();
      const items = [...sel.options].map((o) => ({ label: o.text, value: o.value, disabled: o.disabled }));
      popList(btn, items, sel.value, (it) => {
        sel.value = it.value;
        sync();
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
    sel.addEventListener('change', sync);
    sync();
    sel._dd = { sync };
    return sel._dd;
  }
  const enhanceSelects = (root = document) => root.querySelectorAll('select').forEach(enhanceSelect);

  /** Campo donde se escribe o se elige de una lista (p. ej. minutos). */
  function enhanceCombo(input, values, unit = '') {
    if (input._dd) return input._dd;
    const wrap = document.createElement('div');
    wrap.className = 'dd combo';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    input.classList.add('dd-input');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dd-btn';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Elegir de la lista');
    btn.innerHTML = `${unit ? `<span class="dd-unit">${esc(unit)}</span>` : ''}${icon('chevron-down', 16)}`;
    wrap.appendChild(btn);
    btn.addEventListener('click', () => {
      if (wrap.classList.contains('open')) return closeDD();
      popList(wrap, values.map((v) => ({ label: `${v}${unit ? ' ' + unit : ''}`, value: v })), input.value, (it) => {
        input.value = it.value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
    input._dd = { wrap };
    return input._dd;
  }

  const avatar = (b, cls = '') =>
    `<span class="avatar ${cls}" style="--c:${esc(b.color)}"><span class="ph">${b.photo ? `<img src="${esc(b.photo)}" alt="" loading="lazy">` : esc(b.initials)}</span></span>`;

  const waLink = (phone, cc) => {
    const d = String(phone || '').replace(/\D/g, '');
    if (!d) return '';
    return 'https://wa.me/' + (d.length === 10 ? (cc || '52') + d : d);
  };

  // ---------- App instalable (iPhone y Android) ----------
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // El permiso de instalar (Android/Chrome) llega una sola vez al abrir la página: supabase-api.js
  // lo atrapa desde el <head> (window.__bip) por si este archivo carga después
  let installEvt = window.__bip || null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = window.__bip = e; });
  addEventListener('appinstalled', () => { installEvt = window.__bip = null; toast('App instalada en tu pantalla de inicio'); });
  const swUrl = document.querySelector('meta[name="sw"]')?.content;
  if (swUrl && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const reg = () => navigator.serviceWorker.register(swUrl).catch(() => { /* sin app instalable */ });
    // La página salió de lo guardado y hay una versión nueva: si aún no se ha tocado nada, se actualiza ya
    const t0 = performance.now();
    let touched = false;
    ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { touched = true; }, { once: true, passive: true }));
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type !== 'page-updated') return;
      if (!touched && performance.now() - t0 < 6000) location.reload();
    });
    // Si la página ya terminó de cargar (este archivo llegó después), se registra de una vez
    if (document.readyState === 'complete') reg(); else addEventListener('load', reg);
  }
  const UA = navigator.userAgent;
  const isAndroid = () => /android/i.test(UA);
  /** Versión de iOS: Safari 26 dice "Version/26" (iOS 26 congela "OS 18_6" en el agente). */
  const iosVersion = () => +(UA.match(/Version\/(\d+)/)?.[1] || UA.match(/OS (\d+)_\d/)?.[1] || 0);
  const iosBrowser = () => (/FBAN|FBAV|Instagram|Line\/|TikTok|Snapchat|GSA\/|LinkedInApp|Pinterest/i.test(UA) ? 'inapp'
    : /CriOS/.test(UA) ? 'chrome' : /FxiOS/.test(UA) ? 'firefox' : /EdgiOS/.test(UA) ? 'edge' : 'safari');
  const waitInstallEvt = (ms) => new Promise((res) => {
    if (installEvt) { res(installEvt); return; }
    const on = (e) => { clearTimeout(t); res(e); };
    const t = setTimeout(() => { removeEventListener('beforeinstallprompt', on); res(null); }, ms);
    addEventListener('beforeinstallprompt', on, { once: true });
  });
  /**
   * Un solo botón "Instalar app":
   * Android (y Chrome/Edge de computadora): se instala de una con el aviso del sistema.
   * iPhone/iPad: Apple no deja instalar con un botón; se muestran los pasos exactos para su Safari.
   */
  async function install() {
    if (standalone()) { toast('Ya la estás usando como app.', 'info'); return; }
    const ios = isIOS();
    // Android: si el permiso aún no llega (primera visita), se espera un momento
    if (!ios && !installEvt && isAndroid()) toast('Preparando la instalación…', 'info', 2500);
    const e = ios ? null : installEvt || (await waitInstallEvt(isAndroid() ? 2500 : 600));
    if (e) {
      installEvt = window.__bip = null;
      try {
        await e.prompt();
        const r = await e.userChoice;
        if (r?.outcome === 'accepted') toast('Instalando… aparecerá en tu pantalla de inicio');
      } catch { /* cerrado */ }
      return;
    }
    const step = (n, html) => `<li><span class="n">${n}</span><span>${html}</span></li>`;
    const ic = (n) => `<span class="key">${icon(n, 15)}</span>`;
    const name = esc(document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content || document.title);
    let title = 'Instalar la app', intro = 'Queda en tu pantalla de inicio y se abre como cualquier app.', steps = '', note = '', extra = '';
    if (ios) {
      const v = iosVersion(), b = iosBrowser(), ipad = /ipad/i.test(UA) || navigator.maxTouchPoints > 1 && !/iphone/i.test(UA);
      if (b === 'inapp') {
        title = 'Ábrela en Safari';
        intro = 'Estás viendo la página dentro de otra app (Instagram, Facebook…). Desde ahí iPhone no deja instalarla.';
        steps = step(1, `Toca ${ic('more-h')} o ${ic('share')} en esta app.`) + step(2, 'Elige <b>Abrir en Safari</b> (o <b>Abrir en el navegador</b>).') + step(3, 'Ya en Safari, toca otra vez <b>Instalar app</b>.');
        extra = '<button class="btn btn-block" type="button" data-copylink style="margin-top:14px">Copiar enlace para pegarlo en Safari</button>';
      } else if (b === 'safari' && v >= 26) {
        steps = step(1, `Toca ${ic('more-h')} <b>Más</b>, junto a la barra de dirección${ipad ? ' (arriba)' : ' (abajo a la derecha)'}.`)
          + step(2, `Toca ${ic('share')} <b>Compartir</b>.`)
          + step(3, `Desliza hacia arriba y toca ${ic('plus-square')} <b>Agregar a inicio</b>.`)
          + step(4, `Deja activado ${ic('toggle-on')} <b>Abrir como app web</b> y toca <b>Agregar</b> (arriba a la derecha).`);
        note = `Si ves el botón ${ic('share')} directamente en la barra, tócalo y sigue desde el paso 3.`;
      } else if (b === 'safari') {
        steps = step(1, `Toca ${ic('share')} <b>Compartir</b> en la barra de Safari${ipad ? ' (arriba a la derecha)' : ' (abajo, al centro)'}.`)
          + step(2, `Desliza hacia arriba y toca ${ic('plus-square')} <b>Agregar a inicio</b>.`)
          + step(3, 'Toca <b>Agregar</b> (arriba a la derecha).');
        note = 'Si no ves la barra de abajo, toca una vez la parte de abajo de la pantalla para que aparezca.';
      } else {
        // Chrome, Edge o Firefox en iPhone (iOS 16.4 o más nuevo)
        steps = step(1, `Toca ${ic('share')} <b>Compartir</b> junto a la dirección (arriba a la derecha).`)
          + step(2, `Desliza hacia arriba y toca ${ic('plus-square')} <b>Agregar a inicio</b>${b === 'chrome' ? ' (si no aparece, toca <b>Ver más</b>)' : ''}.`)
          + step(3, 'Toca <b>Agregar</b> (arriba a la derecha).');
        note = 'Si no aparece la opción, abre esta página en Safari y toca otra vez Instalar app.';
      }
      note = `${note ? note + ' ' : ''}Aparecerá en tu pantalla de inicio como <b>${name}</b>.`;
    } else if (/SamsungBrowser/i.test(UA)) {
      steps = step(1, `Toca ${ic('menu')} el menú (abajo a la derecha).`) + step(2, 'Toca <b>Agregar página a</b>.') + step(3, 'Elige <b>Pantalla de inicio</b> y confirma con <b>Agregar</b>.');
    } else if (/firefox/i.test(UA)) {
      steps = step(1, `Toca ${ic('more-v')} el menú.`) + step(2, 'Toca <b>Instalar</b> o <b>Agregar a pantalla de inicio</b>.') + step(3, 'Confirma con <b>Agregar</b>.');
    } else {
      steps = step(1, `Toca ${ic('more-v')} el menú del navegador (arriba a la derecha).`) + step(2, 'Toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.') + step(3, 'Confirma con <b>Instalar</b>.');
      note = `Si ya la instalaste, búscala en tus apps como <b>${name}</b>.`;
    }
    const m = overlay({
      title,
      drawer: false,
      className: 'install-modal',
      body: `<p class="muted" style="margin:0 0 16px">${intro}</p><ol class="install-steps">${steps}</ol>
        ${note ? `<p class="field-note install-note">${note}</p>` : ''}${extra}`,
      footer: '<span class="spacer"></span><button class="btn btn-primary" data-close>Entendido</button>',
    });
    m.el.querySelector('[data-copylink]')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.href.split('#')[0]); toast('Enlace copiado. Pégalo en Safari.'); } catch { toast(location.href.split('#')[0], 'info', 8000); }
    });
  }

  // ---------- Avisos del sistema (notificaciones) ----------
  const NOTIFY_KEY = 'agenda.notify';
  const notifySupported = () => 'Notification' in window;
  const notifyOn = () => notifySupported() && Notification.permission === 'granted' && localStorage.getItem(NOTIFY_KEY) === '1';
  async function notify(title, body, tag) {
    if (!notifyOn()) return false;
    // Limpio: título corto, una línea de texto, el logo y (en Android) las tijeras en la barra de estado
    const opts = { body, tag, renotify: !!tag, icon: document.querySelector('link[rel="apple-touch-icon"]')?.href, badge: `${BASE || '.'}/assets/img/badge-96.png`, data: { url: location.href } };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) { await reg.showNotification(title, opts); return true; }
    } catch { /* se intenta directo */ }
    try { new Notification(title, opts); return true; } catch { return false; }
  }

  // ---------- Avisos push: los manda el servidor y llegan aunque la app esté cerrada ----------
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && notifySupported();
  const keyBytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('La app todavía no está lista. Recarga la página e inténtalo de nuevo.')), 8000))]);
  const sameKey = (buf, key) => { if (!buf) return false; const a = new Uint8Array(buf); return a.length === key.length && a.every((x, i) => x === key[i]); };
  /** Registra este teléfono en el servidor para recibir los avisos (se puede llamar varias veces). */
  async function pushSubscribe() {
    if (!pushSupported() || Notification.permission !== 'granted') return false;
    const reg = await swReady();
    const key = keyBytes((await api('/api/admin/push/key')).key);
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub.options?.applicationServerKey, key)) { await sub.unsubscribe().catch(() => {}); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await api('/api/admin/push/subscribe', { body: { subscription: sub.toJSON() } });
    return true;
  }
  async function pushUnsubscribe() {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    try { await api('/api/admin/push/unsubscribe', { body: { endpoint: sub.endpoint } }); } catch { /* el servidor lo borra solo cuando falle */ }
    await sub.unsubscribe().catch(() => {});
  }
  /** Aviso de prueba que sale del servidor hacia este teléfono. */
  async function pushTest() {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) throw new Error('Este teléfono no tiene los avisos activados.');
    await api('/api/admin/push/test', { body: { endpoint: sub.endpoint } });
  }

  // ---------- Botón de WhatsApp (el mismo en todo el sistema) ----------
  const WA = '<svg class="wa-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.82 9.82 0 0 1 6.99 2.9 9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89a11.82 11.82 0 0 0-3.48-8.41z"/></svg>';
  // Negro en el panel; cls = 'btn-wa' (verde, citas del cliente) o '' (blanco)
  const waBtn = (href, label = 'Enviar WhatsApp', attrs = '', cls = 'btn-primary') =>
    `<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener" ${attrs}>${WA} ${esc(label)}</a>`;

  // ---------- Aparecer, desaparecer y cambiar contenido: siempre lo mismo y al revés ----------
  // Sólo se animan movimiento y transparencia (los hace la tarjeta de video: fluido a la frecuencia de la pantalla).
  // Cuando algo aparece o se va, lo de alrededor se desliza a su nuevo lugar (FLIP), nunca se anima una altura.
  const FX_OUT = 'cubic-bezier(.2, .8, .2, 1)', FX_IN = 'cubic-bezier(.4, 0, .2, 1)';
  const fkey = (el) => el.dataset?.oid || el.dataset?.cid || el.dataset?.pid || el.dataset?.fk || null;
  /** Mide, cambia y desliza a los hermanos desde donde estaban hasta donde quedaron. */
  // Si lo que cambia está dentro de una hoja que sube desde abajo, la hoja también se acomoda suave
  function flipSheet(el, mutate) {
    const sheet = el?.closest?.('.overlay .modal');
    if (!sheet || reduceMotion) { mutate(); return; }
    const a = sheet.getBoundingClientRect().top;
    mutate();
    const d = a - sheet.getBoundingClientRect().top;
    if (Math.abs(d) > .5) sheet.animate([{ transform: `translate3d(0, ${d}px, 0)` }, { transform: 'none' }], { duration: 300, easing: FX_OUT, composite: 'add' });
  }
  function flipKids(parent, mutate, skip = null) {
    if (parent?.closest?.('.overlay .modal') && !parent._inSheet) { parent._inSheet = true; try { return flipSheet(parent, () => flipKids(parent, mutate, skip)); } finally { parent._inSheet = false; } }
    if (!parent || reduceMotion) { mutate(); return; }
    const byEl = new Map(), byKey = new Map();
    [...parent.children].forEach((c) => {
      if (c === skip || c.hidden) return;
      const r = c.getBoundingClientRect();
      byEl.set(c, r);
      const k = fkey(c);
      if (k) byKey.set(k, r);
    });
    mutate();
    [...parent.children].forEach((c) => {
      if (c === skip || c.hidden) return;
      const a = byEl.get(c) || byKey.get(fkey(c));
      if (!a) return;
      const b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > .5 || Math.abs(dy) > .5) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 380, easing: FX_OUT });
    });
  }
  function show(el) {
    if (!el) return;
    const was = el.hidden || el._hiding;
    el._fx?.cancel();
    el._hiding = false;
    if (!was || reduceMotion) { el.hidden = false; return; }
    flipKids(el.parentElement, () => { el.hidden = false; }, el);
    if (el.offsetParent) el._fx = el.animate([{ opacity: 0, transform: 'translateY(-6px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: FX_OUT });
  }
  function hide(el, done) {
    if (!el || el.hidden || el._hiding) { done?.(); return; }
    if (reduceMotion || !el.offsetParent) { el.hidden = true; done?.(); return; }
    el._fx?.cancel();
    el._hiding = true;
    const fx = el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(.96)' }], { duration: 180, easing: FX_IN, fill: 'forwards' });
    el._fx = fx;
    fx.onfinish = () => {
      if (el._fx !== fx) return;
      flipKids(el.parentElement, () => { el.hidden = true; }, el);
      el._hiding = false;
      fx.cancel();
      done?.();
    };
  }
  const showIf = (el, on) => (on ? show(el) : hide(el));
  /** Quitar algo de una lista: hace pop hacia afuera y los de abajo suben deslizándose. */
  function leave(el, done) {
    if (!el || reduceMotion || !el.offsetParent) { done?.(); return; }
    el.style.pointerEvents = 'none';
    const parent = el.parentElement;
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }], { duration: 200, easing: FX_IN, fill: 'forwards' })
      .onfinish = () => flipKids(parent, () => { el.style.display = 'none'; done?.(); }, el);
  }
  /** Entrada en cascada: cada cosa hace pop un poquito después de la anterior. */
  function popIn(els, { step = 28, max = 14 } = {}) {
    if (reduceMotion) return;
    [...els].slice(0, max).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(10px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * step, easing: FX_OUT, fill: 'backwards' }));
  }
  /** Cambiar el contenido de una caja: lo de antes se desvanece y lo nuevo entra en cascada. */
  function swap(box, render, sel = ':scope > *') {
    if (!box || reduceMotion) { render(); return; }
    const token = {};
    box._swap = token;
    [...box.querySelectorAll(sel)].slice(0, 14).forEach((o) => o.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' }));
    setTimeout(() => {
      if (box._swap !== token) return;
      render();
      popIn(box.querySelectorAll(sel));
    }, 120);
  }
  /**
   * Filtrar tarjetas sin volver a dibujar nada, como cartas sobre la mesa: las que no van se encogen
   * y se van desde donde estaban, las que se quedan se deslizan a su nuevo lugar y las que llegan hacen pop.
   */
  function filterCards(grid, keep, sel = ':scope > *') {
    const cards = [...grid.querySelectorAll(sel)];
    if (reduceMotion) { cards.forEach((c) => { c.hidden = !keep(c); }); return; }
    const gr = grid.getBoundingClientRect();
    const h0 = grid.offsetHeight;
    const before = new Map(cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]));
    cards.forEach((c) => {
      if (c._fo) c.removeAttribute('style');
      c._fo = null;
      c.getAnimations().forEach((a) => a.cancel());
    });
    grid._h?.cancel();
    const leaving = [], staying = [], entering = [];
    cards.forEach((c) => {
      const k = !!keep(c), was = before.has(c);
      if (k && !was) entering.push(c); else if (k) staying.push(c); else if (was) leaving.push(c);
      c.hidden = !k;
    });
    // Las que se van se quedan flotando donde estaban mientras desaparecen
    leaving.forEach((c) => {
      const r = before.get(c);
      c.hidden = false;
      Object.assign(c.style, { position: 'absolute', left: r.left - gr.left + 'px', top: r.top - gr.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', pointerEvents: 'none', zIndex: '0' });
    });
    const h1 = grid.offsetHeight;
    leaving.forEach((c) => {
      c._fo = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: FX_IN, fill: 'forwards' });
      const fo = c._fo;
      fo.onfinish = () => { if (c._fo !== fo) return; c._fo = null; c.hidden = true; c.removeAttribute('style'); fo.cancel(); };
    });
    staying.forEach((c) => {
      const a = before.get(c), b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > .5 || Math.abs(dy) > .5) c._ff = c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 420, easing: FX_OUT });
    });
    entering.forEach((c, i) => { c._ff = c.animate([{ opacity: 0, transform: 'translate3d(0, 10px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 80 + Math.min(i, 10) * 30, easing: FX_OUT, fill: 'backwards' }); });
  }
  // ---------- Efecto resorte al jalar de más (igual en iPhone y Android) ----------
  // get() regresa { scroller, content, follow } de la pantalla actual o null. Al jalar en el final,
  // el contenido y el botón de abajo se estiran juntos; al jalar en el inicio sólo el contenido
  // (el botón nunca se va). Al soltar regresan suave, sin rebote.
  function rubberBand(get) {
    let s = null, y0 = 0, off = 0, active = false, track = [];
    const resist = (d, dim) => Math.sign(d) * (1 - 1 / (Math.abs(d) * 0.55 / dim + 1)) * dim;
    const els = () => [s.content, s.follow].filter(Boolean);
    const paint = (v) => {
      off = v;
      if (s.content) s.content.style.transform = v ? `translate3d(0, ${v}px, 0)` : '';
      if (s.follow) s.follow.style.transform = v < 0 ? `translate3d(0, ${v}px, 0)` : '';
    };
    const top = () => (s.scroller === document.scrollingElement ? scrollY : s.scroller.scrollTop);
    const max = () => s.scroller.scrollHeight - (s.scroller === document.scrollingElement ? innerHeight : s.scroller.clientHeight);
    /**
     * Regreso como en iPhone: resorte con amortiguación crítica (dampingRatio = 1, response = 0.4 s,
     * igual que el regreso de UIScrollView), resuelto con su fórmula exacta
     *   x(t) = (x0 + (v0 + ω·x0)·t) · e^(−ω·t),   ω = 2π / response
     * que nunca se pasa de su lugar. Se muestrea a 120 cuadros por segundo (pantallas de 120 Hz)
     * y arranca con la velocidad que llevaba el dedo, así no hay corte al soltar.
     */
    const RESPONSE = 0.4, W = (2 * Math.PI) / RESPONSE, HZ = 120;
    function springKeys(x0, v0) {
      const pos = (t) => (x0 + (v0 + W * x0) * t) * Math.exp(-W * t);
      const pts = [];
      let t = 0;
      for (; t < 2; t += 1 / HZ) { const x = pos(t); pts.push(x); if (t > 0.05 && Math.abs(x) < 0.2) break; }
      pts.push(0);
      return { pts, ms: Math.round((pts.length - 1) * (1000 / HZ)) };
    }    document.addEventListener('touchstart', (e) => {
      if (reduceMotion || e.touches.length > 1) { s = null; return; }
      s = get(e.target);
      if (!s) return;
      // Si estaba regresando, se toma desde donde va (se puede atrapar a media animación)
      const cur = s.content ? new DOMMatrix(getComputedStyle(s.content).transform).m42 : 0;
      els().forEach((x) => x.getAnimations().forEach((a) => a.cancel()));
      y0 = e.touches[0].clientY;
      active = false;
      off = 0;
      track = [];
      if (Math.abs(cur) > 0.5) { paint(cur); active = true; y0 -= cur / 0.55; }
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!s || e.touches.length > 1) return;
      const y = e.touches[0].clientY;
      let dy = y - y0;
      const atTop = top() <= 0, atEnd = top() >= max() - 1;
      if (!active) {
        if ((atTop && dy > 0) || (atEnd && dy < 0)) { active = true; y0 = y; dy = 0; els().forEach((x) => { x.style.willChange = 'transform'; }); } else return;
      }
      if ((off >= 0 && dy < 0 && !atEnd) || (off <= 0 && dy > 0 && !atTop)) { paint(0); active = false; return; }
      e.preventDefault();
      paint(resist(dy, s.scroller === document.scrollingElement ? innerHeight : s.scroller.clientHeight));
      track.push([e.timeStamp, off]);
      while (track.length > 2 && e.timeStamp - track[0][0] > 80) track.shift();
    }, { passive: false });
    const release = () => {
      if (!s) return;
      const list = els();
      if (!off) { list.forEach((x) => { x.style.willChange = ''; }); s = null; return; }
      // Velocidad del estiramiento al soltar (px/s), para que el regreso continúe el movimiento del dedo
      let v0 = 0;
      if (track.length > 1) { const [t1, x1] = track[track.length - 1], [t0, x0] = track[0]; v0 = t1 > t0 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0; }
      v0 = Math.max(-4000, Math.min(4000, v0));
      const from = off, { pts, ms } = springKeys(from, v0);
      const frames = pts.map((x) => ({ transform: `translate3d(0, ${x.toFixed(2)}px, 0)` }));
      const followFrames = from < 0 ? frames : null;
      const target = s;
      paint(0);
      const a = target.content?.animate(frames, { duration: ms, easing: 'linear' });
      if (target.follow && followFrames) target.follow.animate(followFrames, { duration: ms, easing: 'linear' });
      const clear = () => list.forEach((x) => { x.style.willChange = ''; });
      if (a) a.onfinish = clear; else clear();
      s = null;
    };
    document.addEventListener('touchend', release, { passive: true });
    document.addEventListener('touchcancel', release, { passive: true });
  }
  // ---------- Al tocar un botón se hunde un poquito y regresa con rebote (se siente que se presionó) ----------
  // (La barra de abajo no: sus botones se quedan quietos; ahí sólo se mueve el resaltado)
  const PRESS_SEL = '.btn, .opt, .cpill, .icon-btn, .fab-add, button.mi, .seg button, .upcoming, .msec-add, .dd-opt, .chip';
  let pressedEl = null;
  document.addEventListener('pointerdown', (e) => {
    if (reduceMotion || e.button > 0) return;
    const el = e.target.closest(PRESS_SEL);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    pressedEl = el;
    el._press?.cancel();
    // Botones de filtro y pestañas: hundido suave (si no, parece que parpadean)
    const s = el.closest('.seg, .bottom-nav') ? 0.97 : el.offsetWidth > 220 ? 0.97 : el.offsetWidth > 90 ? 0.96 : 0.93;
    el._press = el.animate([{ scale: '1' }, { scale: String(s) }], { duration: 120, easing: 'cubic-bezier(.2, 0, .2, 1)', fill: 'forwards' });
    el._pressS = s;
  }, { passive: true });
  const unpress = () => {
    const el = pressedEl;
    if (!el) return;
    pressedEl = null;
    const s = el._pressS || 0.95;
    el._press?.cancel();
    // Regresa a su tamaño sin rebote: limpio
    el._press = el.animate([{ scale: String(s) }, { scale: '1' }], { duration: 220, easing: 'cubic-bezier(.2, 0, .2, 1)' });
  };
  addEventListener('pointerup', unpress, { passive: true });
  addEventListener('pointercancel', unpress, { passive: true });
  document.addEventListener('touchstart', () => {}, { passive: true }); // activa :active en iPhone
  // ---------- Portada libre: título, aviso de abierto y logo donde el dueño los acomode ----------
  // Posiciones en % del cuadro (esquina superior izquierda de cada cosa); todo se escala con el ancho
  const HERO_DEF = { title: { x: 6, y: 62 }, state: { x: 6, y: 84 }, logo: { x: 66, y: 62, size: 29, show: true } };
  function heroLayout(s) {
    let L = null;
    try { L = JSON.parse(s.hero_layout || 'null'); } catch { L = null; }
    const d = JSON.parse(JSON.stringify(HERO_DEF));
    if (!L || typeof L !== 'object') { d.logo.show = !s.hero_image; return d; }
    return { title: { ...d.title, ...L.title }, state: { ...d.state, ...L.state }, logo: { ...d.logo, ...L.logo } };
  }
  function heroHTML(L, { tag, state, off, logo }) {
    const at = (o) => `left:${o.x}%;top:${o.y}%`;
    const tc = /^#[0-9a-f]{6}$/i.test(L.title.color || '') ? `;color:${L.title.color}` : '';
    return `<h1 class="hx hx-title" data-hx="title" style="${at(L.title)}${tc}" ${tag ? '' : 'hidden'}>${tag}</h1>`
      + `<img class="hx hero-logo" data-hx="logo" src="${logo}" alt="" style="${at(L.logo)};width:${L.logo.size}cqw" ${L.logo.show ? '' : 'hidden'}>`;
  }

  window.UI = {    WA, waBtn,
    icon, api, esc, pad, hm, toMin, label12, hourLabel, parseDate, fmtDate, addDays, longDate, cap,
    toast, overlay, confirmDialog, avatar, waLink, slidePill, slideOut, slideIn, cascade, rubberBand, reduceMotion, lockScroll, unlockScroll, enhanceSelects, enhanceSelect, enhanceCombo, closeDD, popList, show, hide, showIf, leave, popIn, swap, filterCards, heroLayout, heroHTML, HERO_DEF, BASE, CSRF,
    get openCount() { return openCount; },
    app: { install, standalone, isIOS, get canPrompt() { return !!installEvt; } },
    notify, notifyOn, notifySupported, NOTIFY_KEY, pushSupported, pushSubscribe, pushUnsubscribe, pushTest,
  };
})();
