import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { completeFollowupAction } from '@/modules/simple/actions';
import { formatArgentinaDateTime } from '@/lib/timezone';

export default async function FollowupsPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const supabase = await createServerSupabase();

  let query = supabase
    .from('followups')
    .select('id, client_id, quote_id, scheduled_for, status, notes, created_at, clients(full_name), quotes(display_code)')
    .order('scheduled_for', { ascending: true })
    .limit(100);

  if (status) {
    query = query.eq('status', status);
  } else {
    query = query.eq('status', 'PENDIENTE');
  }

  const { data: followups } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Seguimientos</h1>
          <p className="text-xs text-muted-foreground">Recordatorios para cerrar ventas</p>
        </div>
      </div>

      <div className="flex gap-2">
        <Link
          href="/seguimientos?status=PENDIENTE"
          className={`px-3 py-1 rounded-lg text-xs font-medium border ${
            !status || status === 'PENDIENTE' ? 'bg-primary text-primary-foreground border-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'
          }`}
        >
          Pendientes
        </Link>
        <Link
          href="/seguimientos?status=HECHO"
          className={`px-3 py-1 rounded-lg text-xs font-medium border ${
            status === 'HECHO' ? 'bg-green-100 text-green-700 border-green-200' : 'border-border bg-card text-muted-foreground hover:bg-muted'
          }`}
        >
          Hechos
        </Link>
        <Link
          href="/seguimientos?status=REAGENDADO"
          className={`px-3 py-1 rounded-lg text-xs font-medium border ${
            status === 'REAGENDADO' ? 'bg-amber-100 text-amber-700 border-amber-200' : 'border-border bg-card text-muted-foreground hover:bg-muted'
          }`}
        >
          Reagendados
        </Link>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(followups ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No hay seguimientos pendientes.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium">Presupuesto</th>
                  <th className="px-4 py-2.5 font-medium">Fecha seguimiento</th>
                  <th className="px-4 py-2.5 font-medium">Notas</th>
                  <th className="px-4 py-2.5 font-medium">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(followups ?? []).map((f: any) => {
                  const client = f.clients?.[0] ?? f.clients ?? null;
                  const quote = f.quotes?.[0] ?? f.quotes ?? null;
                  return (
                    <tr key={f.id} className="hover:bg-background">
                      <td className="px-4 py-2.5 font-medium">
                        {client?.full_name ?? '-'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {quote?.display_code ?? '-'}
                      </td>
                      <td className="px-4 py-2.5 text-xs tabular-nums">
                        {formatArgentinaDateTime(f.scheduled_for)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {f.notes || '-'}
                      </td>
                      <td className="px-4 py-2.5">
                        {f.status === 'PENDIENTE' ? (
                          <form action={async () => {
                            await completeFollowupAction(f.id);
                          }} className="inline">
                            <button
                              type="submit"
                              className="text-xs text-green-600 hover:text-green-800 font-medium"
                            >
                              Marcar como hecho
                            </button>
                          </form>
                        ) : (
                          <span className="text-xs text-gray-400">{f.status}</span>
                        )}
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
