/* Carnitas Don Chuy · panel del negocio (hecho para celular).
   Pedidos: sólo los que esperan, el más viejo arriba · Menú: productos con foto (recorte en cuadro)
   Archivo: lo entregado por día con lo vendido · Ajustes: negocio, horario, pedidos, compartir, avisos. */
(() => {
  'use strict';
  const { icon, api, esc, toast, label12, hm, confirmDialog, enhanceSelects, enhanceCombo, slidePill, waLink } = UI;
  const BOOT = window.PANEL_BOOT;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = UI.reduceMotion;
  const money = (n) => '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const phoneFmt = (p) => { p = digits(p); return p.length === 10 ? `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}` : p; };
  const first = (n) => String(n || '').trim().split(/\s+/)[0];
  const TZ = 'America/Hermosillo';
  const timeOf = (iso) => { try { return new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ }).replace(/\s?([ap])\.?\s?m\.?/i, ' $1m'); } catch { return ''; } };
  const dayLong = (d) => { try { const s = new Date(d + 'T12:00:00Z').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1); } catch { return d; } };
  const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : `hace ${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}`.trim(); };
  const DOW = { 0: 'Dom', 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb' };
  const STATUS = { nuevo: 'Nuevo', preparando: 'Preparando', listo: 'Listo para recoger', en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado' };

  const state = {
    section: 'orders', settings: BOOT.settings, products: BOOT.products, orders: BOOT.active || [], lastId: BOOT.last_id || 0,
    archiveDay: BOOT.today, push: false, editing: null, week: BOOT.week,
    // Cancelados: el pedido se borra de la base; aquí sólo queda el aviso "Cancelado" hasta quitarlo
    cancelled: (() => { try { return JSON.parse(sessionStorage.getItem('donchuy.cancelados')) || []; } catch { return []; } })(),
    handled: new Set(), // pedidos que este teléfono acaba de entregar o cancelar
  };

  // =====================================================================
  //  Pedidos: sólo los que esperan, el más viejo arriba
  // =====================================================================
  const nextStep = (o) => (o.status === 'nuevo' ? { st: 'preparando', label: 'Empezar a preparar', ic: 'flame' }
    : o.status === 'preparando' ? (o.kind === 'domicilio' ? { st: 'en_camino', label: 'Salió a entregar', ic: 'moto' } : { st: 'listo', label: 'Ya está listo', ic: 'check' })
      : { st: 'entregado', label: o.kind === 'domicilio' ? 'Entregado' : 'Ya lo recogió', ic: 'check-circle' });
  const waText = (o, st = o.status) => {
    const shop = state.settings.shop_name;
    const t = { preparando: `Hola ${first(o.name)}, te escribimos de ${shop}. Recibimos tu pedido #${o.code} y ya lo estamos preparando. Total ${money(o.total)}${o.delivery_fee === null ? ' más envío' : ''}.`,
      listo: `Hola ${first(o.name)}, tu pedido #${o.code} de ${shop} ya está listo para recoger. ¡Te esperamos!`,
      en_camino: `Hola ${first(o.name)}, tu pedido #${o.code} de ${shop} va en camino. Total ${money(o.total)}${o.delivery_fee === null ? ' más envío' : ''}.`,
      nuevo: `Hola ${first(o.name)}, te escribimos de ${shop} por tu pedido #${o.code}.` };
    return t[st] || t.nuevo;
  };
  const waHref = (o, st) => `${waLink(o.phone, state.settings.whatsapp_cc || '52')}?text=${encodeURIComponent(waText(o, st))}`;
  const mapHref = (o) => (o.location ? `https://www.google.com/maps/search/?api=1&query=${o.location}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address + ', Nogales, Sonora')}`);

  // Tarjeta corta: lo importante y el siguiente paso. Al tocarla sube una hoja con todo lo del cliente.
  const itemsLine = (o) => o.items.map((x) => `${x.qty}× ${x.name}`).join(', ');
  const totalHTML = (o) => `${money(o.total)}${o.delivery_fee === null ? ' <small>+ envío</small>' : ''}`;
  function orderCard(o) {
    const n = nextStep(o);
    return `<article class="ocard oc-mini st-${o.status}" data-oid="${o.id}" tabindex="0" aria-label="Pedido de ${esc(o.name)}">
      <div class="oc-top"><span class="oc-kind ${o.kind}">${icon(o.kind === 'domicilio' ? 'moto' : 'bag', 14)} ${o.kind === 'domicilio' ? 'Envío a domicilio' : 'Para recoger'}</span>
        <span class="oc-time" data-ago="${esc(o.created_at)}">${esc(timeOf(o.created_at))} · ${esc(ago(o.created_at))}</span></div>
      <div class="oc-name"><b>${esc(o.name)}</b><span class="oc-st">${esc(STATUS[o.status])}</span></div>
      <div class="oc-sum"><span>${esc(itemsLine(o))}</span><b>${totalHTML(o)}</b></div>
      <div class="oc-row">
        <button class="btn btn-primary" type="button" data-st="${n.st}">${icon(n.ic, 16)} ${n.label}</button>
        <button class="btn oc-more" type="button" data-more aria-label="Ver detalles">${icon('chevron-up', 18)}</button>
      </div></article>`;
  }
  /** Hoja que sube desde abajo con toda la información del pedido y del cliente. */
  function openOrder(o) {
    const n = nextStep(o);
    const f = o.delivery_fee;
    const m = UI.overlay({
      title: esc(o.name),
      className: 'order-sheet',
      body: `<div class="os">
        <div class="oc-top"><span class="oc-kind ${o.kind}">${icon(o.kind === 'domicilio' ? 'moto' : 'bag', 14)} ${o.kind === 'domicilio' ? 'Envío a domicilio' : 'Para recoger'}</span>
          <span class="oc-time">${esc(timeOf(o.created_at))} · ${esc(STATUS[o.status])}</span></div>
        <div class="os-contact"><span>${icon('phone', 15)} ${esc(phoneFmt(o.phone))}</span><span class="os-code">#${esc(o.code)}</span></div>
        <ul class="oc-items">${o.items.map((x) => `<li><b>${x.qty}×</b><span>${esc(x.name)}${x.unit ? ` <small>(${esc(x.unit)})</small>` : ''}</span><em>${money(x.total)}</em></li>`).join('')}</ul>
        ${o.kind === 'domicilio' ? `<a class="oc-addr" href="${esc(mapHref(o))}" target="_blank" rel="noopener">${icon('map-pin', 15)}<span>${esc(o.address)}${o.address_ref ? `<small>${esc(o.address_ref)}</small>` : ''}</span>${icon('external', 14)}</a>` : ''}
        ${o.notes ? `<p class="oc-notes">${icon('message', 14)} ${esc(o.notes)}</p>` : ''}
        <dl class="os-tot">
          ${o.kind === 'domicilio' ? `<div><dt>Pedido</dt><dd>${money(o.subtotal)}</dd></div><div><dt>Envío</dt><dd>${f === null ? 'Por confirmar' : f ? money(f) : 'Gratis'}</dd></div>` : ''}
          <div class="tot"><dt>Total</dt><dd>${totalHTML(o)}</dd></div>
        </dl>
        <div class="oc-actions">
          <button class="btn btn-primary btn-block" type="button" data-st="${n.st}">${icon(n.ic, 16)} ${n.label}</button>
          <div class="row2">
            ${UI.waBtn(waHref(o), 'WhatsApp', '', '')}
            <a class="btn" href="tel:${esc(digits(o.phone))}">${icon('phone', 15)} Llamar</a>
          </div>
          <button class="btn btn-ghost btn-block oc-cancel" type="button" data-st="cancelado">Cancelar pedido</button>
        </div></div>`,
    });
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-st]');
      if (!b) return;
      m.close();
      setTimeout(() => setStatus(o, b.dataset.st, null), 260);
    });
  }  // Filtro deslizable: Nuevos · Preparando · Listos · En camino
  const FILTERS = [['nuevo', 'Nuevos'], ['preparando', 'Preparando'], ['listo', 'Listos'], ['en_camino', 'En camino']];
  let ofilter = 'nuevo';
  const inFilter = (o, f = ofilter) => o.status === f;
  function renderFilter() {
    const bar = $('#ordersFilter');
    const n = (f) => state.orders.filter((o) => inFilter(o, f)).length;
    if (!bar.children.length) {
      // Abre en el primer grupo que tenga pedidos (Nuevos si hay)
      ofilter = (FILTERS.find(([f]) => n(f)) || FILTERS[0])[0];
      bar.innerHTML = FILTERS.map(([f, l]) => `<button type="button" role="tab" data-of="${f}" class="${f === ofilter ? 'on' : ''}" aria-selected="${f === ofilter}">${l}<small></small></button>`).join('');
    }
    $$('[data-of]', bar).forEach((b) => { const c = n(b.dataset.of); b.querySelector('small').textContent = c || ''; });
  }
  $('#ordersFilter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-of]');
    if (!b || b.dataset.of === ofilter) return;
    const bar = $('#ordersFilter'), from = $('[data-of].on', bar);
    ofilter = b.dataset.of;
    $$('[data-of]', bar).forEach((x) => x.setAttribute('aria-selected', x === b));
    UI.slidePill(bar, from, b);
    renderOrders();
    const box = $('#ordersList');
    if (!reduceMotion) box.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
  });
  function renderOrders() {
    const box = $('#ordersList');
    renderFilter();
    const list = state.orders.filter((o) => inFilter(o));
    const all = state.orders.length;
    $('#ordersCount').textContent = all ? `${all} ${all === 1 ? 'pedido en curso' : 'pedidos en curso'}` : '';
    const gone = state.cancelled.map((c) => `<div class="ocard cancelled" data-cid="${c.id}"><span class="oc-x">${icon('ban', 15)} Cancelado</span>`
      + `<span class="t"><b>${esc(c.name)}</b><small>#${esc(c.code)} · ${money(c.total)} · ${c.by === 'cliente' ? 'lo canceló el cliente' : 'cancelado aquí'}</small></span>`
      + `<button class="icon-btn sm" type="button" data-dismiss="${c.id}" aria-label="Quitar">${icon('x', 15)}</button></div>`).join('');
    box.innerHTML = gone + (list.length ? list.map(orderCard).join('')
      : state.orders.length ? `<div class="empty-state">${icon('bag', 28)}<b>Nada en ${esc(FILTERS.find((x) => x[0] === ofilter)[1].toLowerCase())}</b><small>Aquí aparecen cuando cambien a ese estado.</small></div>`
      : `<div class="empty-state">${icon('bag', 28)}<b>Sin pedidos por ahora</b><small>Aquí aparecen los pedidos nuevos, el más viejo arriba. Los entregados se van al Historial.</small></div>`);
    const badge = $('#navBadge');
    const nuevos = state.orders.filter((o) => o.status === 'nuevo').length;
    badge.hidden = !nuevos;
    badge.textContent = nuevos > 99 ? '99+' : nuevos;
    paintShopState();
  }
  function addCancelled(o, by) {
    if (state.cancelled.some((c) => c.id === o.id)) return;
    state.cancelled.unshift({ id: o.id, name: o.name, code: o.code, total: o.total, by });
    state.cancelled = state.cancelled.slice(0, 20);
    try { sessionStorage.setItem('donchuy.cancelados', JSON.stringify(state.cancelled)); } catch { /* sin almacenamiento */ }
  }
  function paintShopState() {
    const s = state.settings;
    const el = $('#shopState');
    const accepting = s.accepting === '1';
    el.className = 'shop-state ' + (accepting && BOOT.open ? 'on' : 'off');
    el.innerHTML = `<i></i>${!accepting ? 'Pedidos en línea en pausa' : BOOT.open ? 'Abierto · recibiendo pedidos' : 'Cerrado · fuera de horario'}`;
  }
  // Cada minuto se actualiza el "hace X min"
  setInterval(() => $$('[data-ago]').forEach((x) => { x.textContent = `${timeOf(x.dataset.ago)} · ${ago(x.dataset.ago)}`; }), 60000);

  let loadSeq = 0;
  async function loadOrders({ silent = true } = {}) {
    const seq = ++loadSeq;
    try {
      const d = await api('/api/admin/orders');
      if (seq !== loadSeq) return;
      const fresh = d.active.filter((o) => o.id > state.lastId);
      const ids = new Set(d.active.map((o) => o.id));
      state.orders.filter((o) => !ids.has(o.id) && !state.handled.has(o.id)).forEach((o) => {
        addCancelled(o, 'cliente');
        toast(`Pedido cancelado por el cliente · ${o.name}`, 'accent', 8000);
      });
      state.orders = d.active;
      if (state.lastId && fresh.length) {
        fresh.forEach((o) => toast(`Nuevo pedido · ${o.name} · ${money(o.total)}`, 'accent', 8000));
        navigator.vibrate?.([120, 80, 120]);
        if (document.hidden && !state.push) UI.notify('Nuevo pedido', `${fresh[0].name} · ${money(fresh[0].total)}`, 'pedido-' + fresh[0].id);
      }
      state.lastId = Math.max(state.lastId, d.last_id || 0);
      if (state.section === 'orders') renderOrders();
      fresh.forEach((o) => $(`[data-oid="${o.id}"]`)?.classList.add('is-new'));
    } catch (err) { if (!silent) toast(err.message, 'error'); }
  }
  setInterval(() => { if ((!document.hidden || UI.notifyOn()) && UI.openCount === 0) loadOrders(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadOrders(); });

  $('#ordersList').addEventListener('click', async (e) => {
    const dm = e.target.closest('[data-dismiss]');
    if (dm) {
      state.cancelled = state.cancelled.filter((c) => c.id !== +dm.dataset.dismiss);
      try { sessionStorage.setItem('donchuy.cancelados', JSON.stringify(state.cancelled)); } catch { /* sin almacenamiento */ }
      const row = dm.closest('.ocard');
      if (reduceMotion) renderOrders(); else row.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(30%)' }], { duration: 220, easing: 'ease-in' }).onfinish = renderOrders;
      return;
    }
    const card = e.target.closest('[data-oid]');
    const o = card && state.orders.find((x) => x.id === +card.dataset.oid);
    if (!o) return;
    const b = e.target.closest('[data-st]');
    if (b) return setStatus(o, b.dataset.st, b);
    if (!e.target.closest('a')) openOrder(o);
  });
  $('#ordersList').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('.ocard[data-oid]')) return;
    const o = state.orders.find((x) => x.id === +e.target.dataset.oid);
    if (o) openOrder(o);
  });
  async function setStatus(o, st, b) {
    const card = $(`#ordersList [data-oid="${o.id}"]`);
    if (st === 'cancelado' && !(await confirmDialog(`El pedido de ${o.name} se cancela y se borra. No se puede deshacer.`, { title: '¿Cancelar el pedido?', ok: 'Sí, cancelar', danger: true }))) return;
    if (b) b.disabled = true;
    const prev = o.status;
    try {
      const r = await api(`/api/admin/orders/${o.id}/status`, { body: { status: st } });
      const done = st === 'entregado' || st === 'cancelado';
      if (done) state.handled.add(o.id);
      const undo = { label: 'Deshacer', run: async () => { await api(`/api/admin/orders/${o.id}/status`, { body: { status: prev } }).catch((er) => toast(er.message, 'error')); loadOrders(); } };
      if (done) {
        // Se va al archivo con una salida suave
        const h = card?.offsetHeight || 0;
        const finish = () => { state.orders = state.orders.filter((x) => x.id !== o.id); if (st === 'cancelado') addCancelled(o, 'negocio'); renderOrders(); };
        if (reduceMotion || !card) finish();
        else card.animate([{ opacity: 1, transform: 'none', height: h + 'px' }, { opacity: 0, transform: 'translateX(40%)', height: h + 'px', offset: 0.55 }, { opacity: 0, transform: 'translateX(40%)', height: '0px', marginBottom: '-12px' }], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = finish;
        if (st === 'entregado') { toast('Entregado · se guardó en el Historial', 'ok', 6000, undo); fetchArchive(BOOT.today).catch(() => {}); } else toast('Pedido cancelado y borrado', 'ok', 5000);
      } else {
        Object.assign(o, r.order);
        // Sale de este grupo con la misma salida suave y pasa al de su nuevo estado
        const h = card?.offsetHeight || 0;
        if (reduceMotion || !card) renderOrders();
        else card.animate([{ opacity: 1, transform: 'none', height: h + 'px' }, { opacity: 0, transform: 'translateX(40%)', height: h + 'px', offset: 0.55 }, { opacity: 0, transform: 'translateX(40%)', height: '0px', marginBottom: '-12px' }], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = renderOrders;
        // Avisar al cliente por WhatsApp del nuevo estado
        toast(`${first(o.name)} · ${STATUS[st]}`, 'ok', 7000, { label: 'Avisar por WhatsApp', run: () => window.open(waHref(o, st), '_blank') });
      }
    } catch (err) { toast(err.message, 'error', 5000); if (b) b.disabled = false; }
  }

  // =====================================================================
  //  Menú
  // =====================================================================
  const ph = (p) => `<span class="mph">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : icon('utensils', 20)}</span>`;
  /** Secciones del menú en su orden (Ajustes) más las que traigan los productos. */
  function sectionList() {
    let saved = [];
    try { saved = JSON.parse(state.settings.sections || '[]'); } catch { saved = []; }
    const out = Array.isArray(saved) ? saved.filter(Boolean) : [];
    state.products.forEach((p) => { if (p.category && !out.includes(p.category)) out.push(p.category); });
    return out;
  }
  // Exactamente como lo ve el cliente (casillas o lista, por secciones).
  // Mantén presionado un producto para arrastrarlo; tócalo para editarlo.
  const VIEW_KEY = 'donchuy.vista';
  const view = 'grid';
  // Píldoras con foto redonda (igual que el cliente): filtran qué sección se ve
  let pcat = '';
  const secPhotos = () => { try { return JSON.parse(state.settings.section_photos || '{}') || {}; } catch { return {}; } };
  const secPh = (name, sp = secPhotos()) => (sp[name] ? `<img src="${esc(sp[name])}" alt="" loading="lazy">` : icon('utensils', 15));
  function renderMenu() {
    const secs = sectionList();
    if (pcat && !secs.includes(pcat)) pcat = '';
    const sp = secPhotos();
    const pill = (name, label, img) => `<button type="button" class="cpill ${pcat === name ? 'on' : ''}" data-pcat="${esc(name)}"><span class="cpill-ph">${img}</span><span>${esc(label)}</span></button>`;
    const pills = secs.length > 1 ? `<div class="cpills" role="group" aria-label="Secciones">${pill('', 'Todo', `<img class="cpill-logo" src="${UI.BASE}/assets/img/logo.webp" alt="">`)}${secs.map((s) => pill(s, s, secPh(s, sp))).join('')}</div>` : '';
    const loose = state.products.filter((p) => !p.category);
    const card = (p) => `<div class="mi pcard ${p.available ? '' : 'off'}" data-pid="${p.id}" data-edit="${p.id}" role="button" tabindex="0">${ph(p)}
        <span class="t"><b>${esc(p.name)}</b>${p.description ? `<small class="d">${esc(p.description)}</small>` : ''}<span class="pr">${money(p.price)}${p.unit ? ` <small>/ ${esc(p.unit)}</small>` : ''}</span></span>
        ${p.available ? '' : '<span class="tag sold">Agotado</span>'}</div>`;
    const block = (name, list, fixed) => `<section class="msec2" data-sec="${esc(name)}" ${pcat && pcat !== name ? 'hidden' : ''}>
        <div class="mcat-row"><div class="mcat">${fixed ? 'Sin sección' : `<span class="mcat-ph">${secPh(name, sp)}</span>${esc(name)}`}</div>
          ${fixed ? '' : `<button class="icon-btn sm" type="button" data-secmenu="${esc(name)}" aria-label="Opciones de ${esc(name)}">${icon('more-h', 16)}</button>`}</div>
        <div class="mgrid ${view}" data-list="${esc(name)}">${list.map(card).join('')}</div>
        ${list.length ? '' : '<p class="msec-empty">Sin productos todavía</p>'}
        ${fixed ? '' : `<button class="msec-add" type="button" data-newp="${esc(name)}">${icon('plus', 15)} Agregar producto a ${esc(name)}</button>`}
      </section>`;
    $('#menuList').innerHTML = `<p class="menu-note">Mantén presionado un producto para moverlo</p>`
      + pills
      + ((loose.length ? block('', loose, true) : '') + secs.map((s) => block(s, state.products.filter((p) => p.category === s), false)).join('')
        || `<div class="empty-state">${icon('utensils', 28)}<b>Tu menú está vacío</b><small>Agrega una sección (por ejemplo "Carnitas") y luego sus productos con precio y foto.</small></div>`);
  }
  /** Guarda el orden que quedó en pantalla: productos con su sección y el orden de las secciones. */
  async function saveMenuOrder() {
    const items = [], sections = [];
    $$('#menuList [data-sec]').forEach((sec) => {
      const name = sec.dataset.sec;
      if (name) sections.push(name);
      $$('.pcard', sec).forEach((el) => items.push({ id: +el.dataset.pid, category: name }));
    });
    const byId = new Map(state.products.map((p) => [p.id, p]));
    state.products = items.map((x, i) => Object.assign(byId.get(x.id), { category: x.category, sort: i + 1 }));
    state.settings.sections = JSON.stringify(sections);
    try {
      const r = await api('/api/admin/products/order', { body: { items, sections } });
      state.products = r.products;
      state.settings = r.settings;
    } catch (err) { toast(err.message, 'error'); }
    renderMenu();
  }

  // ---------- Arrastrar productos (también en casillas): mantener presionado y mover ----------
  let drag = null, justDragged = false;
  // Mientras se arrastra, la pantalla no se desplaza con el dedo
  document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  function beginDrag(el, x, y) {
    const r = el.getBoundingClientRect();
    const hole = document.createElement('div');
    hole.className = 'mi drag-hole';
    hole.style.height = r.height + 'px';
    el.after(hole);
    Object.assign(el.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 300, pointerEvents: 'none', margin: 0 });
    el.classList.add('dragging');
    navigator.vibrate?.(20);
    drag = { el, hole, dx: x - r.left, dy: y - r.top, x, y, raf: 0 };
  }
  function moveDrag(x, y) {
    drag.x = x; drag.y = y;
    cancelAnimationFrame(drag.raf);
    drag.raf = requestAnimationFrame(() => {
      const { el, hole } = drag;
      el.style.left = x - drag.dx + 'px';
      el.style.top = y - drag.dy + 'px';
      const under = document.elementFromPoint(x, y);
      const sec = under?.closest('[data-sec]');
      const list = sec ? $('[data-list]', sec) : null;
      if (list) {
        $('.msec-empty', sec)?.remove();
        const kids = $$('.pcard', list).filter((k) => k !== el);
        const grid = list.classList.contains('grid');
        const before = kids.find((k) => {
          const b = k.getBoundingClientRect();
          return grid ? y < b.top || (y <= b.bottom && x < b.left + b.width / 2) : y < b.top + b.height / 2;
        });
        const moved = before ? before.previousElementSibling !== hole : list.lastElementChild !== hole;
        if (moved) flip(() => { if (before) before.before(hole); else list.appendChild(hole); });
      }
      const edge = 90;
      if (y < edge) scrollBy(0, -10); else if (y > innerHeight - edge - 70) scrollBy(0, 10);
    });
  }
  /** Los productos se recorren suave a su nuevo lugar (FLIP), como los íconos al acomodar el celular. */
  function flip(mutate) {
    const cards = $$('#menuList .pcard').filter((k) => k !== drag?.el);
    const was = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
    mutate();
    if (reduceMotion) return;
    cards.forEach((c) => {
      const a = was.get(c), b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2, .9, .25, 1)' });
    });
  }
  function endDrag() {
    const { el, hole } = drag;
    cancelAnimationFrame(drag.raf);
    const from = el.getBoundingClientRect();
    hole.replaceWith(el);
    el.removeAttribute('style');
    el.classList.remove('dragging');
    // Se acomoda volando a su lugar en vez de brincar
    const to = el.getBoundingClientRect();
    if (!reduceMotion) el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(1.04)`, boxShadow: '0 16px 36px rgba(0,0,0,.22)' }, { transform: 'none', boxShadow: '0 0 0 rgba(0,0,0,0)' }], { duration: 320, easing: 'cubic-bezier(.2, .9, .25, 1)' });
    drag = null;
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 250);
    saveMenuOrder();
  }
  // Mantener presionado ~0.35 s sin mover = empieza a arrastrar; si se mueve antes, es desplazar la pantalla
  let press = null;
  $('#menuList').addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.pcard');
    if (!el || e.button > 0) return;
    const sx = e.clientX, sy = e.clientY;
    press = { el, sx, sy, id: e.pointerId, timer: setTimeout(() => { if (press) { beginDrag(el, press.lx ?? sx, press.ly ?? sy); press = null; } }, 350) };
  });
  addEventListener('pointermove', (e) => {
    if (drag) { e.preventDefault(); moveDrag(e.clientX, e.clientY); return; }
    if (press) {
      press.lx = e.clientX; press.ly = e.clientY;
      if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) > 8) { clearTimeout(press.timer); press = null; }
    }
  }, { passive: false });
  const release = () => { if (press) { clearTimeout(press.timer); press = null; } if (drag) endDrag(); };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  $('#menuList').addEventListener('contextmenu', (e) => { if (e.target.closest('.pcard')) e.preventDefault(); });
  /** Nombre de sección (nueva o cambiar nombre). */
  function askSection(title, value = '') {
    return new Promise((resolve) => {
      const m = UI.overlay({
        title,
        body: `<label class="field"><span>Nombre de la sección</span><input data-secname maxlength="30" value="${esc(value)}" placeholder="Ej. Chicharrones"></label>`,
        footer: '<button class="btn btn-ghost" type="button" data-close>Cancelar</button><span class="spacer"></span><button class="btn btn-primary" type="button" data-secok>Guardar</button>',
      });
      const inp = $('[data-secname]', m.el);
      const ok = () => { const v = inp.value.trim(); if (!v) return toast('Escribe el nombre de la sección.', 'error'); resolve(v); m.close(); };
      $('[data-secok]', m.el).addEventListener('click', ok);
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ok(); });
      m.onClose = () => resolve(null);
    });
  }
  $('[data-section="menu"]').addEventListener('click', async (e) => {
    if (e.target.closest('[data-newsec]')) {
      const name = await askSection('Nueva sección');
      if (!name) return;
      if (sectionList().includes(name)) return toast('Ya existe una sección con ese nombre.', 'error');
      state.settings.sections = JSON.stringify([...sectionList(), name]);
      renderMenu();
      saveMenuOrder();
      toast(`Sección "${name}" agregada`);
      $(`[data-sec="${CSS.escape(name)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const np = e.target.closest('[data-newp]');
    if (np) return openProduct(null, np.dataset.newp || '');
    const sm = e.target.closest('[data-secmenu]');
    if (sm) {
      const name = sm.dataset.secmenu;
      const rename = async () => {
        const nn = await askSection('Cambiar nombre', name);
        if (!nn || nn === name) return;
        if (sectionList().includes(nn)) return toast('Ya existe una sección con ese nombre.', 'error');
        state.settings.sections = JSON.stringify(sectionList().map((s) => (s === name ? nn : s)));
        state.products.forEach((p) => { if (p.category === name) p.category = nn; });
        renderMenu();
        saveMenuOrder();
        if (secPhotos()[name]) api('/api/admin/section-photo', { body: { rename: { from: name, to: nn } } }).then((r) => { state.settings = r.settings; renderMenu(); }).catch(() => {});
      };
      const remove = async () => {
        const n = state.products.filter((p) => p.category === name).length;
        if (n && !(await confirmDialog(`Sus ${n} ${n === 1 ? 'producto pasa' : 'productos pasan'} a "Sin sección".`, { title: `¿Eliminar "${name}"?`, ok: 'Eliminar', danger: true }))) return;
        state.settings.sections = JSON.stringify(sectionList().filter((s) => s !== name));
        state.products.forEach((p) => { if (p.category === name) p.category = ''; });
        renderMenu();
        saveMenuOrder();
        if (secPhotos()[name]) api('/api/admin/section-photo', { body: { name, remove: true } }).then((r) => { state.settings = r.settings; renderMenu(); }).catch(() => {});
      };
      const hasPh = !!secPhotos()[name];
      const photo = () => {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*'; inp.className = 'file-hide';
        document.body.appendChild(inp);
        inp.addEventListener('change', async () => {
          const file = inp.files[0];
          inp.remove();
          if (!file || !file.type.startsWith('image/')) return;
          const url = await cropImage(file, { size: 320 });
          if (!url) return;
          try { const r = await api('/api/admin/section-photo', { body: { name, photo: url } }); state.settings = r.settings; renderMenu(); toast(`Foto de "${name}" guardada`); } catch (err) { toast(err.message, 'error', 5000); }
        });
        inp.click();
      };
      const unphoto = async () => {
        try { const r = await api('/api/admin/section-photo', { body: { name, remove: true } }); state.settings = r.settings; renderMenu(); toast('Foto quitada'); } catch (err) { toast(err.message, 'error', 5000); }
      };
      const opts = [{ label: hasPh ? 'Cambiar foto' : 'Poner foto', value: 'f', icon: 'camera' }];
      if (hasPh) opts.push({ label: 'Quitar foto', value: 'q', icon: 'x' });
      opts.push({ label: 'Cambiar nombre', value: 'r', icon: 'pencil' }, { label: 'Eliminar sección', value: 'd', icon: 'trash', danger: true });
      UI.popList(sm, opts, null, (it) => ({ f: photo, q: unphoto, r: rename, d: remove })[it.value](), { menu: true });
      return;
    }
    const pc = e.target.closest('[data-pcat]');
    if (pc) {
      if (pc.dataset.pcat === pcat) return;
      const group = pc.closest('.cpills'), from = $('.cpill.on', group);
      pcat = pc.dataset.pcat;
      UI.slidePill(group, from, pc);
      $$('#menuList [data-sec]').forEach((s) => { s.hidden = !!pcat && s.dataset.sec !== pcat; });
      if (!reduceMotion) $$('#menuList [data-sec]:not([hidden])').forEach((s) => s.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' }));
      return;
    }
    const ed = e.target.closest('[data-edit]');
    if (ed && !justDragged) return openProduct(state.products.find((p) => p.id === +ed.dataset.edit));
  });
  $('[data-section="menu"]').addEventListener('change', async (e) => {
    const av = e.target.closest('[data-avail]');
    if (!av) return;
    const p = state.products.find((x) => x.id === +av.dataset.avail);
    try {
      const r = await api(`/api/admin/products/${p.id}/available`, { body: { available: av.checked } });
      Object.assign(p, r.product);
      renderMenu();
      toast(av.checked ? `${p.name} disponible` : `${p.name} marcado como agotado`);
    } catch (err) { av.checked = !av.checked; toast(err.message, 'error'); }
  });
  /** Producto: apartado a pantalla completa (foto con recorte, nombre, precio…). */
  function openProduct(p, section = '') {
    state.editing = { p, photo: null, remove: false, src: null };
    const secs = sectionList();
    const cat = p ? p.category : section;
    $('#prodHead').innerHTML = `<button class="icon-btn line" type="button" data-pback aria-label="Volver al menú">${icon('arrow-left')}</button>
      <div><h1>${p ? 'Editar producto' : 'Nuevo producto'}</h1><p>${p ? esc(p.name) : 'Se agrega al final del menú'}</p></div>`;
    $('#prodBody').innerHTML = `<form class="enter" id="pForm" autocomplete="off" novalidate>
      <div class="card panel form">
        <button class="pphoto" type="button" data-pphoto aria-label="Foto del producto">${p?.photo ? `<img src="${esc(p.photo)}" alt=""><span class="ph-edit">${icon('crop', 14)} Editar</span>` : `<span>${icon('image', 30)}<small>Sin foto</small></span>`}</button>
        <div class="chips center">
          <label class="btn btn-sm btn-primary" for="pFile">${icon('camera', 14)} <span data-plbl>${p?.photo ? 'Cambiar foto' : 'Agregar foto'}</span></label>
          <button type="button" class="btn btn-sm" data-prm ${p?.photo ? '' : 'hidden'}>${icon('trash', 14)} Quitar</button>
          <input type="file" accept="image/*" id="pFile" class="file-hide">
        </div>

      </div>
      <div class="card panel form">
        <label class="field"><span>Nombre</span><input name="name" maxlength="60" value="${esc(p?.name || '')}" placeholder="Ej. Kilo de maciza"></label>
        <label class="field"><span>Descripción <small>(opcional)</small></span><input name="description" maxlength="200" value="${esc(p?.description || '')}" placeholder="Ej. Incluye salsa, verdura y limones"></label>
        <div class="grid-2">
          <label class="field"><span>Precio</span><input name="price" inputmode="decimal" maxlength="9" value="${p ? esc(p.price) : ''}" placeholder="$"></label>
          <label class="field"><span>Se vende por</span><input name="unit" maxlength="30" value="${esc(p?.unit || '')}" placeholder="Ej. kilo"></label>
        </div>
        <label class="field"><span>Sección</span><select name="category"><option value="" ${cat ? '' : 'selected'}>Sin sección</option>${secs.map((s) => `<option value="${esc(s)}" ${s === cat ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
        <label class="switch"><input type="checkbox" name="available" ${!p || p.available ? 'checked' : ''}><i></i>Disponible para pedir</label>
      </div>
      <div class="panel-foot">
        ${p ? `<button class="btn btn-ghost danger-t" type="button" data-pdel>${icon('trash', 15)} Eliminar</button>` : '<button class="btn" type="button" data-pback>Cancelar</button>'}
        <span class="spacer"></span>
        <button class="btn btn-primary" type="submit" data-psave>${p ? 'Guardar cambios' : 'Agregar al menú'}</button>
      </div></form>`;
    const f = $('#pForm');
    enhanceCombo(f.unit, ['kilo', 'medio kilo', 'pieza', 'orden', 'orden de 5', 'litro', 'paquete'], '');
    enhanceSelects(f);
    f.price.addEventListener('input', () => { f.price.value = f.price.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); });
    const showPhoto = (url) => {
      $('[data-pphoto]').innerHTML = url ? `<img src="${url}" alt=""><span class="ph-edit">${icon('crop', 14)} Editar</span>` : `<span>${icon('image', 30)}<small>Sin foto</small></span>`;
      $('[data-plbl]').textContent = url ? 'Cambiar foto' : 'Agregar foto';
      $('[data-prm]').hidden = !url;
    };
    const frame = async (src) => {
      const url = await cropImage(src);
      if (!url) return;
      state.editing.photo = url;
      state.editing.remove = false;
      showPhoto(url);
    };
    $('#pFile').addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      ev.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) return toast('Elige una imagen (JPG, PNG o WebP).', 'error');
      state.editing.src = file; // la foto completa, para volver a encuadrarla
      frame(file);
    });
    // Tocar la foto (o "Encuadrar") la vuelve a abrir para acomodarla
    const reframe = () => {
      const src = state.editing.src || (!state.editing.remove && p?.photo);
      if (src) frame(src); else $('#pFile').click();
    };
    $('[data-pphoto]').addEventListener('click', reframe);
    $('[data-prm]').addEventListener('click', () => {
      state.editing.photo = null;
      state.editing.src = null;
      state.editing.remove = true;
      showPhoto('');
    });    $$('[data-pback]').forEach((x) => x.addEventListener('click', () => showSection('menu')));
    $('[data-pdel]')?.addEventListener('click', async () => {
      if (!(await confirmDialog(`"${p.name}" se quita del menú.`, { title: '¿Eliminar producto?', ok: 'Eliminar', danger: true }))) return;
      try {
        await api(`/api/admin/products/${p.id}/delete`, { body: {} });
        state.products = state.products.filter((x) => x.id !== p.id);
        showSection('menu');
        toast('Producto eliminado');
      } catch (err) { toast(err.message, 'error'); }
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = f.name.value.trim(), price = parseFloat(f.price.value);
      if (!name) return toast('Escribe el nombre del producto.', 'error');
      if (!(price >= 0)) return toast('Escribe el precio.', 'error');
      const btn = $('[data-psave]');
      btn.disabled = true;
      btn.textContent = state.editing.photo ? 'Subiendo foto…' : 'Guardando…';
      try {
        const r = await api('/api/admin/products', {
          body: { id: p?.id || 0, name, price, description: f.description.value, unit: f.unit.value, category: f.category.value, available: f.available.checked, photo: state.editing.photo || '', remove_photo: state.editing.remove },
        });
        const i = state.products.findIndex((x) => x.id === r.product.id);
        if (i >= 0) state.products[i] = r.product; else state.products.push(r.product);
        showSection('menu');
        toast(p ? 'Producto guardado' : 'Producto agregado al menú');
      } catch (err) { toast(err.message, 'error', 5000); btn.disabled = false; btn.textContent = p ? 'Guardar cambios' : 'Agregar al menú'; }
    });
    showSection('product');
  }

  // =====================================================================
  //  Recorte en cuadro: arrastrar para mover, pellizcar (o la barra) para acercar
  // =====================================================================
  /** src: un archivo recién elegido o la dirección de una foto ya guardada (para volver a encuadrarla). */
  function cropImage(src, { size = 900 } = {}) {
    return new Promise((resolve) => {
      const isFile = src instanceof Blob;
      const url = isFile ? URL.createObjectURL(src) : src;
      const img = new Image();
      if (!isFile) img.crossOrigin = 'anonymous';
      img.onerror = () => { if (isFile) URL.revokeObjectURL(url); toast('No se pudo abrir esa imagen.', 'error'); resolve(null); };
      img.onload = () => {
        const wrap = document.createElement('div');
        wrap.className = 'crop-screen';
        wrap.innerHTML = `<header class="crop-head"><button class="icon-btn" type="button" data-cx aria-label="Cancelar">${icon('x', 20)}</button><b>Encuadra la foto</b><span></span></header>
          <div class="crop-stage"><div class="crop-frame"><img alt="" draggable="false"></div></div>
          <div class="crop-tools">
            <div class="crop-zoom">${icon('zoom-out', 16)}<input type="range" min="1" max="4" step="0.01" value="1" aria-label="Acercar">${icon('zoom-in', 16)}</div>
            <p>Arrastra para mover · pellizca para acercar</p>
            <div class="row2"><button class="btn btn-xl" type="button" data-cx>Cancelar</button><button class="btn btn-primary btn-xl" type="button" data-cok>${icon('crop', 16)} Usar foto</button></div>
          </div>`;
        document.body.appendChild(wrap);
        requestAnimationFrame(() => wrap.classList.add('open'));
        const frame = $('.crop-frame', wrap), pic = $('img', frame), zoomEl = $('input', wrap);
        pic.src = url;
        let F = 0, base = 1, z = 1, tx = 0, ty = 0;
        const layout = () => {
          F = frame.clientWidth;
          base = Math.max(F / img.naturalWidth, F / img.naturalHeight); // la foto siempre cubre el cuadro
          paint();
        };
        const clamp = () => {
          const w = img.naturalWidth * base * z, h = img.naturalHeight * base * z;
          tx = Math.max(-(w - F) / 2, Math.min((w - F) / 2, tx));
          ty = Math.max(-(h - F) / 2, Math.min((h - F) / 2, ty));
        };
        const paint = () => {
          clamp();
          pic.style.width = img.naturalWidth * base * z + 'px';
          pic.style.height = img.naturalHeight * base * z + 'px';
          pic.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`;
          zoomEl.value = z;
        };
        const setZoom = (nz, cx = 0, cy = 0) => {
          nz = Math.max(1, Math.min(4, nz));
          // acercar hacia el punto tocado
          tx = cx - ((cx - tx) * nz) / z;
          ty = cy - ((cy - ty) * nz) / z;
          z = nz;
          paint();
        };
        layout();
        addEventListener('resize', layout);
        const pts = new Map();
        let start = null;
        const stage = $('.crop-stage', wrap);
        const rel = (e) => { const r = frame.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
        stage.addEventListener('pointerdown', (e) => {
          stage.setPointerCapture(e.pointerId);
          pts.set(e.pointerId, rel(e));
          start = { tx, ty, z, pts: new Map([...pts].map(([k, v]) => [k, { ...v }])) };
        });
        stage.addEventListener('pointermove', (e) => {
          if (!pts.has(e.pointerId) || !start) return;
          pts.set(e.pointerId, rel(e));
          const now = [...pts.values()], was = [...pts.keys()].map((k) => start.pts.get(k)).filter(Boolean);
          if (now.length === 1 && was.length === 1) {
            tx = start.tx + now[0].x - was[0].x;
            ty = start.ty + now[0].y - was[0].y;
            paint();
          } else if (now.length >= 2 && was.length >= 2) {
            const d0 = Math.hypot(was[0].x - was[1].x, was[0].y - was[1].y) || 1;
            const d1 = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y);
            const m0 = { x: (was[0].x + was[1].x) / 2, y: (was[0].y + was[1].y) / 2 }, m1 = { x: (now[0].x + now[1].x) / 2, y: (now[0].y + now[1].y) / 2 };
            const nz = Math.max(1, Math.min(4, start.z * (d1 / d0)));
            tx = m1.x - ((m0.x - start.tx) * nz) / start.z;
            ty = m1.y - ((m0.y - start.ty) * nz) / start.z;
            z = nz;
            paint();
          }
        });
        const up = (e) => { pts.delete(e.pointerId); start = { tx, ty, z, pts: new Map([...pts].map(([k, v]) => [k, { ...v }])) }; };
        stage.addEventListener('pointerup', up);
        stage.addEventListener('pointercancel', up);
        stage.addEventListener('wheel', (e) => { e.preventDefault(); const p = rel(e); setZoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), p.x, p.y); }, { passive: false });
        zoomEl.addEventListener('input', () => setZoom(+zoomEl.value));
        const close = (val) => {
          removeEventListener('resize', layout);
          wrap.classList.remove('open');
          setTimeout(() => { wrap.remove(); if (isFile) URL.revokeObjectURL(url); }, 280);
          resolve(val);
        };
        $$('[data-cx]', wrap).forEach((b) => b.addEventListener('click', () => close(null)));
        $('[data-cok]', wrap).addEventListener('click', () => {
          const k = base * z;
          const sw = F / k, sx = img.naturalWidth / 2 + (-F / 2 - tx) / k, sy = img.naturalHeight / 2 + (-F / 2 - ty) / k;
          const c = document.createElement('canvas');
          c.width = c.height = size;
          const g = c.getContext('2d');
          g.fillStyle = '#fff';
          g.fillRect(0, 0, size, size);
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, sx, sy, sw, sw, 0, 0, size, size);
          close(c.toDataURL('image/jpeg', 0.85));
        });
      };
      img.src = url;
    });
  }

  // =====================================================================
  //  Archivo: lo entregado y cancelado de cada día, con lo vendido
  // =====================================================================
  // Lo de cada día se guarda en memoria: al volver a abrir ya está ahí (sin parpadeo) y se actualiza en silencio
  const archCache = {};
  async function fetchArchive(day) {
    const d = await api('/api/admin/archive?day=' + day);
    archCache[d.day] = d;
    return d;
  }
  async function renderArchive() {
    const day = state.archiveDay;
    const cached = archCache[day];
    if (cached) paintArchive(cached);
    try {
      const d = await fetchArchive(day);
      if (state.section !== 'archive' || state.archiveDay !== day) return;
      if (!cached || JSON.stringify(cached) !== JSON.stringify(d)) paintArchive(d);
    } catch (err) { if (!cached) $('#archiveBody').innerHTML = `<p class="empty">${esc(err.message)}</p>`; }
  }
  function paintArchive(d) {
    const box = $('#archiveBody');
    const days = d.days.includes(d.today) ? d.days : [d.today, ...d.days];
    const i = days.indexOf(d.day);
    const s = d.summary;
    $('#archDay').innerHTML = `<button class="icon-btn line" type="button" data-aday="${days[i + 1] || ''}" ${days[i + 1] ? '' : 'disabled'} aria-label="Día anterior">${icon('chevron-left')}</button>
      <label class="arch-date"><b>${d.day === d.today ? 'Hoy' : esc(dayLong(d.day))}</b><small>${d.day === d.today ? esc(dayLong(d.day)) : 'Toca para elegir otro día'}</small><input type="date" value="${d.day}" max="${d.today}" data-apick aria-label="Elegir día"></label>
      <button class="icon-btn line" type="button" data-aday="${i > 0 ? days[i - 1] : ''}" ${i > 0 ? '' : 'disabled'} aria-label="Día siguiente">${icon('chevron-right')}</button>`;
    box.innerHTML = `<div class="arch-stats">
        <div class="stat"><b>${money(s.sales)}</b><small>Vendido</small></div>
        <div class="stat"><b>${s.delivered}</b><small>${s.delivered === 1 ? 'Pedido entregado' : 'Pedidos entregados'}</small></div>
      </div>
      ${s.items.length ? `<section class="card panel"><div class="section-t">Lo que se vendió</div>
        <ul class="arch-items">${s.items.map((x) => `<li><b>${x.qty}</b><span>${esc(x.name)}${x.unit ? ` <small>${esc(x.unit)}</small>` : ''}</span><em>${money(x.total)}</em></li>`).join('')}
          ${s.delivery ? `<li class="muted"><b></b><span>Envíos</span><em>${money(s.delivery)}</em></li>` : ''}</ul></section>` : ''}
      <section class="card panel"><div class="section-t">Pedidos entregados</div>
        ${d.orders.length ? `<ul class="arch-list">${d.orders.map((o) => `<li>
          <details><summary><span class="tm">${esc(timeOf(o.updated_at))}</span>
            <span class="t"><b>${esc(o.name)}</b><small>${o.kind === 'domicilio' ? 'A domicilio' : 'Para recoger'} · ${o.items.reduce((t, x) => t + x.qty, 0)} productos</small></span>
            <em>${money(o.total)}</em></summary>
            <div class="arch-det">
              <ul class="oc-items">${o.items.map((x) => `<li><b>${x.qty}×</b><span>${esc(x.name)}${x.unit ? ` <small>(${esc(x.unit)})</small>` : ''} · ${money(x.price)}</span><em>${money(x.total)}</em></li>`).join('')}</ul>
              <p><b>Pedido</b> #${esc(o.code)} · llegó ${esc(timeOf(o.created_at))}, entregado ${esc(timeOf(o.updated_at))}</p>
              <p><b>Cliente</b> ${esc(o.name)} · <a href="tel:${esc(digits(o.phone))}">${esc(phoneFmt(o.phone))}</a></p>
              ${o.kind === 'domicilio' ? `<p><b>Dirección</b> ${esc(o.address)}${o.address_ref ? ' · ' + esc(o.address_ref) : ''}</p>` : ''}
              ${o.delivery_fee ? `<p><b>Envío</b> ${money(o.delivery_fee)}</p>` : ''}
              ${o.notes ? `<p><b>Notas</b> ${esc(o.notes)}</p>` : ''}
            </div></details></li>`).join('')}</ul>`
          : `<p class="nx-empty">${d.day === d.today ? 'Aún no hay pedidos entregados hoy.' : 'Sin pedidos entregados ese día.'}</p>`}
      </section>`;
  }  $('[data-section="archive"]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-aday]');
    if (b && b.dataset.aday) { state.archiveDay = b.dataset.aday; renderArchive(); }
  });
  $('[data-section="archive"]').addEventListener('change', (e) => {
    const p = e.target.closest('[data-apick]');
    if (p && p.value) { state.archiveDay = p.value; renderArchive(); }
  });

  // =====================================================================
  //  Ajustes
  // =====================================================================
  const ETAS = ['5 a 10 min', '10 a 15 min', '15 a 20 min', '20 a 30 min', '30 a 45 min', '45 a 60 min', '1 a 1½ horas', '1½ a 2 horas'];
  const DAY_FULL = { 0: 'Domingo', 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes', 6: 'Sábado' };
  function renderSettings() {
    const s = state.settings;
    const opt = (v, cur, l) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`;
    const etaOpts = (cur) => (ETAS.includes(cur) || !cur ? ETAS : [cur, ...ETAS]).map((x) => opt(x, cur, x)).join('');
    const week = state.week;
    $('#settingsBody').innerHTML = `<form id="sForm" autocomplete="off">
      <div class="card panel form">
        <div class="section-t">Pedidos</div>
        <label class="switch"><input type="checkbox" name="accepting" ${s.accepting === '1' ? 'checked' : ''}><i></i>Pedidos en línea</label>
        <label class="switch"><input type="checkbox" name="delivery" ${s.delivery === '1' ? 'checked' : ''}><i></i>Servicio a domicilio</label>
        <div class="grid-2">
          <label class="field"><span>Costo de envío</span><input name="delivery_fee" inputmode="decimal" value="${esc(s.delivery_fee)}" placeholder="Por confirmar"></label>
          <label class="field"><span>Mínimo a domicilio</span><input name="min_delivery" inputmode="decimal" value="${esc(+s.min_delivery ? s.min_delivery : '')}" placeholder="Sin mínimo"></label>
        </div>
        <div class="grid-2">
          <label class="field"><span>Listo para recoger en</span><select name="eta_pickup">${etaOpts(s.eta_pickup)}</select></label>
          <label class="field"><span>A domicilio llega en</span><select name="eta_delivery">${etaOpts(s.eta_delivery)}</select></label>
        </div>
      </div>
      <div class="card panel form">
        <div class="section-t">Horario</div>
        <div class="week">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="wday ${week[d].on ? '' : 'off'}" data-wd="${d}">
            <label class="switch sm"><input type="checkbox" data-won ${week[d].on ? 'checked' : ''}><i></i><b>${DAY_FULL[d]}</b></label>
            <span class="wtimes"><input type="time" data-wopen value="${esc(week[d].open)}" aria-label="${DAY_FULL[d]}: abre"><span>a</span><input type="time" data-wclose value="${esc(week[d].close)}" aria-label="${DAY_FULL[d]}: cierra"></span>
            <span class="wclosed">Cerrado</span>
          </div>`).join('')}</div>
        <button class="mini-link" type="button" data-wcopy>Usar el horario del lunes en todos los días abiertos</button>
      </div>
      <div class="card panel form">
        <div class="section-t">App</div>
        <label class="field"><span>Nombre</span><input name="shop_name" value="${esc(s.shop_name)}" maxlength="80"></label>
        <label class="field"><span>Teléfono</span><input name="phone" type="tel" inputmode="tel" value="${esc(s.phone)}" maxlength="20"></label>
        <label class="field"><span>WhatsApp <small>(los clientes te escriben aquí)</small></span><input name="whatsapp" type="tel" inputmode="tel" value="${esc(s.whatsapp)}" maxlength="20" placeholder="10 dígitos"></label>
        <label class="field"><span>Dirección</span><input name="address" value="${esc(s.address)}" maxlength="160" placeholder="Calle, número, colonia y ciudad"></label>
      </div>
      <div class="card panel form">
        <div class="section-t">Ubicación</div>
        <p class="field-note">En Google Maps busca tu negocio, toca <b>Compartir</b> → <b>Copiar enlace</b> y pégalo aquí. El mapa se acomoda solo.</p>
        <a class="btn btn-block" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.shop_name + ' ' + (s.address || 'Nogales Sonora'))}" target="_blank" rel="noopener">${icon('map-pin', 15)} Abrir Google Maps</a>
        <label class="field"><span>Enlace de Google Maps</span><input name="maps_url" type="url" inputmode="url" value="${esc(s.maps_url)}" maxlength="300" placeholder="https://maps.app.goo.gl/…" data-maplink></label>
        <p class="field-note" data-mapnote></p>
        <div class="map-frame map-prev" data-mapprev></div>
      </div>
      <div class="card panel form">
        <div class="section-t">Página principal</div>
        <p class="field-note">Así se ve la portada para tus clientes. Mantén presionado el logo o las letras para moverlos.</p>
        <div class="hero hero-sim hero-free" data-heroprev role="button" tabindex="0" aria-label="Portada">
          <div data-herobox></div>
          <span class="ph-edit" data-heroframe>${icon('crop', 14)} Editar</span>
        </div>
        <label class="switch"><input type="checkbox" data-logoshow><i></i>Mostrar el logo</label>
        <label class="field" data-logosizerow><span>Tamaño del logo <small data-logosizeval></small></span><input type="range" min="14" max="60" step="1" class="range" data-logosize></label>
        <div class="chips">
          <label class="btn btn-sm btn-primary" for="heroInput">${icon('image', 14)} <span data-herolbl>Agregar imagen</span></label>
          <button type="button" class="btn btn-sm" data-herorm>${icon('trash', 14)} Quitar imagen</button>
          <button type="button" class="btn btn-sm" data-heroreset>${icon('undo', 14)} Restaurar como al inicio</button>
          <input type="file" accept="image/*" id="heroInput" class="file-hide">
        </div>
        <label class="field" data-dimrow><span>Oscurecer la foto <small data-dimval></small></span><input type="range" name="hero_dim" min="0" max="85" step="5" value="${esc(s.hero_dim || 45)}" class="range"></label>
        <label class="field"><span>Texto de la portada</span><input name="tagline" value="${esc(s.tagline)}" maxlength="120" placeholder="Ej. Carnitas y chicharrones, recién hechos."></label>
      </div>
      <div class="card panel form">
        <div class="section-t">Notificaciones</div>
        <label class="switch"><input type="checkbox" data-notif><i></i>Avisos en este teléfono</label>
        <p class="field-note" data-notifnote></p>
        <button class="btn" type="button" data-notiftest hidden>${icon('bell', 15)} Probar aviso</button>
      </div>
      <div class="card panel form">
        <div class="section-t">Instalar app</div>
        ${UI.app.standalone() ? `<p class="field-note">${icon('check', 14)} Ya la estás usando como app.</p>`
          : `<p class="field-note">Instala la app en tu pantalla de inicio. Es la misma que usan tus clientes; para entrar al panel toca "Acceso administrador" al final de la página.</p>
             <button class="btn btn-primary" type="button" data-install>${icon('smartphone', 15)} Instalar app</button>`}
      </div>
      <div class="panel-foot">
        <button class="btn btn-ghost" type="button" data-logout>${icon('logout', 15)} Salir</button>
        <span class="spacer"></span>
        <button class="btn btn-primary" type="submit" data-save>Guardar ajustes</button>
      </div>
    </form>`;
    const f = $('#sForm');
    enhanceSelects(f);
    bindWeek(f);
    bindMap(f);
    bindHero(f);
    bindNotify(f);
    $('[data-install]', f)?.addEventListener('click', () => UI.app.install());
    ['delivery_fee', 'min_delivery'].forEach((k) => f[k].addEventListener('input', () => { f[k].value = f[k].value.replace(/[^\d.]/g, ''); }));
    $('[data-logout]', f).addEventListener('click', () => {
      const form = document.createElement('form');
      form.method = 'post';
      form.action = UI.BASE + '/admin/logout';
      document.body.appendChild(form);
      form.submit();
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(f));
      delete data.maps_url; // la ubicación se guarda sola al pegar el enlace
      data.accepting = f.accepting.checked;
      data.delivery = f.delivery.checked;
      data.hours = readWeek(f);
      if (!Object.values(data.hours).some((x) => x.on)) return toast('Elige al menos un día que abra.', 'error');
      const bad = Object.entries(data.hours).find(([, x]) => x.on && (!x.open || !x.close || x.close <= x.open));
      if (bad) return toast(`El ${DAY_FULL[bad[0]].toLowerCase()} la hora de cierre debe ser después de la apertura.`, 'error', 5000);
      const btn = $('[data-save]', f);
      btn.disabled = true;
      try {
        const r = await api('/api/admin/settings', { body: data });
        state.settings = r.settings;
        state.week = data.hours;
        $('#shopName').textContent = r.settings.shop_name;
        paintShopState();
        toast('Ajustes guardados');
      } catch (err) { toast(err.message, 'error', 5000); }
      btn.disabled = false;
    });
  }
  // ---------- Horario: cada día con su propio horario ----------
  function readWeek(f) {
    const h = {};
    $$('[data-wd]', f).forEach((row) => { h[row.dataset.wd] = { on: $('[data-won]', row).checked, open: $('[data-wopen]', row).value, close: $('[data-wclose]', row).value }; });
    return h;
  }
  function bindWeek(f) {
    $$('[data-wd]', f).forEach((row) => $('[data-won]', row).addEventListener('change', (e) => row.classList.toggle('off', !e.target.checked)));
    $('[data-wcopy]', f).addEventListener('click', () => {
      const mon = $('[data-wd="1"]', f);
      const o = $('[data-wopen]', mon).value, c = $('[data-wclose]', mon).value;
      $$('[data-wd]', f).forEach((row) => { if ($('[data-won]', row).checked) { $('[data-wopen]', row).value = o; $('[data-wclose]', row).value = c; } });
      toast('Listo: falta tocar Guardar ajustes', 'info');
    });
  }
  // ---------- Ubicación: con el enlace de Google Maps basta ----------
  function bindMap(f) {
    const note = $('[data-mapnote]', f), prev = $('[data-mapprev]', f), inp = $('[data-maplink]', f);
    const paint = () => {
      const c = String(state.settings.maps_coords || '').replace(/\s+/g, '');
      prev.innerHTML = c ? `<iframe src="https://www.google.com/maps?q=${c}&z=17&output=embed&hl=es" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Ubicación en el mapa"></iframe>` : '';
      prev.hidden = !c;
    };
    let last = inp.value.trim();
    const resolve = async () => {
      const url = inp.value.trim();
      if (!url || url === last) return;
      last = url;
      note.textContent = 'Buscando la ubicación…';
      note.className = 'field-note';
      try {
        const r = await api('/api/admin/maps', { body: { url } });
        state.settings = r.settings;
        note.textContent = `Listo: ${r.place ? r.place + ' · ' : ''}así se verá en tu página.`;
        note.className = 'field-note ok-t';
        paint();
      } catch (err) { note.textContent = err.message; note.className = 'field-note danger-t'; last = ''; }
    };
    inp.addEventListener('change', resolve);
    inp.addEventListener('paste', () => setTimeout(resolve, 50));
    paint();
  }
  // ---------- Portada: vista previa igual que la página, oscurecido y encuadre ----------
  /** Achica la foto original (para guardarla y poder volver a encuadrar sin perder calidad). */
  function shrink(file, max = 2000) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }
  function bindHero(f) {
    const prev = $('[data-heroprev]', f), box = $('[data-herobox]', f), rm = $('[data-herorm]', f), fr = $('[data-heroframe]', f), dim = f.hero_dim;
    const show = $('[data-logoshow]', f), size = $('[data-logosize]', f);
    let lay = UI.heroLayout(state.settings);
    const paint = () => {
      const img = state.settings.hero_image;
      prev.classList.toggle('has-img', !!img);
      prev.style.setProperty('--img', img ? `url("${img}")` : 'none');
      prev.style.setProperty('--dim', String((+dim.value || 0) / 100));
      const tag = esc(f.tagline.value.trim() || 'Carnitas y chicharrones, recién hechos.').replace(/,\s*/, ',<br>');
      box.innerHTML = UI.heroHTML(lay, { tag, state: 'Abierto · cierra 7:00 pm', off: false, logo: `${UI.BASE}/assets/img/logo.webp` });
      show.checked = !!lay.logo.show;
      size.value = lay.logo.size;
      $('[data-logosizeval]', f).textContent = `${lay.logo.size}%`;
      $('[data-logosizerow]', f).hidden = !lay.logo.show;
      $('[data-dimval]', f).textContent = `${dim.value}%`;
      $('[data-dimrow]', f).hidden = !img;
      rm.hidden = !img;
      fr.hidden = !img;
      $('[data-herolbl]', f).textContent = img ? 'Cambiar imagen' : 'Agregar imagen';
    };
    // Guardar el acomodo (un momento después del último cambio)
    let saveT = 0;
    const saveLayout = (body = { hero_layout: lay }) => {
      clearTimeout(saveT);
      saveT = setTimeout(async () => {
        try { const r = await api('/api/admin/settings', { body }); state.settings = r.settings; toast('Portada acomodada'); } catch (err) { toast(err.message, 'error', 5000); }
      }, 500);
    };
    show.addEventListener('change', () => { lay.logo.show = show.checked; paint(); saveLayout(); });
    size.addEventListener('input', () => {
      lay.logo.size = +size.value;
      const lg = $('[data-hx="logo"]', box);
      lg.style.width = lay.logo.size + 'cqw';
      // Que no se salga del cuadro al crecer
      const w = lg.offsetWidth / prev.clientWidth * 100;
      lay.logo.x = Math.min(lay.logo.x, Math.max(0, 100 - w)); lay.logo.y = Math.min(lay.logo.y, Math.max(0, 100 - w));
      lg.style.left = lay.logo.x + '%'; lg.style.top = lay.logo.y + '%';
      $('[data-logosizeval]', f).textContent = `${lay.logo.size}%`;
    });
    size.addEventListener('change', () => saveLayout());
    $('[data-heroreset]', f).addEventListener('click', () => {
      lay = JSON.parse(JSON.stringify(UI.HERO_DEF));
      lay.logo.show = !state.settings.hero_image;
      if (!reduceMotion) $$('.hx', box).forEach((x) => x.animate([{ opacity: 1 }, { opacity: .3 }, { opacity: 1 }], { duration: 300 }));
      paint();
      saveLayout({ hero_layout: null });
    });

    // Mantener presionado (~0.35 s) el logo o las letras y moverlos con el dedo
    let press = null, drag = null, moved = false;
    document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
    prev.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('[data-hx]');
      if (!el || e.button > 0) return;
      const sx = e.clientX, sy = e.clientY;
      press = { el, sx, sy, timer: setTimeout(() => {
        if (!press) return;
        const r = prev.getBoundingClientRect(), b = el.getBoundingClientRect();
        drag = { el, key: el.dataset.hx, r, w: b.width, h: b.height, dx: (press.lx ?? sx) - b.left, dy: (press.ly ?? sy) - b.top };
        el.classList.add('hx-drag');
        prev.classList.add('arranging');
        navigator.vibrate?.(20);
        if (!reduceMotion) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: 160, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
        press = null;
      }, 350) };
    });
    addEventListener('pointermove', (e) => {
      if (drag) {
        e.preventDefault();
        const { r, w, h } = drag;
        const x = Math.max(0, Math.min(r.width - w, e.clientX - r.left - drag.dx));
        const y = Math.max(0, Math.min(r.height - h, e.clientY - r.top - drag.dy));
        const o = lay[drag.key];
        o.x = Math.round(x / r.width * 1000) / 10; o.y = Math.round(y / r.height * 1000) / 10;
        drag.el.style.left = o.x + '%'; drag.el.style.top = o.y + '%';
        return;
      }
      if (press) { press.lx = e.clientX; press.ly = e.clientY; if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) > 8) { clearTimeout(press.timer); press = null; } }
    }, { passive: false });
    const release = () => {
      if (press) { clearTimeout(press.timer); press = null; }
      if (!drag) return;
      const el = drag.el;
      el.getAnimations().forEach((a) => a.cancel());
      if (!reduceMotion) el.animate([{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      el.classList.remove('hx-drag');
      prev.classList.remove('arranging');
      drag = null;
      moved = true;
      setTimeout(() => { moved = false; }, 300);
      saveLayout();
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    prev.addEventListener('contextmenu', (e) => e.preventDefault());

    const send = async (body, ok) => {
      try { const r = await api('/api/admin/hero', { body }); state.settings = r.settings; paint(); toast(ok); } catch (err) { toast(err.message, 'error', 5000); }
    };
    const frame = async (src, original) => {
      const url = await cropImage(src, { size: 1200 });
      if (url) send({ photo: url, original: original || '' }, 'Portada guardada');
    };
    f.tagline.addEventListener('input', paint);
    dim.addEventListener('input', () => { prev.style.setProperty('--dim', String((+dim.value || 0) / 100)); $('[data-dimval]', f).textContent = `${dim.value}%`; });
    $('#heroInput', f).addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      frame(file, await shrink(file));
    });
    // Tocar la portada (sin mantener presionado) la vuelve a abrir con la foto completa
    const reframe = () => {
      if (moved) return;
      const src = state.settings.hero_original || state.settings.hero_image;
      if (src) frame(src); else $('#heroInput', f).click();
    };
    prev.addEventListener('click', reframe);
    rm.addEventListener('click', async () => {
      if (!(await confirmDialog('La foto se borra de la portada.', { title: '¿Quitar la imagen?', ok: 'Quitar', danger: true }))) return;
      send({ remove: true }, 'Imagen quitada');
    });
    paint();
  }  // =====================================================================
  //  Compartir: enlace y QR para pedir
  // =====================================================================
  function renderShare() {
    const url = BOOT.menuUrl;
    const s = state.settings;
    const box = $('#shareBody');
    box.innerHTML = `<div class="enter share-grid">
      <div class="card panel form">
        <label class="field"><span>Enlace para pedir</span><input value="${esc(url)}" readonly data-link></label>
        <div class="row2">
          <button class="btn btn-primary" type="button" data-copy>${icon('copy', 15)} Copiar enlace</button>
          ${UI.waBtn('https://wa.me/?text=' + encodeURIComponent(`Haz tu pedido en ${s.shop_name}: ${url}`), 'Enviar por WhatsApp', '', '')}
        </div>
        <a class="mini-link" href="${esc(url)}" target="_blank" rel="noopener">Ver la página como cliente</a>
      </div>
      <div class="card panel qr-card">
        <div class="qr" data-qr></div>
        <p>Imprímelo para el mostrador. Al escanearlo se abre la página para pedir.</p>
        <button class="btn" type="button" data-dlqr>${icon('download', 15)} Descargar QR</button>
      </div></div>`;
    const qbox = $('[data-qr]', box);
    try {
      const q = window.qrcode(0, 'M');
      q.addData(url);
      q.make();
      qbox.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: 'Código QR para pedir' });
      $('[data-dlqr]', box).addEventListener('click', () => { const a = document.createElement('a'); a.href = q.createDataURL(12, 4); a.download = 'qr-pedidos-don-chuy.gif'; a.click(); });
    } catch { qbox.textContent = 'No se pudo crear el código QR.'; $('[data-dlqr]', box).hidden = true; }
    $('[data-link]', box).addEventListener('focus', (e) => e.target.select());
    $('[data-copy]', box).addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch { $('[data-link]', box).select(); toast('Selecciona y copia el enlace.', 'info'); }
    });
  }  /** Avisos push: el servidor los manda (sólo a administradores) aunque la app esté cerrada. */
  function bindNotify(f) {
    const sw = $('[data-notif]', f), note = $('[data-notifnote]', f), test = $('[data-notiftest]', f);
    const paint = () => {
      const iosTab = UI.app.isIOS() && !UI.app.standalone();
      const sup = UI.notifySupported();
      const perm = sup ? Notification.permission : 'none';
      sw.checked = UI.notifyOn();
      sw.disabled = iosTab || !sup || perm === 'denied';
      test.hidden = !UI.notifyOn();
      note.textContent = iosTab ? 'En iPhone primero instala la app (abajo) y ábrela desde su ícono; ahí podrás activar los avisos.'
        : !sup ? 'Este navegador no permite avisos.'
          : perm === 'denied' ? 'Activa las notificaciones en los ajustes del teléfono para recibir avisos.'
            : UI.notifyOn() ? (state.push ? 'Te avisamos de cada pedido nuevo o cancelado, aunque la app esté cerrada.' : 'Te avisamos de pedidos nuevos mientras la app esté abierta.')
              : 'Recibe un aviso en este teléfono cada vez que llegue un pedido, aunque la app esté cerrada.';
    };
    sw.addEventListener('change', async () => {
      if (sw.checked) {
        let p = Notification.permission;
        if (p === 'default') p = await Notification.requestPermission();
        if (p === 'granted') {
          localStorage.setItem(UI.NOTIFY_KEY, '1');
          sw.disabled = true;
          try {
            state.push = await UI.pushSubscribe();
            if (state.push) await UI.pushTest().catch(() => UI.notify('Avisos activados', 'Aquí te avisaremos de cada pedido.', 'test'));
            else UI.notify('Avisos activados', 'Aquí te avisaremos de cada pedido.', 'test');
            toast('Avisos activados');
          } catch (err) {
            state.push = false;
            UI.notify('Avisos activados', 'Aquí te avisaremos de cada pedido.', 'test');
            toast(`Avisos activados sólo con la app abierta: ${err.message}`, 'error', 7000);
          }
        } else toast('No se dio permiso para los avisos.', 'error');
      } else {
        localStorage.setItem(UI.NOTIFY_KEY, '0');
        state.push = false;
        UI.pushUnsubscribe().catch(() => {});
      }
      paint();
    });
    test.addEventListener('click', async () => {
      if (state.push) { try { await UI.pushTest(); toast('Aviso enviado'); return; } catch (err) { toast(err.message, 'error', 6000); } }
      if (!(await UI.notify('Nuevo pedido', 'Juan Pérez · A domicilio · $560', 'test'))) toast('No se pudo mostrar el aviso.', 'error');
    });
    paint();
  }

  // =====================================================================
  //  Navegación entre apartados (se deslizan)
  // =====================================================================
  const SECTIONS = ['menu', 'archive', 'orders', 'share', 'settings', 'product'];
  const HASHES = { orders: '', menu: 'menu', archive: 'archivo', share: 'compartir', settings: 'ajustes' };
  function showSection(name, { instant = false } = {}) {
    const cur = state.section;
    UI.closeDD();
    if (name === cur) return;
    if (name in HASHES) { try { history.replaceState(null, '', location.href.split('#')[0] + (HASHES[name] ? '#' + HASHES[name] : '')); } catch { /* sin historial */ } }
    const outEl = $(`[data-section="${cur}"]`), inEl = $(`[data-section="${name}"]`);
    const dir = SECTIONS.indexOf(name) > SECTIONS.indexOf(cur) ? 1 : -1;
    state.section = name;
    syncNav(cur, name);
    document.body.classList.toggle('in-appt', name === 'product'); // pantalla completa: tapa la barra de abajo
    const enter = () => {
      inEl.hidden = false;
      window.scrollTo({ top: 0 });
      if (name === 'orders') renderOrders();
      if (name === 'menu') renderMenu();
      if (name === 'archive') renderArchive();
      if (name === 'settings') renderSettings();
      if (name === 'share') renderShare();
      $$('.enter', inEl).forEach((x) => x.classList.remove('enter'));
    };
    if (reduceMotion || instant) { outEl.hidden = true; enter(); return; }
    $$('[data-section].leaving').forEach((x) => x.getAnimations().forEach((a) => a.finish()));
    UI.slideOut(outEl, dir, { done: () => { if (state.section !== outEl.dataset.section) outEl.hidden = true; } });
    enter();
    UI.slideIn(inEl, dir);
  }
  function syncNav(from, to) {
    const group = $('#nav');
    const navOf = (s) => (s === 'product' ? 'menu' : s);
    const f = navOf(from), t = navOf(to);
    $('.nav-center').classList.toggle('on', t === 'orders');
    if (f === t) return;
    const fromEl = $(`.nav-item[data-nav="${f}"]`, group), toEl = $(`.nav-item[data-nav="${t}"]`, group);
    if (fromEl && toEl) slidePill(group, fromEl, toEl);
    else { $$('.nav-item', group).forEach((x) => x.classList.remove('on')); toEl?.classList.add('on'); }
  }
  $('#nav').addEventListener('click', (e) => { const b = e.target.closest('[data-nav]'); if (b) showSection(b.dataset.nav); });
  $('[data-newp-top]')?.addEventListener('click', () => openProduct(null));

  // ---------- Arranque ----------
  $('#shopName').textContent = state.settings.shop_name;
  $('#homeDate').textContent = dayLong(BOOT.today);
  renderOrders();
  // La app siempre abre en Pedidos; el historial de hoy se carga en segundo plano para que ya esté listo
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch { /* sin historial */ }
  setTimeout(() => fetchArchive(BOOT.today).catch(() => {}), 1200);
  state.push = false;
  if (UI.notifyOn() && UI.pushSupported()) UI.pushSubscribe().then((ok) => { state.push = !!ok; }).catch(() => { state.push = false; });
})();
