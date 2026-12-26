import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';
import { formatArgentinaDate } from '@/lib/timezone';

export default async function DashboardPage() {
  const supabase = await createServerSupabase();

  const [{ data: quotes }, { data: followups }, { data: clients }] = await Promise.all([
    supabase
      .from('quotes')
      .select('id, display_code, total_list, total_cash, status, created_at, client_id')
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('followups')
      .select('id, client_id, quote_id, scheduled_for, status, notes')
      .eq('status', 'PENDIENTE')
      .order('scheduled_for', { ascending: true })
      .limit(10),
    supabase.from('clients').select('id, full_name').order('created_at', { ascending: false }).limit(5)
  ]);

  const totalVentas = (quotes ?? []).reduce((sum: number, q: { total_list: number }) => sum + Number(q.total_list), 0);
  const pendientes = (quotes ?? []).filter((q: { status: string }) => q.status === 'PENDIENTE').length;
  const ganados = (quotes ?? []).filter((q: { status: string }) => q.status === 'GANADO').length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Panel de Ventas</h1>
        <p className="text-xs text-muted-foreground">Resumen de tu actividad comercial</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Presupuestos totales</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{quotes?.length ?? 0}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Total presupuestado</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{formatARS(totalVentas)}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Pendientes de cierre</div>
          <div className="text-2xl font-semibold tabular-nums mt-1 text-red-600">{pendientes}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Ganados</div>
          <div className="text-2xl font-semibold tabular-nums mt-1 text-green-600">{ganados}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border text-sm font-semibold flex items-center justify-between">
            <span>Seguimientos pendientes</span>
            <Link href="/seguimientos" className="text-xs text-primary hover:underline">Ver todos →</Link>
          </div>
          {(followups ?? []).length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No hay seguimientos pendientes. ¡Todo al día!
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(followups ?? []).map((f: { id: string; notes: string; scheduled_for: string; quote_id: string | null }) => (
                <div key={f.id} className="px-4 py-3 text-sm">
                  <div className="font-medium">{f.notes || 'Seguimiento de cliente'}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatArgentinaDate(f.scheduled_for)} ·
                    {f.quote_id ? `Presupuesto ${(quotes ?? []).find((q) => q.id === f.quote_id)?.display_code ?? ''}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border text-sm font-semibold flex items-center justify-between">
            <span>Últimos presupuestos</span>
            <Link href="/presupuestos" className="text-xs text-primary hover:underline">Ver todos →</Link>
          </div>
          {(quotes ?? []).length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              Aún no hay presupuestos creados.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(quotes ?? []).map((q: { id: string; display_code: string; total_list: number; created_at: string; client_id: string | null }) => {
                const client = (clients ?? []).find((c: { id: string }) => c.id === q.client_id);
                return (
                  <div key={q.id} className="px-4 py-3 text-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-primary">{q.display_code}</div>
                        <div className="text-xs text-muted-foreground">{client?.full_name ?? 'Cliente'}</div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold">{formatARS(Number(q.total_list))}</div>
                        <div className="text-xs text-muted-foreground">{formatArgentinaDate(q.created_at)}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/clientes/nuevo"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
          >
            <span className="w-4 h-4">+</span> Nuevo cliente
          </Link>
          <Link
            href="/presupuestos/nuevo"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
          >
            <span className="w-4 h-4">+</span> Nuevo presupuesto
          </Link>
        </div>
      </div>
    </div>
  );
}
