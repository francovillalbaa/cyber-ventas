-- =============================================================================
-- CYBERLINK — Migración 0002: función de agregación de estadísticas de presupuestos
-- =============================================================================
-- Evita que listados y dashboards traigan filas sueltas para sumarlas en JavaScript.
-- Un único RPC devuelve todos los indicadores con agregación en PostgreSQL.
-- Aplicar en Supabase SQL Editor antes de desplegar el cambio de Estadísticas/Dashboard.

create or replace function public.get_quotes_stats()
returns table (
  total_quotes bigint,
  total_amount numeric,
  won_count bigint,
  month_quotes bigint,
  month_amount numeric,
  month_won_count bigint,
  today_quotes bigint,
  by_seller jsonb
)
language sql
stable
set search_path = public
as $$
with now_ts as (
  select now() as now_ts
),
bounds as (
  select
    date_trunc('month', now_ts)::date as month_start,
    (now_ts)::date as today_start
  from now_ts
)
select
  (select count(*) from public.quotes) as total_quotes,
  coalesce((select sum(total) from public.quotes), 0) as total_amount,
  (select count(*) from public.quotes where status = 'WON') as won_count,
  (select count(*) from public.quotes q, bounds b where q.issued_at >= b.month_start) as month_quotes,
  coalesce((select sum(q.total) from public.quotes q, bounds b where q.issued_at >= b.month_start), 0) as month_amount,
  (select count(*) from public.quotes q, bounds b where q.issued_at >= b.month_start and q.status = 'WON') as month_won_count,
  (select count(*) from public.quotes q, bounds b where q.issued_at >= b.today_start) as today_quotes,
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'seller', p.full_name,
      'quotes', c.qty,
      'won', c.won,
      'amount', c.amount
    ) order by c.amount desc)
    from (
      select q.seller_id,
             count(*) as qty,
             count(*) filter (where q.status = 'WON') as won,
             coalesce(sum(q.total), 0) as amount
      from public.quotes q
      group by q.seller_id
    ) c
    join public.profiles p on p.id = c.seller_id
  ), '[]'::jsonb) as by_seller;
$$;
