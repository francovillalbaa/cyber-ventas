import { StatusBadge } from '@/components/shared/status-badge';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { markFollowupDoneAction } from '@/modules/followups/actions';

export default async function FollowupsPage() {
  const supabase = await createServerSupabase();
  const { data: followups } = await supabase
    .from('followups')
    .select(
      'id, status, scheduled_for, comments, clients(full_name, phone, whatsapp), quotes(display_code), profiles!followups_assigned_to_fkey(full_name)'
    )
    .order('scheduled_for', { ascending: true })
    .limit(100);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Seguimientos comerciales (24 hs)</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Horario comercial ARG: Lunes a Viernes 08:00–18:00 · Sábados 08:00–12:30
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl divide-y divide-border">
        {(followups ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Todavía no hay seguimientos programados. Se crean automáticamente al emitir un presupuesto.
          </div>
        ) : (
          (followups ?? []).map((f) => {
            const client = Array.isArray(f.clients) ? f.clients[0] : f.clients;
            const quote = Array.isArray(f.quotes) ? f.quotes[0] : f.quotes;
            const seller = Array.isArray(f.profiles) ? f.profiles[0] : f.profiles;
            return (
              <div key={f.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm">{client?.full_name ?? '-'}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {quote?.display_code ?? '-'}
                    </span>
                    <StatusBadge status={f.status} />
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    Programado: {formatArgentinaDateTime(f.scheduled_for)} · Resp: {seller?.full_name ?? '-'} ·{' '}
                    {client?.whatsapp ?? client?.phone ?? 'Sin teléfono'}
                  </div>
                  {f.comments && <div className="text-xs">{f.comments}</div>}
                </div>
                {f.status !== 'DONE' && (
                  <form action={markFollowupDoneAction} className="flex gap-2">
                    <input type="hidden" name="id" value={f.id} />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground"
                    >
                      Marcar realizado
                    </button>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
