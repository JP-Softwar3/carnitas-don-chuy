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
