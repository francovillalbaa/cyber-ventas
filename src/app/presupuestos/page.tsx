import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';
import { formatArgentinaDateTime } from '@/lib/timezone';

export default async function QuotesPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q, status } = await searchParams;
  const supabase = await createServerSupabase();

  let query = supabase
    .from('quotes')
    .select('id, display_code, total_list, total_cash, status, created_at, client_id, clients(full_name)')
    .order('created_at', { ascending: false })
    .limit(100);

  if (status) {
    query = query.eq('status', status);
  }
  if (q && q.trim()) {
    query = query.ilike('display_code', `%${q.trim()}%`);
  }

  const { data: quotes } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Presupuestos</h1>
          <p className="text-xs text-muted-foreground">Todos los presupuestos emitidos</p>
        </div>
        <Link
          href="/presupuestos/nuevo"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
        >
          <span className="w-4 h-4">+</span> Nuevo
        </Link>
      </div>

      <div className="flex gap-2">
        <Link
          href="/presupuestos"
          className={`px-3 py-1 rounded-lg text-xs font-medium border ${
            !status ? 'bg-primary text-primary-foreground border-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'
          }`}
        >
          Todos
        </Link>
        {['PENDIENTE', 'ENVIADO', 'EN_NEGOCIACION', 'GANADO', 'PERDIDO', 'EXPIRADO'].map((s) => (
          <Link
            key={s}
            href={`/presupuestos?status=${s}`}
            className={`px-3 py-1 rounded-lg text-xs font-medium border ${
              status === s ? 'bg-primary text-primary-foreground border-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'
            }`}
          >
            {s}
          </Link>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(quotes ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No hay presupuestos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">Código</th>
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium text-right">Total</th>
                  <th className="px-4 py-2.5 font-medium text-right">Contado</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(quotes ?? []).map((q: any) => {
                  const client = q.clients?.[0] ?? q.clients ?? null;
                  return (
                    <tr key={q.id} className="hover:bg-background group">
                      <td className="px-4 py-2.5 font-mono text-xs font-medium">
                        <Link href={`/presupuestos/${q.id}`} className="text-primary hover:underline">
                          {q.display_code}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-sm">{client?.full_name ?? '-'}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-sm">
                        {formatARS(Number(q.total_list))}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-sm font-medium text-emerald-700">
                        {formatARS(Number(q.total_cash))}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                          q.status === 'GANADO' ? 'bg-green-50 text-green-700' :
                          q.status === 'PERDIDO' ? 'bg-red-50 text-red-700' :
                          q.status === 'ENVIADO' ? 'bg-blue-50 text-blue-700' :
                          q.status === 'EN_NEGOCIACION' ? 'bg-amber-50 text-amber-700' :
                          'bg-gray-50 text-gray-700'
                        }`}>
                          {q.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">
                        {formatArgentinaDateTime(q.created_at)}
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
