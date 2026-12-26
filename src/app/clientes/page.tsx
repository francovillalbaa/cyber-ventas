import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';
import { formatArgentinaDateTime } from '@/lib/timezone';

export default async function ClientsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createServerSupabase();

  let query = supabase
    .from('clients')
    .select('id, full_name, doc_number, phone, whatsapp, email, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (q && q.trim()) {
    query = query.or(`full_name.ilike.%${q.trim()}%,doc_number.ilike.%${q.trim()}%,phone.ilike.%${q.trim()}%`);
  }

  const { data: clients } = await query;

  const { data: quotes } = await supabase.from('quotes').select('client_id, id, status');

  const quotesByClient = (quotes ?? []).reduce(
    (acc: Record<string, number>, q: { client_id: string }) => {
      acc[q.client_id] = (acc[q.client_id] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Clientes</h1>
          <p className="text-xs text-muted-foreground">Base de clientes y sus presupuestos</p>
        </div>
        <Link
          href="/clientes/nuevo"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:opacity-95"
        >
          <span className="w-4 h-4">+</span> Nuevo cliente
        </Link>
      </div>

      <form className="flex gap-2" action="/clientes" method="GET">
        <input
          name="q"
          defaultValue={q ?? ''}
          placeholder="Buscar por nombre, DNI o teléfono..."
          className="flex-1 max-w-md px-3 py-2 text-sm rounded-lg border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button type="submit" className="px-4 py-2 rounded-lg text-sm border border-border bg-card hover:bg-muted">
          Buscar
        </button>
      </form>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(clients ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No hay clientes registrados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium text-right">Presupuestos</th>
                  <th className="px-4 py-2.5 font-medium">Contacto</th>
                  <th className="px-4 py-2.5 font-medium">Alta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(clients ?? []).map((c: { id: string; full_name: string; doc_number: string | null; phone: string | null; whatsapp: string | null; email: string | null; created_at: string }) => {
                  const quoteCount = quotesByClient[c.id] ?? 0;
                  return (
                    <tr key={c.id} className="hover:bg-background group">
                      <td className="px-4 py-2.5 font-medium">
                        <Link href={`/clientes/${c.id}`} className="text-primary hover:underline">
                          {c.full_name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <Link
                          href={`/clientes/${c.id}`}
                          className={`text-xs font-medium ${quoteCount > 0 ? 'text-primary' : 'text-muted-foreground'} hover:underline`}
                        >
                          {quoteCount}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {[c.whatsapp || c.phone, c.email].filter(Boolean).join(' · ') || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-xs tabular-nums text-muted-foreground">
                        {formatArgentinaDateTime(c.created_at)}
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
