/* Carnitas Don Chuy: las rutas /api/... de la app las contesta la Edge Function "don-chuy"
   de Supabase. El panel pide usuario y contraseña; el servidor los verifica y revisa el pase
   en cada consulta del panel. */
(() => {
  'use strict';
  const CFG = window.SB_CONFIG;                 // { url, key } — la llave pública (anon) de Supabase
  const FN = CFG.url.replace(/\/$/, '') + '/functions/v1/don-chuy/';
  const SKEY = 'donchuy.session';
  const realFetch = window.fetch.bind(window);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Sesión del panel ----------
  // Vive sólo mientras el panel está abierto (sessionStorage): al volver a abrirlo siempre
  // pide usuario y contraseña. El servidor verifica el pase en cada consulta.
  const getSession = () => { try { return JSON.parse(sessionStorage.getItem(SKEY)); } catch { return null; } };
  const setSession = (s) => { try { if (s) sessionStorage.setItem(SKEY, JSON.stringify(s)); else sessionStorage.removeItem(SKEY); } catch { /* sin almacenamiento */ } };
  const lastUser = () => { try { return localStorage.getItem(SKEY + '.user') || ''; } catch { return ''; } };

  // ---------- Las llamadas a /api/ van a la función de Supabase ----------
  async function callFn(path, opts = {}) {
    const headers = { apikey: CFG.key, Authorization: `Bearer ${CFG.key}` };
    const s = getSession();
    if (s && (path.startsWith('admin/') || path === 'boot/panel')) headers['x-user-token'] = s.token;
    let body = opts.body;
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      if (typeof body !== 'string') body = JSON.stringify(body);
    }
    // Nunca esperar para siempre (redes móviles lentas o que se traban): 20 s, o 60 s si se sube una foto
    const ctl = 'AbortController' in window ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), body instanceof FormData ? 60000 : 20000);
    try {
      return await realFetch(FN + path, { method: opts.method || (body ? 'POST' : 'GET'), headers, body, signal: ctl?.signal });
    } finally { clearTimeout(t); }
  }
  async function callJson(path, body) {
    let r;
    try { r = await callFn(path, body ? { body } : {}); } catch (e) {
      window.SB_NET = e?.name === 'AbortError' ? 'a tiempo los datos del servidor (Supabase)' : 'los datos del servidor (Supabase)';
      throw new Error(e?.name === 'AbortError' ? 'El servidor tardó demasiado en contestar. Revisa tu señal e inténtalo de nuevo.' : 'Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw Object.assign(new Error(d.error || 'No se pudo conectar. Revisa tu internet.'), { status: r.status });
    return d;
  }
  // Android/Chrome avisa una sola vez que la app se puede instalar: se guarda para el botón "Instalar app"
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__bip = e; });

  // Los datos se piden desde el <head>, mientras el teléfono descarga estilos y scripts
  const KIND = window.SB_KIND || '';
  let early = KIND === 'menu' || (KIND === 'panel' && getSession()) ? callJson('boot/' + KIND) : null;
  early?.catch(() => { /* se reintenta en start() */ });
  const BOOT_KEY = 'donchuy.boot.menu';
  const readBoot = () => { try { return JSON.parse(localStorage.getItem(BOOT_KEY)); } catch { return null; } };
  const saveBoot = (b) => { try { localStorage.setItem(BOOT_KEY, JSON.stringify(b)); } catch { /* sin espacio */ } };
  // Panel: copia de lo último que se cargó (de ese usuario) para abrir al instante; se borra al salir
  const PKEY = 'donchuy.boot.panel';
  const readPanel = () => { try { const v = JSON.parse(localStorage.getItem(PKEY)); return v && v.user && v.user === lastUser() ? v.boot : null; } catch { return null; } };
  const savePanel = (b) => { try { localStorage.setItem(PKEY, JSON.stringify({ user: lastUser(), boot: b })); } catch { /* sin espacio */ } };
  const panelUrl = () => { try { return new URL('./', location.href).href; } catch { return location.href.replace(/admin(\.html)?([?#].*)?$/, ''); } };

  window.fetch = async (input, opts = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const m = url.match(/\/api\/([^?]+(?:\?.*)?)$/);
    if (!m) return realFetch(input, opts);
    try {
      return await callFn(m[1], opts);
    } catch {
      return new Response(JSON.stringify({ ok: false, error: 'Sin conexión. Revisa tu internet e inténtalo de nuevo.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
  };

  // "Salir" del panel: este teléfono deja de recibir avisos, se borra la sesión y regresa a la página de clientes
  const realSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (/admin\/logout/.test(this.getAttribute('action') || '')) {
      (async () => {
        try { await Promise.race([window.UI?.pushUnsubscribe?.(), new Promise((r) => setTimeout(r, 2500))]); } catch { /* se borra solo al vencer */ }
        setSession(null);
        try { localStorage.removeItem(PKEY); } catch { /* sin almacenamiento */ }
        location.href = './';
      })();
      return;
    }
    return realSubmit.call(this);
  };

  // ---------- Pantallas de carga, error, crear administrador y entrar ----------
  function screen(html) {
    let el = document.getElementById('sbScreen');
    if (!el) { el = document.createElement('div'); el.id = 'sbScreen'; el.className = 'sb-screen'; document.body.appendChild(el); }
    el.innerHTML = html;
    return el;
  }
  const clearScreen = () => {
    const el = document.getElementById('sbScreen');
    if (!el) return;
    el.classList.add('out'); // se desvanece sobre la página ya lista
    setTimeout(() => el.remove(), 260);
  };
  // Esqueleto con la forma de la página mientras llegan los datos (en vez de un "Cargando…")
  const SK = (w, h, r = 10, extra = '', tone = '') => `<i class="sk ${tone}" style="width:${w};height:${h};border-radius:${r}px;${extra}"></i>`;
  // Copia exacta de cada pantalla (mismas medidas y lugares), para que al cargar no "brinque" nada
  const SKELETON = {
    // Inicio del cliente: encabezado, portada (título y logo), Ordenar, Ver menú / Mi pedido, Cómo llegar
    menu: () => `<div class="sk-page sk-home">
        <div class="sk-top">${SK('38px', '38px', 19)}<span class="sk-col">${SK('190px', '14px', 7)}${SK('120px', '10px', 5)}</span></div>
        <div class="sk-hero">
          <span class="sk-hero-t">${SK('56%', '8.6%', 8, '', 'l')}${SK('62%', '8.6%', 8, '', 'l')}${SK('58%', '8.6%', 8, '', 'l')}</span>
          ${SK('29%', 'auto', 999, 'aspect-ratio:1/1;position:absolute;left:66%;top:62%', 'l')}
        </div>
        <div class="sk-pad">${SK('100%', '48px', 12, '', 'd')}
          <div class="sk-row">${SK('auto', '48px', 12, 'flex:1')}${SK('auto', '48px', 12, 'flex:1')}</div></div>
        ${window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone ? '' : `<div class="sk-tip">${SK('36px', '36px', 10)}<span class="sk-col" style="flex:1">${SK('90px', '13px', 6)}${SK('70%', '11px', 5)}</span>${SK('72px', '32px', 8)}</div>`}
        <div class="sk-pad sk-sec">${SK('110px', '20px', 8)}${SK('92px', '13px', 6)}${SK('100%', '220px', 12)}${SK('100%', '48px', 12)}</div>
      </div>`,
    // Panel (siempre abre en Pedidos): encabezado, estado, filtros, tarjetas cortas y la barra de abajo
    panel: () => `<div class="sk-page sk-panel">
        <div class="sk-head">${SK('38px', '38px', 19)}<span class="sk-col">${SK('118px', '24px', 8)}${SK('230px', '12px', 6)}${SK('120px', '12px', 6)}</span></div>
        <div class="sk-between sk-state">${SK('200px', '30px', 15)}${SK('100px', '12px', 6)}</div>
        <div class="sk-seg">${SK('100%', '34px', 8, '', 'd')}<i></i><i></i><i></i></div>
        ${[0, 1].map(() => `<div class="sk-card">
          <div class="sk-between" style="height:24px">${SK('130px', '24px', 12)}${SK('100px', '11px', 6)}</div>
          <div class="sk-between" style="height:25px">${SK('140px', '17px', 7)}${SK('46px', '12px', 6)}</div>
          <div class="sk-between" style="height:26px">${SK('60%', '13px', 6)}${SK('56px', '20px', 7)}</div>
          <div class="sk-row" style="margin-top:4px">${SK('auto', '38px', 10, 'flex:1', 'd')}${SK('46px', '38px', 10)}</div></div>`).join('')}
        <div class="sk-nav"><span>${SK('22px', '22px', 6)}${SK('34px', '9px', 4)}</span><span>${SK('22px', '22px', 6)}${SK('44px', '9px', 4)}</span>
          <span class="sk-navc">${SK('52px', '52px', 26, '', 'd')}${SK('44px', '9px', 4)}</span>
          <span>${SK('22px', '22px', 6)}${SK('50px', '9px', 4)}</span><span>${SK('22px', '22px', 6)}${SK('40px', '9px', 4)}</span></div>
      </div>`,
  };
  const loading = (kind = KIND || 'menu') => screen(SKELETON[kind] ? SKELETON[kind]() : SKELETON.menu());
  const field = (name, label, type, extra = '') => `<label class="field"><span>${label}</span><input name="${name}" type="${type}" ${extra}></label>`;

  /** Formulario genérico: muestra el error que devuelva el servidor y se queda hasta que salga bien. */
  function form(html, focus, send) {
    return new Promise((resolve) => {
      const el = screen(html);
      window.SB_DONE?.(); // ya se ve algo con qué trabajar
      const f = el.querySelector('form');
      // El teclado no se abre solo: se toca el campo para escribir
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = f.querySelector('button[type=submit]');
        const err = f.querySelector('.sb-err');
        const label = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Un momento…';
        try {
          const d = await send(f);
          setSession({ token: d.token, user: d.user });
          try { localStorage.setItem(SKEY + '.user', d.user.username); } catch { /* sin almacenamiento */ }
          resolve();
        } catch (ex) {
          err.hidden = false;
          err.textContent = ex.message;
          btn.disabled = false;
          btn.textContent = label;
        }
      });
    });
  }
  const loginForm = (msg = '') => form(`<form class="sb-card" novalidate autocomplete="on">
      <img class="sb-mark" src="assets/img/logo.webp" alt="">
      <h1>Panel de Don Chuy</h1>
      <p class="sb-sub">Entra con tu usuario y contraseña.</p>
      ${field('username', 'Usuario', 'text', `autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(lastUser())}"`)}
      ${field('password', 'Contraseña', 'password', 'autocomplete="current-password"')}
      <p class="sb-err" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">Entrar</button>
      <a class="sb-link" href="./">Ir a la página de pedidos</a>
    </form>`, lastUser() ? '[name=password]' : '[name=username]', (f) => {
    if (!f.username.value.trim() || !f.password.value) throw new Error('Escribe tu usuario y tu contraseña.');
    return callJson('auth/login', { username: f.username.value.trim(), password: f.password.value });
  });
  const setupForm = () => form(`<form class="sb-card" novalidate>
      <img class="sb-mark" src="assets/img/logo.webp" alt="">
      <h1>Crea tu acceso</h1>
      <p class="sb-sub">Es la primera vez que se abre el panel. Elige el usuario y la contraseña del administrador.</p>
      ${field('name', 'Tu nombre', 'text', 'autocomplete="name" maxlength="100"')}
      ${field('username', 'Usuario', 'text', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" placeholder="Ej. donchuy"')}
      ${field('password', 'Contraseña', 'password', 'autocomplete="new-password" placeholder="Mínimo 6 caracteres"')}
      ${field('password2', 'Repite la contraseña', 'password', 'autocomplete="new-password"')}
      <p class="sb-err" hidden></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">Crear y entrar</button>
    </form>`, '[name=name]', (f) => callJson('auth/setup', { name: f.name.value.trim(), username: f.username.value.trim(), password: f.password.value, password2: f.password2.value }));

  // Un script que no llega en 15 s se vuelve a pedir una vez; si tampoco, se avisa (nunca pantalla en blanco)
  const loadOne = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    const t = setTimeout(() => { s.remove(); rej(new Error('timeout')); }, 15000);
    s.src = src;
    s.onload = () => { clearTimeout(t); res(); };
    s.onerror = () => { clearTimeout(t); s.remove(); rej(new Error('error')); };
    document.body.appendChild(s);
  });
  async function loadScripts(scripts) {
    for (const src of scripts) {
      if (src.includes('common.js') && window.UI) continue;
      try { await loadOne(src); } catch { try { await loadOne(src + (src.includes('?') ? '&' : '?') + 'r=' + Date.now()); } catch { window.SB_NET = 'los scripts de la app'; throw new Error('No se pudieron descargar los archivos de la app. Revisa tu señal e inténtalo de nuevo.'); } }
    }
  }
  function retry(msg) {
    return new Promise((res) => {
      const el = screen(`<div class="sb-card sb-center"><h1>No se pudo cargar</h1><p class="sb-sub">${esc(msg || 'Revisa tu conexión a internet.')}</p>
        <button class="btn btn-primary btn-lg btn-block" type="button">Intentar de nuevo</button></div>`);
      window.SB_DONE?.();
      el.querySelector('button').addEventListener('click', () => { loading(); res(); });
    });
  }

  window.SB = {
    /** Vuelve a pedir el menú y la portada; si algo cambió (por ejemplo, el dueño cambió la portada) la página se actualiza sola. */
    async refresh() {
      try {
        const b = await callJson('boot/menu');
        const before = localStorage.getItem(BOOT_KEY);
        saveBoot(b);
        if (JSON.stringify(b) !== before) window.dispatchEvent(new CustomEvent('sb:boot', { detail: b }));
      } catch { /* sin internet: se queda como está */ }
    },
    /** Carga los datos iniciales desde Supabase (en el panel, después de entrar) y luego los scripts. */
    async start(kind, scripts) {
      // Clientes: si ya abrió antes, la página sale al instante con los datos guardados
      // y se actualiza sola en cuanto contesta el servidor
      const cached = kind === 'menu' ? readBoot() : null;
      if (cached?.settings) {
        window.MENU_BOOT = cached;
        for (;;) { try { await loadScripts(scripts); break; } catch (ex) { await retry(ex.message); } }
        clearScreen();
        window.SB_DONE?.();
        const fresh = early || callJson('boot/menu');
        early = null;
        fresh.then((b) => {
          saveBoot(b);
          if (JSON.stringify(b) !== JSON.stringify(cached)) window.dispatchEvent(new CustomEvent('sb:boot', { detail: b }));
        }).catch(() => { /* sin internet: se queda con lo guardado */ });
        return;
      }
      loading(kind);
      let boot = null;
      let msg = '';
      // Panel: si hay copia guardada de este usuario, se abre con ella al momento y se actualiza en cuanto contesta el servidor
      const instantPanel = async () => {
        const saved = readPanel();
        if (!saved?.settings) return false;
        saved.menuUrl = panelUrl();
        window.PANEL_BOOT = saved;
        const fresh = early || callJson('boot/panel');
        early = null;
        for (;;) { try { await loadScripts(scripts); break; } catch (ex) { await retry(ex.message); } }
        clearScreen();
        window.SB_DONE?.();
        fresh.then((b) => {
          b.menuUrl = panelUrl();
          savePanel(b);
          window.dispatchEvent(new CustomEvent('sb:panel', { detail: b }));
        }).catch((ex) => { if (ex.status === 401 || ex.status === 403) this.relogin(ex.message); });
        return true;
      };
      if (kind === 'panel' && getSession() && (await instantPanel())) return;
      for (;;) {
        try {
          if (kind === 'panel' && !getSession()) {
            early = null;
            const st = await callJson('auth/status');
            if (st.needsSetup) await setupForm(); else await loginForm(msg);
            loading(kind);
            if (await instantPanel()) return;
          }
          boot = await (early || callJson('boot/' + kind));
          early = null;
          break;
        } catch (ex) {
          early = null;
          if (kind === 'panel' && (ex.status === 401 || ex.status === 403)) { setSession(null); msg = ex.message; continue; }
          await retry(ex.message);
        }
      }
      if (kind === 'panel') {
        boot.menuUrl = panelUrl();
        savePanel(boot);
        window.PANEL_BOOT = boot;
      } else {
        saveBoot(boot);
        window.MENU_BOOT = boot;
      }
      for (;;) { try { await loadScripts(scripts); break; } catch (ex) { await retry(ex.message); loading(kind); } }
      clearScreen();
      window.SB_DONE?.();
    },
    /** El pase venció a media operación: se vuelve a pedir y se recarga. */
    async relogin(msg) {
      setSession(null);
      await loginForm(msg || 'Tu sesión terminó. Inicia sesión de nuevo.');
      location.reload();
    },
  };
})();
