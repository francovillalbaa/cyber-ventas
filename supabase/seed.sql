-- =============================================================================
-- CYBERLINK — Datos estructurales iniciales (SIN clientes ni presupuestos falsos)
-- =============================================================================

insert into public.business_settings (id, company_name, usd_exchange_rate)
values (1, 'Cyberlink', 1655.0000)
on conflict (id) do nothing;

-- Proveedores iniciales
insert into public.suppliers (code, name, portal_url, integration_type, exchange_rate_mode, exchange_rate, config)
values
  ('AIR', 'AIR Computers', 'https://www.air-computers.com', 'EXCEL_CSV', 'SUPPLIER', 1655.0000, '{"branches": ["Ros", "Mza", "Cba", "Lug"]}'::jsonb),
  ('INVID', 'Invid Computers', 'https://www.invidcomputers.com', 'EXCEL_CSV', 'SUPPLIER', 1655.0000, '{}'::jsonb),
  ('JAR', 'JAR Computación', 'http://portalul.com.ar/jar/', 'EXCEL_CSV', 'SUPPLIER', 1655.0000, '{}'::jsonb),
  ('MANUAL', 'Carga Manual', null, 'MANUAL', 'GLOBAL', null, '{}'::jsonb)
on conflict (code) do nothing;

-- Categorías (incluye las 10 categorías de armado de PC)
insert into public.categories (name, slug, pc_slot, sort_order)
values
  ('Procesador', 'procesador', 'CPU', 10),
  ('Motherboard', 'motherboard', 'MOTHERBOARD', 20),
  ('Memoria RAM', 'memoria-ram', 'RAM', 30),
  ('Placa de video', 'placa-de-video', 'GPU', 40),
  ('Almacenamiento', 'almacenamiento', 'STORAGE', 50),
  ('Fuente', 'fuente', 'PSU', 60),
  ('Gabinete', 'gabinete', 'CASE', 70),
  ('Refrigeración', 'refrigeracion', 'COOLING', 80),
  ('Periféricos', 'perifericos', 'PERIPHERAL', 90),
  ('Equipos / Notebooks', 'equipos-notebooks', 'OTHER', 100),
  ('Otros', 'otros', 'OTHER', 110)
on conflict (slug) do nothing;

-- Perfiles comerciales confirmados por Cyberlink (100% editables desde Administración)
insert into public.pricing_rules (
  name, seller_selectable, is_default, scope, mode,
  percentage, card_surcharge_pct, surcharge_calculation, cash_discount_pct,
  rounding_mode, max_seller_discount_pct, priority, is_active
)
values
  (
    'Estándar (Lista / Contado)', true, true, 'GLOBAL', 'MARKUP_ON_COST',
    35.0000, 15.0000, 'COMPOUND', 10.0000,
    'NONE', 0.00, 100, true
  ),
  (
    'Promocional / Descuento', true, false, 'GLOBAL', 'MARKUP_ON_COST',
    30.0000, 15.0000, 'COMPOUND', 10.0000,
    'NONE', 0.00, 90, true
  )
on conflict do nothing;
