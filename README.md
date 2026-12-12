# Carnitas y Chicharrones Don Chuy · Pedidos

App para hacer pedidos (para recoger o a domicilio) de Carnitas y Chicharrones Don Chuy, Nogales, Sonora.
Hecha para celular e instalable como app (Android y iPhone).

- **Clientes:** `index.html` — menú, pedido en pocos pasos, seguimiento del pedido.
- **Panel:** `admin.html` (se abre en `/admin`) — pedidos en espera (el más viejo arriba), menú con fotos (recorte en cuadro), archivo de lo vendido y ajustes.
- **Servidor:** Supabase (Edge Function `don-chuy` + base de datos `supabase/schema.sql`).

## Actualizar
1. Cambia `assets/` o `tools/*.tpl.html` y corre `php tools/build.php`.
2. Si cambia el servidor: edita `supabase/src/*.js`, corre `php tools/build-function.php` y publica `supabase/functions/don-chuy/index.ts` en Supabase → Edge Functions → don-chuy.
3. Íconos desde el logo: `python tools/make-icons.py`.

© JP SOFTWARE
