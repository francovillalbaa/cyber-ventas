-- =============================================================================
-- CYBERLINK — Sistema Integral de Gestión Comercial
-- Migración 0001: Esquema inicial completo + RLS estricto
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- -----------------------------------------------------------------------------
-- 1. ENUMS
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('ADMIN', 'SELLER');
create type public.currency_code as enum ('ARS', 'USD');
create type public.pricing_mode as enum ('MARKUP_ON_COST', 'MARGIN_ON_SALE');
create type public.surcharge_calc_mode as enum ('COMPOUND', 'ADDITIVE');
create type public.stock_status as enum ('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'ON_REQUEST');
create type public.pc_slot_type as enum (
  'CPU', 'MOTHERBOARD', 'RAM', 'GPU', 'STORAGE', 'PSU', 'CASE', 'COOLING', 'PERIPHERAL', 'OTHER'
);
create type public.quote_type as enum ('STANDARD', 'PC_BUILD');
create type public.quote_status as enum (
  'PENDING', 'IN_FOLLOWUP', 'IN_NEGOTIATION', 'WON', 'LOST', 'EXPIRED'
);
create type public.followup_status as enum ('PENDING', 'DONE', 'OVERDUE', 'RESCHEDULED');
create type public.discount_type as enum ('NONE', 'PERCENT', 'FIXED');
create type public.payment_display_mode as enum ('BOTH', 'LIST_CARD', 'CASH');

-- -----------------------------------------------------------------------------
-- 2. FUNCIONES UTILITARIAS
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. USUARIOS Y PERFILES
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role public.user_role not null default 'SELLER',
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'ADMIN' and is_active = true
  );
$$;

-- Crea automáticamente el perfil en public.profiles cuando el admin da de alta un usuario en Auth
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    'SELLER'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 4. CONFIGURACIÓN EMPRESARIAL
-- -----------------------------------------------------------------------------
create table public.business_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'Cyberlink',
  cuit text,
  address text,
  phone text,
  email text,
  website text,
  default_currency public.currency_code not null default 'ARS',
  usd_exchange_rate numeric(12, 4) not null default 1655.0000 check (usd_exchange_rate > 0),
  usd_rate_updated_at timestamptz not null default now(),
  usd_rate_updated_by uuid references public.profiles(id),
  default_quote_validity_days integer not null default 7 check (default_quote_validity_days >= 1),
  default_followup_hours integer not null default 24 check (default_followup_hours >= 1),
  business_hours jsonb not null default '{
    "timezone": "America/Argentina/Buenos_Aires",
    "mon": [{"open": "08:00", "close": "18:00"}],
    "tue": [{"open": "08:00", "close": "18:00"}],
    "wed": [{"open": "08:00", "close": "18:00"}],
    "thu": [{"open": "08:00", "close": "18:00"}],
    "fri": [{"open": "08:00", "close": "18:00"}],
    "sat": [{"open": "08:00", "close": "12:30"}],
    "sun": []
  }'::jsonb,
  terms_and_conditions text not null default 'Precios expresados en pesos argentinos con IVA incluido. Sujetos a disponibilidad de stock y variación cambiaria.',
  quote_prefix text not null default 'PRES-',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

create trigger trg_business_settings_updated_at
  before update on public.business_settings
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. CATEGORÍAS, PROVEEDORES Y REGLAS DE PRECIOS
-- -----------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  pc_slot public.pc_slot_type,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  portal_url text,
  integration_type text not null default 'EXCEL_CSV' check (integration_type in ('API', 'EXCEL_CSV', 'MANUAL')),
  exchange_rate_mode text not null default 'SUPPLIER' check (exchange_rate_mode in ('SUPPLIER', 'GLOBAL')),
  exchange_rate numeric(12, 4) check (exchange_rate is null or exchange_rate > 0),
  exchange_rate_updated_at timestamptz,
  exchange_rate_updated_by uuid references public.profiles(id),
  is_active boolean not null default true,
  last_sync_at timestamptz,
  last_sync_status text check (last_sync_status in ('OK', 'PARTIAL', 'ERROR')),
  config jsonb not null default '{}'::jsonb, -- Nunca almacenar credenciales ni tokens aquí
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_suppliers_updated_at
  before update on public.suppliers
  for each row execute function public.handle_updated_at();

