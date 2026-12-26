import { formatARS } from '@/lib/money';
import { createServerSupabase } from '@/lib/supabase/server';

export default async function StatsPage() {
  const supabase = await createServerSupabase();
  const { data: stats } = await supabase.rpc('get_quotes_stats');
  const row = (stats ?? [])[0] ?? {};

  const totalQuotes = Number(row.total_quotes ?? 0);
  const totalAmount = Number(row.total_amount ?? 0);
  const wonCount = Number(row.won_count ?? 0);
  const conversion = totalQuotes > 0 ? (wonCount / totalQuotes) * 100 : 0;

  const bySeller = new Map<string, { total: number; won: number; amount: number }>();
  for (const s of (row.by_seller ?? [])) {
    const name = String(s.seller ?? 'Sin asignar');
    bySeller.set(name, {
      total: Number(s.quotes ?? 0),
      won: Number(s.won ?? 0),
      amount: Number(s.amount ?? 0)
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Estadísticas comerciales</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Indicadores calculados en tiempo real desde PostgreSQL
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Presupuestos históricos</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{totalQuotes}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Monto total presupuestado</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{formatARS(totalAmount)}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Tasa de conversión</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{conversion.toFixed(1)}%</div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border text-sm font-semibold">
          Rendimiento por vendedor
        </div>
        {bySeller.size === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Todavía no hay datos suficientes.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {[...bySeller.entries()].map(([name, info]) => {
              const pct = info.total > 0 ? (info.won / info.total) * 100 : 0;
              return (
                <div key={name} className="p-4 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-foreground">{name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {info.won}/{info.total} vendidos ({pct.toFixed(1)}%) · {formatARS(info.amount)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-background border border-border overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
