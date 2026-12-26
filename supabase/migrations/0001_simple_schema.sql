-- =============================================================================
-- CYBERLINK — Esquema simplificado para vendedores
-- Solo lo esencial: clientes, productos, presupuestos y seguimientos
-- =============================================================================

-- Usuarios de la app (solo username + password, sin email obligatorio)
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  role text not null default 'SELLER' check (role in ('ADMIN', 'SELLER')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Clientes
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  doc_number text,
  phone text,
  whatsapp text,
  email text,
  notes text,
  created_by uuid references public.app_users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Productos (catálogo simple)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  brand text,
  price_list numeric(14, 2) not null default 0,
  price_cash numeric(14, 2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Presupuestos
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  display_code text not null unique,
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid not null references public.app_users(id),
  items jsonb not null default '[]'::jsonb,
  total_list numeric(14, 2) not null default 0,
  total_cash numeric(14, 2) not null default 0,
  status text not null default 'PENDIENTE' check (status in ('PENDIENTE', 'ENVIADO', 'EN_NEGOCIACION', 'GANADO', 'PERDIDO', 'EXPIRADO')),
  valid_until date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seguimientos (recordatorios para llamar al cliente)
create table if not exists public.followups (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  quote_id uuid references public.quotes(id) on delete set null,
  scheduled_for timestamptz not null,
  status text not null default 'PENDIENTE' check (status in ('PENDIENTE', 'HECHO', 'REAGENDADO')),
  notes text,
  created_by uuid references public.app_users(id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Índices útiles
create index if not exists idx_clients_name on public.clients(full_name);
create index if not exists idx_quotes_client on public.quotes(client_id);
create index if not exists idx_quotes_status on public.quotes(status);
create index if not exists idx_quotes_created_at on public.quotes(created_at desc);
create index if not exists idx_followups_scheduled on public.followups(scheduled_for);
create index if not exists idx_followups_status on public.followups(status);

-- Datos iniciales: un usuario por defecto
insert into public.app_users (username, password_hash, role)
values ('vendedor', 'vendedor123', 'ADMIN')
on conflict (username) do nothing;

-- Productos de ejemplo
insert into public.products (sku, name, brand, price_list, price_cash)
values
  ('PC-001', 'Notebook Lenovo IdeaPad 3', 'Lenovo', 450000, 405000),
  ('PC-002', 'Monitor 24" Full HD', 'Samsung', 120000, 108000),
  ('PC-003', 'Teclado Mecánico Redragon', 'Redragon', 25000, 22500),
  ('PC-004', 'Mouse Inalámbrico Logitech', 'Logitech', 15000, 13500),
  ('PC-005', 'Memoria RAM 16GB DDR4', 'Corsair', 35000, 31500)
on conflict (sku) do nothing;
