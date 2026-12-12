-- Carnitas y Chicharrones Don Chuy · base de datos (proyecto de Supabase propio)
-- Pégalo en Supabase → SQL Editor y ejecútalo una vez.

create table if not exists settings (
  k text primary key,
  v text not null
);

create table if not exists users (
  id serial primary key,
  name text not null,
  username text not null unique,
  password_hash text not null,
  role text not null default 'admin',
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists products (
  id serial primary key,
  name text not null,
  description text not null default '',
  price numeric(10,2) not null,
  unit text not null default '',
  category text not null default '',
  photo text,
  available boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id serial primary key,
  code text not null unique,
  name text not null,
  phone text not null,
  kind text not null check (kind in ('recoger', 'domicilio')),
  address text not null default '',
  address_ref text not null default '',
  location text not null default '',
  notes text not null default '',
  items jsonb not null,
  subtotal numeric(10,2) not null,
  delivery_fee numeric(10,2),
  total numeric(10,2) not null,
  status text not null default 'nuevo' check (status in ('nuevo', 'preparando', 'listo', 'en_camino', 'entregado', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_status_created on orders (status, created_at);
create index if not exists orders_phone on orders (phone);

-- Avisos push: teléfonos de administradores (con pase firmado) y llaves VAPID (las crea la función)
create table if not exists push_subs (
  id bigserial primary key,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_id int,
  session text,
  created_at timestamptz not null default now()
);
create table if not exists app_keys (
  k text primary key,
  v text not null
);

-- Nadie entra directo a las tablas: todo pasa por la función (que verifica al administrador)
alter table settings enable row level security;
alter table users enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table push_subs enable row level security;
alter table app_keys enable row level security;

-- Fotos del menú: carpeta pública de solo lectura (la función sube y borra)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu', 'menu', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Menú inicial (precios publicados por el negocio; se editan desde el panel)
insert into products (name, description, price, unit, category, sort)
select * from (values
  ('Kilo de maciza', 'Incluye salsa, verdura y limones', 280.00, 'kilo', 'Carnitas', 1),
  ('Kilo de surtida', 'Incluye salsa, verdura y limones', 260.00, 'kilo', 'Carnitas', 2),
  ('Taco de carnitas', 'Incluye salsa, verdura y limones', 30.00, 'pieza', 'Tacos', 3),
  ('Quesadillas doraditas', 'De carnitas y sesos', 20.00, 'orden de 5', 'Quesadillas', 4)
) as v(name, description, price, unit, category, sort)
where not exists (select 1 from products);