-- Tabla confidencial: RLS exclusivo ADMIN
create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  seller_selectable boolean not null default false,
  is_default boolean not null default false,
  scope text not null default 'GLOBAL' check (scope in ('GLOBAL', 'CATEGORY', 'SUPPLIER', 'PRODUCT')),
  category_id uuid references public.categories(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete cascade,
  product_id uuid, -- FK agregada luego de crear products
  mode public.pricing_mode not null default 'MARKUP_ON_COST',
  percentage numeric(7, 4) not null check (percentage >= 0 and percentage < 1000),
  card_surcharge_pct numeric(7, 4) not null default 15.0000 check (card_surcharge_pct >= 0 and card_surcharge_pct < 200),
  surcharge_calculation public.surcharge_calc_mode not null default 'COMPOUND',
  cash_discount_pct numeric(7, 4) not null default 10.0000 check (cash_discount_pct >= 0 and cash_discount_pct < 100),
  additional_cost_fixed numeric(14, 2) not null default 0 check (additional_cost_fixed >= 0),
  additional_cost_pct numeric(7, 4) not null default 0 check (additional_cost_pct >= 0),
  rounding_mode text not null default 'NONE' check (rounding_mode in ('NONE', 'NEAREST_100', 'UP_100', 'UP_500', 'UP_1000')),
  max_seller_discount_pct numeric(5, 2) not null default 0 check (max_seller_discount_pct >= 0 and max_seller_discount_pct <= 100),
  priority integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

create trigger trg_pricing_rules_updated_at
  before update on public.pricing_rules
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 6. PRODUCTOS (separación estricta de catálogo público vs costos ADMIN)
-- -----------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  ean text,
  name text not null,
  brand text,
  model text,
  category_id uuid references public.categories(id),
  description text,
  tax_rate numeric(5, 2) not null default 21.00 check (tax_rate >= 0 and tax_rate <= 100),
  sale_list_price numeric(14, 2) not null default 0 check (sale_list_price >= 0),
  sale_cash_price numeric(14, 2) not null default 0 check (sale_cash_price >= 0),
  is_manual_price boolean not null default false,
  availability public.stock_status not null default 'IN_STOCK',
  specs jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  price_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

create index idx_products_name_trgm on public.products using gin (name gin_trgm_ops);
create index idx_products_ean on public.products (ean) where ean is not null;
create index idx_products_category on public.products (category_id);

alter table public.pricing_rules
  add constraint fk_pricing_rules_product
  foreign key (product_id) references public.products(id) on delete cascade;

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.handle_updated_at();

-- Tabla confidencial: RLS exclusivo ADMIN (vendedor JAMÁS ve costo ni proveedor)
create table public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  default_supplier_id uuid references public.suppliers(id),
  cost_currency public.currency_code not null default 'USD',
  net_cost numeric(14, 4) not null default 0 check (net_cost >= 0),
  tax_amount numeric(14, 4) not null default 0 check (tax_amount >= 0),
  internal_tax_amount numeric(14, 4) not null default 0 check (internal_tax_amount >= 0),
  cost_final numeric(14, 4) not null default 0 check (cost_final >= 0),
  cost_tax_included boolean not null default true,
  applied_rule_id uuid references public.pricing_rules(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

create trigger trg_product_costs_updated_at
  before update on public.product_costs
  for each row execute function public.handle_updated_at();

-- Ofertas por proveedor (comparador) — RLS exclusivo ADMIN
create table public.supplier_products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  supplier_sku text not null,
  ean text,
  raw_name text not null,
  brand text,
  model text,
  part_number text,
  net_price numeric(14, 4) not null default 0 check (net_price >= 0),
  tax_rate numeric(5, 2) not null default 21.00,
  tax_amount numeric(14, 4) not null default 0 check (tax_amount >= 0),
  internal_tax_amount numeric(14, 4) not null default 0 check (internal_tax_amount >= 0),
  purchase_price numeric(14, 4) not null check (purchase_price >= 0), -- Precio FINAL con IVA + II
  currency public.currency_code not null default 'USD',
  tax_included boolean not null default true,
  availability public.stock_status not null default 'ON_REQUEST',
  stock_qty integer,
  stock_by_branch jsonb not null default '{}'::jsonb,
  raw_payload jsonb not null default '{}'::jsonb,
  last_synced_at timestamptz not null default now(),
  unique (supplier_id, supplier_sku)
);

create index idx_supplier_products_product on public.supplier_products (product_id);
create index idx_supplier_products_ean on public.supplier_products (ean) where ean is not null;

create table public.supplier_sync_logs (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  source text not null check (source in ('API', 'EXCEL_UPLOAD', 'CSV_UPLOAD')),
  filename text,
  status text not null check (status in ('RUNNING', 'OK', 'PARTIAL', 'ERROR')),
  items_processed integer not null default 0,
  items_created integer not null default 0,
  items_updated integer not null default 0,
  items_failed integer not null default 0,
  error_details jsonb not null default '[]'::jsonb,
  triggered_by uuid references public.profiles(id),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- -----------------------------------------------------------------------------
-- 7. CRM: CLIENTES E INTERACCIONES
-- -----------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  doc_type text check (doc_type in ('DNI', 'CUIT', 'PASAPORTE')),
  doc_number text, -- Normalizado: solo dígitos
  phone text,
  whatsapp text,
  email text,
  notes text,
  assigned_seller_id uuid references public.profiles(id),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index idx_clients_doc_unique
  on public.clients (doc_number)
  where doc_number is not null and doc_number <> '' and deleted_at is null;

create index idx_clients_name_trgm on public.clients using gin (full_name gin_trgm_ops);
create index idx_clients_phone on public.clients (phone) where deleted_at is null;
create index idx_clients_whatsapp on public.clients (whatsapp) where deleted_at is null;

create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 8. PRESUPUESTOS, ARMADOS PC Y DOCUMENTOS
-- -----------------------------------------------------------------------------
create sequence public.quote_number_seq start 1 increment 1;

create or replace function public.next_quote_code()
returns table(quote_number bigint, display_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_num bigint;
  v_prefix text;
begin
  select nextval('public.quote_number_seq') into v_num;
  select coalesce(quote_prefix, 'PRES-') into v_prefix from public.business_settings where id = 1;
  return query select v_num, v_prefix || lpad(v_num::text, 6, '0');
end;
$$;

-- Solo expone nombres y descuentos permitidos al vendedor, NUNCA ganancia ni recargo tarjeta
create or replace function public.get_seller_pricing_profiles()
returns table(
  id uuid,
  name text,
  is_default boolean,
  cash_discount_pct numeric,
  max_seller_discount_pct numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select pr.id, pr.name, pr.is_default, pr.cash_discount_pct, pr.max_seller_discount_pct
  from public.pricing_rules pr
  where public.is_active_user()
    and pr.is_active = true
    and pr.scope = 'GLOBAL'
    and pr.seller_selectable = true
  order by pr.is_default desc, pr.priority desc, pr.name asc;
$$;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  quote_number bigint not null unique,
  display_code text not null unique,
  quote_type public.quote_type not null default 'STANDARD',
  client_id uuid not null references public.clients(id),
  seller_id uuid not null references public.profiles(id),
  pricing_profile_id uuid references public.pricing_rules(id),
  pricing_profile_label text not null default 'Estándar',
  status public.quote_status not null default 'PENDING',
  currency public.currency_code not null default 'ARS',
  payment_mode public.payment_display_mode not null default 'BOTH',
  subtotal numeric(14, 2) not null default 0 check (subtotal >= 0),
  discount_type public.discount_type not null default 'NONE',
  discount_value numeric(14, 2) not null default 0 check (discount_value >= 0),
  discount_amount numeric(14, 2) not null default 0 check (discount_amount >= 0),
  total numeric(14, 2) not null default 0 check (total >= 0), -- Precio Lista/Tarjeta final ARS IVA inc.
  cash_discount_pct numeric(5, 2) not null default 10.00 check (cash_discount_pct >= 0 and cash_discount_pct < 100),
  cash_total numeric(14, 2) not null default 0 check (cash_total >= 0), -- Precio Contado final ARS IVA inc.
  valid_until date,
  notes text,
  internal_notes text,
  compatibility_warnings jsonb not null default '[]'::jsonb,
  version integer not null default 1 check (version >= 1),
  duplicated_from_id uuid references public.quotes(id),
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

create index idx_quotes_client on public.quotes (client_id);
create index idx_quotes_seller on public.quotes (seller_id);
create index idx_quotes_status on public.quotes (status);
create index idx_quotes_issued_at on public.quotes (issued_at desc);

create trigger trg_quotes_updated_at
  before update on public.quotes
  for each row execute function public.handle_updated_at();

-- Snapshot financiero del presupuesto — RLS exclusivo ADMIN
create table public.quote_financials (
  quote_id uuid primary key references public.quotes(id) on delete cascade,
  total_cost_ars_snapshot numeric(14, 2) not null default 0,
  gross_profit_list_snapshot numeric(14, 2) not null default 0,
  gross_profit_cash_snapshot numeric(14, 2) not null default 0,
  real_margin_list_pct numeric(7, 4) not null default 0,
  real_margin_cash_pct numeric(7, 4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_quote_financials_updated_at
  before update on public.quote_financials
  for each row execute function public.handle_updated_at();

-- Snapshot comercial de ítems (visible para vendedores: SIN costos ni proveedor)
create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  pc_slot public.pc_slot_type,
  sort_order integer not null default 0,
  sku_snapshot text not null,
  name_snapshot text not null,
  brand_snapshot text,
  quantity numeric(10, 2) not null check (quantity > 0),
  tax_rate_snapshot numeric(5, 2) not null default 21.00,
  unit_price_snapshot numeric(14, 2) not null check (unit_price_snapshot >= 0), -- Lista/Tarjeta unitario ARS IVA inc.
  unit_cash_price_snapshot numeric(14, 2) not null check (unit_cash_price_snapshot >= 0), -- Contado unitario ARS IVA inc.
  line_discount_pct numeric(5, 2) not null default 0 check (line_discount_pct >= 0 and line_discount_pct <= 100),
  line_subtotal numeric(14, 2) not null check (line_subtotal >= 0),
  line_cash_subtotal numeric(14, 2) not null check (line_cash_subtotal >= 0)
);

create index idx_quote_items_quote on public.quote_items (quote_id);

-- Snapshot financiero por ítem — RLS exclusivo ADMIN
create table public.quote_item_financials (
  quote_item_id uuid primary key references public.quote_items(id) on delete cascade,
  supplier_id_snapshot uuid references public.suppliers(id),
  supplier_name_snapshot text,
  supplier_exchange_rate_snapshot numeric(12, 4),
  cost_currency_snapshot public.currency_code not null default 'USD',
  unit_net_cost_snapshot numeric(14, 4) not null default 0,
  unit_tax_snapshot numeric(14, 4) not null default 0,
  unit_ii_snapshot numeric(14, 4) not null default 0,
  unit_cost_final_snapshot numeric(14, 4) not null default 0,
  unit_cost_ars_snapshot numeric(14, 2) not null default 0,
  pricing_mode_snapshot public.pricing_mode not null default 'MARKUP_ON_COST',
  profit_pct_snapshot numeric(7, 4) not null default 0,
  card_surcharge_pct_snapshot numeric(7, 4) not null default 0,
  surcharge_calculation_snapshot public.surcharge_calc_mode not null default 'COMPOUND'
);

create table public.client_interactions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  quote_id uuid references public.quotes(id) on delete set null,
  type text not null check (type in ('NOTE', 'CALL', 'WHATSAPP', 'EMAIL', 'QUOTE_CREATED', 'QUOTE_STATUS_CHANGE', 'FOLLOWUP_DONE')),
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_client_interactions_client on public.client_interactions (client_id, created_at desc);

create table public.pc_build_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid not null references public.profiles(id),
  is_shared boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pc_build_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.pc_build_templates(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  pc_slot public.pc_slot_type not null default 'OTHER',
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  sort_order integer not null default 0
);

create table public.quote_documents (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  quote_version integer not null,
  doc_type text not null check (doc_type in ('PDF', 'EXCEL')),
  storage_bucket text not null default 'quote-documents',
  storage_path text not null unique,
  file_size_bytes bigint not null default 0,
  checksum_sha256 text not null,
  generated_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 9. SEGUIMIENTOS Y AUDITORÍA (append-only)
-- -----------------------------------------------------------------------------
create table public.followups (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  assigned_to uuid not null references public.profiles(id),
  scheduled_for timestamptz not null,
  status public.followup_status not null default 'PENDING',
  outcome text check (outcome in ('NO_ANSWER', 'INTERESTED', 'NEEDS_CHANGES', 'WON', 'LOST', 'OTHER')),
  comments text,
  completed_at timestamptz,
  completed_by uuid references public.profiles(id),
  rescheduled_from_id uuid references public.followups(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_followups_status_due on public.followups (status, scheduled_for);
create index idx_followups_quote on public.followups (quote_id);

create trigger trg_followups_updated_at
  before update on public.followups
  for each row execute function public.handle_updated_at();

create table public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_created on public.audit_logs (created_at desc);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs es inmutable: no se permite modificar ni eliminar registros';
end;
$$;

create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

-- -----------------------------------------------------------------------------
-- 10. POLÍTICAS ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.pricing_rules enable row level security;
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.supplier_products enable row level security;
alter table public.supplier_sync_logs enable row level security;
alter table public.clients enable row level security;
alter table public.client_interactions enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_financials enable row level security;
alter table public.quote_items enable row level security;
alter table public.quote_item_financials enable row level security;
alter table public.pc_build_templates enable row level security;
alter table public.pc_build_template_items enable row level security;
alter table public.quote_documents enable row level security;
alter table public.followups enable row level security;
alter table public.audit_logs enable row level security;

-- profiles
create policy profiles_select_active on public.profiles
  for select using (public.is_active_user());
create policy profiles_admin_all on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- business_settings (lectura básica para usuarios activos, edición solo ADMIN)
create policy settings_select_active on public.business_settings
  for select using (public.is_active_user());
create policy settings_admin_write on public.business_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- categories
create policy categories_select_active on public.categories
  for select using (public.is_active_user());
create policy categories_admin_write on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- TABLAS CONFIDENCIALES — EXCLUSIVAS DE ADMINISTRADOR
create policy suppliers_admin_only on public.suppliers
  for all using (public.is_admin()) with check (public.is_admin());
create policy pricing_rules_admin_only on public.pricing_rules
  for all using (public.is_admin()) with check (public.is_admin());
create policy product_costs_admin_only on public.product_costs
  for all using (public.is_admin()) with check (public.is_admin());
create policy supplier_products_admin_only on public.supplier_products
  for all using (public.is_admin()) with check (public.is_admin());
create policy supplier_sync_logs_admin_only on public.supplier_sync_logs
  for all using (public.is_admin()) with check (public.is_admin());
create policy quote_financials_admin_only on public.quote_financials
  for all using (public.is_admin()) with check (public.is_admin());
create policy quote_item_financials_admin_only on public.quote_item_financials
  for all using (public.is_admin()) with check (public.is_admin());

-- products (solo precios finales ARS IVA incluido)
create policy products_select_active on public.products
  for select using (public.is_active_user());
create policy products_admin_write on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- clients (todos los activos ven y gestionan; solo ADMIN hace baja lógica/borrado)
create policy clients_select_active on public.clients
  for select using (public.is_active_user() and deleted_at is null);
create policy clients_insert_active on public.clients
  for insert with check (public.is_active_user());
create policy clients_update_active on public.clients
  for update using (public.is_active_user() and deleted_at is null)
  with check (public.is_active_user() and (deleted_at is null or public.is_admin()));
create policy clients_delete_admin on public.clients
  for delete using (public.is_admin());

-- client_interactions
create policy interactions_select_active on public.client_interactions
  for select using (public.is_active_user());
create policy interactions_insert_active on public.client_interactions
  for insert with check (public.is_active_user() and user_id = auth.uid());

-- quotes (todos ven todos; vendedor edita solo los propios abiertos; ADMIN todo)
create policy quotes_select_active on public.quotes
  for select using (public.is_active_user());
create policy quotes_insert_active on public.quotes
  for insert with check (public.is_active_user() and seller_id = auth.uid());
create policy quotes_update_owner_or_admin on public.quotes
  for update using (
    public.is_admin() or (
      public.is_active_user()
      and seller_id = auth.uid()
      and status in ('PENDING', 'IN_FOLLOWUP', 'IN_NEGOTIATION')
    )
  ) with check (public.is_active_user());
create policy quotes_delete_admin on public.quotes
  for delete using (public.is_admin());

-- quote_items
create policy quote_items_select_active on public.quote_items
  for select using (public.is_active_user());
create policy quote_items_insert_active on public.quote_items
  for insert with check (public.is_active_user());
create policy quote_items_update_active on public.quote_items
  for update using (
    public.is_admin() or exists (
      select 1 from public.quotes q
      where q.id = quote_id and q.seller_id = auth.uid()
        and q.status in ('PENDING', 'IN_FOLLOWUP', 'IN_NEGOTIATION')
    )
  );
create policy quote_items_delete_admin_or_owner on public.quote_items
  for delete using (
    public.is_admin() or exists (
      select 1 from public.quotes q
      where q.id = quote_id and q.seller_id = auth.uid()
        and q.status in ('PENDING', 'IN_FOLLOWUP', 'IN_NEGOTIATION')
    )
  );

-- pc_build_templates
create policy pc_templates_select on public.pc_build_templates
  for select using (public.is_active_user() and (is_shared = true or created_by = auth.uid() or public.is_admin()));
create policy pc_templates_insert on public.pc_build_templates
  for insert with check (public.is_active_user() and created_by = auth.uid());
create policy pc_templates_update on public.pc_build_templates
  for update using (public.is_admin() or created_by = auth.uid());
create policy pc_templates_delete on public.pc_build_templates
  for delete using (public.is_admin() or created_by = auth.uid());

create policy pc_template_items_select on public.pc_build_template_items
  for select using (public.is_active_user());
create policy pc_template_items_write on public.pc_build_template_items
  for all using (
    public.is_admin() or exists (
      select 1 from public.pc_build_templates t
      where t.id = template_id and t.created_by = auth.uid()
    )
  );

-- quote_documents
create policy quote_docs_select_active on public.quote_documents
  for select using (public.is_active_user());
create policy quote_docs_insert_active on public.quote_documents
  for insert with check (public.is_active_user());

-- followups (todos ven y operan la agenda comercial compartida)
create policy followups_select_active on public.followups
  for select using (public.is_active_user());
create policy followups_insert_active on public.followups
  for insert with check (public.is_active_user());
create policy followups_update_active on public.followups
  for update using (public.is_active_user());
create policy followups_delete_admin on public.followups
  for delete using (public.is_admin());

-- audit_logs (append-only; lectura exclusiva ADMIN)
create policy audit_select_admin on public.audit_logs
  for select using (public.is_admin());
create policy audit_insert_active on public.audit_logs
  for insert with check (public.is_active_user() and (user_id is null or user_id = auth.uid()));

-- -----------------------------------------------------------------------------
-- 11. STORAGE PRIVADO (quote-documents)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('quote-documents', 'quote-documents', false)
on conflict (id) do nothing;

create policy quote_storage_read_active on storage.objects
  for select to authenticated
  using (bucket_id = 'quote-documents' and public.is_active_user());

create policy quote_storage_insert_active on storage.objects
  for insert to authenticated
  with check (bucket_id = 'quote-documents' and public.is_active_user());
