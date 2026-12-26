import Link from 'next/link';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatARS, formatUSD } from '@/lib/money';
import { createServerSupabase } from '@/lib/supabase/server';
import { requireSession } from '@/modules/auth/session';

export default async function ProductsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === 'ADMIN';
  const { q, category } = await searchParams;
  const supabase = await createServerSupabase();

  const { data: categories } = await supabase
    .from('categories')
    .select('id, name, slug')
    .eq('is_active', true)
    .order('sort_order');

  let query = supabase
    .from('products')
    .select(
      isAdmin
        ? 'id, sku, name, brand, sale_list_price, sale_cash_price, availability, categories(name), product_costs(cost_currency, cost_final, suppliers(code))'
        : 'id, sku, name, brand, sale_list_price, sale_cash_price, availability, categories(name)'
    )
    .eq('is_active', true)
    .order('name')
    .limit(100);

  if (q && q.trim()) {
    query = query.or(`name.ilike.%${q.trim()}%,sku.ilike.%${q.trim()}%`);
  }
  if (category) {
    query = query.eq('category_id', category);
  }

  const { data: products } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Productos y catálogo</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isAdmin
              ? 'Vista ADMINISTRADOR: incluye proveedor y costo final.'
              : 'Vista VENDEDOR: precios finales en ARS con IVA incluido.'}
          </p>
        </div>
        {isAdmin && (
          <Link
            href="/proveedores"
            className="px-3.5 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted"
          >
            Importar Excel / CSV
          </Link>
        )}
      </div>

      <form className="flex flex-wrap gap-2" action="/productos" method="GET">
        <input
          name="q"
          defaultValue={q ?? ''}
          placeholder="Buscar por nombre o SKU..."
          className="flex-1 min-w-[200px] px-3 py-2 text-sm rounded-lg border border-border bg-card"
        />
        <select
          name="category"
          defaultValue={category ?? ''}
          className="px-3 py-2 text-sm rounded-lg border border-border bg-card"
        >
          <option value="">Todas las categorías</option>
          {(categories ?? []).map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <button type="submit" className="px-4 py-2 rounded-lg text-sm border border-border bg-card hover:bg-muted">
          Filtrar
        </button>
      </form>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(products ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Todavía no hay productos cargados en el catálogo.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">SKU</th>
                  <th className="px-4 py-2.5 font-medium">Producto</th>
                  {isAdmin && (
                    <>
                      <th className="px-4 py-2.5 font-medium">Proveedor</th>
                      <th className="px-4 py-2.5 font-medium text-right">Costo Final</th>
                    </>
                  )}
                  <th className="px-4 py-2.5 font-medium text-right">Lista / Tarjeta</th>
                  <th className="px-4 py-2.5 font-medium text-right">Contado</th>
                  <th className="px-4 py-2.5 font-medium">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {((products ?? []) as unknown as Array<Record<string, unknown>>).map((p) => {
                  const cat = Array.isArray(p.categories) ? p.categories[0] : (p.categories as { name?: string } | null);
                  const costObj = isAdmin
                    ? Array.isArray(p.product_costs)
                      ? p.product_costs[0]
                      : (p.product_costs as { cost_currency?: string; cost_final?: number; suppliers?: { code?: string } | null } | null)
                    : null;
                  const sup = costObj?.suppliers;
                  const supCode = Array.isArray(sup) ? sup[0]?.code : sup?.code;
                  return (
                    <tr key={String(p.id)} className="hover:bg-background">
                      <td className="px-4 py-2.5 font-mono text-xs">{String(p.sku)}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{String(p.name)}</div>
                        <div className="text-xs text-muted-foreground">
                          {[p.brand, cat?.name].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      {isAdmin && (
                        <>
                          <td className="px-4 py-2.5 text-xs">{supCode ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-xs tabular-nums">
                            {costObj?.cost_final != null
                              ? costObj.cost_currency === 'USD'
                                ? formatUSD(costObj.cost_final)
                                : formatARS(costObj.cost_final)
                              : '-'}
                          </td>
                        </>
                      )}
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatARS(Number(p.sale_list_price ?? 0))}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-emerald-700">
                        {formatARS(Number(p.sale_cash_price ?? 0))}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={String(p.availability)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
