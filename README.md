# CYBERLINK — Sistema Integral de Gestión Comercial

Aplicación web interna y privada para la gestión de clientes, productos, proveedores, presupuestos (convencionales y armado de PC), documentos automáticos (PDF A4 + Excel con fórmulas) y seguimientos comerciales de Cyberlink.

## Requisitos previos
- **Node.js LTS** (v20 o v22+)
- **npm**
- **Git**
- Proyecto **Supabase** (PostgreSQL + Auth + Storage privado)

## Puesta en marcha local
```bash
cp .env.example .env.local
# Completar NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY
npm install
npm test
npm run dev
```

## Base de datos y migraciones
1. Crear un proyecto en Supabase.
2. Ejecutar `supabase/migrations/0001_initial_schema.sql` en el SQL Editor (o con `supabase db push`).
3. Ejecutar `supabase/seed.sql` para cargar categorías base, proveedores (`AIR`, `INVID`, `JAR`), horarios comerciales y perfiles de precios (`35% + 15%` y `30% + 15%`, `-10% contado`).
4. Crear el bucket privado `quote-documents` en Supabase Storage (si no se creó automáticamente desde la migración).
5. Crear el primer usuario en **Authentication → Users** y asignarle `role = 'ADMIN'` en `public.profiles`.

## Reglas de confidencialidad
- Los **vendedores** ven únicamente el precio final de venta en **ARS con IVA incluido** (Lista/Tarjeta y Contado).
- Los costos, dólares por proveedor, impuestos internos, proveedores, recargos y márgenes viven en tablas separadas (`product_costs`, `supplier_products`, `quote_financials`, `quote_item_financials`, `pricing_rules`) con políticas **RLS exclusivas de `ADMIN`**.

## Estructura
- `supabase/migrations/`: esquema PostgreSQL versionado + RLS.
- `src/lib/`: utilidades puras (`money.ts`, `timezone.ts`, `supabase/`, `env.ts`).
- `src/modules/`: lógica de dominio separada de la UI (`pricing`, `products`, `clients`, `quotes`, `documents`, `followups`, `suppliers`, `audit`).
- `src/app/`: rutas App Router (Auth, Dashboard, Presupuestos, Clientes, Productos, Proveedores, Seguimientos, Estadísticas, Administración, Configuración).
- `tests/unit/`: pruebas unitarias (motor de precios con caso real AIR SKU `27664`, horarios comerciales ARG y compatibilidad de PC).
