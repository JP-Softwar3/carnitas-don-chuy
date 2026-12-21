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
        <div class="os-contact">${o.phone ? `<span>${icon('phone', 15)} ${esc(phoneFmt(o.phone))}</span>` : `<span class="muted">${icon('phone', 15)} Sin teléfono</span>`}<span class="os-code">#${esc(o.code)}</span></div>
        <ul class="oc-items">${o.items.map((x) => `<li><b>${x.qty}×</b><span>${esc(x.name)}${x.unit ? ` <small>(${esc(x.unit)})</small>` : ''}</span><em>${money(x.total)}</em></li>`).join('')}</ul>
        ${o.kind === 'domicilio' ? `<a class="oc-addr" href="${esc(mapHref(o))}" target="_blank" rel="noopener">${icon('map-pin', 15)}<span>${esc(o.address)}${o.address_ref ? `<small>${esc(o.address_ref)}</small>` : ''}</span>${icon('external', 14)}</a>` : ''}
        ${o.location ? `<div class="os-map"><a class="os-map-frame" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.location)}" target="_blank" rel="noopener" aria-label="Abrir la ubicación del cliente en Google Maps"><iframe src="https://www.google.com/maps?q=${encodeURIComponent(o.location)}&z=17&output=embed&hl=es" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Ubicación del cliente" tabindex="-1"></iframe><span class="os-map-go">${icon('navigation', 14)} Cómo llegar</span></a><small>${icon('map-pin', 13)} Ubicación que compartió el cliente · toca el mapa para abrirla</small></div>` : ''}
        ${o.notes ? `<p class="oc-notes">${icon('message', 14)} ${esc(o.notes)}</p>` : ''}
        <dl class="os-tot">
          ${o.kind === 'domicilio' ? `<div><dt>Pedido</dt><dd>${money(o.subtotal)}</dd></div><div><dt>Envío</dt><dd>${f === null ? 'Por confirmar' : f ? money(f) : 'Gratis'}</dd></div>` : ''}
          <div class="tot"><dt>Total</dt><dd>${totalHTML(o)}</dd></div>
        </dl>
        <div class="oc-actions">
          <button class="btn btn-primary btn-block" type="button" data-st="${n.st}">${icon(n.ic, 16)} ${n.label}</button>
          ${o.phone ? `<div class="row2">
            ${UI.waBtn(waHref(o), 'WhatsApp', '', '')}
            <a class="btn" href="tel:${esc(digits(o.phone))}">${icon('phone', 15)} Llamar</a>
          </div>` : ''}
          <button class="btn btn-ghost btn-block oc-cancel" type="button" data-st="cancelado">Cancelar pedido</button>
        </div></div>`,
    });
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-st]');
      if (!b) return;
      m.close();
      setTimeout(() => setStatus(o, b.dataset.st, null), b.dataset.st === 'cancelado' ? 425 : 260); // cuando la hoja ya bajó y antes de liberar la página: sin dos hojas moviéndose ni brinco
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
    $$('[data-of]', bar).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    // La píldora negra se desliza al nuevo filtro; las tarjetas se acomodan a la vez
    UI.slidePill(bar, from, b);
    applyFilter();
  });
  // Todas las tarjetas viven en la página; el filtro sólo las muestra u oculta (sin volver a dibujar).
  // Sólo se redibuja cuando de verdad cambió algo en los pedidos.
  let ordersSig = '';
  const emptyHTML = () => (state.orders.length
    ? `${icon('bag', 28)}<b>Nada en ${esc(FILTERS.find((x) => x[0] === ofilter)[1].toLowerCase())}</b><small>Aquí aparecen cuando cambien a ese estado.</small><button class="btn btn-primary" type="button" data-neworder>${icon('plus', 16)} Crear pedido</button>`
    : `${icon('bag', 28)}<b>Sin pedidos por ahora</b><small>Aquí aparecen los pedidos nuevos, el más viejo arriba. Si te llaman por teléfono, captúralo aquí.</small><button class="btn btn-primary" type="button" data-neworder>${icon('plus', 16)} Crear pedido</button>`);
  function renderOrders() {
    const box = $('#ordersList');
    renderFilter();
    const list = state.orders.filter((o) => inFilter(o));
    const all = state.orders.length;
    $('#ordersCount').textContent = all ? `${all} ${all === 1 ? 'pedido en curso' : 'pedidos en curso'}` : '';
    const sig = JSON.stringify([state.orders.map((o) => [o.id, o.status, o.updated_at, o.total]), state.cancelled.map((c) => c.id)]);
    if (sig !== ordersSig || !box.children.length) {
      ordersSig = sig;
      const gone = state.cancelled.map((c) => `<div class="ocard cancelled" data-cid="${c.id}"><span class="oc-x">${icon('ban', 15)} Cancelado</span>`
        + `<span class="t"><b>${esc(c.name)}</b><small>#${esc(c.code)} · ${money(c.total)} · ${c.by === 'cliente' ? 'lo canceló el cliente' : 'cancelado aquí'}</small></span>`
        + `<button class="icon-btn sm" type="button" data-dismiss="${c.id}" aria-label="Quitar">${icon('x', 15)}</button></div>`).join('');
      box.innerHTML = gone + state.orders.map((o) => orderCard(o).replace('<article ', inFilter(o) ? '<article ' : '<article hidden ')).join('')
        + `<div class="empty-state" data-oempty ${list.length ? 'hidden' : ''}>${emptyHTML()}</div>`;
    } else {
      // Mismo contenido: sólo se pone al día qué se ve (sin parpadeo)
      $$('.ocard[data-oid]', box).forEach((c) => { c.hidden = !inFilter(state.orders.find((o) => o.id === +c.dataset.oid) || {}); });
      const em = $('[data-oempty]', box);
      if (em) { em.innerHTML = emptyHTML(); em.hidden = !!list.length; }
    }
    UI.showIf($('#newOrderFab'), state.orders.length > 0);
    const badge = $('#navBadge');
    const nuevos = state.orders.filter((o) => o.status === 'nuevo').length;
    badge.hidden = !nuevos;
    badge.textContent = nuevos > 99 ? '99+' : nuevos;
    paintShopState();
  }
  /** Cambiar de filtro: las tarjetas se acomodan como cartas; nada se vuelve a dibujar. */
  function applyFilter() {
    renderFilter();
    const box = $('#ordersList');
    const find = (c) => state.orders.find((o) => o.id === +c.dataset.oid) || {};
    const em = $('[data-oempty]', box);
    const any = state.orders.some((o) => inFilter(o));
    // Sin acomodos ni cascada: la lista aparece de una vez tal como va a quedar
    $$('.ocard[data-oid]', box).forEach((c) => { c.getAnimations().forEach((x) => x.cancel()); c.removeAttribute('style'); c.hidden = !inFilter(find(c)); });
    if (em) { if (!any) em.innerHTML = emptyHTML(); em.getAnimations().forEach((x) => x.cancel()); em.hidden = any; }
  }  function addCancelled(o, by) {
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
    el.innerHTML = `<i></i>${accepting && BOOT.open ? 'Abierto' : 'Cerrado'}`;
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
      UI.leave(row, renderOrders);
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
      // Si se confirmó en una ventana, la tarjeta se mueve hasta que la ventana ya bajó (una animación a la vez)
      const [r] = await Promise.all([api(`/api/admin/orders/${o.id}/status`, { body: { status: st } }), st === 'cancelado' ? new Promise((res) => setTimeout(res, 470)) : null]);
      const done = st === 'entregado' || st === 'cancelado';
      if (done) state.handled.add(o.id);
      const undo = { label: 'Deshacer', run: async () => { await api(`/api/admin/orders/${o.id}/status`, { body: { status: prev } }).catch((er) => toast(er.message, 'error')); loadOrders(); } };
      if (done) {
        // Se va al archivo con una salida suave
        const finish = () => { state.orders = state.orders.filter((x) => x.id !== o.id); if (st === 'cancelado') addCancelled(o, 'negocio'); renderOrders(); };
        if (!card) finish(); else UI.leave(card, finish);
        if (st === 'entregado') { toast('Entregado · se guardó en el Historial', 'ok', 6000, undo); fetchArchive(BOOT.today).catch(() => {}); } else toast('Pedido cancelado y borrado', 'ok', 5000);
      } else {
        Object.assign(o, r.order);
        // Sale de este grupo con la misma salida suave y pasa al de su nuevo estado
        if (!card) renderOrders(); else UI.leave(card, renderOrders);
        // Avisar al cliente por WhatsApp del nuevo estado
        toast(`${first(o.name)} · ${STATUS[st]}`, 'ok', 7000, o.phone ? { label: 'Avisar por WhatsApp', run: () => window.open(waHref(o, st), '_blank') } : null);
      }
    } catch (err) { toast(err.message, 'error', 5000); if (b) b.disabled = false; }
  }

  // =====================================================================
  //  Pedido manual (por teléfono o en mostrador): sube una hoja para capturarlo
  // =====================================================================
  document.addEventListener('click', (e) => { if (e.target.closest('[data-neworder]')) openNewOrder(); });
  function openNewOrder() {
    const s = state.settings;
    const prods = state.products.filter((p) => p.available);
    const cart = {};
    let kind = 'recoger';
    const m = UI.overlay({
      title: 'Nuevo pedido',
      className: 'neworder-sheet',
      body: `<form class="no-form" novalidate>
        <div class="no-list">${prods.map((p) => `<div class="no-row" data-nid="${p.id}">
            <span class="t"><b>${esc(p.name)}</b><small>${money(p.price)}${p.unit ? ` / ${esc(p.unit)}` : ''}</small></span>
            <span class="stepper"><button class="icon-btn sm" type="button" data-ndec="${p.id}" aria-label="Quitar uno" hidden>${icon('minus', 16)}</button>
              <b class="qn" hidden>0</b>
              <button class="icon-btn sm plus" type="button" data-ninc="${p.id}" aria-label="Agregar uno">${icon('plus', 16)}</button></span></div>`).join('') || '<p class="field-note">No hay productos disponibles.</p>'}</div>
        <div class="seg svc-seg no-kind" role="group" aria-label="Entrega">
          <button type="button" class="on" data-nkind="recoger">${icon('store', 15)} Para recoger</button>
          <button type="button" data-nkind="domicilio">${icon('moto', 15)} Envío a domicilio</button></div>
        <div class="no-addr" hidden>
          <label class="field"><span>Dirección</span><input name="address" maxlength="200" placeholder="Calle, número y colonia"></label>
          <label class="field"><span>Referencias <small>(opcional)</small></span><input name="address_ref" maxlength="200" placeholder="Ej. casa azul, frente a la tienda"></label>
          <label class="field"><span>Costo de envío</span><input name="delivery_fee" inputmode="decimal" value="${esc(s.delivery_fee)}" placeholder="Por confirmar"></label>
        </div>
        <label class="field"><span>Nombre</span><input name="name" maxlength="80" autocomplete="off" placeholder="Nombre del cliente"></label>
        <label class="field"><span>Teléfono <small>(opcional)</small></span><input name="phone" inputmode="tel" maxlength="15" autocomplete="off" placeholder="10 dígitos"></label>
        <label class="field"><span>Notas <small>(opcional)</small></span><input name="notes" maxlength="300" placeholder="Ej. sin cebolla"></label>
      </form>`,
      footer: `<span class="no-total" data-ntotal>$0</span><span class="spacer"></span><button class="btn btn-primary" type="button" data-ncreate disabled>${icon('check', 16)} Crear pedido</button>`,
    });
    const el = m.el, f = $('form', el);
    const total = () => prods.reduce((t, p) => t + (cart[p.id] || 0) * p.price, 0);
    const sync = () => {
      const n = Object.values(cart).reduce((a, b) => a + b, 0);
      const fee = kind === 'domicilio' && f.delivery_fee.value.trim() !== '' ? +f.delivery_fee.value || 0 : 0;
      const tv = $('[data-ntotal]', el), txt = money(total() + fee) + (kind === 'domicilio' && f.delivery_fee.value.trim() === '' ? ' + envío' : '');
      if (tv.textContent !== txt) { tv.textContent = txt; if (!reduceMotion) tv.animate([{ opacity: 0.35, transform: 'translate3d(0, -5px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, 0, .2, 1)' }); }
      $('[data-ncreate]', el).disabled = !n || (kind === 'domicilio' && f.address.value.trim().length < 3);
    };
    el.addEventListener('click', (e) => {
      const inc = e.target.closest('[data-ninc]'), dec = e.target.closest('[data-ndec]');
      if (inc || dec) {
        const id = +(inc || dec).dataset[inc ? 'ninc' : 'ndec'];
        cart[id] = Math.max(0, Math.min(99, (cart[id] || 0) + (inc ? 1 : -1)));
        stepFx($(`[data-nid="${id}"]`, el), cart[id]);
        return sync();
      }
      const k = e.target.closest('[data-nkind]');
      if (k && k.dataset.nkind !== kind) {
        const from = $('[data-nkind].on', el);
        kind = k.dataset.nkind;
        UI.slidePill(k.parentElement, from, k);
        UI.showIf($('.no-addr', el), kind === 'domicilio');
        return sync();
      }
      if (e.target.closest('[data-ncreate]')) create();
    });
    f.addEventListener('input', (e) => {
      if (e.target.name === 'phone') e.target.value = digits(e.target.value).slice(0, 15);
      if (e.target.name === 'delivery_fee') e.target.value = e.target.value.replace(/[^\d.]/g, '');
      sync();
    });
    f.addEventListener('submit', (e) => e.preventDefault());
    async function create() {
      const btn = $('[data-ncreate]', el);
      btn.disabled = true;
      btn.textContent = 'Creando…';
      try {
        const r = await api('/api/admin/orders/new', { body: {
          items: Object.entries(cart).filter(([, q]) => q > 0).map(([id, qty]) => ({ id: +id, qty })), kind,
          address: f.address.value.trim(), address_ref: f.address_ref.value.trim(), delivery_fee: f.delivery_fee.value.trim(),
          name: f.name.value.trim(), phone: f.phone.value.trim(), notes: f.notes.value.trim(),
        } });
        const o = r.order;
        state.orders.push(o);
        state.lastId = Math.max(state.lastId, o.id);
        state.handled.delete(o.id);
        m.close();
        const switchTo = ofilter !== 'nuevo';
        if (switchTo) { const bar = $('#ordersFilter'); const from = $('[data-of].on', bar); ofilter = 'nuevo'; UI.slidePill(bar, from, $('[data-of="nuevo"]', bar)); }
        renderOrders();
        $(`#ordersList [data-oid="${o.id}"]`)?.classList.add('is-new');
        toast(`Pedido de ${o.name} creado`);
      } catch (err) { toast(err.message, 'error', 5000); btn.disabled = false; btn.innerHTML = `${icon('check', 16)} Crear pedido`; }
    }
  }
  /** − n + de la hoja de pedido: el "−" y el número aparecen con pop y se van al revés. */
  function stepFx(row, q) {
    const dec = $('[data-ndec]', row), qn = $('.qn', row);
    const appear = q > 0 && qn.hidden, vanish = q === 0 && !qn.hidden;
    row.classList.toggle('on', q > 0);
    const E = 'cubic-bezier(.2, .8, .2, 1)';
    const plus = $('[data-ninc]', row), pa = plus.getBoundingClientRect();
    const slidePlus = () => { const pb = plus.getBoundingClientRect(); if (!reduceMotion && Math.abs(pa.left - pb.left) > .5) plus.animate([{ transform: `translate3d(${pa.left - pb.left}px, 0, 0)` }, { transform: 'none' }], { duration: 280, easing: E }); };
    if (appear) {
      dec.hidden = false; qn.hidden = false; qn.textContent = q;
      slidePlus();
      if (!reduceMotion) [dec, qn].forEach((x, i) => x.animate([{ scale: '.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 300, delay: i * 40, easing: E, fill: 'backwards' }));
    } else if (vanish) {
      if (reduceMotion) { dec.hidden = true; qn.hidden = true; return; }
      const outs = [qn, dec].map((x, i) => x.animate([{ scale: '1', opacity: 1 }, { scale: '.4', opacity: 0 }], { duration: 200, delay: i * 40, easing: 'cubic-bezier(.4, 0, .8, .4)', fill: 'forwards' }));
      outs[1].onfinish = () => { if (row.classList.contains('on')) return; const p0 = plus.getBoundingClientRect(); outs.forEach((a) => a.cancel()); dec.hidden = true; qn.hidden = true; const p1 = plus.getBoundingClientRect(); if (Math.abs(p0.left - p1.left) > .5) plus.animate([{ transform: `translate3d(${p0.left - p1.left}px, 0, 0)` }, { transform: 'none' }], { duration: 280, easing: E }); };
    } else {
      qn.textContent = q;
      if (!reduceMotion) qn.animate([{ opacity: 0.35, transform: 'translate3d(0, -5px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, 0, .2, 1)' });
    }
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
  // Igual que lo ve el cliente: todos los productos juntos en casillas; las píldoras filtran sin volver a dibujar
  function renderMenu() {
    const secs = sectionList();
    if (pcat && !secs.includes(pcat)) pcat = '';
    const sp = secPhotos();
    const pill = (name, label, img) => `<button type="button" class="cpill ${pcat === name ? 'on' : ''}" data-pcat="${esc(name)}"><span class="cpill-ph">${img}</span><span>${esc(label)}</span></button>`;
    const pills = secs.length ? `<div class="cpills" role="group" aria-label="Secciones">${pill('', 'Todo', `<img class="cpill-logo" src="${UI.BASE}/assets/img/logo.webp" alt="">`)}${secs.map((s) => pill(s, s, secPh(s, sp))).join('')}</div>` : '';
    const card = (p) => `<div class="mi pcard ${p.available ? '' : 'off'}" data-pid="${p.id}" data-edit="${p.id}" data-pc="${esc(p.category || '')}" role="button" tabindex="0" ${pcat && p.category !== pcat ? 'hidden' : ''}>${ph(p)}
        <span class="t"><b>${esc(p.name)}</b>${p.description ? `<small class="d">${esc(p.description)}</small>` : ''}<span class="pr">${money(p.price)}${p.unit ? ` <small>/ ${esc(p.unit)}</small>` : ''}</span></span>
        ${p.available ? '' : '<span class="tag sold">Agotado</span>'}</div>`;
    const none = pcat && !state.products.some((p) => p.category === pcat);
    $('#menuList').innerHTML = `<div class="menu-head"><small class="menu-note">Mantén presionado un producto para moverlo</small>
        <button class="mini-link sec-opts" type="button" data-secmenu="${esc(pcat)}" ${pcat ? '' : 'hidden'}>${icon('more-h', 16)} <span>Opciones</span></button></div>`
      + pills
      + (state.products.length
        ? `<section class="msec-all" data-sec="__all"><div class="mgrid ${view}" data-list="__all" data-cards>${state.products.map(card).join('')}</div></section>`
        : `<div class="empty-state">${icon('utensils', 28)}<b>Tu menú está vacío</b><small>Agrega una sección (por ejemplo "Carnitas") y luego sus productos con precio y foto.</small></div>`)
      + `<p class="msec-empty" data-secempty ${none ? '' : 'hidden'}>Todavía no hay productos en esta sección.</p>`
      + `<button class="msec-add" type="button" data-newp="${esc(pcat)}" ${pcat ? '' : 'hidden'}>${icon('plus', 15)} Agregar producto a <span>${esc(pcat)}</span></button>`;
  }
  /** Cambiar de sección: sólo se mueven las tarjetas (las píldoras se quedan quietas). */
  function setPcat(name) {
    if (name === pcat) return;
    pcat = name;
    $$('#menuList .cpill').forEach((b) => b.classList.toggle('on', b.dataset.pcat === pcat));
    const grid = $('#menuList [data-cards]');
    if (grid) UI.filterCards(grid, (c) => !pcat || c.dataset.pc === pcat);
    const opt = $('#menuList [data-secmenu]'), add = $('#menuList [data-newp]');
    if (pcat) { opt.dataset.secmenu = pcat; add.dataset.newp = pcat; $('span', add).textContent = pcat; }
    UI.showIf(opt, !!pcat);
    UI.showIf(add, !!pcat);
    UI.showIf($('#menuList [data-secempty]'), !!pcat && !state.products.some((p) => p.category === pcat));
  }  /** Guarda el orden que quedó en pantalla: productos con su sección y el orden de las secciones. */
  let saveSeq = 0;
  async function saveMenuOrder() {
    const byId = new Map(state.products.map((p) => [p.id, p]));
    const sections = sectionList();
    const items = $$('#menuList .pcard').map((el) => ({ id: +el.dataset.pid, category: byId.get(+el.dataset.pid)?.category || '' }));
    state.products = items.map((x, i) => Object.assign(byId.get(x.id), { category: x.category, sort: i + 1 }));
    state.settings.sections = JSON.stringify(sections);
    // Lo que se ve en pantalla ya es el orden nuevo: no se vuelve a pintar (así no parpadean las fotos)
    const seq = ++saveSeq;
    try {
      const r = await api('/api/admin/products/order', { body: { items, sections } });
      if (seq !== saveSeq) return;
      state.products = r.products;
      state.settings = r.settings;
    } catch (err) { toast(err.message, 'error'); if (seq === saveSeq && !drag) renderMenu(); }
  }

  // ---------- Arrastrar productos: mantener presionado y mover ----------
  // El producto se levanta y sigue al dedo; los demás se recorren sólo cuando el dedo se queda
  // un momento sobre un lugar nuevo (si sólo va de paso, nada brinca). Uno a la vez.
  const SETTLE_MS = 160;
  let drag = null, press = null, justDragged = false;
  document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  const docRect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height }; };
  const visibleCards = () => $$('#menuList .pcard').filter((k) => k !== drag?.el && k.offsetParent);
  function cacheRects() { drag.rects = new Map(visibleCards().map((c) => [c, docRect(c)])); }
  const orderKey = () => $$('#menuList .pcard').map((c) => c.dataset.pid).join(',');

  function beginDrag(el, x, y) {
    const r = el.getBoundingClientRect();
    const hole = document.createElement('div');
    hole.className = 'mi drag-hole';
    hole.style.height = r.height + 'px';
    el.after(hole);
    Object.assign(el.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 300, pointerEvents: 'none', margin: 0, willChange: 'transform' });
    el.classList.add('dragging');
    navigator.vibrate?.(15);
    drag = { el, hole, ox: r.left, oy: r.top, dx: x - r.left, dy: y - r.top, x, y, raf: 0, key: 'start', settle: 0, scrollRaf: 0, before: orderKey() };
    cacheRects();
    if (!reduceMotion) el.animate([{ scale: '1' }, { scale: '1.05' }], { duration: 200, easing: 'cubic-bezier(.2, 0, .2, 1)', fill: 'forwards' });
    drag.scrollRaf = requestAnimationFrame(autoScroll);
  }
  const schedule = () => { if (drag && !drag.raf) drag.raf = requestAnimationFrame(frame); };
  function frame() {
    const d = drag;
    if (!d) return;
    d.raf = 0;
    d.el.style.transform = `translate3d(${d.x - d.dx - d.ox}px, ${d.y - d.dy - d.oy}px, 0)`;
    const t = findTarget(d.x, d.y);
    const key = t ? (t.before ? 'b' + t.before.dataset.pid : 'e' + t.list.dataset.list) : 'none';
    if (key === d.key) return;
    d.key = key;
    clearTimeout(d.settle);
    if (t && !holeIsAt(t)) d.settle = setTimeout(() => { if (drag === d && d.key === key) placeHole(t); }, SETTLE_MS);
  }
  /** Lugar bajo el dedo, medido con las posiciones ya acomodadas (no con las que van a medio movimiento). */
  function findTarget(x, y) {
    const under = document.elementFromPoint(x, y);
    if (!under || under === drag.hole) return null;
    const sec = under.closest('[data-sec]');
    const list = sec && $('[data-list]', sec);
    if (!list) return null;
    const px = x + scrollX, py = y + scrollY;
    const kids = $$('.pcard', list).filter((k) => k !== drag.el && !k.hidden);
    const before = kids.find((k) => {
      const b = drag.rects.get(k);
      if (!b) return false;
      return py < b.top || (py <= b.top + b.height && px < b.left + b.width / 2);
    });
    return { list, sec, before };
  }
  function holeIsAt(t) {
    let n = drag.hole.nextElementSibling;
    while (n && n === drag.el) n = n.nextElementSibling;
    if (t.before) return n === t.before;
    return drag.hole.parentNode === t.list && !$$('.pcard', t.list).some((k) => k !== drag.el && !k.hidden && (drag.hole.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING));
  }
  function placeHole(t) {
    $('.msec-empty', t.sec)?.remove();
    flip(() => { if (t.before) t.before.before(drag.hole); else t.list.appendChild(drag.hole); });
    navigator.vibrate?.(6);
  }
  /** Los demás se recorren suave a su nuevo lugar (FLIP), partiendo de donde se ven ahorita. */
  function flip(mutate) {
    const cards = visibleCards();
    const was = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
    cards.forEach((c) => c._flip?.cancel());
    mutate();
    if (drag) cacheRects();
    if (reduceMotion) return;
    cards.forEach((c) => {
      const a = was.get(c), b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) c._flip = c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    });
  }
  // Cerca de las orillas la pantalla se desliza sola, más rápido entre más cerca
  function autoScroll() {
    const d = drag;
    if (!d) return;
    const top = 90, bottom = innerHeight - 160;
    const v = d.y < top ? -Math.ceil((top - d.y) / 6) : d.y > bottom ? Math.ceil((d.y - bottom) / 6) : 0;
    if (v) { scrollBy(0, v); schedule(); }
    d.scrollRaf = requestAnimationFrame(autoScroll);
  }
  function endDrag() {
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf); cancelAnimationFrame(d.scrollRaf); clearTimeout(d.settle);
    const from = d.el.getBoundingClientRect();
    d.el.getAnimations().forEach((a) => a.cancel());
    d.hole.replaceWith(d.el);
    d.el.removeAttribute('style');
    d.el.classList.remove('dragging');
    // Baja a su lugar con suavidad en vez de brincar
    const to = d.el.getBoundingClientRect();
    if (!reduceMotion) {
      const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
      d.el.animate([{ transform: `translate(${dx}px, ${dy}px)`, scale: String(from.width / to.width), boxShadow: '0 16px 36px rgba(0,0,0,.2)' },
        { transform: 'none', scale: '1', boxShadow: '0 0 0 rgba(0,0,0,0)' }], { duration: 360, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    }
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 250);
    if (orderKey() !== d.before) saveMenuOrder();
  }
  // Mantener presionado ~0.35 s sin mover = empieza a arrastrar; si se mueve antes, es desplazar la pantalla
  $('#menuList').addEventListener('pointerdown', (e) => {
    if (drag || press || e.button > 0 || !e.isPrimary) return;
    const el = e.target.closest('.pcard');
    if (!el) return;
    const me = { el, id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY };
    me.timer = setTimeout(() => { if (press === me && !drag) { press = null; beginDrag(el, me.lx, me.ly); } }, 350);
    press = me;
  });
  addEventListener('pointermove', (e) => {
    if (drag) { e.preventDefault(); drag.x = e.clientX; drag.y = e.clientY; schedule(); return; }
    if (press && e.pointerId === press.id) {
      press.lx = e.clientX; press.ly = e.clientY;
      if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) > 8) { clearTimeout(press.timer); press = null; }
    }
  }, { passive: false });
  const release = () => { if (press) { clearTimeout(press.timer); press = null; } if (drag) endDrag(); };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('blur', release);  $('#menuList').addEventListener('contextmenu', (e) => { if (e.target.closest('.pcard')) e.preventDefault(); });
  $('#menuList').addEventListener('selectstart', (e) => { if (e.target.closest?.('.pcard') || e.target.parentElement?.closest('.pcard')) e.preventDefault(); });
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
      pcat = name; // queda elegida para agregarle productos
      renderMenu();
      saveMenuOrder();
      toast(`Sección "${name}" agregada`);
      UI.popIn([$(`#menuList [data-pcat="${CSS.escape(name)}"]`)].filter(Boolean));
      return;
    }
    const np = e.target.closest('[data-newp]');
    if (np) return openProduct(null, np.dataset.newp || pcat || '');
    const sm = e.target.closest('[data-secmenu]');
    if (sm) {
      const name = sm.dataset.secmenu;
      const rename = async () => {
        const nn = await askSection('Cambiar nombre', name);
        if (!nn || nn === name) return;
        if (sectionList().includes(nn)) return toast('Ya existe una sección con ese nombre.', 'error');
        state.settings.sections = JSON.stringify(sectionList().map((s) => (s === name ? nn : s)));
        state.products.forEach((p) => { if (p.category === name) p.category = nn; });
        if (pcat === name) pcat = nn;
        renderMenu();
        saveMenuOrder();
        if (secPhotos()[name]) api('/api/admin/section-photo', { body: { rename: { from: name, to: nn } } }).then((r) => { state.settings = r.settings; renderMenu(); }).catch(() => {});
      };
      const remove = async () => {
        const n = state.products.filter((p) => p.category === name).length;
        if (n && !(await confirmDialog(`Sus ${n} ${n === 1 ? 'producto pasa' : 'productos pasan'} a "Sin sección".`, { title: `¿Eliminar "${name}"?`, ok: 'Eliminar', danger: true }))) return;
        state.settings.sections = JSON.stringify(sectionList().filter((s) => s !== name));
        state.products.forEach((p) => { if (p.category === name) p.category = ''; });
        const secEl = $(`#menuList [data-sec="${CSS.escape(name)}"]`);
        await new Promise((res) => UI.leave(secEl, res));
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
          const keep = state.settings.section_photos;
          state.settings.section_photos = JSON.stringify({ ...secPhotos(), [name]: url });
          renderMenu();
          try { const r = await api('/api/admin/section-photo', { body: { name, photo: url } }); state.settings.section_photos = r.settings.section_photos; toast(`Foto de "${name}" guardada`); } catch (err) { state.settings.section_photos = keep; renderMenu(); toast(err.message, 'error', 5000); }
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
    if (pc) return setPcat(pc.dataset.pcat);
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
      UI.showIf($('[data-prm]'), !!url);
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
  /**
   * Recortar en cuadro. Una foto grande del teléfono (4000 px) se reduce primero a una copia de
   * trabajo de 2048 px: así moverla y acercarla va fluido y el resultado sale igual de nítido.
   * Con withOriginal también regresa esa copia (para volver a encuadrar después).
   */
  function cropImage(src, { size = 900, withOriginal = false } = {}) {
    return new Promise((resolve) => {
      const isFile = src instanceof Blob;
      const url = isFile ? URL.createObjectURL(src) : src;
      const img = new Image();
      if (!isFile) img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onerror = () => { if (isFile) URL.revokeObjectURL(url); toast('No se pudo abrir esa imagen.', 'error'); resolve(null); };
      img.onload = () => {
        const MAXW = 2048;
        const k0 = Math.min(1, MAXW / Math.max(img.naturalWidth, img.naturalHeight));
        const W = Math.max(1, Math.round(img.naturalWidth * k0)), H = Math.max(1, Math.round(img.naturalHeight * k0));
        const work = document.createElement('canvas');
        work.width = W; work.height = H;
        const wg = work.getContext('2d');
        wg.imageSmoothingQuality = 'high';
        wg.drawImage(img, 0, 0, W, H);
        if (isFile) URL.revokeObjectURL(url);
        const wrap = document.createElement('div');
        wrap.className = 'crop-screen';
        wrap.innerHTML = `<header class="crop-head"><button class="icon-btn" type="button" data-cx aria-label="Cancelar">${icon('x', 20)}</button><b>Encuadra la foto</b><span></span></header>
          <div class="crop-stage"><div class="crop-frame"></div></div>
          <div class="crop-tools">
            <div class="crop-zoom">${icon('zoom-out', 16)}<input type="range" min="1" max="4" step="0.01" value="1" aria-label="Acercar">${icon('zoom-in', 16)}</div>
            <p>Arrastra para mover · pellizca para acercar</p>
            <div class="row2"><button class="btn btn-xl" type="button" data-cx>Cancelar</button><button class="btn btn-primary btn-xl" type="button" data-cok>${icon('crop', 16)} Usar foto</button></div>
          </div>`;
        document.body.appendChild(wrap);
        UI.lockScroll();
        requestAnimationFrame(() => wrap.classList.add('open'));
        const frame = $('.crop-frame', wrap), zoomEl = $('input', wrap);
        work.className = 'crop-pic';
        frame.appendChild(work);
        let F = 0, base = 1, z = 1, tx = 0, ty = 0, raf = 0;
        const layout = () => {
          F = frame.clientWidth;
          base = Math.max(F / W, F / H); // la foto siempre cubre el cuadro
          // El tamaño se pone una vez; mover y acercar sólo cambian la transformación (va por la tarjeta de video)
          work.style.width = W * base + 'px';
          work.style.height = H * base + 'px';
          paint();
        };
        const clamp = () => {
          const w = W * base * z, h = H * base * z;
          tx = Math.max(-(w - F) / 2, Math.min((w - F) / 2, tx));
          ty = Math.max(-(h - F) / 2, Math.min((h - F) / 2, ty));
        };
        const paint = () => {
          raf = 0;
          clamp();
          work.style.transform = `translate(-50%, -50%) translate3d(${tx}px, ${ty}px, 0) scale(${z})`;
          zoomEl.value = z;
        };
        const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
        const setZoom = (nz, cx = 0, cy = 0) => {
          nz = Math.max(1, Math.min(4, nz));
          tx = cx - ((cx - tx) * nz) / z;
          ty = cy - ((cy - ty) * nz) / z;
          z = nz;
          queue();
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
          } else if (now.length >= 2 && was.length >= 2) {
            const d0 = Math.hypot(was[0].x - was[1].x, was[0].y - was[1].y) || 1;
            const d1 = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y);
            const m0 = { x: (was[0].x + was[1].x) / 2, y: (was[0].y + was[1].y) / 2 }, m1 = { x: (now[0].x + now[1].x) / 2, y: (now[0].y + now[1].y) / 2 };
            const nz = Math.max(1, Math.min(4, start.z * (d1 / d0)));
            tx = m1.x - ((m0.x - start.tx) * nz) / start.z;
            ty = m1.y - ((m0.y - start.ty) * nz) / start.z;
            z = nz;
          }
          queue();
        });
        const up = (e) => { pts.delete(e.pointerId); start = { tx, ty, z, pts: new Map([...pts].map(([k, v]) => [k, { ...v }])) }; };
        stage.addEventListener('pointerup', up);
        stage.addEventListener('pointercancel', up);
        stage.addEventListener('wheel', (e) => { e.preventDefault(); const p = rel(e); setZoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), p.x, p.y); }, { passive: false });
        zoomEl.addEventListener('input', () => setZoom(+zoomEl.value));
        const close = (val) => {
          removeEventListener('resize', layout);
          UI.unlockScroll();
          cancelAnimationFrame(raf);
          wrap.classList.remove('open');
          setTimeout(() => wrap.remove(), 280);
          resolve(val);
        };
        $$('[data-cx]', wrap).forEach((b) => b.addEventListener('click', () => close(null)));
        $('[data-cok]', wrap).addEventListener('click', () => {
          clamp();
          const k = base * z;
          const sw = F / k, sx = W / 2 + (-F / 2 - tx) / k, sy = H / 2 + (-F / 2 - ty) / k;
          const c = document.createElement('canvas');
          c.width = c.height = size;
          const g = c.getContext('2d');
          g.fillStyle = '#fff';
          g.fillRect(0, 0, size, size);
          g.imageSmoothingQuality = 'high';
          g.drawImage(work, sx, sy, sw, sw, 0, 0, size, size);
          const out = c.toDataURL('image/jpeg', 0.85);
          close(withOriginal ? { url: out, original: work.toDataURL('image/jpeg', 0.82) } : out);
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
  let archPainted = '';
  function paintArchive(d) {
    const box = $('#archiveBody');
    const sig = JSON.stringify(d);
    if (sig === archPainted && box.children.length) return; // ya está así en pantalla
    archPainted = sig;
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
      <section class="arch-orders"><div class="section-t">Pedidos entregados</div>
        ${d.orders.length ? `<ul class="arch-list">${d.orders.map((o) => `<li>
          <details><summary><span class="tm">${esc(timeOf(o.updated_at))}</span>
            <span class="t"><b>${esc(o.name)}</b><small>${o.kind === 'domicilio' ? 'A domicilio' : 'Para recoger'} · ${o.items.reduce((t, x) => t + x.qty, 0)} productos</small></span>
            <em>${money(o.total)}</em></summary>
            <div class="arch-det">
              <ul class="oc-items">${o.items.map((x) => `<li><b>${x.qty}×</b><span>${esc(x.name)}${x.unit ? ` <small>(${esc(x.unit)})</small>` : ''} · ${money(x.price)}</span><em>${money(x.total)}</em></li>`).join('')}</ul>
              <p><b>Pedido</b> #${esc(o.code)} · llegó ${esc(timeOf(o.created_at))}, entregado ${esc(timeOf(o.updated_at))}</p>
              <p><b>Cliente</b> ${esc(o.name)}${o.phone ? ` · <a href="tel:${esc(digits(o.phone))}">${esc(phoneFmt(o.phone))}</a>` : ' · sin teléfono'}</p>
              ${o.kind === 'domicilio' ? `<p><b>Dirección</b> ${esc(o.address)}${o.address_ref ? ' · ' + esc(o.address_ref) : ''}</p>` : ''}
              ${o.delivery_fee ? `<p><b>Envío</b> ${money(o.delivery_fee)}</p>` : ''}
              ${o.notes ? `<p><b>Notas</b> ${esc(o.notes)}</p>` : ''}
            </div></details></li>`).join('')}</ul>`
          : `<p class="nx-empty card panel">${d.day === d.today ? 'Aún no hay pedidos entregados hoy.' : 'Sin pedidos entregados ese día.'}</p>`}
      </section>`;
  }
  $('[data-section="archive"]').addEventListener('click', (e) => {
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
        <p class="field-note">Así se ve la portada para tus clientes. Mantén presionado el logo o el texto para moverlos.</p>
        <div class="hero hero-sim hero-free" data-heroprev role="button" tabindex="0" aria-label="Portada">
          <div data-herobox></div>
          <span class="ph-edit" data-heroframe>${icon('crop', 14)} Editar</span>
        </div>
        <div class="field tcolor-field"><span>Color del texto</span>
          <button type="button" class="tcolor-cur" data-tcolortoggle aria-expanded="false"><i data-tcolorcur></i><span>Cambiar color</span>${icon('chevron-down', 16)}</button>
          <div class="tcolors" role="group" aria-label="Color del texto" hidden>
            ${['#ffffff', '#18181b', '#fde68a', '#f97316', '#dc2626', '#16a34a'].map((c) => `<button type="button" class="tcolor" data-tcolor="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('')}
            <label class="tcolor tcolor-any" aria-label="Otro color">${icon('plus', 14)}<input type="color" data-tcolorany></label>
          </div></div>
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
    // "Pedidos en línea" y "Servicio a domicilio" se aplican en cuanto se tocan
    ['accepting', 'delivery'].forEach((k) => f[k]?.addEventListener('change', async () => {
      try {
        const r = await api('/api/admin/settings', { body: { [k]: f[k].checked } });
        state.settings = r.settings;
        paintShopState();
        toast(k === 'accepting' ? (f[k].checked ? 'Pedidos en línea activados' : 'Pedidos en línea en pausa') : (f[k].checked ? 'Servicio a domicilio activado' : 'Servicio a domicilio desactivado'));
      } catch (err) { f[k].checked = !f[k].checked; toast(err.message, 'error', 5000); }
    }));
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
  let heroAbort = null;
  function bindHero(f) {
    const prev = $('[data-heroprev]', f), box = $('[data-herobox]', f), rm = $('[data-herorm]', f), fr = $('[data-heroframe]', f), dim = f.hero_dim;
    const show = $('[data-logoshow]', f), size = $('[data-logosize]', f);
    let lay = UI.heroLayout(state.settings);
    let firstPaint = true;
    const vis = (el, on) => { if (!el) return; if (firstPaint) el.hidden = !on; else UI.showIf(el, on); };
    const paint = () => {
      const img = state.settings.hero_image;
      prev.classList.toggle('has-img', !!img);
      prev.style.setProperty('--img', img ? `url("${img}")` : 'none');
      prev.style.setProperty('--dim', String((+dim.value || 0) / 100));
      const tag = esc(f.tagline.value.trim()).replace(/,\s*/, ',<br>');
      box.innerHTML = UI.heroHTML(lay, { tag, state: 'Abierto · cierra 7:00 pm', off: false, logo: `${UI.BASE}/assets/img/logo.webp` });
      const tc = (lay.title.color || '#ffffff').toLowerCase();
      $$('[data-tcolor]', f).forEach((b) => b.classList.toggle('on', b.dataset.tcolor === tc));
      $('.tcolor-any', f).classList.toggle('on', !$$('[data-tcolor]', f).some((b) => b.dataset.tcolor === tc));
      $('[data-tcolorany]', f).value = tc;
      $('[data-tcolorcur]', f).style.setProperty('--c', tc);
      $('.hero-sim ~ .chips', f)?.classList.toggle('three', !!img);
      show.checked = !!lay.logo.show;
      size.value = lay.logo.size;
      $('[data-logosizeval]', f).textContent = `${lay.logo.size}%`;
      vis($('[data-logosizerow]', f), !!lay.logo.show);
      $('[data-dimval]', f).textContent = `${dim.value}%`;
      vis($('[data-dimrow]', f), !!img);
      vis(rm, !!img);
      fr.hidden = !img;
      firstPaint = false;
      $('[data-herolbl]', f).textContent = img ? 'Cambiar imagen' : 'Agregar imagen';
    };
    // Guardar el acomodo (un momento después del último cambio)
    let saveT = 0;
    const saveLayout = (body = { hero_layout: lay }) => {
      clearTimeout(saveT);
      saveT = setTimeout(async () => {
        try { const r = await api('/api/admin/settings', { body }); state.settings = r.settings; toast('Portada actualizada'); } catch (err) { toast(err.message, 'error', 5000); }
      }, 500);
    };
    show.addEventListener('change', () => {
      lay.logo.show = show.checked;
      const lg = $('[data-hx="logo"]', box);
      const E = 'cubic-bezier(.2, .8, .2, 1)';
      lg?.getAnimations().forEach((a) => a.cancel());
      if (lg && !reduceMotion) {
        if (show.checked) { lg.hidden = false; lg.animate([{ scale: '.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 360, easing: E }); }
        else lg.animate([{ scale: '1', opacity: 1 }, { scale: '.6', opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.4, 0, .8, .4)', fill: 'forwards' }).onfinish = () => { if (!lay.logo.show) lg.hidden = true; lg.getAnimations().forEach((a) => a.cancel()); };
      } else if (lg) lg.hidden = !show.checked;
      vis($('[data-logosizerow]', f), show.checked);
      saveLayout();
    });
    // Color del texto: se ve al momento y se guarda
    // Los colores se abren con animación y se cierran al elegir
    const pal = $('.tcolors', f), tog = $('[data-tcolortoggle]', f);
    let palAnim = null;
    // Abrir: el espacio se despliega y los colores aparecen uno tras otro.
    // Cerrar: lo mismo al revés (del último al primero) y luego el espacio se pliega.
    const PAL_EASE = 'cubic-bezier(.2, .8, .2, 1)';
    const openPal = (open) => {
      if (open === !pal.hidden && !pal._closing) return;
      tog.setAttribute('aria-expanded', String(open));
      tog.classList.toggle('open', open);
      const sws = [...pal.children];
      palAnim?.cancel();
      sws.forEach((sw) => sw._a?.cancel());
      pal._closing = false;
      if (reduceMotion) { pal.hidden = !open; return; }
      if (open) {
        pal.hidden = false;
        const h = pal.scrollHeight;
        palAnim = pal.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 260, easing: PAL_EASE });
        sws.forEach((sw, i) => { sw._a = sw.animate([{ scale: '.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 320, delay: 30 * i, easing: PAL_EASE, fill: 'backwards' }); });
      } else {
        pal._closing = true;
        const h = pal.offsetHeight, n = sws.length;
        sws.forEach((sw, i) => { sw._a = sw.animate([{ scale: '1', opacity: 1 }, { scale: '.6', opacity: 0 }], { duration: 240, delay: 26 * (n - 1 - i), easing: 'cubic-bezier(.4, 0, .8, .4)', fill: 'forwards' }); });
        palAnim = pal.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 240, delay: 26 * (n - 1) + 120, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
        palAnim.onfinish = () => { pal.hidden = true; pal._closing = false; palAnim.cancel(); sws.forEach((sw) => sw._a?.cancel()); };
      }
    };    tog.addEventListener('click', () => openPal(pal.hidden || pal._closing));
    const setColor = (c) => { lay.title.color = c; const h = $('[data-hx="title"]', box); if (h) h.style.color = c; paint(); saveLayout(); setTimeout(() => openPal(false), 180); };
    $$('[data-tcolor]', f).forEach((b) => b.addEventListener('click', () => setColor(b.dataset.tcolor)));
    $('[data-tcolorany]', f).addEventListener('input', (e) => { lay.title.color = e.target.value; const h = $('[data-hx="title"]', box); if (h) h.style.color = e.target.value; });
    $('[data-tcolorany]', f).addEventListener('change', (e) => setColor(e.target.value));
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
      const was = new Map($$('.hx', box).map((x) => [x.dataset.hx, x.getBoundingClientRect()]));
      paint();
      if (!reduceMotion) $$('.hx', box).forEach((x) => { const a = was.get(x.dataset.hx), b = x.getBoundingClientRect(); if (a && a.width) x.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, scale: String(a.width / (b.width || 1)) }, { transform: 'none', scale: '1' }], { duration: 480, easing: 'cubic-bezier(.2, .8, .2, 1)' }); });
      saveLayout({ hero_layout: null });
    });

    // Mantener presionado (~0.35 s) el logo o las letras y moverlos con el dedo
    let press = null, drag = null, moved = false;
    heroAbort?.abort();
    heroAbort = new AbortController();
    const sig = { signal: heroAbort.signal };
    document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false, ...sig });
    prev.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('[data-hx]');
      if (!el || drag || press || e.button > 0 || !e.isPrimary) return;
      const me = { el, id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY };
      me.timer = setTimeout(() => {
        if (press !== me) return;
        press = null;
        // Se mide una sola vez al levantarlo; mientras se mueve sólo cambia su posición en pantalla
        const r = prev.getBoundingClientRect(), b = el.getBoundingClientRect();
        drag = { el, key: el.dataset.hx, r, bl: b.left - r.left, bt: b.top - r.top, w: b.width, h: b.height, gx: me.lx - b.left, gy: me.ly - b.top, x: 0, y: 0, mx: me.lx, my: me.ly, raf: 0 };
        el.classList.add('hx-drag');
        prev.classList.add('arranging');
        navigator.vibrate?.(15);
        if (!reduceMotion) el.animate([{ scale: '1' }, { scale: '1.06' }], { duration: 180, easing: 'cubic-bezier(.2, 0, .2, 1)', fill: 'forwards' });
      }, 350);
      press = me;
    }, sig);
    const heroFrame = () => {
      const d = drag;
      if (!d) return;
      d.raf = 0;
      const { r, w, h } = d;
      d.x = Math.max(0, Math.min(r.width - w, d.mx - r.left - d.gx));
      d.y = Math.max(0, Math.min(r.height - h, d.my - r.top - d.gy));
      d.el.style.transform = `translate3d(${d.x - d.bl}px, ${d.y - d.bt}px, 0)`;
    };
    addEventListener('pointermove', (e) => {
      if (drag) {
        e.preventDefault();
        drag.mx = e.clientX; drag.my = e.clientY;
        if (!drag.raf) drag.raf = requestAnimationFrame(heroFrame);
        return;
      }
      if (press && e.pointerId === press.id) {
        press.lx = e.clientX; press.ly = e.clientY;
        if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) > 8) { clearTimeout(press.timer); press = null; }
      }
    }, { passive: false, ...sig });
    const release = () => {
      if (press) { clearTimeout(press.timer); press = null; }
      if (!drag) return;
      const d = drag;
      drag = null;
      cancelAnimationFrame(d.raf);
      heroFrameFinal(d);
      d.el.getAnimations().forEach((a) => a.cancel());
      if (!reduceMotion) d.el.animate([{ scale: '1.06' }, { scale: '1' }], { duration: 260, easing: 'cubic-bezier(.2, 0, .2, 1)' });
      d.el.classList.remove('hx-drag');
      prev.classList.remove('arranging');
      moved = true;
      setTimeout(() => { moved = false; }, 350);
      saveLayout();
    };
    // Al soltar: la posición final se guarda en % del cuadro (así se ve igual en la página)
    const heroFrameFinal = (d) => {
      if (d.mx !== undefined) { const { r, w, h } = d; d.x = Math.max(0, Math.min(r.width - w, d.mx - r.left - d.gx)); d.y = Math.max(0, Math.min(r.height - h, d.my - r.top - d.gy)); }
      const o = lay[d.key];
      o.x = Math.round(d.x / d.r.width * 1000) / 10; o.y = Math.round(d.y / d.r.height * 1000) / 10;
      d.el.style.transform = '';
      d.el.style.left = o.x + '%'; d.el.style.top = o.y + '%';
    };    addEventListener('pointerup', release, sig);
    addEventListener('pointercancel', release, sig);
    prev.addEventListener('contextmenu', (e) => e.preventDefault(), sig);

    // Quitar: se ve al momento y se borra atrás (si falla, regresa como estaba)
    const send = async (body, ok) => {
      const before = { ...state.settings };
      if (body.remove) { state.settings = { ...state.settings, hero_image: '' }; paint(); }
      prev.classList.add('saving');
      try { const r = await api('/api/admin/hero', { body }); state.settings = r.settings; toast(ok); }
      catch (err) { state.settings = before; paint(); toast(err.message, 'error', 5000); }
      prev.classList.remove('saving');
    };    // Al elegir o volver a encuadrar, la portada cambia al momento; la foto se sube atrás
    const frame = async (src, isNew) => {
      const res = await cropImage(src, { size: 1200, withOriginal: !!isNew });
      if (!res) return;
      const url = isNew ? res.url : res;
      const keep = { ...state.settings };
      state.settings = { ...state.settings, hero_image: url };
      paint();
      const body = { photo: url, original: isNew ? res.original : '' };
      try {
        const r = await (prev.classList.add('saving'), api('/api/admin/hero', { body }));
        state.settings = r.settings;
        // La vista se queda con la que ya se ve (es la misma); el fondo cambia a la guardada sin parpadeo
        const pre = new Image();
        pre.onload = () => { if (state.settings.hero_image === r.settings.hero_image) paint(); };
        pre.src = r.settings.hero_image;
        toast('Portada actualizada');
      } catch (err) { state.settings = keep; paint(); toast(err.message, 'error', 5000); }
      prev.classList.remove('saving');
    };
    f.tagline.addEventListener('input', paint);
    // El texto y el oscurecido de la portada se guardan solos (como el acomodo), sin ir hasta "Guardar"
    let tagT = 0;
    f.tagline.addEventListener('input', () => { clearTimeout(tagT); tagT = setTimeout(() => saveLayout({ tagline: f.tagline.value.trim() }), 700); });
    dim.addEventListener('change', () => saveLayout({ hero_dim: +dim.value }));
    dim.addEventListener('input', () => { prev.style.setProperty('--dim', String((+dim.value || 0) / 100)); $('[data-dimval]', f).textContent = `${dim.value}%`; });
    $('#heroInput', f).addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      frame(file, true);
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
      send({ remove: true }, 'Portada actualizada');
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
  // ---------- Precarga: cada sección se prepara en segundo plano y sólo se redibuja si cambió algo ----------
  const drawn = {};
  const sigOf = (name) => ({
    menu: () => JSON.stringify([state.products, state.settings.sections, state.settings.section_photos]),
    settings: () => JSON.stringify([state.settings, state.week]),
    share: () => BOOT.menuUrl + state.settings.shop_name,
  }[name]?.() ?? null);
  function prepare(name) {
    if (name === 'orders') return renderOrders();
    if (name === 'archive') return renderArchive();
    if (name === 'product') return;
    const sig = sigOf(name);
    if (sig !== null && drawn[name] === sig) return;
    if (name === 'menu') renderMenu();
    if (name === 'settings') renderSettings();
    if (name === 'share') renderShare();
    drawn[name] = sigOf(name);
  }
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
  function prewarm() {
    ['menu', 'share', 'settings'].forEach((n, i) => idle(() => { if (state.section !== n) { try { prepare(n); } catch { /* se dibuja al abrirla */ } } }, { timeout: 1500 + i * 500 }));
  }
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
      // Casi siempre ya está precargada: sólo se vuelve a dibujar si algo cambió
      prepare(name);
      $$('.enter', inEl).forEach((x) => x.classList.remove('enter'));
    };
    if (reduceMotion || instant) { outEl.hidden = true; enter(); return; }
    $$('[data-section].leaving').forEach((x) => x.getAnimations().forEach((a) => a.finish()));
    UI.slideOut(outEl, dir, { done: () => { if (state.section !== outEl.dataset.section) outEl.hidden = true; } });
    enter();
    UI.slideIn(inEl, dir, { stagger: false }); // llega ya acomodada, tal como va a quedar
  }
  // ---------- Barra de abajo: el resaltado viaja de una pestaña a otra ----------
  // Va en línea recta. Alrededor del botón redondo de Pedidos hay un "hueco" (como agua y aceite):
  // la parte del resaltado que se acerca al círculo se recorta con borde curvo, así pasa por debajo
  // esquivándolo. Al elegir Pedidos entra al círculo y el hueco se lo "come"; al salir, sale de ahí.
  const navBar = $('.bottom-nav');
  const glideWrap = document.createElement('span');
  glideWrap.className = 'nav-glide-wrap';
  glideWrap.setAttribute('aria-hidden', 'true');
  const glide = document.createElement('span');
  glide.className = 'nav-glide';
  glideWrap.appendChild(glide);
  navBar.appendChild(glideWrap);
  const circleGeo = () => {
    const c = $('.nav-center', navBar);
    const ox = c.offsetParent === navBar ? 0 : c.offsetParent.offsetLeft, oy = c.offsetParent === navBar ? 0 : c.offsetParent.offsetTop;
    return { cx: c.offsetLeft + ox + c.offsetWidth / 2, cy: c.offsetTop + oy + c.offsetHeight / 2, r: c.offsetWidth / 2 };
  };
  const carve = () => {
    const { cx, cy, r } = circleGeo(), R = r + 6;
    const m = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${R}px, #000 ${R + 1.5}px)`;
    glideWrap.style.webkitMaskImage = m;
    glideWrap.style.maskImage = m;
  };
  const itemBox = (key) => {
    const el = $(`.nav-item[data-nav="${key}"]`, navBar);
    return el && { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, radius: 10 };
  };
  // Dentro del círculo (queda completamente en el hueco: se ve como que el círculo se lo come)
  const eatBox = () => { const { cx, cy } = circleGeo(); return { left: cx - 18, top: cy - 18, width: 36, height: 36, radius: 18 }; };
  const frameOf = (b) => ({ left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', borderRadius: b.radius + 'px' });
  let navKey = 'orders';
  const boxFor = (key) => (key === 'orders' ? eatBox() : itemBox(key));
  const placeGlide = (key) => {
    carve();
    glide.getAnimations().forEach((a) => a.cancel());
    const b = boxFor(key);
    if (b) Object.assign(glide.style, frameOf(b));
  };
  function syncNav(from, to) {
    const navOf = (s) => (s === 'product' ? 'menu' : s);
    const f = navOf(from), t = navOf(to);
    $('.nav-center').classList.toggle('on', t === 'orders');
    $$('.nav-item', navBar).forEach((x) => x.classList.toggle('on', x.dataset.nav === t));
    if (f === t && navKey === t) return;
    const fromKey = navKey;
    navKey = t;
    if (reduceMotion) { placeGlide(t); return; }
    const a = boxFor(fromKey), z = boxFor(t);
    if (!a || !z) { placeGlide(t); return; }
    carve();
    // Línea recta y sin frenar; hacia Pedidos acelera al entrar (se lo traga), desde Pedidos sale con impulso
    const easing = t === 'orders' ? 'cubic-bezier(.5, 0, .75, .5)' : fromKey === 'orders' ? 'cubic-bezier(.25, .5, .5, 1)' : 'cubic-bezier(.4, 0, .2, 1)';
    const dist = Math.abs(a.left - z.left);
    Object.assign(glide.style, frameOf(z));
    glide.getAnimations().forEach((x) => x.cancel());
    const anim = glide.animate([frameOf(a), frameOf(z)], { duration: Math.round(Math.min(460, 240 + dist * 0.7)), easing });
    anim.onfinish = () => { if (navKey === t) placeGlide(t); }; // queda exactamente sobre la opción
  }
  // Si la barra cambia de tamaño (girar el teléfono, cargar la letra, escritorio) el resaltado se vuelve a poner justo en su lugar
  addEventListener('resize', () => placeGlide(navKey));
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (!glide.getAnimations().length) placeGlide(navKey); }).observe(navBar);
  document.fonts?.ready.then(() => placeGlide(navKey));
  requestAnimationFrame(() => placeGlide(navKey));  $('#nav').addEventListener('click', (e) => { const b = e.target.closest('[data-nav]'); if (b) showSection(b.dataset.nav); });
  $('[data-newp-top]')?.addEventListener('click', () => openProduct(null));

  // ---------- Arranque ----------
  $('#shopName').textContent = state.settings.shop_name;
  $('#homeDate').textContent = dayLong(BOOT.today);
  renderOrders();
  // La app siempre abre en Pedidos; el historial de hoy se carga en segundo plano para que ya esté listo
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch { /* sin historial */ }
  setTimeout(() => fetchArchive(BOOT.today).catch(() => {}), 1200);
  setTimeout(prewarm, 700); // las demás secciones quedan listas antes de abrirlas
  // Efecto resorte en todo el panel: secciones y hojas (no mientras se arrastra algo)
  UI.rubberBand((target) => {
    if (drag || press || target.closest?.('.crop-screen, .hero-sim, iframe, .map-frame, .dd-pop')) return null;
    const mb = target.closest?.('.modal-body');
    if (mb) return { scroller: mb, content: mb.firstElementChild };
    if (target.closest?.('.overlay, .bottom-nav')) return null;
    return { scroller: document.scrollingElement, content: $('[data-section]:not([hidden]):not(.leaving)') };
  });
  // Se abrió con la copia guardada: en cuanto llegan los datos del servidor se pone al día sin recargar
  window.addEventListener('sb:panel', (e) => {
    const b = e.detail;
    Object.assign(BOOT, { open: b.open, today: b.today, week: b.week, last_id: b.last_id, user: b.user });
    state.settings = b.settings;
    state.week = b.week;
    state.orders = b.active || [];
    state.lastId = Math.max(state.lastId, b.last_id || 0);
    renderOrders();
    if (!drag) { state.products = b.products; if (state.section === 'menu') renderMenu(); }
    $('#homeDate').textContent = dayLong(BOOT.today);
  });
  state.push = false;
  if (UI.notifyOn() && UI.pushSupported()) UI.pushSubscribe().then((ok) => { state.push = !!ok; }).catch(() => { state.push = false; });
})();
