import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { requireAdmin } from '@/modules/auth/session';
import { updateSupplierExchangeRateAction } from '@/modules/suppliers/actions';

export default async function SuppliersPage() {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: suppliers } = await supabase
    .from('suppliers')
    .select('*')
    .neq('code', 'MANUAL')
    .order('code');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Proveedores y cotización dólar</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Exclusivo ADMINISTRADOR · Cada proveedor mantiene su propia cotización del dólar
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(suppliers ?? []).map((s) => (
          <div key={s.id} className="bg-card border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm">{s.name}</h2>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-background border border-border">
                {s.code}
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              Integración: {s.integration_type} · Portal:{' '}
              {s.portal_url ? (
                <a href={s.portal_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                  Abrir
                </a>
              ) : (
                '-'
              )}
            </div>
            <form action={updateSupplierExchangeRateAction} className="pt-2 border-t border-border space-y-2">
              <input type="hidden" name="id" value={s.id} />
              <label className="block text-xs text-muted-foreground">Dólar proveedor (ARS)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  name="exchange_rate"
                  defaultValue={s.exchange_rate ?? ''}
                  className="flex-1 px-2.5 py-1.5 text-sm font-semibold tabular-nums rounded-lg border border-border bg-background"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground"
                >
                  Guardar
                </button>
              </div>
            </form>
            <div className="text-xs text-muted-foreground">
              Última actualización: {s.exchange_rate_updated_at ? formatArgentinaDateTime(s.exchange_rate_updated_at) : 'Sin actualizar'}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-card border border-dashed border-border rounded-xl p-5 text-xs text-muted-foreground space-y-1">
        <div className="text-sm font-semibold text-foreground">
          Integración API y carga masiva Excel/CSV (Etapa 4)
        </div>
        <p>
          La interfaz común <code className="font-mono">SupplierAdapter</code> ya está creada en{' '}
          <code className="font-mono">src/modules/suppliers/types.ts</code>. Apenas estén disponibles las
          credenciales API de AIR e Invid o las listas Excel/CSV de ejemplo (AIR, Invid y JAR), se conectan
          los adaptadores reales sin modificar el resto del sistema.
        </p>
      </div>
    </div>
  );
}
