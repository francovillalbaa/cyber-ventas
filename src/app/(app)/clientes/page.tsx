import Link from 'next/link';
import { NewClientModal } from '@/components/clients/new-client-modal';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDate } from '@/lib/timezone';
import { normalizeDigits } from '@/lib/utils';

export default async function ClientsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createServerSupabase();

  let query = supabase
    .from('clients')
    .select('id, full_name, doc_type, doc_number, phone, whatsapp, email, created_at, profiles!clients_assigned_seller_id_fkey(full_name)')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(100);

  if (q && q.trim()) {
    const clean = q.trim();
    const digits = normalizeDigits(clean);
    if (digits.length >= 4) {
      query = query.or(`full_name.ilike.%${clean}%,doc_number.ilike.%${digits}%,phone.ilike.%${clean}%,whatsapp.ilike.%${clean}%`);
    } else {
      query = query.or(`full_name.ilike.%${clean}%,email.ilike.%${clean}%`);
    }
  }

  const { data: clients } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Clientes (CRM)</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Base compartida con control anti-duplicados por DNI/CUIT
          </p>
        </div>
        <NewClientModal />
      </div>

      <form className="flex gap-2" action="/clientes" method="GET">
        <input
          name="q"
          defaultValue={q ?? ''}
          placeholder="Buscar por nombre, DNI/CUIT o teléfono..."
          className="flex-1 max-w-md px-3 py-2 text-sm rounded-lg border border-border bg-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button type="submit" className="px-4 py-2 rounded-lg text-sm border border-border bg-card hover:bg-muted">
          Buscar
        </button>
      </form>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {(clients ?? []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No se encontraron clientes.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium">DNI / CUIT</th>
                  <th className="px-4 py-2.5 font-medium">Contacto</th>
                  <th className="px-4 py-2.5 font-medium">Vendedor resp.</th>
                  <th className="px-4 py-2.5 font-medium">Alta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(clients ?? []).map((c) => {
                  const seller = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
                  return (
                    <tr key={c.id} className="hover:bg-background">
                      <td className="px-4 py-2.5 font-medium">
                        <Link href={`/clientes/${c.id}`} className="text-primary hover:underline">
                          {c.full_name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-xs tabular-nums">
                        {c.doc_number ? `${c.doc_type ?? 'DOC'}: ${c.doc_number}` : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {[c.whatsapp || c.phone, c.email].filter(Boolean).join(' · ') || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-xs">{seller?.full_name ?? '-'}</td>
                      <td className="px-4 py-2.5 text-xs tabular-nums text-muted-foreground">
                        {formatArgentinaDate(c.created_at)}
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
