import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatARS } from '@/lib/money';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDate, formatArgentinaDateTime } from '@/lib/timezone';

export default async function ClientDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabase();

  const [{ data: client }, { data: quotes }, { data: interactions }, { data: followups }] =
    await Promise.all([
      supabase
        .from('clients')
        .select('*, profiles!clients_assigned_seller_id_fkey(full_name)')
        .eq('id', id)
        .is('deleted_at', null)
        .single(),
      supabase
        .from('quotes')
        .select('id, display_code, total, cash_total, status, issued_at')
        .eq('client_id', id)
        .order('issued_at', { ascending: false })
        .limit(50),
      supabase
        .from('client_interactions')
        .select('id, type, summary, created_at, profiles(full_name)')
        .eq('client_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('followups')
        .select('id, status, scheduled_for, comments')
        .eq('client_id', id)
        .order('scheduled_for', { ascending: false })
    ]);

  if (!client) notFound();
  const seller = Array.isArray(client.profiles) ? client.profiles[0] : client.profiles;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/clientes" className="text-xs text-muted-foreground hover:text-foreground">
            ← Volver a clientes
          </Link>
          <h1 className="text-xl font-semibold tracking-tight mt-0.5">{client.full_name}</h1>
          <p className="text-xs text-muted-foreground">
            Alta: {formatArgentinaDate(client.created_at)} · Responsable: {seller?.full_name ?? '-'}
          </p>
        </div>
        <Link
          href={`/presupuestos/nuevo?clientId=${client.id}`}
          className="px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground"
        >
          + Nuevo presupuesto
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="bg-card border border-border rounded-xl p-4 space-y-2.5 text-sm">
          <h2 className="font-semibold border-b border-border pb-2">Datos de contacto</h2>
          <div className="text-xs space-y-1.5">
            <div><span className="text-muted-foreground">DNI / CUIT:</span> {client.doc_number || '-'}</div>
            <div><span className="text-muted-foreground">Teléfono:</span> {client.phone || '-'}</div>
            <div><span className="text-muted-foreground">WhatsApp:</span> {client.whatsapp || '-'}</div>
            <div><span className="text-muted-foreground">Email:</span> {client.email || '-'}</div>
          </div>
          {client.notes && (
            <div className="text-xs p-2.5 rounded-lg bg-background border border-border mt-2">
              {client.notes}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border text-sm font-semibold">
              Presupuestos ({(quotes ?? []).length})
            </div>
            {(quotes ?? []).length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground text-center">Sin presupuestos emitidos.</div>
            ) : (
              <div className="divide-y divide-border">
                {(quotes ?? []).map((q) => (
                  <div key={q.id} className="px-4 py-3 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <Link href={`/presupuestos/${q.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                        {q.display_code}
                      </Link>
                      <div className="text-xs text-muted-foreground">{formatArgentinaDateTime(q.issued_at)}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right tabular-nums text-xs">
                        <div>{formatARS(q.total)}</div>
                        <div className="text-emerald-700 font-medium">{formatARS(q.cash_total)}</div>
                      </div>
                      <StatusBadge status={q.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold">Línea temporal comercial</h2>
            {(interactions ?? []).length === 0 && (followups ?? []).length === 0 ? (
              <div className="text-xs text-muted-foreground">Sin actividades registradas todavía.</div>
            ) : (
              <div className="space-y-3">
                {(interactions ?? []).map((ev) => {
                  const user = Array.isArray(ev.profiles) ? ev.profiles[0] : ev.profiles;
                  return (
                    <div key={ev.id} className="border-l-2 border-primary pl-3 py-0.5 text-xs space-y-0.5">
                      <div className="font-medium">
                        {ev.type} <span className="font-normal text-muted-foreground">· {formatArgentinaDateTime(ev.created_at)} · {user?.full_name ?? '-'}</span>
                      </div>
                      <div className="text-muted-foreground">{ev.summary}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
