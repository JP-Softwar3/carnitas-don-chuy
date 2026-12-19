// @ts-nocheck
// Carnitas y Chicharrones Don Chuy · Edge Function de Supabase ("don-chuy")
// GENERADO por tools/build-function.php desde supabase/src/*.js — cambia esos archivos y vuelve a generarlo.
//
// Pedidos para recoger o a domicilio, menú editable con fotos (Supabase Storage), panel con usuario y
// contraseña (verificado aquí en cada consulta) y avisos push a los administradores.
import postgres from 'npm:postgres@3.4.5';
import bcrypt from 'npm:bcryptjs@2.4.3';

const TZ = Deno.env.get('SHOP_TZ') || 'America/Hermosillo';
const sql = postgres(Deno.env.get('SUPABASE_DB_URL'), { prepare: false, max: 3, idle_timeout: 20 });
const SB_URL = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const BUCKET = 'menu';

/** Hora del negocio (la función corre en UTC). */
function wall(d = new Date()) {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(d)) p[x.type] = x.value;
  return p;
}
const today = () => { const p = wall(); return `${p.year}-${p.month}-${p.day}`; };
const nowMin = () => { const p = wall(); return +p.hour * 60 + +p.minute; };
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const nowTs = () => new Date().toISOString();

// ---------- Acceso al panel: usuario y contraseña (tabla users) ----------
// La contraseña se guarda cifrada (bcrypt, igual que la versión PHP). Al entrar, el servidor
// firma un pase (HMAC) que vence en 12 horas; cada consulta del panel lo vuelve a verificar
// y revisa que el usuario siga existiendo.
const SECRET = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_DB_URL') || '';
const b64u = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
async function hmac(data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return b64u(String.fromCharCode(...new Uint8Array(sig)));
}
async function makeToken(user) {
  const body = b64u(JSON.stringify({ uid: user.id, exp: Date.now() + 12 * 3600 * 1000 }));
  return { token: `${body}.${await hmac(body)}`, user: { name: user.name, username: user.username } };
}
const err = (msg, status) => Object.assign(new Error(msg), { status });
async function requireAdmin(req) {
  const t = req.headers.get('x-user-token') || '';
  const [body, sig] = t.split('.');
  if (!body || !sig || sig !== (await hmac(body))) throw err('Inicia sesión para entrar al panel.', 401);
  let p;
  try { p = JSON.parse(unb64u(body)); } catch { throw err('Inicia sesión para entrar al panel.', 401); }
  if (p.k) throw err('Inicia sesión para entrar al panel.', 401); // un pase de avisos no sirve como sesión
  if (!p.exp || p.exp < Date.now()) throw err('Tu sesión terminó. Inicia sesión de nuevo.', 401);
  const [u] = await sql`select id, name, username, role from users where id = ${p.uid}`;
  if (!u) throw err('Tu usuario ya no existe.', 401);
  if (u.role !== 'admin') throw err('Tu cuenta no es de administrador.', 403);
  return u;
}
const hashOk = (pass, hash) => bcrypt.compareSync(pass, String(hash).replace(/^\$2y\$/, () => '$2b$'));
/** auth/status · auth/setup (sólo si no hay usuarios) · auth/login */
async function authRoute(path, method, body) {
  if (path === 'auth/status') {
    const [{ n }] = await sql`select count(*)::int as n from users`;
    return { ok: true, needsSetup: n === 0 };
  }
  if (method !== 'POST') throw err('No encontrado', 404);
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (path === 'auth/setup') {
    const name = String(body.name || '').trim().slice(0, 100);
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw err('El usuario debe tener de 3 a 40 letras o números, sin espacios.', 422);
    if (password.length < 6) throw err('La contraseña debe tener al menos 6 caracteres.', 422);
    if (password !== String(body.password2 || '')) throw err('Las contraseñas no coinciden.', 422);
    return await sql.begin(async (db) => {
      await db`lock table users in exclusive mode`;
      const [{ n }] = await db`select count(*)::int as n from users`;
      if (n > 0) throw err('El administrador ya existe. Inicia sesión.', 409);
      const [u] = await db`insert into users (name, username, password_hash, role) values (${name || username}, ${username}, ${bcrypt.hashSync(password, 10)}, 'admin') returning id, name, username`;
      return { ok: true, ...(await makeToken(u)) };
    });
  }
  if (path === 'auth/login') {
    const [u] = await sql`select id, name, username, password_hash, role from users where username = ${username}`;
    if (!u || !hashOk(password, u.password_hash)) {
      await new Promise((r) => setTimeout(r, 700)); // frena a quien prueba contraseñas
      throw err('Usuario o contraseña incorrectos.', 401);
    }
    if (u.role !== 'admin') throw err('Tu cuenta no es de administrador.', 403);
    await sql`update users set last_login_at = ${nowTs()} where id = ${u.id}`;
    return { ok: true, ...(await makeToken(u)) };
  }
  throw err('No encontrado', 404);
}

