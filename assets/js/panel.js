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
    archiveDay: BOOT.today, push: false, editing: null,
    // Cancelados: el pedido se borra de la base; aquí sólo queda el aviso "Cancelado" hasta quitarlo
    cancelled: (() => { try { return JSON.parse(sessionStorage.getItem('donchuy.cancelados')) || []; } catch { return []; } })(),
    handled: new Set(), // pedidos que este teléfono acaba de entregar o cancelar
  };

  // =====================================================================
  //  Pedidos: sólo los que esperan, el más viejo arriba
  // =====================================================================
  const nextStep = (o) => (o.status === 'nuevo' ? { st: 'preparando', label: 'Empezar a preparar', ic: 'flame' }
    : o.status === 'preparando' ? (o.kind === 'domicilio' ? { st: 'en_camino', label: 'Salió a entregar', ic: 'truck' } : { st: 'listo', label: 'Ya está listo', ic: 'check' })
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

  function orderCard(o) {
    const n = nextStep(o);
    return `<article class="ocard st-${o.status}" data-oid="${o.id}">
      <div class="oc-top"><span class="oc-kind ${o.kind}">${icon(o.kind === 'domicilio' ? 'truck' : 'bag', 14)} ${o.kind === 'domicilio' ? 'A domicilio' : 'Para recoger'}</span>
        <span class="oc-time" data-ago="${esc(o.created_at)}">${esc(timeOf(o.created_at))} · ${esc(ago(o.created_at))}</span></div>
      <div class="oc-name"><b>${esc(o.name)}</b><span class="oc-st">${esc(STATUS[o.status])}</span></div>
      <ul class="oc-items">${o.items.map((x) => `<li><b>${x.qty}×</b><span>${esc(x.name)}${x.unit ? ` <small>(${esc(x.unit)})</small>` : ''}</span><em>${money(x.total)}</em></li>`).join('')}</ul>
      ${o.kind === 'domicilio' ? `<a class="oc-addr" href="${esc(mapHref(o))}" target="_blank" rel="noopener">${icon('map-pin', 15)}<span>${esc(o.address)}${o.address_ref ? `<small>${esc(o.address_ref)}</small>` : ''}</span>${icon('external', 14)}</a>` : ''}
      ${o.notes ? `<p class="oc-notes">${icon('message', 14)} ${esc(o.notes)}</p>` : ''}
      <div class="oc-total"><span>#${esc(o.code)} · ${esc(phoneFmt(o.phone))}</span><b>${money(o.total)}${o.delivery_fee === null ? ' <small>+ envío</small>' : ''}</b></div>
      <div class="oc-actions">
        <button class="btn btn-primary btn-block" type="button" data-st="${n.st}">${icon(n.ic, 16)} ${n.label}</button>
        <div class="row2">
          ${UI.waBtn(waHref(o), 'WhatsApp', '', '')}
          <a class="btn" href="tel:${esc(digits(o.phone))}">${icon('phone', 15)} Llamar</a>
        </div>
        <button class="btn btn-ghost btn-block oc-cancel" type="button" data-st="cancelado">Cancelar pedido</button>
      </div></article>`;
  }
  function renderOrders() {
    const box = $('#ordersList');
    const list = state.orders;
    $('#ordersCount').textContent = list.length ? `${list.length} ${list.length === 1 ? 'pedido espera' : 'pedidos esperan'}` : '';
    const gone = state.cancelled.map((c) => `<div class="ocard cancelled" data-cid="${c.id}"><span class="oc-x">${icon('ban', 15)} Cancelado</span>`
      + `<span class="t"><b>${esc(c.name)}</b><small>#${esc(c.code)} · ${money(c.total)} · ${c.by === 'cliente' ? 'lo canceló el cliente' : 'cancelado aquí'}</small></span>`
      + `<button class="icon-btn sm" type="button" data-dismiss="${c.id}" aria-label="Quitar">${icon('x', 15)}</button></div>`).join('');
    box.innerHTML = gone + (list.length ? list.map(orderCard).join('')
      : `<div class="empty-state">${icon('bag', 28)}<b>Sin pedidos por ahora</b><small>Aquí aparecen los pedidos nuevos, el más viejo arriba. Los entregados se van al Archivo.</small></div>`);
    const badge = $('#navBadge');
    const nuevos = list.filter((o) => o.status === 'nuevo').length;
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
    const b = e.target.closest('[data-st]');
    if (!b) return;
    const card = b.closest('[data-oid]');
    const o = state.orders.find((x) => x.id === +card.dataset.oid);
    if (!o) return;
    const st = b.dataset.st;
    if (st === 'cancelado' && !(await confirmDialog(`El pedido de ${o.name} se cancela y se borra. No se puede deshacer.`, { title: '¿Cancelar el pedido?', ok: 'Sí, cancelar', danger: true }))) return;
    b.disabled = true;
    const prev = o.status;
    try {
      const r = await api(`/api/admin/orders/${o.id}/status`, { body: { status: st } });
      const done = st === 'entregado' || st === 'cancelado';
      if (done) state.handled.add(o.id);
      const undo = { label: 'Deshacer', run: async () => { await api(`/api/admin/orders/${o.id}/status`, { body: { status: prev } }).catch((er) => toast(er.message, 'error')); loadOrders(); } };
      if (done) {
        // Se va al archivo con una salida suave
        const h = card.offsetHeight;
        const finish = () => { state.orders = state.orders.filter((x) => x.id !== o.id); if (st === 'cancelado') addCancelled(o, 'negocio'); renderOrders(); };
        if (reduceMotion) finish();
        else card.animate([{ opacity: 1, transform: 'none', height: h + 'px' }, { opacity: 0, transform: 'translateX(40%)', height: h + 'px', offset: 0.55 }, { opacity: 0, transform: 'translateX(40%)', height: '0px', marginBottom: '-12px' }], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = finish;
        if (st === 'entregado') toast('Entregado · se guardó en el Archivo', 'ok', 6000, undo); else toast('Pedido cancelado y borrado', 'ok', 5000);
      } else {
        Object.assign(o, r.order);
        const fresh = document.createElement('div');
        fresh.innerHTML = orderCard(o);
        card.replaceWith(fresh.firstElementChild);
        // Avisar al cliente por WhatsApp del nuevo estado
        toast(`${first(o.name)} · ${STATUS[st]}`, 'ok', 7000, { label: 'Avisar por WhatsApp', run: () => window.open(waHref(o, st), '_blank') });
      }
    } catch (err) { toast(err.message, 'error', 5000); b.disabled = false; }
  });

  // =====================================================================
  //  Menú
  // =====================================================================
  const ph = (p) => `<span class="mph">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : icon('utensils', 20)}</span>`;
  function renderMenu() {
    const list = state.products;
    $('#menuList').innerHTML = list.length ? list.map((p, i) => `<div class="prow ${p.available ? '' : 'off'}" data-pid="${p.id}">
        <button class="prow-main" type="button" data-edit="${p.id}">${ph(p)}
          <span class="t"><b>${esc(p.name)}</b><small>${money(p.price)}${p.unit ? ' / ' + esc(p.unit) : ''}${p.category ? ' · ' + esc(p.category) : ''}</small>
            ${p.available ? '' : '<span class="tag">Agotado</span>'}</span></button>
        <div class="prow-side">
          <label class="switch sm" title="Disponible"><input type="checkbox" data-avail="${p.id}" ${p.available ? 'checked' : ''} aria-label="Disponible"><i></i></label>
          <span class="ord">
            <button class="icon-btn sm" type="button" data-up="${p.id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">${icon('chevron-up', 15)}</button>
            <button class="icon-btn sm" type="button" data-down="${p.id}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Bajar">${icon('chevron-down', 15)}</button>
          </span>
        </div></div>`).join('')
      : `<div class="empty-state">${icon('utensils', 28)}<b>Tu menú está vacío</b><small>Agrega tus productos con su precio y foto.</small></div>`;
  }
  $('[data-section="menu"]').addEventListener('click', async (e) => {
    if (e.target.closest('[data-newp]')) return openProduct(null);
    const ed = e.target.closest('[data-edit]');
    if (ed) return openProduct(state.products.find((p) => p.id === +ed.dataset.edit));
    const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-down]');
    if (up || dn) {
      const id = +(up || dn).dataset[up ? 'up' : 'down'];
      const i = state.products.findIndex((p) => p.id === id), j = i + (up ? -1 : 1);
      if (j < 0 || j >= state.products.length) return;
      const list = [...state.products];
      [list[i], list[j]] = [list[j], list[i]];
      state.products = list;
      renderMenu();
      try { await api('/api/admin/products/order', { body: { ids: list.map((p) => p.id) } }); } catch (err) { toast(err.message, 'error'); }
    }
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
  function openProduct(p) {
    state.editing = { p, photo: null, remove: false };
    const cats = [...new Set(state.products.map((x) => x.category).filter(Boolean))];
    $('#prodHead').innerHTML = `<button class="icon-btn line" type="button" data-pback aria-label="Volver al menú">${icon('arrow-left')}</button>
      <div><h1>${p ? 'Editar producto' : 'Nuevo producto'}</h1><p>${p ? esc(p.name) : 'Se agrega al final del menú'}</p></div>`;
    $('#prodBody').innerHTML = `<form class="enter" id="pForm" autocomplete="off" novalidate>
      <div class="card panel form">
        <div class="pphoto" data-pphoto>${p?.photo ? `<img src="${esc(p.photo)}" alt="">` : `<span>${icon('image', 30)}<small>Sin foto</small></span>`}</div>
        <div class="chips center">
          <label class="btn btn-sm" for="pFile">${icon('camera', 14)} <span data-plbl>${p?.photo ? 'Cambiar foto' : 'Agregar foto'}</span></label>
          <button type="button" class="btn btn-sm btn-ghost" data-prm ${p?.photo ? '' : 'hidden'}>Quitar foto</button>
          <input type="file" accept="image/*" id="pFile" class="file-hide">
        </div>
        <p class="field-note center">Si la foto no es cuadrada podrás encuadrarla.</p>
      </div>
      <div class="card panel form">
        <label class="field"><span>Nombre</span><input name="name" maxlength="60" value="${esc(p?.name || '')}" placeholder="Ej. Kilo de maciza"></label>
        <label class="field"><span>Descripción <small>(opcional)</small></span><input name="description" maxlength="200" value="${esc(p?.description || '')}" placeholder="Ej. Incluye salsa, verdura y limones"></label>
        <div class="grid-2">
          <label class="field"><span>Precio</span><input name="price" inputmode="decimal" maxlength="9" value="${p ? esc(p.price) : ''}" placeholder="$"></label>
          <label class="field"><span>Se vende por</span><input name="unit" maxlength="30" value="${esc(p?.unit || '')}" placeholder="Ej. kilo"></label>
        </div>
        <label class="field"><span>Categoría <small>(agrupa el menú)</small></span><input name="category" maxlength="30" value="${esc(p?.category || '')}" placeholder="Ej. Carnitas"></label>
        <label class="switch"><input type="checkbox" name="available" ${!p || p.available ? 'checked' : ''}><i></i>Disponible para pedir</label>
      </div>
      <div class="panel-foot">
        ${p ? `<button class="btn btn-ghost danger-t" type="button" data-pdel>${icon('trash', 15)} Eliminar</button>` : '<button class="btn" type="button" data-pback>Cancelar</button>'}
        <span class="spacer"></span>
        <button class="btn btn-primary" type="submit" data-psave>${p ? 'Guardar cambios' : 'Agregar al menú'}</button>
      </div></form>`;
    const f = $('#pForm');
    enhanceCombo(f.unit, ['kilo', 'medio kilo', 'pieza', 'orden', 'orden de 5', 'litro', 'paquete'], '');
    if (cats.length) enhanceCombo(f.category, cats, '');
    f.price.addEventListener('input', () => { f.price.value = f.price.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); });
    $('#pFile').addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      ev.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) return toast('Elige una imagen (JPG, PNG o WebP).', 'error');
      const url = await cropImage(file);
      if (!url) return;
      state.editing.photo = url;
      state.editing.remove = false;
      $('[data-pphoto]').innerHTML = `<img src="${url}" alt="">`;
      $('[data-plbl]').textContent = 'Cambiar foto';
      $('[data-prm]').hidden = false;
    });
    $('[data-prm]').addEventListener('click', () => {
      state.editing.photo = null;
      state.editing.remove = true;
      $('[data-pphoto]').innerHTML = `<span>${icon('image', 30)}<small>Sin foto</small></span>`;
      $('[data-plbl]').textContent = 'Agregar foto';
      $('[data-prm]').hidden = true;
    });
    $$('[data-pback]').forEach((x) => x.addEventListener('click', () => showSection('menu')));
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
  function cropImage(file, { size = 900 } = {}) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onerror = () => { URL.revokeObjectURL(url); toast('No se pudo abrir esa imagen.', 'error'); resolve(null); };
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
          setTimeout(() => { wrap.remove(); URL.revokeObjectURL(url); }, 280);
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
  async function renderArchive() {
    const box = $('#archiveBody');
    box.innerHTML = '<div class="skel" style="height:110px"></div><div class="skel" style="height:220px;margin-top:12px"></div>';
    let d;
    try { d = await api('/api/admin/archive?day=' + state.archiveDay); } catch (err) { box.innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
    if (state.section !== 'archive') return;
    state.archiveDay = d.day;
    const days = d.days.includes(d.today) ? d.days : [d.today, ...d.days];
    const i = days.indexOf(d.day);
    const s = d.summary;
    $('#archDay').innerHTML = `<button class="icon-btn line" type="button" data-aday="${days[i + 1] || ''}" ${days[i + 1] ? '' : 'disabled'} aria-label="Día anterior">${icon('chevron-left')}</button>
      <label class="arch-date"><b>${d.day === d.today ? 'Hoy' : esc(dayLong(d.day))}</b><small>${d.day === d.today ? esc(dayLong(d.day)) : ''}</small><input type="date" value="${d.day}" max="${d.today}" data-apick aria-label="Elegir día"></label>
      <button class="icon-btn line" type="button" data-aday="${i > 0 ? days[i - 1] : ''}" ${i > 0 ? '' : 'disabled'} aria-label="Día siguiente">${icon('chevron-right')}</button>`;
    box.innerHTML = `<div class="enter">
      <div class="arch-stats">
        <div class="stat"><b>${money(s.sales)}</b><small>Vendido</small></div>
        <div class="stat"><b>${s.delivered}</b><small>${s.delivered === 1 ? 'Pedido entregado' : 'Pedidos entregados'}</small></div>
      </div>
      ${s.items.length ? `<section class="card panel"><div class="section-t">Lo que se vendió</div>
        <ul class="arch-items">${s.items.map((x) => `<li><b>${x.qty}</b><span>${esc(x.name)}${x.unit ? ` <small>${esc(x.unit)}</small>` : ''}</span><em>${money(x.total)}</em></li>`).join('')}
          ${s.delivery ? `<li class="muted"><b></b><span>Envíos</span><em>${money(s.delivery)}</em></li>` : ''}</ul></section>` : ''}
      <section class="card panel"><div class="section-t">Pedidos</div>
        ${d.orders.length ? `<ul class="arch-list">${d.orders.map((o) => `<li class="${o.status}">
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
          : `<p class="nx-empty">${d.day === d.today ? 'Aún no hay pedidos entregados hoy.' : 'Sin pedidos ese día.'}</p>`}
      </section></div>`;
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
  function renderSettings() {
    const s = state.settings;
    const opt = (v, cur, l) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`;
    const hourOpts = (cur) => { const list = []; for (let m = 5 * 60; m <= 23 * 60 + 30; m += 30) list.push(m); const c = UI.toMin(cur || '07:00'); if (!list.includes(c)) list.push(c); return list.sort((a, b) => a - b).map((m) => opt(hm(m), cur, label12(m))).join(''); };
    const days = String(s.days ?? '').split(',').filter(Boolean).map(Number);
    const url = BOOT.menuUrl;
    $('#settingsBody').innerHTML = `<form class="enter" id="sForm" autocomplete="off">
      <div class="card panel form">
        <div class="section-t">Pedidos en línea</div>
        <label class="switch"><input type="checkbox" name="accepting" ${s.accepting === '1' ? 'checked' : ''}><i></i>Recibir pedidos en línea</label>
        <p class="field-note" style="margin-top:-6px">Apágalo si se terminó la comida o necesitas una pausa.</p>
        <label class="switch"><input type="checkbox" name="delivery" ${s.delivery === '1' ? 'checked' : ''}><i></i>Servicio a domicilio</label>
        <div class="grid-2">
          <label class="field"><span>Costo de envío</span><input name="delivery_fee" inputmode="decimal" value="${esc(s.delivery_fee)}" placeholder="Por confirmar"></label>
          <label class="field"><span>Mínimo a domicilio</span><input name="min_delivery" inputmode="decimal" value="${esc(+s.min_delivery ? s.min_delivery : '')}" placeholder="Sin mínimo"></label>
        </div>
        <p class="field-note" style="margin-top:-6px">Deja el envío vacío si lo confirmas por WhatsApp; escribe 0 si es gratis.</p>
        <div class="grid-2">
          <label class="field"><span>Listo para recoger en</span><input name="eta_pickup" maxlength="40" value="${esc(s.eta_pickup)}" placeholder="15 a 20 min"></label>
          <label class="field"><span>A domicilio llega en</span><input name="eta_delivery" maxlength="40" value="${esc(s.eta_delivery)}" placeholder="30 a 45 min"></label>
        </div>
      </div>
      <div class="card panel form">
        <div class="section-t">Horario</div>
        <div class="grid-2">
          <label class="field"><span>Abre</span><select name="open">${hourOpts(s.open)}</select></label>
          <label class="field"><span>Cierra</span><select name="close">${hourOpts(s.close)}</select></label>
        </div>
        <div class="field"><span>Días que abre</span>
          <div class="chips day-chips">${[1, 2, 3, 4, 5, 6, 0].map((k) => `<button type="button" class="chip ${days.includes(k) ? 'on' : ''}" data-day="${k}" aria-pressed="${days.includes(k)}">${DOW[k]}</button>`).join('')}</div></div>
      </div>
      <div class="card panel form">
        <div class="section-t">Negocio</div>
        <label class="field"><span>Nombre</span><input name="shop_name" value="${esc(s.shop_name)}" maxlength="80"></label>
        <label class="field"><span>Teléfono</span><input name="phone" type="tel" inputmode="tel" value="${esc(s.phone)}" maxlength="20"></label>
        <label class="field"><span>WhatsApp <small>(los clientes te escriben aquí)</small></span><input name="whatsapp" type="tel" inputmode="tel" value="${esc(s.whatsapp)}" maxlength="20" placeholder="10 dígitos"></label>
        <label class="field"><span>Dirección</span><input name="address" value="${esc(s.address)}" maxlength="160" placeholder="Calle, número, colonia y ciudad"></label>
        <label class="field"><span>Enlace de Google Maps <small>(botón "Abrir en Google Maps")</small></span><input name="maps_url" type="url" inputmode="url" value="${esc(s.maps_url)}" maxlength="300"></label>
        <label class="field"><span>Ubicación en el mapa <small>(latitud, longitud)</small></span><input name="maps_coords" inputmode="decimal" value="${esc(s.maps_coords)}" maxlength="60"></label>
      </div>
      <div class="card panel form">
        <div class="section-t">Página principal</div>
        <div class="hero-prev" data-heroprev><b></b></div>
        <div class="chips">
          <label class="btn btn-sm" for="heroInput">${icon('image', 14)} <span data-herolbl>Agregar imagen</span></label>
          <button type="button" class="btn btn-sm btn-ghost" data-herorm>Quitar imagen</button>
          <input type="file" accept="image/*" id="heroInput" class="file-hide">
        </div>
        <label class="field"><span>Texto de la portada</span><input name="tagline" value="${esc(s.tagline)}" maxlength="120" placeholder="Ej. Carnitas y chicharrones, recién hechos."></label>
      </div>
      <div class="card panel form">
        <div class="section-t">Notificaciones</div>
        <label class="switch"><input type="checkbox" data-notif><i></i>Avisos en este teléfono</label>
        <p class="field-note" data-notifnote></p>
        <button class="btn" type="button" data-notiftest hidden>${icon('bell', 15)} Probar aviso</button>
      </div>
      <div class="card panel form">
        <div class="section-t">App</div>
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
    bindHero(f);
    bindNotify(f);
    $('[data-install]', f)?.addEventListener('click', () => UI.app.install());
    $$('.day-chips .chip', f).forEach((c) => c.addEventListener('click', () => { c.classList.toggle('on'); c.setAttribute('aria-pressed', String(c.classList.contains('on'))); }));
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
      data.accepting = f.accepting.checked;
      data.delivery = f.delivery.checked;
      data.days = $$('.day-chips .chip.on', f).map((c) => +c.dataset.day);
      if (!data.days.length) return toast('Elige al menos un día que abra.', 'error');
      if (data.close <= data.open) return toast('La hora de cierre debe ser después de la apertura.', 'error');
      const btn = $('[data-save]', f);
      btn.disabled = true;
      try {
        const r = await api('/api/admin/settings', { body: data });
        state.settings = r.settings;
        $('#shopName').textContent = r.settings.shop_name;
        paintShopState();
        toast('Ajustes guardados');
      } catch (err) { toast(err.message, 'error', 5000); }
      btn.disabled = false;
    });
  }
  function bindHero(f) {
    const prev = $('[data-heroprev]', f), rm = $('[data-herorm]', f);
    const paint = () => {
      const img = state.settings.hero_image;
      prev.classList.toggle('has-img', !!img);
      prev.style.backgroundImage = img ? `url("${img}")` : '';
      $('b', prev).innerHTML = esc(f.tagline.value.trim() || 'Carnitas y chicharrones, recién hechos.').replace(/,\s*/, ',<br>');
      rm.hidden = !img;
      $('[data-herolbl]', f).textContent = img ? 'Cambiar imagen' : 'Agregar imagen';
    };
    const send = async (body, ok) => {
      try { const r = await api('/api/admin/hero', { body }); state.settings = r.settings; paint(); toast(ok); } catch (err) { toast(err.message, 'error', 5000); }
    };
    f.tagline.addEventListener('input', paint);
    $('#heroInput', f).addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      const url = await cropImage(file, { size: 1200 });
      if (url) send({ photo: url }, 'Imagen de portada guardada');
    });
    rm.addEventListener('click', () => send({ remove: true }, 'Imagen quitada'));
    paint();
  }
  // =====================================================================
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
  const start = Object.keys(HASHES).find((k) => HASHES[k] && HASHES[k] === location.hash.slice(1));
  if (start) showSection(start, { instant: true });
  state.push = false;
  if (UI.notifyOn() && UI.pushSupported()) UI.pushSubscribe().then((ok) => { state.push = !!ok; }).catch(() => { state.push = false; });
})();
