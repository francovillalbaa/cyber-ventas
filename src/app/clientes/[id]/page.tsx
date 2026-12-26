import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';
import { formatArgentinaDateTime } from '@/lib/timezone';

export default async function ClientDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabase();

  const [{ data: client }, { data: quotes }, { data: followups }] = await Promise.all([
    supabase.from('clients').select('*').eq('id', id).single(),
    supabase
      .from('quotes')
      .select('id, display_code, total_list, total_cash, status, created_at')
      .eq('client_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('followups')
      .select('id, quote_id, scheduled_for, status, notes, created_at')
      .eq('client_id', id)
      .order('scheduled_for', { ascending: false })
  ]);

  if (!client) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/clientes" className="text-xs text-muted-foreground hover:text-foreground">
            ← Volver a clientes
          </Link>
          <h1 className="text-xl font-semibold tracking-tight mt-0.5">{client.full_name}</h1>
          <p className="text-xs text-muted-foreground">
            Cliente desde {formatArgentinaDateTime(client.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/presupuestos/nuevo?clientId=${id}`}
            className="px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground"
          >
            + Nuevo presupuesto
          </Link>
          <Link href="/clientes" className="px-3.5 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted">
            Volver
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="bg-card border border-border rounded-xl p-4 space-y-2.5 text-sm">
          <h2 className="font-semibold border-b border-border pb-2">Datos de contacto</h2>
          <div className="text-xs space-y-1.5">
            <div>
              <span className="text-muted-foreground">DNI / CUIT:</span> {client.doc_number || '-'}
            </div>
            <div>
              <span className="text-muted-foreground">Teléfono:</span> {client.phone || '-'}
            </div>
            <div>
              <span className="text-muted-foreground">WhatsApp:</span> {client.whatsapp || '-'}
            </div>
            <div>
              <span className="text-muted-foreground">Email:</span> {client.email || '-'}
            </div>
          </div>
          {client.notes && (
            <div className="text-xs p-2.5 rounded-lg bg-background border border-border mt-2">
              {client.notes}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border text-sm font-semibold flex items-center justify-between">
              <span>Presupuestos ({quotes?.length ?? 0})</span>
            </div>
            {(quotes ?? []).length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                Sin presupuestos emitidos todavía.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {(quotes ?? []).map((q: { id: string; display_code: string; total_list: number; total_cash: number; status: string; created_at: string }) => (
                  <div key={q.id} className="px-4 py-3 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <Link
                        href={`/presupuestos/${q.id}`}
                        className="font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        {q.display_code}
                      </Link>
                      <div className="text-xs text-muted-foreground">{formatArgentinaDateTime(q.created_at)}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right tabular-nums text-xs">
                        <div>{formatARS(Number(q.total_list))}</div>
                        <div className="text-emerald-700 font-medium">{formatARS(Number(q.total_cash))}</div>
                      </div>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                        q.status === 'GANADO' ? 'bg-green-50 text-green-700' :
                        q.status === 'PERDIDO' ? 'bg-red-50 text-red-700' :
                        q.status === 'ENVIADO' ? 'bg-blue-50 text-blue-700' :
                        q.status === 'EN_NEGOCIACION' ? 'bg-amber-50 text-amber-700' :
                        'bg-gray-50 text-gray-700'
                      }`}>
                        {q.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold border-b border-border pb-2">Seguimientos</h2>
            {(followups ?? []).length === 0 ? (
              <div className="text-xs text-muted-foreground">Sin seguimientos registrados.</div>
            ) : (
              <div className="space-y-2">
                {(followups ?? []).map((f: { id: string; status: string; notes: string; scheduled_for: string }) => (
                  <div key={f.id} className={`border-l-2 pl-3 py-1 text-xs ${
                    f.status === 'PENDIENTE' ? 'border-red-500 bg-red-50' : 'border-gray-400 bg-gray-50'
                  }`}>
                    <div className="font-medium">{f.status === 'PENDIENTE' ? '⏰ Pendiente' : '✅ Hecho'}</div>
                    <div className="text-muted-foreground">{f.notes}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatArgentinaDateTime(f.scheduled_for)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