// ---------- Avisos push al panel (Web Push con VAPID, sin servicios externos) ----------
// Cuando un cliente agenda, cambia o cancela, el servidor manda el aviso directo a los
// teléfonos del panel que activaron los avisos (aunque la app esté cerrada).
// Las llaves VAPID se crean aquí la primera vez y se guardan en app_keys (nadie las ve).
const bytes = (s) => new TextEncoder().encode(s);
const b64uB = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64uB = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac256(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}
/** Cifrado aes128gcm de RFC 8291 (lo que exige Web Push). */
async function encryptPush(uaPublic, authSecret, payload, fixed = null) {
  const salt = fixed?.salt || crypto.getRandomValues(new Uint8Array(16));
  const as = fixed?.keys || (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']));
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac256(authSecret, shared);
  const ikm = await hmac256(prkKey, concat(bytes('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const prk = await hmac256(salt, ikm);
  const cek = (await hmac256(prk, concat(bytes('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac256(prk, concat(bytes('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(payload, new Uint8Array([2]))));
  const head = new Uint8Array(21 + asPublic.length);
  head.set(salt, 0);
  new DataView(head.buffer).setUint32(16, 4096);
  head[20] = asPublic.length;
  head.set(asPublic, 21);
  return concat(head, ct);
}
let vapidCache = null;
/** Llaves VAPID del panel: se crean una sola vez. */
async function vapid() {
  if (vapidCache) return vapidCache;
  let [row] = await sql`select v from app_keys where k = 'vapid'`;
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const v = JSON.stringify({ jwk: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64uB(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))) });
    await sql`insert into app_keys (k, v) values ('vapid', ${v}) on conflict (k) do nothing`;
    [row] = await sql`select v from app_keys where k = 'vapid'`;
  }
  const d = JSON.parse(row.v);
  vapidCache = { pub: d.pub, key: await crypto.subtle.importKey('jwk', d.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
  return vapidCache;
}
async function vapidJwt(aud, v) {
  const head = b64uB(bytes(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64uB(bytes(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: Deno.env.get('PUSH_CONTACT') || 'https://jp-softwar3.github.io/carnitas-don-chuy/' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, bytes(`${head}.${body}`)));
  return `${head}.${body}.${b64uB(sig)}`;
}
// Cada teléfono guarda un pase firmado por el servidor al registrarlo con una sesión de administrador
// (dura 30 días y se renueva cada vez que ese administrador abre el panel). Antes de mandar cada
// aviso se verifica la firma, que el pase sea de ese teléfono y de ese usuario, que no haya vencido
// y que el usuario siga existiendo con rol de administrador. Si algo falla, ese teléfono se borra.
const PUSH_DAYS = 30;
const epHash = async (endpoint) => b64uB(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(endpoint)))).slice(0, 22);
async function pushPass(uid, endpoint) {
  const body = b64u(JSON.stringify({ uid, ep: await epHash(endpoint), exp: Date.now() + PUSH_DAYS * 86400000, k: 'push' }));
  return `${body}.${await hmac(body)}`;
}
async function pushPassOk(s) {
  const [body, sig] = String(s.session || '').split('.');
  if (!body || !sig || sig !== (await hmac(body))) return false;
  let p;
  try { p = JSON.parse(unb64u(body)); } catch { return false; }
  return p.k === 'push' && p.uid === Number(s.user_id) && p.exp > Date.now() && p.ep === (await epHash(s.endpoint)) && s.role === 'admin';
}
/** Manda el aviso sólo a teléfonos de administradores con pase válido (o sólo a uno); borra los demás. */
async function pushAll(msg, onlyEndpoint = null) {
  const all = onlyEndpoint
    ? await sql`select s.*, u.role from push_subs s left join users u on u.id = s.user_id where s.endpoint = ${onlyEndpoint}`
    : await sql`select s.*, u.role from push_subs s left join users u on u.id = s.user_id`;
  const subs = [];
  for (const s of all) {
    if (await pushPassOk(s)) subs.push(s);
    else await sql`delete from push_subs where id = ${s.id}`; // sin sesión de administrador válida: no recibe nada
  }
  if (!subs.length) return 0;
  const v = await vapid();
  const payload = bytes(JSON.stringify(msg));
  let sent = 0;
  await Promise.allSettled(subs.map(async (s) => {
    const aud = new URL(s.endpoint).origin;
    const body = await encryptPush(unb64uB(s.p256dh), unb64uB(s.auth), payload);
    const r = await fetch(s.endpoint, {
      method: 'POST',
      headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${await vapidJwt(aud, v)}, k=${v.pub}` },
      body,
    });
    if (r.status === 404 || r.status === 410) await sql`delete from push_subs where id = ${s.id}`;
    else if (r.ok) sent++;
    else console.error('push', r.status, await r.text().catch(() => ''));
  }));
  return sent;
}
/** admin/push/key · admin/push/subscribe · admin/push/unsubscribe · admin/push/test */
async function pushRoute(path, body, me) {
  if (path === 'admin/push/key') return { ok: true, key: (await vapid()).pub };
  const s = body?.subscription || {};
  const endpoint = String(s.endpoint || body?.endpoint || '');
  if (!/^https:\/\//.test(endpoint)) throw err('No se recibió el teléfono para los avisos.', 422);
  // (me ya pasó requireAdmin: sesión firmada vigente de un usuario con rol de administrador)
  if (path === 'admin/push/unsubscribe') {
    await sql`delete from push_subs where endpoint = ${endpoint}`;
    return { ok: true };
  }
  if (path === 'admin/push/subscribe') {
    const p256dh = String(s.keys?.p256dh || ''), auth = String(s.keys?.auth || '');
    if (!p256dh || !auth) throw err('El navegador no dio las llaves para los avisos.', 422);
    const session = await pushPass(me.id, endpoint);
    await sql`insert into push_subs (endpoint, p256dh, auth, user_id, session) values (${endpoint}, ${p256dh}, ${auth}, ${me.id}, ${session})
      on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id, session = excluded.session`;
    return { ok: true };
  }
  if (path === 'admin/push/test') {
    const [mine] = await sql`select id from push_subs where endpoint = ${endpoint} and user_id = ${me.id}`;
    if (!mine) throw err('Este teléfono no tiene los avisos activados con tu cuenta. Desactívalos y vuelve a activarlos.', 422);
    const n = await pushAll({ title: 'Nuevo pedido', body: 'Juan Pérez · A domicilio · $560', tag: 'test', url: './admin' }, endpoint);
    if (!n) throw err('No se pudo mandar el aviso a este teléfono. Desactiva y vuelve a activar los avisos.', 422);
    return { ok: true };
  }
  throw err('No encontrado', 404);
}

// ---------- Ajustes del negocio ----------
const DEFAULTS = {
  shop_name: 'Carnitas y Chicharrones Don Chuy', tagline: 'Carnitas y chicharrones, recién hechos.',
  phone: '6311941925', whatsapp: '6311941925', whatsapp_cc: '52', address: 'Nogales, Sonora',
  maps_url: 'https://maps.app.goo.gl/sVyjJU7hbEEbaHaX6', maps_coords: '31.262444, -110.9465035',
  open: '07:00', close: '19:00', days: '0,1,2,3,4,5,6', accepting: '1', delivery: '1',
  delivery_fee: '', min_delivery: '0', eta_pickup: '15 a 20 min', eta_delivery: '30 a 45 min', hero_image: '',
  hero_original: '', hero_dim: '45', hours: '', sections: '', hero_layout: '', section_photos: '',
};
// Lo que nunca sale hacia el cliente
const PRIVATE = new Set(['whatsapp_cc']);
async function settings() {
  const s = { ...DEFAULTS };
  for (const r of await sql`select k, v from settings`) s[r.k] = r.v;
  return s;
}
const digits = (v) => String(v ?? '').replace(/\D+/g, '').slice(0, 15);
const waNum = (n, cc) => { const d = digits(n); return d ? (d.length === 10 ? (cc || '52') + d : d) : null; };
const money = (n) => Math.round(Number(n) * 100) / 100;
const hm = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : null; };

/** Horario de cada día de la semana (0 = domingo): { on, open, close }. Sin guardar: el general de antes. */
function weekHours(s) {
  let h = null;
  try { h = JSON.parse(s.hours || 'null'); } catch { h = null; }
  const days = String(s.days || '').split(',').filter(Boolean).map(Number);
  const out = {};
  for (let d = 0; d < 7; d++) {
    const x = h?.[d] || h?.[String(d)];
    out[d] = x && hm(x.open) !== null && hm(x.close) !== null ? { on: !!x.on, open: x.open, close: x.close } : { on: days.includes(d), open: s.open || '07:00', close: s.close || '19:00' };
  }
  return out;
}
/** ¿Está abierto ahora? (horario de hoy en Ajustes, hora de Hermosillo) */
function openNow(s) {
  const today = weekHours(s)[DOW[wall().weekday]];
  const o = hm(today.open), c = hm(today.close), n = nowMin();
  return today.on && n >= o && n < c;
}

// ---------- Menú ----------
const productJson = (p) => ({
  id: p.id, name: p.name, description: p.description, price: Number(p.price), unit: p.unit, category: p.category,
  photo: p.photo || null, available: p.available, sort: p.sort,
});
const products = async (all) => (await (all
  ? sql`select * from products order by sort, id`
  : sql`select * from products where available order by sort, id`)).map(productJson);

/** Datos públicos para la página de clientes. */
async function bootMenu() {
  const s = await settings();
  const pub = Object.fromEntries(Object.entries(s).filter(([k]) => !PRIVATE.has(k)));
  return { ok: true, settings: { ...pub, whatsapp: waNum(s.whatsapp, s.whatsapp_cc) || '' }, week: weekHours(s), products: await products(false), open: openNow(s), today: today() };
}

// ---------- Pedidos ----------
const STATUSES = ['nuevo', 'preparando', 'listo', 'en_camino', 'entregado', 'cancelado'];
const orderJson = (o, admin = false) => ({
  id: admin ? o.id : undefined, code: o.code, name: o.name, phone: admin ? o.phone : undefined,
  kind: o.kind, address: o.address, address_ref: o.address_ref, location: admin ? o.location : undefined, notes: o.notes,
  items: o.items, subtotal: Number(o.subtotal), delivery_fee: o.delivery_fee === null ? null : Number(o.delivery_fee), total: Number(o.total),
  status: o.status, created_at: new Date(o.created_at).toISOString(), updated_at: new Date(o.updated_at).toISOString(),
});
function newCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => abc[b % abc.length]).join('');
}

// admin = pedido capturado en el panel (por teléfono o en mostrador): no depende del horario ni de los límites
async function placeOrder(body, admin = false) {
  if (body.empresa) throw err('No se pudo enviar el pedido.', 400); // trampa para robots
  const s = await settings();
  if (!admin && s.accepting !== '1') throw err('Por ahora no estamos recibiendo pedidos en línea. Llámanos, por favor.', 422);
  if (!admin && !openNow(s)) throw err('Estamos cerrados en este momento. Haz tu pedido en nuestro horario.', 422);
  const kind = body.kind === 'domicilio' ? 'domicilio' : 'recoger';
  if (!admin && kind === 'domicilio' && s.delivery !== '1') throw err('Por ahora no tenemos servicio a domicilio. Puedes pasar a recogerlo.', 422);
  const name = String(body.name || '').trim().slice(0, 80) || (admin ? 'Pedido por teléfono' : '');
  const phone = digits(body.phone);
  if (name.length < 2) throw err('Escribe tu nombre.', 422);
  if (admin ? phone.length > 0 && phone.length < 10 : phone.length < 10) throw err('Escribe un teléfono válido (mínimo 10 dígitos).', 422);
  const address = String(body.address || '').trim().slice(0, 200);
  const ref = String(body.address_ref || '').trim().slice(0, 200);
  if (kind === 'domicilio' && address.length < (admin ? 3 : 6)) throw err('Escribe tu dirección completa (calle, número y colonia).', 422);
  const location = /^-?\d{1,2}\.\d+,-?\d{1,3}\.\d+$/.test(String(body.location || '')) ? String(body.location) : '';

  // Los precios siempre salen del menú guardado (nunca del teléfono)
  const menu = new Map((await sql`select * from products where available`).map((p) => [p.id, p]));
  const items = [];
  for (const it of Array.isArray(body.items) ? body.items : []) {
    const p = menu.get(Number(it.id));
    const qty = Math.floor(Number(it.qty));
    if (!p || !(qty >= 1 && qty <= 50)) continue;
    items.push({ id: p.id, name: p.name, unit: p.unit, price: Number(p.price), qty, total: money(Number(p.price) * qty) });
  }
  if (!items.length) throw err('Tu pedido está vacío o algo ya no está disponible. Revisa el menú.', 422);
  const subtotal = money(items.reduce((t, x) => t + x.total, 0));
  if (!admin && kind === 'domicilio' && +s.min_delivery > 0 && subtotal < +s.min_delivery) throw err(`El pedido mínimo a domicilio es de $${+s.min_delivery}.`, 422);
  let fee = kind === 'domicilio' && s.delivery_fee !== '' ? money(+s.delivery_fee) : kind === 'domicilio' ? null : 0;
  // En el panel se puede poner el envío de ese pedido (vacío = por confirmar)
  if (admin && kind === 'domicilio' && body.delivery_fee !== undefined) fee = String(body.delivery_fee).trim() === '' ? null : Math.max(0, money(body.delivery_fee));
  const total = money(subtotal + (fee || 0));
  const [{ n }] = await sql`select count(*)::int as n from orders where phone = ${phone} and status in ('nuevo','preparando','listo','en_camino') and created_at > now() - interval '12 hours'`;
  if (!admin && n >= 3) throw err('Ya tienes pedidos en curso con este teléfono. Si necesitas algo más, llámanos.', 422);

  let row;
  for (let i = 0; i < 5 && !row; i++) {
    [row] = await sql`insert into orders (code, name, phone, kind, address, address_ref, location, notes, items, subtotal, delivery_fee, total)
      values (${newCode()}, ${name}, ${phone}, ${kind}, ${kind === 'domicilio' ? address : ''}, ${kind === 'domicilio' ? ref : ''}, ${kind === 'domicilio' ? location : ''},
        ${String(body.notes || '').trim().slice(0, 300)}, ${sql.json(items)}, ${subtotal}, ${fee}, ${total})
      on conflict (code) do nothing returning *`;
  }
  if (!row) throw err('No se pudo guardar el pedido. Intenta de nuevo.', 500);
  const o = orderJson(row, admin);
  const lines = items.map((x) => `${x.qty} ${x.name}`).join(', ');
  return {
    res: { ok: true, order: o, eta: kind === 'domicilio' ? s.eta_delivery : s.eta_pickup },
    push: { title: kind === 'domicilio' ? 'Nuevo pedido · A domicilio' : 'Nuevo pedido · Para recoger', body: `${name} · $${total}${fee === null ? ' + envío' : ''} · ${lines}`.slice(0, 180), tag: 'pedido-' + row.id, url: './admin' },
  };
}

// ---------- Fotos (Supabase Storage, carpeta pública "menu") ----------
async function ensureBucket() {
  await fetch(`${SB_URL}/storage/v1/bucket`, {
    method: 'POST', headers: { Authorization: `Bearer ${SB_KEY}`, apikey: SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: 3 * 1024 * 1024, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] }),
  }).catch(() => {});
}
/** Guarda una foto (data URL de la app, ya recortada en cuadro) y regresa su dirección pública. */
async function savePhoto(dataUrl, prefix) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw err('La foto no es válida. Elige otra imagen.', 422);
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  if (bytes.length > 3 * 1024 * 1024) throw err('La foto es muy pesada (máximo 3 MB).', 422);
  const path = `${prefix}-${Date.now().toString(36)}.${m[1].split('/')[1].replace('jpeg', 'jpg')}`;
  const up = (u) => fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: { Authorization: `Bearer ${SB_KEY}`, apikey: SB_KEY, 'Content-Type': m[1], 'x-upsert': 'true', 'cache-control': '31536000' }, body: u });
  let r = await up(bytes);
  if (r.status === 404 || r.status === 400) { await ensureBucket(); r = await up(bytes); }
  if (!r.ok) { console.error('storage', r.status, await r.text().catch(() => '')); throw err('No se pudo guardar la foto. Intenta de nuevo.', 500); }
  return `${SB_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}
async function removePhoto(url) {
  const m = new RegExp(`/storage/v1/object/public/${BUCKET}/(.+)$`).exec(String(url || ''));
  if (!m) return;
  await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${m[1]}`, { method: 'DELETE', headers: { Authorization: `Bearer ${SB_KEY}`, apikey: SB_KEY } }).catch(() => {});
}

// ---------- Panel ----------
/** Pedidos que esperan (los más viejos arriba). Los entregados y cancelados se van al archivo. */
async function adminOrders() {
  const active = await sql`select * from orders where status in ('nuevo','preparando','listo','en_camino') order by created_at asc limit 200`;
  const [{ m }] = await sql`select coalesce(max(id), 0)::int as m from orders`;
  return { active: active.map((o) => orderJson(o, true)), last_id: m };
}
/** Archivo de un día (hora de Hermosillo): pedidos entregados y cancelados, con lo vendido. */
async function archive(day) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(day || '')) ? day : today();
  const list = await sql`select * from orders where status = 'entregado'
    and (updated_at at time zone ${TZ})::date = ${d}::date order by updated_at desc limit 500`;
  const done = list;
  const byItem = new Map();
  for (const o of done) for (const it of o.items) {
    const x = byItem.get(it.name) || { name: it.name, unit: it.unit || '', qty: 0, total: 0 };
    x.qty += it.qty; x.total = money(x.total + it.total);
    byItem.set(it.name, x);
  }
  // Días con movimiento (para moverse entre fechas)
  const days = (await sql`select distinct (updated_at at time zone ${TZ})::date::text as d from orders
    where status = 'entregado' order by d desc limit 120`).map((r) => r.d);
  return {
    ok: true, day: d, today: today(), days, orders: list.map((o) => orderJson(o, true)),
    summary: {
      delivered: done.length,
      sales: money(done.reduce((t, o) => t + Number(o.total), 0)),
      delivery: money(done.reduce((t, o) => t + Number(o.delivery_fee || 0), 0)),
      items: [...byItem.values()].sort((a, b) => b.total - a.total),
    },
  };
}
async function adminRoute(method, path, body, q, me) {
  if (method === 'GET' && path === 'admin/orders') return { ok: true, ...(await adminOrders()) };
  if (method === 'GET' && path === 'admin/archive') return archive(q.get('day'));
  if (method === 'POST' && path === 'admin/orders/new') {
    const { res } = await placeOrder(body, true);
    return { ok: true, order: res.order };
  }
  let m = path.match(/^admin\/orders\/(\d+)\/status$/);
  if (method === 'POST' && m) {
    const st = String(body.status || '');
    if (!STATUSES.includes(st)) throw err('Estado no válido.', 422);
    // Cancelado: el pedido se borra de la base (sus datos no se guardan)
    if (st === 'cancelado') {
      const [o] = await sql`delete from orders where id = ${+m[1]} returning id`;
      if (!o) throw err('Ese pedido ya no existe.', 404);
      return { ok: true, deleted: true };
    }
    const [o] = await sql`update orders set status = ${st}, updated_at = now() where id = ${+m[1]} returning *`;
    if (!o) throw err('Ese pedido ya no existe.', 404);
    return { ok: true, order: orderJson(o, true) };
  }
  if (method === 'POST' && path === 'admin/products') {
    const id = +body.id || 0;
    const name = String(body.name || '').trim().slice(0, 60);
    const price = money(body.price);
    if (!name) throw err('Escribe el nombre del producto.', 422);
    if (!(price >= 0 && price <= 100000)) throw err('Escribe un precio válido.', 422);
    const cur = id ? (await sql`select * from products where id = ${id}`)[0] : null;
    if (id && !cur) throw err('Ese producto ya no existe.', 404);
    let photo = cur?.photo || null;
    if (body.photo) { const url = await savePhoto(body.photo, 'p'); if (photo) await removePhoto(photo); photo = url; }
    else if (body.remove_photo && photo) { await removePhoto(photo); photo = null; }
    const row = {
      name, description: String(body.description || '').trim().slice(0, 200), price, unit: String(body.unit || '').trim().slice(0, 30),
      category: String(body.category || '').trim().slice(0, 30), photo, available: body.available !== false,
    };
    const [p] = id
      ? await sql`update products set ${sql(row)} where id = ${id} returning *`
      : await sql`insert into products ${sql({ ...row, sort: (await sql`select coalesce(max(sort), 0) + 1 as s from products`)[0].s })} returning *`;
    return { ok: true, product: productJson(p) };
  }
  m = path.match(/^admin\/products\/(\d+)\/(delete|available)$/);
  if (method === 'POST' && m) {
    const [p] = await sql`select * from products where id = ${+m[1]}`;
    if (!p) throw err('Ese producto ya no existe.', 404);
    if (m[2] === 'delete') { await sql`delete from products where id = ${p.id}`; await removePhoto(p.photo); return { ok: true }; }
    const [u] = await sql`update products set available = ${!!body.available} where id = ${p.id} returning *`;
    return { ok: true, product: productJson(u) };
  }
  if (method === 'POST' && path === 'admin/products/order') {
    // items: [{ id, category }] en el orden final (secciones incluidas); sections: nombres en orden
    const items = Array.isArray(body.items) ? body.items : (Array.isArray(body.ids) ? body.ids.map((id) => ({ id })) : []);
    for (let i = 0; i < items.length; i++) {
      const id = Number(items[i].id);
      if (!id) continue;
      if (items[i].category !== undefined) await sql`update products set sort = ${i + 1}, category = ${String(items[i].category || '').trim().slice(0, 30)} where id = ${id}`;
      else await sql`update products set sort = ${i + 1} where id = ${id}`;
    }
    if (Array.isArray(body.sections)) {
      const secs = [...new Set(body.sections.map((x) => String(x || '').trim().slice(0, 30)).filter(Boolean))].slice(0, 40);
      await sql`insert into settings (k, v) values ('sections', ${JSON.stringify(secs)}) on conflict (k) do update set v = excluded.v`;
    }
    return { ok: true, products: await products(true), settings: await settings() };
  }
  if (method === 'POST' && path === 'admin/settings') {
    const s = await settings();
    const v = {};
    const str = (k, max = 200) => { if (body[k] !== undefined) v[k] = String(body[k] ?? '').trim().slice(0, max); };
    ['shop_name', 'tagline', 'address', 'eta_pickup', 'eta_delivery'].forEach((k) => str(k, k === 'address' ? 200 : 120));
    if (body.phone !== undefined) v.phone = digits(body.phone);
    if (body.whatsapp !== undefined) v.whatsapp = digits(body.whatsapp);
    if (body.maps_url !== undefined) v.maps_url = /^https?:\/\//i.test(String(body.maps_url)) ? String(body.maps_url).slice(0, 300) : '';
    if (body.maps_coords !== undefined) v.maps_coords = /^-?\d{1,2}(\.\d+)?\s*,\s*-?\d{1,3}(\.\d+)?$/.test(String(body.maps_coords).trim()) ? String(body.maps_coords).trim() : '';
    if (body.hours && typeof body.hours === 'object') {
      const h = {};
      const NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      for (let d = 0; d < 7; d++) {
        const x = body.hours[d] || body.hours[String(d)] || {};
        const o = hm(x.open), c = hm(x.close);
        if (o === null || c === null) throw err(`Revisa el horario del ${NAMES[d]}.`, 422);
        if (x.on && c <= o) throw err(`El ${NAMES[d]} la hora de cierre debe ser después de la apertura.`, 422);
        h[d] = { on: !!x.on, open: x.open, close: x.close };
      }
      if (!Object.values(h).some((x) => x.on)) throw err('Elige al menos un día que abra.', 422);
      v.hours = JSON.stringify(h);
    }
    // Portada: dónde va el título, el aviso de abierto y el logo (en % del cuadro), y si se ve el logo
    if (body.hero_layout && typeof body.hero_layout === 'object') {
      const L = body.hero_layout, pos = (o) => ({ x: Math.max(0, Math.min(100, Math.round((+o?.x || 0) * 10) / 10)), y: Math.max(0, Math.min(100, Math.round((+o?.y || 0) * 10) / 10)) });
      const color = /^#[0-9a-f]{6}$/i.test(String(L.title?.color || '')) ? String(L.title.color).toLowerCase() : '#ffffff';
      v.hero_layout = JSON.stringify({ title: { ...pos(L.title), color }, state: pos(L.state), logo: { ...pos(L.logo), show: !!L.logo?.show, size: Math.max(14, Math.min(60, Math.round(+L.logo?.size || 30))) } });
    } else if (body.hero_layout === null) v.hero_layout = '';
    if (body.hero_dim !== undefined) v.hero_dim = String(Math.max(0, Math.min(85, Math.round(+body.hero_dim) || 0)));
    ['accepting', 'delivery'].forEach((k) => { if (body[k] !== undefined) v[k] = body[k] ? '1' : '0'; });
    if (body.delivery_fee !== undefined) v.delivery_fee = String(body.delivery_fee).trim() === '' ? '' : String(Math.max(0, money(body.delivery_fee)));
    if (body.min_delivery !== undefined) v.min_delivery = String(Math.max(0, money(body.min_delivery) || 0));
    if (!String(v.shop_name ?? s.shop_name).trim()) throw err('Escribe el nombre del negocio.', 422);
    for (const [k, val] of Object.entries(v)) await sql`insert into settings (k, v) values (${k}, ${val}) on conflict (k) do update set v = excluded.v`;
    return { ok: true, settings: await settings() };
  }
  if (method === 'POST' && path === 'admin/hero') {
    const s = await settings();
    let url = '', orig = s.hero_original || '';
    if (body.photo) {
      url = await savePhoto(body.photo, 'portada');
      // La foto completa (sin recortar) se guarda para poder volver a encuadrarla
      if (body.original) { const o = await savePhoto(body.original, 'portada-original'); if (orig) await removePhoto(orig); orig = o; }
    } else if (body.remove) { if (orig) await removePhoto(orig); orig = ''; }
    else throw err('No se recibió ninguna imagen.', 422);
    if (s.hero_image) await removePhoto(s.hero_image);
    await sql`insert into settings (k, v) values ('hero_image', ${url}) on conflict (k) do update set v = excluded.v`;
    await sql`insert into settings (k, v) values ('hero_original', ${orig}) on conflict (k) do update set v = excluded.v`;
    return { ok: true, settings: await settings() };
  }
  if (method === 'POST' && path === 'admin/section-photo') {
    // Foto redonda de cada sección del menú (se guarda por nombre de sección)
    const s = await settings();
    let map = {};
    try { map = JSON.parse(s.section_photos || '{}') || {}; } catch { map = {}; }
    const name = String(body.name || '').trim().slice(0, 30);
    if (body.rename) {
      const from = String(body.rename.from || '').trim().slice(0, 30), to = String(body.rename.to || '').trim().slice(0, 30);
      if (from && to && map[from]) { map[to] = map[from]; delete map[from]; }
    } else {
      if (!name) throw err('Falta la sección.', 422);
      if (body.photo) { const url = await savePhoto(body.photo, 'seccion'); if (map[name]) await removePhoto(map[name]); map[name] = url; }
      else if (body.remove) { if (map[name]) await removePhoto(map[name]); delete map[name]; }
      else throw err('No se recibió ninguna imagen.', 422);
    }
    await sql`insert into settings (k, v) values ('section_photos', ${JSON.stringify(map)}) on conflict (k) do update set v = excluded.v`;
    return { ok: true, settings: await settings() };
  }
  if (method === 'POST' && path === 'admin/maps') {
    const url = String(body.url || '').trim();
    if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)\//i.test(url)) throw err('Pega el enlace que te da Google Maps al tocar Compartir.', 422);
    let final = url, html = '';
    try {
      const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36', 'Accept-Language': 'es-MX,es' } });
      final = r.url || url;
      html = (await r.text()).slice(0, 400000);
    } catch { throw err('No se pudo abrir el enlace. Revisa que esté completo.', 422); }
    // Prioridad: el punto exacto del lugar (!3d…!4d…), luego @lat,lng, luego q=lat,lng
    const src = decodeURIComponent(final) + ' ' + html;
    let m = /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(src) || /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(src) || /[?&](?:q|query|ll)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(src);
    if (!m) throw err('No encontramos la ubicación en ese enlace. En Google Maps abre tu negocio, toca Compartir y pega ese enlace.', 422);
    const coords = `${(+m[1]).toFixed(7)}, ${(+m[2]).toFixed(7)}`;
    const nameM = /<meta content="([^"]+)" property="og:title"/.exec(html) || /\/maps\/place\/([^/@]+)/.exec(decodeURIComponent(final));
    const place = nameM ? decodeURIComponent(nameM[1]).replace(/\+/g, ' ').replace(/ · .*$/, '').trim() : '';
    await sql`insert into settings (k, v) values ('maps_url', ${url.slice(0, 300)}) on conflict (k) do update set v = excluded.v`;
    await sql`insert into settings (k, v) values ('maps_coords', ${coords}) on conflict (k) do update set v = excluded.v`;
    return { ok: true, coords, place: place === 'Google Maps' ? '' : place, settings: await settings() };
  }
  throw err('No encontrado', 404);
}

// ---------- Rutas ----------
async function route(req, method, path, q, body) {
  if (path.startsWith('auth/')) return authRoute(path, method, body);
  if (method === 'GET' && path === 'boot/menu') return bootMenu();
  if (method === 'POST' && path === 'order') {
    const { res, push } = await placeOrder(body);
    const p = pushAll(push).catch((e) => console.error('push', e));
    const rt = globalThis.EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(p); else await p;
    return res;
  }
  if (method === 'GET' && path === 'order') {
    const [o] = await sql`select * from orders where code = ${String(q.get('c') || '').toUpperCase()}`;
    if (!o) throw err('No encontramos ese pedido.', 404);
    return { ok: true, order: orderJson(o) };
  }
  if (method === 'GET' && path === 'orders') {
    const phone = digits(q.get('phone'));
    if (phone.length < 10) throw err('Escribe tu número de celular (mínimo 10 dígitos).', 422);
    const list = await sql`select * from orders where right(phone, 10) = ${phone.slice(-10)} and created_at > now() - interval '24 hours' order by created_at desc limit 10`;
    return { ok: true, orders: list.map((o) => orderJson(o)) };
  }
  if (method === 'GET' && path === 'cliente') {
    const phone = digits(q.get('phone'));
    if (phone.length < 10) return { ok: true, name: null };
    const [o] = await sql`select name, address, address_ref from orders where right(phone, 10) = ${phone.slice(-10)} order by created_at desc limit 1`;
    return { ok: true, name: o?.name || null, address: o?.address || '', address_ref: o?.address_ref || '' };
  }
  let m = path.match(/^order\/([A-Za-z0-9]+)\/cancel$/);
  if (method === 'POST' && m) {
    // El pedido cancelado se borra: ya no aparece al buscarlo con el teléfono
    const [o] = await sql`delete from orders where code = ${m[1].toUpperCase()} and status = 'nuevo' returning id, name, total`;
    if (!o) throw err('Tu pedido ya se está preparando y no se puede cancelar en línea. Llámanos, por favor.', 422);
    await pushAll({ title: 'Pedido cancelado', body: `${o.name} · $${Number(o.total)} · lo canceló el cliente`, tag: 'pedido-' + o.id, url: './admin' }).catch(() => {});
    return { ok: true, cancelled: true };
  }
  // ----- Panel: sólo con sesión de administrador -----
  if (path === 'boot/panel' || path.startsWith('admin/')) {
    const me = await requireAdmin(req);
    if (path.startsWith('admin/push/')) return pushRoute(path, body, me);
    if (path === 'boot/panel') {
      const s = await settings();
      return { ok: true, user: me.name || me.username, settings: s, week: weekHours(s), products: await products(true), open: openNow(s), today: today(), ...(await adminOrders()) };
    }
    return adminRoute(method, path, body, q, me);
  }
  throw err('No encontrado', 404);
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info, x-user-token',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  const path = (url.pathname.split('/don-chuy/')[1] || '').replace(/\/+$/, '');
  const method = req.method.toUpperCase();
  try {
    const body = method === 'POST' ? await req.json().catch(() => ({})) : {};
    return json(await route(req, method, path, url.searchParams, body));
  } catch (e) {
    const status = e?.status;
    if (!status) console.error(e);
    return json({ ok: false, error: status ? e.message : 'Ocurrió un error. Intenta de nuevo.' }, status || 500);
  }
});

