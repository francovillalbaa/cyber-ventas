import Link from 'next/link';
import { Plus } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatARS, formatUSD } from '@/lib/money';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { requireSession } from '@/modules/auth/session';

export default async function DashboardPage() {
  const session = await requireSession();
  const supabase = await createServerSupabase();
  const isAdmin = session.role === 'ADMIN';

  const now = new Date();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const startOfDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();

  const [
    { count: todayQuotesCount },
    { data: monthQuotes },
    { data: recentQuotes },
    { data: openFollowups },
    suppliersRes
  ] = await Promise.all([
    supabase.from('quotes').select('id', { count: 'exact', head: true }).gte('issued_at', startOfDay),
    supabase.from('quotes').select('total, status').gte('issued_at', startOfMonth),
    supabase
      .from('quotes')
      .select('id, display_code, total, cash_total, status, quote_type, issued_at, clients(full_name), profiles!quotes_seller_id_fkey(full_name)')
      .order('issued_at', { ascending: false })
      .limit(8),
    supabase
      .from('followups')
      .select('id, status, scheduled_for, comments, clients(full_name), quotes(display_code)')
      .in('status', ['OVERDUE', 'PENDING', 'RESCHEDULED'])
      .order('scheduled_for', { ascending: true })
      .limit(6),
    isAdmin
      ? supabase.from('suppliers').select('code, exchange_rate').eq('is_active', true).neq('code', 'MANUAL')
      : Promise.resolve({ data: null })
  ]);

  const monthTotal = (monthQuotes ?? []).reduce((acc, q) => acc + Number(q.total || 0), 0);
  const wonCount = (monthQuotes ?? []).filter((q) => q.status === 'WON').length;
  const totalMonthCount = (monthQuotes ?? []).length;
  const conversionPct = totalMonthCount > 0 ? (wonCount / totalMonthCount) * 100 : 0;
  const overdueCount = (openFollowups ?? []).filter((f) => f.status === 'OVERDUE').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard comercial</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Horario comercial ARG: Lun–Vie 08:00–18:00 · Sáb 08:00–12:30
          </p>
        </div>
        <Link
          href="/presupuestos/nuevo"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95 transition"
        >
          <Plus className="w-4 h-4" />
          Nuevo presupuesto
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Presupuestos del día</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{todayQuotesCount ?? 0}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Total presupuestado (mes)</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{formatARS(monthTotal)}</div>
          <div className="text-xs text-muted-foreground mt-1">ARS con IVA incluido</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Conversión del mes</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{conversionPct.toFixed(1)}%</div>
          <div className="text-xs text-muted-foreground mt-1">
            {wonCount} vendidos de {totalMonthCount} emitidos
          </div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs text-muted-foreground">Seguimientos abiertos</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-semibold tabular-nums">{(openFollowups ?? []).length}</span>
            {overdueCount > 0 && (
              <span className="text-xs font-medium text-red-600">{overdueCount} atrasados</span>
            )}
          </div>
          <Link href="/seguimientos" className="text-xs text-primary hover:underline mt-1 inline-block">
            Ver bandeja →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold">Últimos presupuestos</h2>
            <Link href="/presupuestos" className="text-xs text-primary hover:underline">
              Ver todos
            </Link>
          </div>
          {(recentQuotes ?? []).length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Todavía no hay presupuestos registrados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                    <th className="px-4 py-2.5 font-medium">N°</th>
                    <th className="px-4 py-2.5 font-medium">Cliente</th>
                    <th className="px-4 py-2.5 font-medium text-right">Lista / Tarjeta</th>
                    <th className="px-4 py-2.5 font-medium text-right">Contado</th>
                    <th className="px-4 py-2.5 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(recentQuotes ?? []).map((q) => {
                    const client = Array.isArray(q.clients) ? q.clients[0] : q.clients;
                    const seller = Array.isArray(q.profiles) ? q.profiles[0] : q.profiles;
                    return (
                      <tr key={q.id} className="hover:bg-background">
                        <td className="px-4 py-2.5 font-mono text-xs font-medium">
                          <Link href={`/presupuestos/${q.id}`} className="text-primary hover:underline">
                            {q.display_code}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium">{client?.full_name ?? '-'}</div>
                          <div className="text-xs text-muted-foreground">
                            {seller?.full_name ?? '-'} · {q.quote_type === 'PC_BUILD' ? 'Armado PC' : 'Convencional'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatARS(q.total)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium text-emerald-700">
                          {formatARS(q.cash_total)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={q.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold">Próximos seguimientos</h2>
          </div>
          {(openFollowups ?? []).length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No hay seguimientos pendientes.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(openFollowups ?? []).map((f) => {
                const client = Array.isArray(f.clients) ? f.clients[0] : f.clients;
                const quote = Array.isArray(f.quotes) ? f.quotes[0] : f.quotes;
                return (
                  <div key={f.id} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{client?.full_name ?? '-'}</span>
                      <StatusBadge status={f.status} />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {quote?.display_code ?? '-'} · {formatArgentinaDateTime(f.scheduled_for)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isAdmin && suppliersRes.data && suppliersRes.data.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground font-medium">
            Dólar por proveedor (visible solo para ADMINISTRADOR)
          </div>
          <div className="flex flex-wrap gap-2 text-xs tabular-nums">
            {suppliersRes.data.map((s) => (
              <span
                key={s.code}
                className="px-2.5 py-1 rounded-md bg-background border border-border"
              >
                <strong>{s.code}:</strong> {s.exchange_rate ? formatUSD(s.exchange_rate) : 'Global'}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
