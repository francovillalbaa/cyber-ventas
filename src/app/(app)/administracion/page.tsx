import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { requireAdmin } from '@/modules/auth/session';

export default async function AdminPage() {
  await requireAdmin();
  const supabase = await createServerSupabase();

  const [{ data: rules }, { data: users }, { data: logs }] = await Promise.all([
    supabase.from('pricing_rules').select('*').order('priority', { ascending: false }),
    supabase.from('profiles').select('id, full_name, email, role, is_active').order('full_name'),
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, entity_id, created_at, profiles(full_name)')
      .order('created_at', { ascending: false })
      .limit(30)
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Administración</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Perfiles de precios, usuarios internos y auditoría inmutable
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold">Reglas de precios (solo ADMIN)</h2>
          <div className="space-y-2">
            {(rules ?? []).map((r) => (
              <div key={r.id} className="p-3 rounded-lg border border-border bg-background text-xs space-y-0.5">
                <div className="font-semibold text-sm flex items-center justify-between">
                  <span>{r.name}</span>
                  {r.is_default && (
                    <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      Por defecto
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground">
                  Ganancia: {r.percentage}% · Tarjeta: {r.card_surcharge_pct}% ({r.surcharge_calculation}) · Contado: -{r.cash_discount_pct}%
                </div>
                <div className="text-muted-foreground">
                  Redondeo: {r.rounding_mode} · Máx. descuento vendedor: {r.max_seller_discount_pct}%
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold">Usuarios registrados</h2>
          <div className="divide-y divide-border text-xs">
            {(users ?? []).map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-medium text-foreground">{u.full_name}</div>
                  <div className="text-muted-foreground">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded border border-border bg-background font-medium">
                    {u.role}
                  </span>
                  {!u.is_active && <span className="text-red-600">Inactivo</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-2">
        <h2 className="text-sm font-semibold">Registro de actividad (append-only)</h2>
        {(logs ?? []).length === 0 ? (
          <div className="text-xs text-muted-foreground">Sin registros de auditoría todavía.</div>
        ) : (
          <div className="space-y-1 text-xs font-mono text-muted-foreground">
            {(logs ?? []).map((l) => {
              const user = Array.isArray(l.profiles) ? l.profiles[0] : l.profiles;
              return (
                <div key={l.id}>
                  [{formatArgentinaDateTime(l.created_at)}] {user?.full_name ?? 'Sistema'} · {l.action} · {l.entity_type}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
