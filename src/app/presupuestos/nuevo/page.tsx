import { createQuoteAction } from '@/modules/simple/actions';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';
import { QuoteItemSelector } from '@/components/quote-item-selector';

export default async function NewQuotePage({
  searchParams
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const { clientId } = await searchParams;
  const supabase = await createServerSupabase();

  const [{ data: clients }, { data: products }] = await Promise.all([
    supabase.from('clients').select('id, full_name').order('full_name'),
    supabase.from('products').select('id, sku, name, price_list, price_cash').eq('is_active', true).order('name')
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Nuevo presupuesto</h1>
      </div>

      <div className="bg-card border border-border rounded-xl p-6 max-w-2xl">
        <form action={createQuoteAction as any} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Cliente *</label>
            <select
              name="clientId"
              required
              defaultValue={clientId || ''}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
            >
              <option value="">Seleccionar cliente</option>
              {(clients ?? []).map((c: { id: string; full_name: string }) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                </option>
              ))}
            </select>
          </div>

          <QuoteItemSelector products={products ?? []} />

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Observaciones (opcional)
            </label>
            <textarea
              name="notes"
              rows={2}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              placeholder="Notas para el cliente..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Válido por (días)
              </label>
              <input
                name="validDays"
                type="number"
                min="1"
                max="365"
                defaultValue={7}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <a
              href="/clientes"
              className="px-4 py-2 rounded-lg text-sm border border-border text-muted-foreground hover:bg-muted"
            >
              Cancelar
            </a>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground"
            >
              Guardar presupuesto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
