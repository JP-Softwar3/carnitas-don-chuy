/* Carnitas Don Chuy · página del cliente (hecha para celular).
   Inicio con el menú → pedido en pocos pasos: 1 qué quieres · 2 recoger o a domicilio ·
   (3 dirección, sólo a domicilio) · 4 tus datos → pedido recibido → seguimiento del pedido. */
(() => {
  'use strict';
  const { icon, api, esc, toast, label12, toMin } = UI;
  const B = window.MENU_BOOT;
  let S = B.settings;
  let P = B.products;
  let isOpen = !!B.open;
  // Mientras una pantalla sale deslizándose sigue en la página: las búsquedas la ignoran
  let curEl = null;
  const live = (x) => !x.closest('.leaving');
  const $ = (s, r) => [...(r || curEl || document).querySelectorAll(s)].find(live) || null;
  const $$ = (s, r) => [...(r || curEl || document).querySelectorAll(s)].filter(live);
  const root = document.getElementById('capp');
  if (!root) return;

  const STORE_ME = 'donchuy.cliente';
  const STORE_ORDERS = 'donchuy.pedidos';
  const STORE_NAV = 'donchuy.nav';
  const STORE_TIP = 'donchuy.tip';
  const safe = (fn) => { try { fn(); } catch { /* sin almacenamiento */ } };
  const readJSON = (k, d, st = localStorage) => { try { return JSON.parse(st.getItem(k)) ?? d; } catch { return d; } };
  const saveJSON = (k, v, st = localStorage) => safe(() => st.setItem(k, JSON.stringify(v)));
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const phoneFmt = (p) => { p = digits(p); return p.length === 10 ? `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}` : p; };
  const money = (n) => '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const timeOf = (iso) => { try { return new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Hermosillo' }).replace(/\s?([ap])\.?\s?m\.?/i, ' $1m'); } catch { return ''; } };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.82 9.82 0 0 1 6.99 2.9 9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89a11.82 11.82 0 0 0-3.48-8.41z"/></svg>';
  const CHK = `<span class="chk">${icon('check', 14)}</span>`;
  const LOGO = (cls) => `<img class="${cls}" src="${UI.BASE}/assets/img/logo.webp" alt="" aria-hidden="true">`;
  const waHref = (num, text) => `https://wa.me/${num}${text ? '?text=' + encodeURIComponent(text) : ''}`;
  const coords = () => { const m = String(S.maps_coords || '').match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/); return m ? `${m[1]},${m[2]}` : ''; };
  const mapEmbed = () => (coords() ? `https://www.google.com/maps?q=${coords()}&z=17&output=embed&hl=es` : `https://www.google.com/maps?q=${encodeURIComponent(`${S.shop_name}, ${S.address}`)}&output=embed&hl=es`);
  const mapsHref = () => S.maps_url || (coords() ? `https://www.google.com/maps/search/?api=1&query=${coords()}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(S.shop_name + ', ' + S.address)}`);
  const STATUS = { nuevo: 'Recibido', preparando: 'Preparando', listo: 'Listo para recoger', en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' };
  const ACTIVE = ['nuevo', 'preparando', 'listo', 'en_camino'];
  const deliveryOn = () => S.delivery === '1';
  const feeKnown = () => S.delivery_fee !== '' && S.delivery_fee != null;
  const canOrder = () => isOpen && S.accepting === '1' && P.length > 0;

  const me = readJSON(STORE_ME, {});
  let od = null;       // pedido en curso
  let result = null;   // pedido recién enviado
  let trackCode = null;

  // ---------- Horario (cada día de la semana con su horario) ----------
  let W = B.week || null;
  const dayH = (d) => {
    const x = W?.[d] || W?.[String(d)];
    if (x) return x.on ? x : null;
    const ds = String(S.days || '').split(',').filter(Boolean).map(Number);
    return ds.includes(d) ? { on: true, open: S.open, close: S.close } : null;
  };
  function shopState() {
    if (S.accepting !== '1') return { open: false, text: 'Pedidos en línea en pausa' };
    const now = new Date(), n = nowMin(), td = dayH(now.getDay());
    if (td && n >= toMin(td.open) && n < toMin(td.close)) return { open: true, text: `Abierto · cierra ${label12(toMin(td.close))}` };
    if (td && n < toMin(td.open)) return { open: false, text: `Cerrado · abre hoy ${label12(toMin(td.open))}` };
    for (let i = 1; i <= 7; i++) {
      const d = (now.getDay() + i) % 7, x = dayH(d);
      if (x) return { open: false, text: `Cerrado · abre ${i === 1 ? 'mañana' : 'el ' + DIAS[d].toLowerCase()} ${label12(toMin(x.open))}` };
    }
    return { open: false, text: 'Cerrado' };
  }
  /** "Lun a Vie · 7:00 am – 7:00 pm", "Dom · Cerrado" (junta los días con el mismo horario) */
  function hoursSummary() {
    const order = [1, 2, 3, 4, 5, 6, 0], groups = [];
    for (const d of order) {
      const x = dayH(d);
      const v = x ? `${label12(toMin(x.open))} – ${label12(toMin(x.close))}` : 'Cerrado';
      const g = groups[groups.length - 1];
      if (g && g.v === v) g.to = d; else groups.push({ from: d, to: d, v });
    }
    if (groups.length === 1) return [['Lunes a domingo', groups[0].v]];
    return groups.map((g) => [g.from === g.to ? DIAS_C[g.from] : `${DIAS_C[g.from]} a ${DIAS_C[g.to]}`, g.v]);
  }
  // ---------- Navegación entre pantallas (se deslizan) ----------
  const ORDER = { home: 0, menu: 1, lookup: 1, order: 2, track: 3, done: 3 };
  const HASH = { menu: '#menu', order: '#pedir', lookup: '#consultar', done: '#listo' };
  let cur = null;
  function remember() {
    saveJSON(STORE_NAV, { s: cur, code: trackCode, result, od: od && { ...od } }, sessionStorage);
  }
  function go(name, { push = true, back = false, p = null, replace = false, instant = false } = {}) {
    if (name === 'track' && p?.code) trackCode = p.code;
    if ((name === 'done' && !result) || (name === 'track' && !trackCode)) name = 'home';
    if (name === 'order' && !od) newOrder();
    const dir = !cur || instant ? 0 : back || ORDER[name] < ORDER[cur] ? -1 : 1;
    cur = name;
    root.querySelectorAll('.cs.leaving').forEach((x) => x.remove());
    const old = root.querySelector('.cs');
    if (old) UI.slideOut(old, dir, { done: () => old.remove() });
    document.body.dataset.s = name;
    const el = document.createElement('section');
    el.className = 'cs';
    root.appendChild(el);
    curEl = el;
    ({ home: renderHome, menu: renderMenu, order: renderOrder, done: renderDone, track: renderTrack, lookup: renderLookup })[name](el);
    window.scrollTo(0, 0);
    UI.slideIn(el, dir, { stagger: name === 'home' || name === 'menu' }); // cascada sólo en el inicio y el menú
    remember();
    syncFab();
    if (push) {
      const hash = name === 'track' ? '#pedido=' + trackCode : HASH[name];
      safe(() => history[replace ? 'replaceState' : 'pushState']({ s: name, p: name === 'track' ? { code: trackCode } : null }, '', hash || location.href.split('#')[0]));
    }
  }
  // Al ordenar, sólo se desliza el paso cuando de verdad no cabe; nada más se mueve (en iPhone la página de atrás rebotaba)
  // Fuera del paso (encabezado, pie) la página de atrás no se mueve
  document.addEventListener('touchmove', (e) => {
    if (document.body.dataset.s !== 'order' || e.touches.length > 1) return;
    const b = $('#stepBody');
    if (!b || !b.contains(e.target)) e.preventDefault();
  }, { passive: false });
  // Efecto resorte: en Ver menú y en los pasos de ordenar el contenido y el botón se estiran al jalar de más
  UI.rubberBand((target) => {
    if (cur === 'order') {
      const b = $('#stepBody');
      return b && b.contains(target) ? { scroller: b, content: $('#stepBody .wz-in:not(.leaving)'), follow: $('.wz-foot') } : null;
    }
    if (cur === 'menu') return { scroller: document.scrollingElement, content: $('.cs:not(.leaving) .menu-page'), follow: $('.cs:not(.leaving) .cbar') };
    // Hojas que suben desde abajo
    const mb = target.closest?.('.modal-body');
    if (mb) return { scroller: mb, content: mb.firstElementChild };
    if (target.closest?.('.overlay, .crop-screen, iframe, .map-frame')) return null;
    // Las demás pantallas (inicio, Mi pedido, seguimiento, pedido recibido)
    return curEl ? { scroller: document.scrollingElement, content: curEl } : null;
  });
  addEventListener('popstate', (e) => go(e.state?.s || 'home', { push: false, back: true, p: e.state?.p }));
  function goBack() {
    if (cur === 'track' && result) go('done', { back: true, replace: true });
    else if (history.state?.s && history.state.s !== 'home' && history.length > 1 && cur !== 'done') history.back();
    else go('home', { back: true });
  }
  function syncFab() {
    const fab = document.getElementById('waFab');
    if (!fab) return;
    fab.hidden = !S.whatsapp || cur !== 'home';
    if (S.whatsapp) { fab.href = waHref(S.whatsapp, `Hola, quiero hacer un pedido en ${S.shop_name}.`); fab.innerHTML = WA; }
  }
  const topbar = (title, sub, ic) => `<header class="ctop has-back">
    <button class="icon-btn" type="button" data-back aria-label="${ic === 'x' ? 'Salir' : 'Regresar'}">${icon(ic, 20)}</button>
    <div class="tt"><b>${esc(title)}</b><small data-sub>${esc(sub)}</small></div></header>`;

  // ---------- Menú ----------
  const ph = (p, cls = '') => `<span class="mph ${cls}">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : icon('utensils', 22)}</span>`;
  const unitTxt = (p) => (p.unit ? ` <small>/ ${esc(p.unit)}</small>` : '');
  /** El menú agrupado por categoría, en el orden del panel. */
  function groups(list = P) {
    const out = [];
    for (const p of list) {
      const c = p.category || '';
      let g = out.find((x) => x.c === c);
      if (!g) out.push((g = { c, items: [] }));
      g.items.push(p);
    }
    return out;
  }

  // ---------- Inicio ----------
  function myOrders() { return readJSON(STORE_ORDERS, []).filter((o) => Date.now() - Date.parse(o.created_at) < 24 * 3600e3); }
  function renderHome(el) {
    const st = shopState();
    const tag = esc(S.tagline ?? '').trim().replace(/,\s*/, ',<br>');
    const img = S.hero_image;
    const tip = !UI.app.standalone() && !readJSON(STORE_TIP, false);
    el.innerHTML = `
      <header class="ctop"><div class="brand">${LOGO('brand-logo')}<span class="brand-t"><span class="brand-name">${esc(S.shop_name)}</span><small class="open-line ${st.open ? 'on' : ''}">${esc(st.text)}</small></span></div></header>
      <div class="hero hero-free ${img ? 'has-img' : ''}" ${img ? `style="--img:url('${esc(img)}');--dim:${(+S.hero_dim || 0) / 100}"` : ''}>
        ${UI.heroHTML(UI.heroLayout(S), { tag, state: st.text, off: !st.open, logo: `${UI.BASE}/assets/img/logo.webp` })}
      </div>
      <div id="tracking"></div>
      <div class="cpad stack">
        <button class="btn btn-primary btn-xl btn-block" type="button" data-go="order" ${canOrder() ? '' : 'disabled'}>${icon('bag')} Ordenar</button>
        ${canOrder() ? '' : `<p class="closed-note">${S.accepting !== '1' ? 'Por ahora no recibimos pedidos en línea.' : 'Puedes ver el menú; los pedidos se reciben en nuestro horario.'}</p>`}
        <div class="row2">
          <button class="btn btn-xl" type="button" data-go="menu">${icon('utensils')} Ver menú</button>
          <button class="btn btn-xl" type="button" data-go="lookup">${icon('receipt')} Mi pedido</button>
        </div>
      </div>
      ${tip ? `<div class="itip"><span class="ic">${icon('smartphone', 18)}</span>
        <span class="t"><b>Instala la app</b><small>Pide más rápido desde tu pantalla de inicio</small></span>
        <button class="btn btn-sm" type="button" data-install>Instalar</button>
        <button class="icon-btn sm" type="button" data-tipx aria-label="Ocultar">${icon('x', 14)}</button></div>` : ''}
      <section class="csec cmap">
        <div class="csec-h"><h3>Cómo llegar</h3>${S.address ? `<small>${esc(S.address)}</small>` : ''}</div>
        <div class="map-frame"><iframe src="${esc(mapEmbed())}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa de ${esc(S.shop_name)}" allowfullscreen></iframe></div>
        <a class="btn btn-xl btn-block" href="${esc(mapsHref())}" target="_blank" rel="noopener">${icon('map-pin')} Abrir en Google Maps</a>
      </section>
      <footer class="cfoot">
        <div class="brand">${LOGO('brand-logo')}<span>${esc(S.shop_name)}</span></div>
        <div class="cf-cols">
          <div><small>Horario</small>${hoursSummary().map(([d, v]) => `<span><b>${esc(d)}</b>${esc(v)}</span>`).join('')}</div>
          <div><small>Contacto</small>
            ${S.phone ? `<a href="tel:${esc(digits(S.phone))}">${icon('phone', 14)} ${esc(phoneFmt(S.phone))}</a>` : ''}
            ${S.whatsapp ? `<a href="${esc(waHref(S.whatsapp))}" target="_blank" rel="noopener">${icon('message', 14)} WhatsApp</a>` : ''}
            ${S.address ? `<span>${icon('map-pin', 14)} ${esc(S.address)}</span>` : ''}</div>
        </div>
        <div class="cf-links">
          <button type="button" data-install>${icon('smartphone', 14)} Instalar app</button>
          <a href="./admin">${icon('lock', 14)} Acceso administrador</a>
        </div>
        <a class="cf-copy" href="https://jorge-peraza.github.io/jp/" target="_blank" rel="noopener">© ${new Date().getFullYear()} JP SOFTWARE</a>
      </footer>`;
    renderTracking(el);
  }
  /** Tarjeta "Tu pedido" en el inicio, con su estado al día. */
  async function renderTracking(el) {
    const box = $('#tracking', el);
    const list = myOrders().filter((o) => ACTIVE.includes(o.status));
    if (!box || !list.length) return;
    const paint = () => {
      const act = myOrders().filter((o) => ACTIVE.includes(o.status));
      box.innerHTML = act.map((o) => `<button class="upcoming track-card" type="button" data-track="${esc(o.code)}">${icon(o.kind === 'domicilio' ? 'moto' : 'bag', 18)}
        <span class="t"><b>Tu pedido · ${esc(STATUS[o.status])}</b><span>${money(o.total)} · ${o.kind === 'domicilio' ? 'Envío a domicilio' : 'Para recoger'} · ${esc(timeOf(o.created_at))}</span></span>${icon('chevron-right', 16)}</button>`).join('');
    };
    paint();
    for (const o of list) {
      try { const r = await api('/api/order?c=' + o.code); keepOrder(r.order); } catch (err) { if (err.status === 404) dropOrder(o.code); }
    }
    if (box.isConnected) paint();
  }
  function dropOrder(code) { saveJSON(STORE_ORDERS, readJSON(STORE_ORDERS, []).filter((x) => x.code !== code)); }
  function keepOrder(o) {
    const list = readJSON(STORE_ORDERS, []).filter((x) => x.code !== o.code && Date.now() - Date.parse(x.created_at) < 24 * 3600e3);
    list.unshift({ code: o.code, status: o.status, total: o.total, kind: o.kind, created_at: o.created_at });
    saveJSON(STORE_ORDERS, list.slice(0, 6));
  }

  // ---------- Ver menú (pantalla aparte) ----------
  // El cliente elige cómo verlo: en casillas (fotos grandes) o en lista; se recuerda
  const STORE_VIEW = 'donchuy.vista';
  const view = 'grid'; // siempre en casillas: abarca todo el ancho
  /** Un producto del menú: en casillas o en renglón; con − n + cuando se está ordenando. */
  function item(p, ordering) {
    const q = ordering ? od.cart[p.id] || 0 : 0;
    const ctrl = ordering
      ? `<span class="stepper">
          <button class="icon-btn sm" type="button" data-dec="${p.id}" aria-label="Quitar uno" ${q ? '' : 'hidden'}>${icon('minus', 16)}</button>
          <b class="qn" ${q ? '' : 'hidden'}>${q}</b>
          <button class="icon-btn sm plus" type="button" data-inc="${p.id}" aria-label="Agregar uno">${icon('plus', 16)}</button></span>`
      : canOrder() ? `<span class="add">${icon('plus', 18)}</span>` : '';
    const info = `<span class="t"><b>${esc(p.name)}</b>${p.description ? `<small class="d">${esc(p.description)}</small>` : ''}<span class="pr">${money(p.price)}${unitTxt(p)}</span></span>`;
    const Tag = ordering ? 'div' : 'button';
    return `<${Tag} class="mi ${q ? 'on' : ''}" ${ordering ? `data-q="${p.id}"` : `type="button" data-add="${p.id}"`}>${ph(p)}${info}${ctrl}</${Tag}>`;
  }
  // Todo junto, sin títulos de categoría; arriba unas píldoras con foto redonda para filtrar
  let cat = '';
  const secPhotos = () => { try { return JSON.parse(S.section_photos || '{}') || {}; } catch { return {}; } };
  const cats = () => groups().map((g) => g.c).filter(Boolean);
  function pills() {
    const c = cats();
    if (c.length < 2) return '';
    if (cat && !c.includes(cat)) cat = '';
    const sp = secPhotos();
    const one = (name, label, img) => `<button type="button" class="cpill ${cat === name ? 'on' : ''}" data-cat="${esc(name)}" aria-pressed="${cat === name}">
        <span class="cpill-ph">${img}</span><span>${esc(label)}</span></button>`;
    return `<div class="cpills" role="group" aria-label="Categorías">${one('', 'Todo', LOGO('cpill-logo'))}${c.map((n) => one(n, n, sp[n] ? `<img src="${esc(sp[n])}" alt="" loading="lazy">` : icon('utensils', 15))).join('')}</div>`;
  }
  const menuList = (ordering) => `<div class="mgrid ${view}" data-cards>${P.map((p) => item(p, ordering).replace(/^<(div|button) /, (m0) => `${m0}data-pc="${esc(p.category || '')}" ${cat && p.category !== cat ? 'hidden ' : ''}`)).join('')}</div>`;
  function setCat(btn) {
    const name = btn.dataset.cat;
    if (name === cat) return;
    cat = name;
    // Las píldoras no se mueven: sólo cambia cuál está marcada
    $$('.cpill', btn.closest('.cpills')).forEach((b) => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
    const grid = $(cur === 'order' ? '[data-qbox] [data-cards]' : '[data-menu] [data-cards]');
    if (grid) UI.filterCards(grid, (c) => !cat || c.dataset.pc === cat);
  }
  function renderMenu(el) {
    el.innerHTML = `${topbar('Menú', S.shop_name, 'chevron-left')}
      <div class="cpad menu-page">
        ${canOrder() ? '' : `<p class="menu-note">${esc(shopState().text)}</p>`}
        ${pills()}
        <div data-menu>${P.length ? menuList(false) : '<p class="empty">Pronto publicaremos nuestro menú.</p>'}</div>
      </div>
      ${canOrder() ? `<div class="cbar"><button class="btn btn-primary btn-xl btn-block" type="button" data-go="order">${icon('bag')} Ordenar</button></div>` : ''}`;
  }
  /** − n + del carrito: el "−" y el número aparecen con pop y desaparecen al revés; el + se recorre suave. */
  function qtyFx(row, q) {
    const dec = $('[data-dec]', row), qn = $('.qn', row), plus = $('[data-inc]', row);
    const appear = q > 0 && qn.hidden, vanish = q === 0 && !qn.hidden;
    row.classList.toggle('on', q > 0);
    const rm = UI.reduceMotion, E = 'cubic-bezier(.2, .8, .2, 1)';
    const slidePlus = (fn) => {
      const a = plus.getBoundingClientRect();
      fn();
      const b = plus.getBoundingClientRect();
      if (!rm && Math.abs(a.left - b.left) > .5) plus.animate([{ transform: `translateX(${a.left - b.left}px)` }, { transform: 'none' }], { duration: 300, easing: E });
    };
    if (appear) {
      slidePlus(() => { dec.hidden = false; qn.hidden = false; qn.textContent = q; });
      if (!rm) [dec, qn].forEach((x, i) => x.animate([{ scale: '.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 300, delay: i * 40, easing: E, fill: 'backwards' }));
    } else if (vanish) {
      if (rm) { dec.hidden = true; qn.hidden = true; return; }
      const outs = [qn, dec].map((x, i) => x.animate([{ scale: '1', opacity: 1 }, { scale: '.6', opacity: 0 }], { duration: 220, delay: i * 40, easing: 'cubic-bezier(.4, 0, .8, .4)', fill: 'forwards' }));
      outs[1].onfinish = () => { if (row.classList.contains('on')) return; outs.forEach((a) => a.cancel()); slidePlus(() => { dec.hidden = true; qn.hidden = true; }); };
    } else {
      qn.textContent = q;
      if (!rm) qn.animate([{ opacity: 0.35, transform: 'translate3d(0, -5px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, 0, .2, 1)' });
    }
  }
  // ---------- Pedido en pasos ----------
  function newOrder(addId) {
    od = { step: 0, cart: {}, kind: null, address: me.address || '', colonia: me.colonia || '', ref: me.ref || '', location: me.location || '', name: me.name || '', phone: me.phone || '', notes: '' };
    if (addId) od.cart[addId] = 1;
  }
  const STEP_NAMES = { menu: 'Tu pedido', entrega: 'Entrega', direccion: 'Dirección', datos: 'Tus datos', confirmar: 'Confirmar' };
  const steps = () => (od.kind === 'domicilio' ? ['menu', 'entrega', 'direccion', 'datos', 'confirmar'] : ['menu', 'entrega', 'datos', 'confirmar']);
  const stepName = () => steps()[od.step];
  const cartItems = () => P.filter((p) => od.cart[p.id] > 0).map((p) => ({ p, qty: od.cart[p.id], total: p.price * od.cart[p.id] }));
  const subtotal = () => cartItems().reduce((t, x) => t + x.total, 0);
  const count = () => cartItems().reduce((t, x) => t + x.qty, 0);
  const fee = () => (od.kind === 'domicilio' ? (feeKnown() ? +S.delivery_fee : null) : 0);
  const phoneOk = (n) => n >= 10 && n <= 15;
  const fullAddress = () => [od.address.trim(), od.colonia.trim()].filter(Boolean).join(', ');
  function okStep(s = stepName()) {
    if (s === 'menu') return count() > 0;
    if (s === 'entrega') return od.kind === 'recoger' || (od.kind === 'domicilio' && deliveryOn() && !(+S.min_delivery > 0 && subtotal() < +S.min_delivery));
    if (s === 'direccion') return od.address.trim().length >= 4 && od.colonia.trim().length >= 2;
    if (s === 'datos') return od.name.trim().length >= 2 && phoneOk(digits(od.phone).length);
    // Confirmar: todo lo anterior en orden
    return okStep('menu') && okStep('entrega') && (od.kind !== 'domicilio' || okStep('direccion')) && okStep('datos');
  }

  function renderOrder(el) {
    el.classList.add('wz');
    el.innerHTML = `${topbar('Ordenar', '', 'x')}
      <div class="wz-body" id="stepBody"></div>
      <div class="wz-foot">
        <div class="wz-prog" aria-hidden="true"></div>
        <div class="wz-tot" data-tot hidden><span data-totl>Tu pedido</span><b data-totv></b></div>
        <div class="wz-btns one">
          <button class="btn btn-xl wz-back" type="button" data-prev>${icon('chevron-left')} Regresar</button>
          <button class="btn btn-primary btn-xl" type="button" data-next>Siguiente</button>
        </div>
      </div>`;
    renderStep(0);
  }
  function renderStep(dir) {
    const body = $('#stepBody');
    if (!body) return;
    if (od.step >= steps().length) od.step = steps().length - 1;
    body.querySelectorAll('.wz-in.leaving').forEach((x) => x.remove());
    const old = body.querySelector('.wz-in');
    if (old && dir) {
      UI.slideOut(old, dir, { abs: true, still: true, done: () => old.remove() });
      // Lo que sale no alarga el paso (si no, aparece un scroll que no hace falta)
      Object.assign(old.style, { maxHeight: body.clientHeight + 'px', overflow: 'hidden' });
    } else old?.remove();
    const inner = document.createElement('div');
    inner.className = 'wz-in' + (stepName() === 'entrega' ? ' kind-step' : '');
    inner.innerHTML = { menu: stepMenu, entrega: stepKind, direccion: stepAddress, datos: stepData, confirmar: stepConfirm }[stepName()]();
    body.appendChild(inner);
    body.scrollTop = 0;
    // Cada paso llega quieto y ya acomodado; el menú (paso 1) entra en cascada como en Ver menú
    if (dir) UI.slideIn(inner, dir, { stagger: stepName() === 'menu', still: true });
    else if (stepName() === 'menu') UI.cascade(inner);
    if (stepName() === 'direccion') bindAddress();
    if (stepName() === 'datos') bindData();
    syncBar();
  }
  function syncBar() {
    remember();
    const st = steps(), n = od.step;
    $('[data-sub]').textContent = `Paso ${n + 1} de ${st.length} · ${STEP_NAMES[st[n]]}`;
    $('.wz-prog').innerHTML = st.map((_, i) => `${i ? `<b class="${i <= n ? 'dn' : ''}"><i></i></b>` : ''}<span class="${i < n ? 'dn' : i === n ? 'on' : ''}"></span>`).join('');
    const next = $('[data-next]');
    next.disabled = !okStep();
    const last = n === st.length - 1;
    const label = last ? `${icon('check')} Confirmar orden` : `Siguiente ${icon('chevron-right')}`;
    const btns = $('.wz-btns'), one = n === 0;
    // "Regresar" aparece/desaparece y "Siguiente" cambia de ancho sin recalcular la página en cada cuadro:
    // el fondo negro crece/se encoge desde su orilla derecha y el texto se desliza a su lugar (FLIP)
    const a = next.getBoundingClientRect();
    if (next.dataset.label !== label) { next.innerHTML = `<span class="nbg" aria-hidden="true"></span><span class="nl">${label}</span>`; next.dataset.label = label; }
    if (btns.classList.contains('one') !== one) {
      const back = $('.wz-back');
      btns.classList.toggle('one', one);
      const b = next.getBoundingClientRect();
      if (!UI.reduceMotion && a.width && Math.abs(a.width - b.width) > 1) {
        const E = 'cubic-bezier(.2, 0, .2, 1)', D = 300;
        $('.nbg', next).animate([{ transform: `scaleX(${a.width / b.width})` }, { transform: 'none' }], { duration: D, easing: E });
        $('.nl', next).animate([{ transform: `translate3d(${(a.left + a.width / 2) - (b.left + b.width / 2)}px, 0, 0)` }, { transform: 'none' }], { duration: D, easing: E });
        if (!one) back.animate([{ opacity: 0, transform: 'translate3d(-12px, 0, 0)' }, { opacity: 1, transform: 'none' }], { duration: D, delay: 60, easing: E, fill: 'backwards' });
      }
    }
    // El total, afuera del botón (con envío sumado si ya tiene precio)
    const f = fee(), tot = $('[data-tot]');
    UI.showIf(tot, count() > 0);
    $('[data-totl]').textContent = od.kind === 'domicilio' && n > 1 ? 'Total' : 'Tu pedido';
    const txt = money(subtotal() + (n > 1 ? f || 0 : 0)) + (n > 1 && od.kind === 'domicilio' && f === null ? ' + envío' : '');
    const tv = $('[data-totv]');
    if (tv.textContent !== txt) { tv.textContent = txt; if (!UI.reduceMotion) tv.animate([{ opacity: 0.35, transform: 'translate3d(0, -5px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, 0, .2, 1)' }); }
  }
  function goStep(n) {
    const dir = n > od.step ? 1 : -1;
    od.step = n;
    renderStep(dir);
  }

  // 1. Qué quieres (en casillas o en lista)
  function stepMenu() {
    return `<div class="step-h"><h2>¿Qué se te antoja?</h2></div>
      ${pills()}
      <div data-qbox>${menuList(true)}</div>`;
  }
  const cartSum = () => (count() ? `${count()} ${count() === 1 ? 'producto' : 'productos'} · <b>${money(subtotal())}</b>` : 'Toca + para agregar.');
  // 2. Recoger o a domicilio
  function stepKind() {
    const minTxt = +S.min_delivery > 0 ? ` · mínimo ${money(S.min_delivery)}` : '';
    const under = deliveryOn() && +S.min_delivery > 0 && subtotal() < +S.min_delivery;
    return `<h2>Elige cómo recibir tu pedido</h2>
      <div class="kind-big">
        <button class="opt kind" type="button" data-kind="recoger" aria-pressed="${od.kind === 'recoger'}"><span class="ph">${icon('store', 34)}</span>
          <span class="t"><b>Paso a recogerlo</b><small>Listo en ${esc(S.eta_pickup || '15 a 20 min')} · sin costo</small></span>${CHK}</button>
        <button class="opt kind" type="button" data-kind="domicilio" aria-pressed="${od.kind === 'domicilio'}" ${deliveryOn() ? '' : 'disabled'}><span class="ph">${icon('moto', 34)}</span>
          <span class="t"><b>Envío a domicilio</b><small>${deliveryOn()
            ? `Llega en ${esc(S.eta_delivery || '30 a 45 min')} · ${feeKnown() ? (+S.delivery_fee ? `envío ${money(S.delivery_fee)}` : 'envío gratis') : 'envío por confirmar'}${minTxt}`
            : 'No disponible por ahora'}</small></span>${CHK}</button>
      </div>
      ${under ? `<p class="field-note warn" data-minwarn ${od.kind === 'domicilio' ? '' : 'hidden'}>Para envío a domicilio el pedido mínimo es de ${money(S.min_delivery)}. Agrega algo más o pásalo a recoger.</p>` : ''}`;
  }

  // 3. Dirección (sólo a domicilio)
  const locFrame = (c) => `<iframe src="https://www.google.com/maps?q=${encodeURIComponent(c)}&z=17&output=embed&hl=es" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Tu ubicación"></iframe>`;
  function stepAddress() {
    return `<h2>¿A dónde lo llevamos?</h2><p class="lead">Escribe tu dirección para el repartidor.</p>
      <form class="form" id="addrForm" novalidate>
        <label class="field"><span>Calle y número</span><input name="address" autocomplete="address-line1" maxlength="120" value="${esc(od.address)}" placeholder="Ej. Av. Obregón 1520"></label>
        <label class="field"><span>Colonia</span><input name="colonia" autocomplete="address-level3" maxlength="80" value="${esc(od.colonia)}" placeholder="Ej. Centro"></label>
        <label class="field"><span>Referencias <small>(opcional)</small></span><input name="ref" maxlength="160" value="${esc(od.ref)}" placeholder="Ej. casa azul, junto a la tienda"></label>
        <button class="btn btn-block loc-btn ${od.location ? 'on' : ''}" type="button" data-loc>${icon('navigation', 16)} <span data-loclbl>${od.location ? 'Ubicación agregada' : 'Agregar mi ubicación actual'}</span></button>
        <div class="loc-map" data-locmap ${od.location ? '' : 'hidden'}>${od.location ? locFrame(od.location) : ''}<button class="mini-link" type="button" data-locx>Quitar ubicación</button></div>
        <p class="field-note">Opcional: ayuda al repartidor a llegar más rápido.</p>
      </form>`;
  }
  function bindAddress() {
    const f = $('#addrForm');
    f.addEventListener('input', () => { od.address = f.address.value; od.colonia = f.colonia.value; od.ref = f.ref.value; syncBar(); });
    f.addEventListener('submit', (e) => e.preventDefault());
  }

  // 4. Tus datos (sin lo que pidió: eso sale al final, en Confirmar)
  function stepData() {
    const [hint, cls] = phoneHint(digits(od.phone).length);
    return `<h2>Tus datos</h2><p class="lead">Te escribimos por WhatsApp para avisarte de tu pedido.</p>
      <form class="form" id="dataForm" novalidate>
        <label class="field"><span>Teléfono (WhatsApp)</span><input name="phone" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="tel-national" maxlength="15" value="${esc(digits(od.phone))}" placeholder="Mínimo 10 dígitos">
          <small class="hint ${cls}" data-ph>${hint}</small></label>
        <label class="field"><span>Nombre</span><input name="name" autocomplete="name" maxlength="80" value="${esc(od.name)}" placeholder="Escribe tu nombre">
          <small class="hint ok" data-known hidden>Te reconocimos por tu número</small></label>
        <label class="field"><span>Notas <small>(opcional)</small></span><textarea name="notes" maxlength="200" rows="2" placeholder="Ej. sin cebolla, bien doradito">${esc(od.notes)}</textarea></label>
        <div class="hp" aria-hidden="true"><label>Empresa <input name="empresa" tabindex="-1" autocomplete="off"></label></div>
      </form>`;
  }

  // 5. Confirmar: todo lo de su orden junto
  function stepConfirm() {
    const items = cartItems();
    const f = fee();
    return `<h2>Confirma tu orden</h2><p class="lead">Revisa que todo esté bien.</p>
      <div class="confirm">
        <section class="cf-box"><div class="cf-h"><b>Tu pedido</b><button class="mini-link" type="button" data-edit="menu">Cambiar</button></div>
          <ul class="cf-items">${items.map((x) => `<li><b>${x.qty}×</b><span>${esc(x.p.name)}${x.p.unit ? ` <small>(${esc(x.p.unit)})</small>` : ''}</span><em>${money(x.total)}</em></li>`).join('')}</ul></section>
        <section class="cf-box"><div class="cf-h"><b>${od.kind === 'domicilio' ? 'Envío a domicilio' : 'Paso a recogerlo'}</b><button class="mini-link" type="button" data-edit="${od.kind === 'domicilio' ? 'direccion' : 'entrega'}">Cambiar</button></div>
          ${od.kind === 'domicilio'
            ? `<p>${icon('map-pin', 14)} <span class="ad">${esc(fullAddress())}${od.ref.trim() ? `<small>${esc(od.ref.trim())}</small>` : ''}${od.location ? '<small>Con tu ubicación</small>' : ''}</span></p><p class="muted">Llega en ${esc(S.eta_delivery || '30 a 45 min')} aprox.</p>`
            : `<p>${icon('store', 14)} ${esc(S.address || S.shop_name)}</p><p class="muted">Listo en ${esc(S.eta_pickup || '15 a 20 min')} aprox.</p>`}</section>
        <section class="cf-box"><div class="cf-h"><b>Tus datos</b><button class="mini-link" type="button" data-edit="datos">Cambiar</button></div>
          <p>${esc(od.name.trim())} · ${esc(phoneFmt(od.phone))}</p>${od.notes.trim() ? `<p class="muted">Notas: ${esc(od.notes.trim())}</p>` : ''}</section>
        <dl class="cf-tot">
          <div><dt>Pedido</dt><dd>${money(subtotal())}</dd></div>
          ${od.kind === 'domicilio' ? `<div><dt>Envío</dt><dd>${f === null ? 'Por confirmar' : f ? money(f) : 'Gratis'}</dd></div>` : ''}
          <div class="tot"><dt>Total</dt><dd>${money(subtotal() + (f || 0))}${f === null ? ' <small>+ envío</small>' : ''}</dd></div>
        </dl>
      </div>`;
  }
  const phoneHint = (n) => (n === 0 ? ['Mínimo 10 dígitos. Si no es de México, agrega la lada de tu país.', '']
    : n < 10 ? [`Faltan ${10 - n} ${10 - n === 1 ? 'dígito' : 'dígitos'}`, ''] : n <= 15 ? ['Listo', 'ok'] : ['Máximo 15 dígitos', 'err']);
  function bindData() {
    const f = $('#dataForm');
    let lastLook = '', autoName = '';
    const look = async (p) => {
      if (p.length < 10 || p === lastLook) return;
      lastLook = p;
      try {
        const r = await api('/api/cliente?phone=' + p);
        if (r.name && digits(f.phone.value) === p && (!f.name.value.trim() || f.name.value === autoName)) {
          f.name.value = autoName = r.name;
          od.name = r.name;
          UI.show($('[data-known]'));
          syncBar();
        }
      } catch { /* sin conexión: lo escribe el cliente */ }
    };
    f.phone.addEventListener('input', () => { f.phone.value = digits(f.phone.value).slice(0, 15); });
    f.name.addEventListener('input', () => { UI.hide($('[data-known]')); });
    f.addEventListener('input', () => {
      od.name = f.name.value; od.phone = f.phone.value; od.notes = f.notes.value; od.hp = f.empresa.value;
      look(digits(od.phone));
      const [hint, cls] = phoneHint(digits(od.phone).length);
      const h = $('[data-ph]');
      h.textContent = hint;
      h.className = 'hint ' + cls;
      syncBar();
    });
    f.addEventListener('submit', (e) => { e.preventDefault(); if (okStep()) goStep(od.step + 1); });
    // El teclado nunca se abre solo
    if (digits(od.phone) && !od.name) look(digits(od.phone));
  }

  async function submit() {
    const btn = $('[data-next]');
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    try {
      const r = await api('/api/order', {
        body: {
          items: cartItems().map((x) => ({ id: x.p.id, qty: x.qty })), kind: od.kind, address: fullAddress(), address_ref: od.ref.trim(), location: od.location,
          name: od.name.trim(), phone: digits(od.phone), notes: od.notes.trim(), empresa: od.hp || '',
        },
      });
      Object.assign(me, { name: od.name.trim(), phone: digits(od.phone) });
      if (od.kind === 'domicilio') Object.assign(me, { address: od.address.trim(), colonia: od.colonia.trim(), ref: od.ref.trim(), location: od.location || '' });
      saveJSON(STORE_ME, me);
      keepOrder(r.order);
      result = { ...r.order, eta: r.eta, phone: digits(od.phone) };
      od = null;
      go('done', { push: false });
      safe(() => history.replaceState({ s: 'done' }, '', '#listo'));
    } catch (err) {
      toast(err.message, 'error', 6000);
      syncBar();
      if (/disponible|menú/i.test(err.message)) { await refreshMenu(); goStep(0); }
    }
  }

  // ---------- Pedido recibido ----------
  const itemsText = (o) => o.items.map((x) => `${x.qty} ${x.name}`).join(', ');
  function renderDone(el) {
    const o = result;
    const text = `Hola, soy ${o.name}. Hice el pedido ${o.code}: ${itemsText(o)}. Total ${money(o.total)}${o.delivery_fee === null ? ' + envío' : ''}. ${o.kind === 'domicilio' ? 'Envío a domicilio: ' + o.address : 'Paso a recogerlo.'}`;
    el.innerHTML = `<div class="cfin done-fin">
      <svg class="check-anim" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="42"/><path d="M27 43l10 10 20-21"/></svg>
      <h2>Pedido recibido</h2>
      <p class="cfin-p">${o.kind === 'domicilio' ? `Llega en ${esc(o.eta || '30 a 45 min')} aprox.` : `Estará listo en ${esc(o.eta || '15 a 20 min')} aprox.`} Te escribiremos si hace falta algo.</p>
      <dl class="sum">
        <div><dt>Orden</dt><dd>${o.items.map((x) => `${x.qty} × ${esc(x.name)}`).join('<br>')}</dd></div>
        <div><dt>Entrega</dt><dd>${o.kind === 'domicilio' ? 'Envío a domicilio' : 'Paso a recogerlo'}</dd></div>
        <div><dt>Tus datos</dt><dd>${esc(phoneFmt(o.phone))}${o.kind === 'domicilio' ? `<small>${esc(o.address)}</small>` : ''}</dd></div>
        <div><dt>Total</dt><dd>${money(o.total)}${o.delivery_fee === null ? ' + envío' : ''}</dd></div>
      </dl>
      <div class="cfin-btns">
        ${S.whatsapp ? `<a class="btn btn-wa btn-xl btn-block" href="${esc(waHref(S.whatsapp, text))}" target="_blank" rel="noopener">${WA} Enviar WhatsApp</a>` : ''}
        <button class="btn btn-xl btn-block" type="button" data-go="home">Volver al inicio</button>
      </div></div>`;
  }

  // ---------- Seguimiento del pedido ----------
  let trackTimer = null;
  function renderTrack(el) {
    const code = trackCode;
    const back = `<button class="icon-btn cfin-back" type="button" data-back aria-label="Regresar">${icon('arrow-left', 20)}</button>`;
    el.innerHTML = `${back}<div class="cfin has-back" data-tbody><div class="skel" style="height:64px;width:64px;border-radius:50%"></div><div class="skel" style="height:220px;width:100%"></div></div>`;
    const load = async () => {
      let o;
      try { o = (await api('/api/order?c=' + encodeURIComponent(code))).order; } catch (err) {
        if (cur !== 'track' || trackCode !== code) return;
        if (err.status === 404) dropOrder(code);
        if (!$('[data-tbody] .tsteps')) $('[data-tbody]').innerHTML = `<span class="cfin-ic">${icon('receipt', 28)}</span><h2>No hay ningún pedido</h2><p class="cfin-p">${esc(err.message)}</p>
          <div class="cfin-btns"><button class="btn btn-primary btn-xl btn-block" type="button" data-go="home">Volver al inicio</button></div>`;
        return;
      }
      if (cur !== 'track' || trackCode !== code) return;
      keepOrder(o);
      paintTrack(o);
      clearTimeout(trackTimer);
      if (ACTIVE.includes(o.status)) trackTimer = setTimeout(() => { if (!document.hidden && cur === 'track') load(); else trackTimer = setTimeout(load, 15000); }, 15000);
    };
    load();
  }
  function paintTrack(o) {
    const flow = o.kind === 'domicilio' ? ['nuevo', 'preparando', 'en_camino', 'entregado'] : ['nuevo', 'preparando', 'listo', 'entregado'];
    const at = flow.indexOf(o.status);
    const cancelled = o.status === 'cancelado';
    const label = (s) => (s === 'entregado' && o.kind === 'recoger' ? 'Recogido' : STATUS[s]);
    const head = cancelled ? 'Pedido cancelado' : o.status === 'entregado' ? (o.kind === 'domicilio' ? '¡Entregado! Buen provecho' : '¡Recogido! Buen provecho')
      : o.status === 'listo' ? '¡Tu pedido está listo!' : o.status === 'en_camino' ? 'Tu pedido va en camino' : o.status === 'preparando' ? 'Estamos preparando tu pedido' : 'Recibimos tu pedido';
    $('[data-tbody]').innerHTML = `
      <span class="cfin-ic">${icon(o.kind === 'domicilio' ? 'moto' : 'bag', 28)}</span>
      <h2>${head}</h2>
      ${cancelled ? '' : `<ol class="tsteps">${flow.map((s, i) => `<li class="${i < at ? 'dn' : i === at ? 'on' : ''}"><i>${i < at ? icon('check', 12) : ''}</i><span>${label(s)}</span></li>`).join('')}</ol>`}
      <dl class="sum">
        <div><dt>Pedido</dt><dd class="tnum">#${esc(o.code)} · ${esc(timeOf(o.created_at))}</dd></div>
        <div><dt>Productos</dt><dd>${o.items.map((x) => `${x.qty} × ${esc(x.name)}`).join('<br>')}</dd></div>
        <div><dt>Entrega</dt><dd>${o.kind === 'domicilio' ? `Envío a domicilio · ${esc(o.address)}` : 'Paso a recogerlo'}</dd></div>
        <div><dt>Total</dt><dd><b>${money(o.total)}</b>${o.delivery_fee === null ? ' + envío' : ''}</dd></div>
      </dl>
      <div class="cfin-btns">
        ${o.kind === 'recoger' && !cancelled && o.status !== 'entregado' ? `<a class="btn btn-xl btn-block" href="${esc(mapsHref())}" target="_blank" rel="noopener">${icon('map-pin')} Cómo llegar</a>` : ''}
        ${S.whatsapp ? `<a class="btn btn-wa btn-xl btn-block" href="${esc(waHref(S.whatsapp, `Hola, pregunto por mi pedido #${o.code}.`))}" target="_blank" rel="noopener">${WA} Enviar WhatsApp</a>` : ''}
        ${o.status === 'nuevo' ? `<button class="btn btn-danger btn-xl btn-block" type="button" data-cancel="${esc(o.code)}">${icon('ban')} Cancelar pedido</button>` : ''}
      </div>`;
  }

  // ---------- Consultar pedido por teléfono ----------
  function renderLookup(el) {
    el.innerHTML = `${topbar('Mi pedido', '', 'chevron-left')}
      <form class="lk-center" data-lookup novalidate>
        <span class="lk-ic">${icon('receipt', 26)}</span>
        <h2>Ingresa tu número celular</h2>
        <input class="lk-input" name="phone" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="tel-national" maxlength="15" value="${esc(digits(me.phone))}" placeholder="Número" aria-label="Número celular">
        <button class="btn btn-primary btn-xl btn-block" type="submit">${icon('search')} Buscar pedido</button>
        <div data-lkres></div>
      </form>`;
    const f = $('[data-lookup]', el);
    f.phone.addEventListener('input', () => { f.phone.value = digits(f.phone.value).slice(0, 15); $('[data-lkres]').innerHTML = ''; });
    f.addEventListener('submit', (e) => { e.preventDefault(); lookup(f.phone.value); });
  }
  async function lookup(phone) {
    const box = $('[data-lkres]');
    const btn = $('[data-lookup] [type=submit]');
    phone = digits(phone);
    if (phone.length < 10) { box.innerHTML = '<p class="lk-msg">Escribe tu número completo (mínimo 10 dígitos).</p>'; return; }
    btn.disabled = true;
    try {
      const r = await api('/api/orders?phone=' + phone);
      r.orders.forEach(keepOrder);
      if (!me.phone) { me.phone = phone; saveJSON(STORE_ME, me); }
      if (!r.orders.length) { box.innerHTML = `<p class="lk-msg">No hay ningún pedido con el número ${esc(phoneFmt(phone))}.</p>`; return; }
      $('[data-lookup] [name=phone]').blur();
      const act = r.orders.find((o) => ACTIVE.includes(o.status));
      if (act || r.orders.length === 1) return go('track', { p: { code: (act || r.orders[0]).code } });
      UI.popIn([box]);
      box.innerHTML = `<div class="lk-list">${r.orders.map((o) => `<button class="upcoming" type="button" data-track="${esc(o.code)}">${icon(o.kind === 'domicilio' ? 'moto' : 'bag', 18)}
        <span class="t"><b>#${esc(o.code)} · ${esc(STATUS[o.status])}</b><span>${money(o.total)} · ${esc(timeOf(o.created_at))}</span></span>${icon('chevron-right', 16)}</button>`).join('')}</div>`;
    } catch (err) { box.innerHTML = `<p class="lk-msg">${esc(err.message)}</p>`; }
    finally { if (btn.isConnected) btn.disabled = false; }
  }

  async function refreshMenu() {
    try {
      const b = await api('/api/boot/menu');
      applyBoot(b);
    } catch { /* se queda el que había */ }
  }
  function applyBoot(b) {
    S = b.settings; P = b.products; isOpen = !!b.open; W = b.week || W;
    if (od) Object.keys(od.cart).forEach((id) => { if (!P.some((p) => p.id === +id)) delete od.cart[id]; });
  }

  // ---------- Clics ----------
  root.addEventListener('click', async (e) => {
    const t = e.target;
    const g = t.closest('[data-go]');
    if (g) {
      if (g.dataset.go === 'order') { if (!canOrder()) return toast(shopState().text, 'info'); newOrder(); }
      return go(g.dataset.go, { replace: cur === 'done' });
    }
    const cp = t.closest('[data-cat]');
    if (cp) return setCat(cp);
    const add = t.closest('[data-add]');
    if (add && (cur === 'home' || cur === 'menu')) {
      if (!canOrder()) return toast(S.accepting !== '1' ? 'Por ahora no recibimos pedidos en línea.' : shopState().text, 'info');
      newOrder(+add.dataset.add);
      return go('order');
    }
    const tr = t.closest('[data-track]');
    if (tr) return go('track', { p: { code: tr.dataset.track } });
    if (t.closest('[data-back]')) return goBack();
    if (t.closest('[data-install]')) return UI.app.install();
    if (t.closest('[data-tipx]')) { saveJSON(STORE_TIP, true); const tip = t.closest('.itip'); UI.leave(tip, () => tip.remove()); return; }
    const cn = t.closest('[data-cancel]');
    if (cn) {
      if (!(await UI.confirmDialog('Ya no lo prepararemos.', { title: '¿Cancelar tu pedido?', ok: 'Sí, cancelar', danger: true }))) return;
      try {
        // Se cancela de inmediato, pero se regresa al inicio hasta que la ventana terminó de bajar (sin trabarse)
        await Promise.all([api('/api/order/' + cn.dataset.cancel + '/cancel', { body: {} }), new Promise((r) => setTimeout(r, 470))]);
        dropOrder(cn.dataset.cancel); // ya no existe: se quita de este teléfono
        toast('Tu pedido fue cancelado');
        go('home', { back: true, replace: true });
      } catch (err) { toast(err.message, 'error', 6000); }
      return;
    }
    if (cur !== 'order') return;

    if (t.closest('[data-prev]')) { if (od.step === 0) go('home', { back: true }); else goStep(od.step - 1); return; }
    if (t.closest('[data-next]')) { if (!okStep()) return; if (od.step === steps().length - 1) submit(); else goStep(od.step + 1); return; }
    const ed = t.closest('[data-edit]');
    if (ed) return goStep(steps().indexOf(ed.dataset.edit));
    const inc = t.closest('[data-inc]'), dec = t.closest('[data-dec]');
    if (inc || dec) {
      const id = +(inc || dec).dataset[inc ? 'inc' : 'dec'];
      od.cart[id] = Math.max(0, Math.min(50, (od.cart[id] || 0) + (inc ? 1 : -1)));
      if (!od.cart[id]) delete od.cart[id];
      const row = $(`[data-q="${id}"]`);
      if (row) qtyFx(row, od.cart[id] || 0);
      $('[data-cartsum]')?.replaceChildren();
      syncBar();
      return;
    }
    const kd = t.closest('[data-kind]');
    if (kd && !kd.disabled) {
      od.kind = kd.dataset.kind;
      $$('[data-kind]').forEach((x) => x.setAttribute('aria-pressed', String(x === kd)));
      const w = $('[data-minwarn]');
      if (w) UI.showIf(w, od.kind === 'domicilio');
      syncBar();
      return;
    }
    if (t.closest('[data-locx]')) {
      od.location = '';
      me.location = '';
      saveJSON(STORE_ME, me);
      $('[data-loc]')?.classList.remove('on');
      $('[data-loclbl]').textContent = 'Agregar mi ubicación actual';
      UI.hide($('[data-locmap]'), () => $('[data-locmap] iframe')?.remove());
      remember();
      return;
    }
    const lb = t.closest('[data-loc]');
    if (lb) {
      if (!navigator.geolocation) return toast('Tu teléfono no permite compartir la ubicación.', 'error');
      $('[data-loclbl]').textContent = 'Buscando tu ubicación…';
      navigator.geolocation.getCurrentPosition((pos) => {
        od.location = `${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
        lb.classList.add('on');
        $('[data-loclbl]').textContent = 'Ubicación agregada';
        // Se ve en el mapa al momento y se guarda en este teléfono
        const mp = $('[data-locmap]');
        // El espacio del mapa se abre con su tamaño exacto y el mapa entra después, sin mover nada
        if (mp) { $('iframe, .loc-ph', mp)?.remove(); mp.insertAdjacentHTML('afterbegin', '<div class="loc-ph"></div>'); UI.show(mp); setTimeout(() => { const ph = $('.loc-ph', mp); if (ph && od?.location) ph.outerHTML = locFrame(od.location); }, 340); }
        me.location = od.location;
        saveJSON(STORE_ME, me);
        remember();
      }, () => {
        $('[data-loclbl]').textContent = 'Agregar mi ubicación actual';
        toast('No se pudo obtener tu ubicación. Revisa el permiso de ubicación.', 'error');
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    }
  });

  // ---------- Teclado del celular ----------
  const vv = window.visualViewport;
  if (vv) {
    const fit = () => {
      document.documentElement.style.setProperty('--vvh', vv.height + 'px');
      document.documentElement.style.setProperty('--vvt', vv.offsetTop + 'px');
    };
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    fit();
  }
  root.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!el.matches('input, textarea')) return;
    setTimeout(() => { if (document.activeElement === el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
  });

  // ---------- Arranque: al recargar se queda donde estaba ----------
  const h = location.hash;
  const saved = readJSON(STORE_NAV, null, sessionStorage);
  safe(() => history.replaceState({ s: 'home' }, '', location.href.split('#')[0]));
  go('home', { push: false, instant: true });
  const at = { instant: true };
  if (h === '#pedir' && canOrder()) {
    if (saved?.s === 'order' && saved.od) od = { ...saved.od };
    go('order', at);
  } else if (h === '#menu') go('menu', at);
  else if (h === '#consultar') go('lookup', at);
  else if (h === '#listo' && saved?.result) {
    result = saved.result;
    go('done', { ...at, push: false });
    safe(() => history.pushState({ s: 'done' }, '', '#listo'));
  } else if (h.startsWith('#pedido=') && h.length > 8) go('track', { ...at, p: { code: decodeURIComponent(h.slice(8)) } });

  // Datos nuevos del servidor (la página abrió con los guardados): se actualiza sin recargar
  // Al volver a la app (o cada minuto en el inicio) se revisa si el negocio cambió algo: portada, menú, horario
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.SB?.refresh?.(); });
  setInterval(() => { if (!document.hidden && (cur === 'home' || cur === 'menu')) window.SB?.refresh?.(); }, 60000);
  // Datos nuevos del servidor: sólo se vuelve a dibujar si cambió algo que se ve, y en su lugar
  // (sin animación y sin mover la pantalla); si nada cambió, no se toca
  const viewSig = () => JSON.stringify([S, P.map((p) => [p.id, p.name, p.price, p.unit, p.photo, p.category, p.available, p.description]), W, shopState().text]);
  let lastSig = viewSig();
  window.addEventListener('sb:boot', (e) => {
    applyBoot(e.detail);
    prefetchPhotos();
    const sig = viewSig();
    if (sig === lastSig) return;
    lastSig = sig;
    if (cur === 'home' || cur === 'menu') {
      const y = scrollY;
      go(cur, { push: false, instant: true });
      scrollTo(0, y);
    } else if (cur === 'order' && stepName() === 'menu') renderStep(0);
    syncFab();
  });
  // Las fotos del menú y de las categorías se guardan en el teléfono antes de abrir el menú
  function prefetchPhotos() {
    const urls = new Set([S.hero_image, ...P.map((p) => p.photo), ...Object.values(secPhotos())].filter(Boolean));
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
    idle(() => urls.forEach((u) => { const i = new Image(); i.decoding = 'async'; i.src = u; }));
  }
  prefetchPhotos();

})();
