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
