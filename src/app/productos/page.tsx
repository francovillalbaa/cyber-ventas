import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';

export default async function ProductsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createServerSupabase();

  let query = supabase
    .from('products')
    .select('id, sku, name, brand, price_list, price_cash, is_active')
    .order('name')
    .limit(100);

  if (q && q.trim()) {
    query = query.or(`name.ilike.%${q.trim()}%,sku.ilike.%${q.trim()}%`);
  }

  const { data: products } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Productos</h1>
          <p className="text-xs text-muted-foreground">Catálogo de productos para presupuestos</p>
        </div>
        <Link
          href="/productos/nuevo"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
        >
          <span className="w-4 h-4">+</span> Nuevo producto
        </Link>
      </div>

      <form className="flex gap-2" action="/productos" method="GET">
        <input
          name="q"
          defaultValue={q ?? ''}
          placeholder="Buscar por nombre o SKU..."
          className="flex-1 max-w-md px-3 py-2 text-sm rounded-lg border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button type="submit" className="px-4 py-2 rounded-lg text-sm border border-border bg-card hover:bg-muted">
          Buscar
        </button>
      </form>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(products ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No hay productos cargados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">SKU</th>
                  <th className="px-4 py-2.5 font-medium">Producto</th>
                  <th className="px-4 py-2.5 font-medium text-right">Lista</th>
                  <th className="px-4 py-2.5 font-medium text-right">Contado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(products ?? []).map((p: { id: string; sku: string; name: string; brand: string | null; price_list: number; price_cash: number }) => (
                  <tr key={p.id} className="hover:bg-background">
                    <td className="px-4 py-2.5 font-mono text-xs">{p.sku}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{p.name}</div>
                      {p.brand && <div className="text-xs text-muted-foreground">{p.brand}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatARS(Number(p.price_list))}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium text-emerald-700">{formatARS(Number(p.price_cash))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
