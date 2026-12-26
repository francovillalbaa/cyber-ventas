import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatARS } from '@/lib/money';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { requireSession } from '@/modules/auth/session';
import { PC_SLOT_LABELS, type PcSlot } from '@/modules/products/compatibility';

export default async function QuoteDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === 'ADMIN';
  const { id } = await params;
  const supabase = await createServerSupabase();

  const [{ data: quote }, { data: items }, financialsRes] = await Promise.all([
    supabase
      .from('quotes')
      .select('*, clients(id, full_name, doc_number, phone, email), profiles!quotes_seller_id_fkey(full_name)')
      .eq('id', id)
      .single(),
    supabase
      .from('quote_items')
      .select('*')
      .eq('quote_id', id)
      .order('sort_order'),
    isAdmin
      ? supabase.from('quote_financials').select('*').eq('quote_id', id).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  if (!quote) notFound();

  const client = Array.isArray(quote.clients) ? quote.clients[0] : quote.clients;
  const seller = Array.isArray(quote.profiles) ? quote.profiles[0] : quote.profiles;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/presupuestos" className="text-xs text-muted-foreground hover:text-foreground">
            ← Volver a presupuestos
          </Link>
          <div className="flex items-center gap-2.5 mt-0.5">
            <h1 className="text-xl font-semibold font-mono">{quote.display_code}</h1>
            <StatusBadge status={quote.status} />
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {formatArgentinaDateTime(quote.issued_at)} · Vendedor: {seller?.full_name ?? '-'} · Versión {quote.version}
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href={`/api/quotes/${quote.id}/pdf`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground"
          >
            <FileText className="w-4 h-4" />
            Descargar PDF
          </a>
          <a
            href={`/api/quotes/${quote.id}/excel`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-border bg-card hover:bg-muted"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Descargar Excel
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 text-xs space-y-1">
          <div className="font-semibold text-sm mb-1">Cliente</div>
          <div className="font-medium text-foreground">
            {client?.id ? (
              <Link href={`/clientes/${client.id}`} className="text-primary hover:underline">
                {client.full_name}
              </Link>
            ) : (
              '-'
            )}
          </div>
          <div className="text-muted-foreground">DNI/CUIT: {client?.doc_number ?? '-'}</div>
          <div className="text-muted-foreground">{[client?.phone, client?.email].filter(Boolean).join(' · ') || '-'}</div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-1">
          <div className="text-xs text-muted-foreground">Total Lista / Tarjeta</div>
          <div className="text-2xl font-bold tabular-nums">{formatARS(quote.total)}</div>
          <div className="text-xs text-muted-foreground">ARS con IVA incluido</div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-emerald-700 font-medium">
            Total Contado (-{quote.cash_discount_pct}%)
          </div>
          <div className="text-2xl font-bold tabular-nums text-emerald-700">
            {formatARS(quote.cash_total)}
          </div>
        </div>
      </div>

      {isAdmin && financialsRes.data && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap gap-6 text-xs">
          <div>
            <span className="text-amber-800 font-semibold">Costo total (ADMIN):</span>{' '}
            <span className="tabular-nums font-medium">{formatARS(financialsRes.data.total_cost_ars_snapshot)}</span>
          </div>
          <div>
            <span className="text-amber-800 font-semibold">Margen Lista:</span>{' '}
            <span className="tabular-nums font-medium">
              {Number(financialsRes.data.real_margin_list_pct).toFixed(2)}% ({formatARS(financialsRes.data.gross_profit_list_snapshot)})
            </span>
          </div>
          <div>
            <span className="text-amber-800 font-semibold">Margen Contado:</span>{' '}
            <span className="tabular-nums font-medium">
              {Number(financialsRes.data.real_margin_cash_pct).toFixed(2)}% ({formatARS(financialsRes.data.gross_profit_cash_snapshot)})
            </span>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border text-sm font-semibold">
          Detalle (snapshot histórico inmutable)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border bg-background">
                <th className="px-4 py-2.5 font-medium">
                  {quote.quote_type === 'PC_BUILD' ? 'Componente' : 'SKU'}
                </th>
                <th className="px-4 py-2.5 font-medium">Producto</th>
                <th className="px-4 py-2.5 font-medium text-center">Cant.</th>
                <th className="px-4 py-2.5 font-medium text-right">Unit. Lista</th>
                <th className="px-4 py-2.5 font-medium text-right">Subtotal Lista</th>
                <th className="px-4 py-2.5 font-medium text-right">Subtotal Contado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(items ?? []).map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-2.5 text-xs font-mono text-muted-foreground">
                    {quote.quote_type === 'PC_BUILD' && it.pc_slot
                      ? PC_SLOT_LABELS[it.pc_slot as PcSlot]
                      : it.sku_snapshot}
                  </td>
                  <td className="px-4 py-2.5 font-medium">{it.name_snapshot}</td>
                  <td className="px-4 py-2.5 text-center tabular-nums">{it.quantity}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatARS(it.unit_price_snapshot)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatARS(it.line_subtotal)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-medium text-emerald-700">
                    {formatARS(it.line_cash_subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
