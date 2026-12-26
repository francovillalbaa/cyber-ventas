import Link from 'next/link';
import { Plus } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatARS } from '@/lib/money';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDateTime } from '@/lib/timezone';

export default async function QuotesPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const supabase = await createServerSupabase();

  let query = supabase
    .from('quotes')
    .select(
      'id, display_code, quote_type, total, cash_total, status, issued_at, clients(full_name), profiles!quotes_seller_id_fkey(full_name)'
    )
    .order('issued_at', { ascending: false })
    .limit(100);

  if (status && status !== 'ALL') {
    query = query.eq('status', status);
  }

  const { data: quotes } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Presupuestos</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Historial compartido con snapshots inmutables y descarga de PDF / Excel
          </p>
        </div>
        <Link
          href="/presupuestos/nuevo"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground"
        >
          <Plus className="w-4 h-4" />
          Nuevo presupuesto
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['ALL', 'Todos'],
          ['PENDING', 'Pendientes'],
          ['IN_FOLLOWUP', 'En seguimiento'],
          ['IN_NEGOTIATION', 'En negociación'],
          ['WON', 'Vendidos'],
          ['LOST', 'Perdidos']
        ].map(([key, label]) => {
          const active = (status ?? 'ALL') === key;
          return (
            <Link
              key={key}
              href={key === 'ALL' ? '/presupuestos' : `/presupuestos?status=${key}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                active ? 'bg-primary text-primary-foreground border-transparent' : 'bg-card border-border text-muted-foreground'
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(quotes ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Todavía no hay presupuestos en este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">Número</th>
                  <th className="px-4 py-2.5 font-medium">Fecha</th>
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium">Tipo</th>
                  <th className="px-4 py-2.5 font-medium text-right">Lista / Tarjeta</th>
                  <th className="px-4 py-2.5 font-medium text-right">Contado</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium text-right">Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(quotes ?? []).map((q) => {
                  const client = Array.isArray(q.clients) ? q.clients[0] : q.clients;
                  const seller = Array.isArray(q.profiles) ? q.profiles[0] : q.profiles;
                  return (
                    <tr key={q.id} className="hover:bg-background">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                        <Link href={`/presupuestos/${q.id}`} className="text-primary hover:underline">
                          {q.display_code}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-xs tabular-nums text-muted-foreground">
                        {formatArgentinaDateTime(q.issued_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{client?.full_name ?? '-'}</div>
                        <div className="text-xs text-muted-foreground">{seller?.full_name ?? '-'}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {q.quote_type === 'PC_BUILD' ? 'Armado PC' : 'Convencional'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatARS(q.total)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium text-emerald-700">
                        {formatARS(q.cash_total)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={q.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap text-xs space-x-2">
                        <a href={`/api/quotes/${q.id}/pdf`} className="text-primary hover:underline">PDF</a>
                        <a href={`/api/quotes/${q.id}/excel`} className="text-primary hover:underline">Excel</a>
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
