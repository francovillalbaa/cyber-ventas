import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatARS } from '@/lib/money';
import { formatArgentinaDateTime } from '@/lib/timezone';

export default async function QuoteDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabase();

  const [{ data: quote }, { data: client }] = await Promise.all([
    supabase.from('quotes').select('*').eq('id', id).single(),
    supabase
      .from('clients')
      .select('*')
      .eq('id', (await supabase.from('quotes').select('client_id').eq('id', id).single()).data?.client_id)
      .single()
  ]);

  if (!quote) notFound();

  const items = Array.isArray(quote.items) ? quote.items : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/presupuestos" className="text-xs text-muted-foreground hover:text-foreground">
            ← Volver a presupuestos
          </Link>
          <h1 className="text-xl font-semibold tracking-tight mt-0.5">{quote.display_code}</h1>
          <p className="text-xs text-muted-foreground">
            Cliente: {client?.full_name ?? '-'} · {formatArgentinaDateTime(quote.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/presupuestos" className="px-3.5 py-2 rounded-lg text-sm font-medium border border-border bg-card hover:bg-muted">
            Volver
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold border-b border-border pb-2">Cliente</h2>
          <div className="text-sm space-y-2">
            <div>
              <span className="text-muted-foreground text-xs block">Nombre</span>
              {client?.full_name}
            </div>
            <div>
              <span className="text-muted-foreground text-xs block">DNI / CUIT</span>
              {client.doc_number || '-'}
            </div>
            <div>
              <span className="text-muted-foreground text-xs block">Teléfono</span>
              {client.phone || '-'}
            </div>
            <div>
              <span className="text-muted-foreground text-xs block">WhatsApp</span>
              {client.whatsapp || '-'}
            </div>
            <div>
              <span className="text-muted-foreground text-xs block">Email</span>
              {client.email || '-'}
            </div>
          </div>
          {client.notes && (
            <div className="text-xs p-2.5 rounded-lg bg-background border border-border mt-2">
              {client.notes}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border text-sm font-semibold">
            Productos ({items.length})
          </div>
          {items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">Sin productos.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                    <th className="px-4 py-2.5 font-medium">Producto</th>
                    <th className="px-4 py-2.5 font-medium text-center">Cant.</th>
                    <th className="px-4 py-2.5 font-medium text-right">Unitario</th>
                    <th className="px-4 py-2.5 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((it: { productName: string; quantity: number; unitPrice: number }, idx: number) => (
                    <tr key={idx} className="hover:bg-background">
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{it.productName}</div>
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums">{it.quantity}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatARS(it.unitPrice)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                        {formatARS(it.unitPrice * it.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-background">
                    <td className="px-4 py-3 text-right font-semibold text-xs text-muted-foreground" colSpan={3}>
                      Total:
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-lg">
                      {formatARS(Number(quote.total_list))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold border-b border-border pb-2">Detalle</h2>
          <div className="text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Estado</span>
              <span className={`font-medium ${
                quote.status === 'GANADO' ? 'text-green-700' :
                quote.status === 'PERDIDO' ? 'text-red-700' :
                quote.status === 'ENVIADO' ? 'text-blue-700' :
                quote.status === 'EN_NEGOCIACION' ? 'text-amber-700' :
                'text-gray-700'
              }`}>{quote.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Lista</span>
              <span className="tabular-nums font-medium">{formatARS(Number(quote.total_list))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Contado</span>
              <span className="tabular-nums font-medium text-emerald-700">{formatARS(Number(quote.total_cash))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Válido hasta</span>
              <span className="tabular-nums">{quote.valid_until || '-'}</span>
            </div>
          </div>
          {quote.notes && (
            <div className="mt-3 pt-3 border-t border-border">
              <span className="text-xs text-muted-foreground block mb-1">Observaciones</span>
              <div className="text-sm">{quote.notes}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
