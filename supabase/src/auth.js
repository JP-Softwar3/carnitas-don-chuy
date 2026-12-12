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
