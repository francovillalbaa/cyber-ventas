import { QuoteBuilder } from '@/components/quotes/quote-builder';
import { createServerSupabase } from '@/lib/supabase/server';
import { requireSession } from '@/modules/auth/session';
import type { PcSlot, ProductSpecs } from '@/modules/products/compatibility';

export default async function NewQuotePage({
  searchParams
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const session = await requireSession();
  const { clientId } = await searchParams;
  const supabase = await createServerSupabase();

  const [{ data: clients }, { data: products }, { data: profiles }] = await Promise.all([
    supabase
      .from('clients')
      .select('id, full_name, doc_number')
      .is('deleted_at', null)
      .order('full_name'),
    supabase
      .from('products')
      .select('id, sku, name, brand, sale_list_price, sale_cash_price, specs, categories(pc_slot)')
      .eq('is_active', true)
      .order('name'),
    // RPC segura: devuelve SOLO nombre, default y topes de descuento (nunca ganancia ni tarjeta)
    supabase.rpc('get_seller_pricing_profiles')
  ]);

  const mappedProducts = (products ?? []).map((p) => {
    const cat = Array.isArray(p.categories) ? p.categories[0] : (p.categories as { pc_slot?: PcSlot | null } | null);
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      sale_list_price: Number(p.sale_list_price),
      sale_cash_price: Number(p.sale_cash_price),
      specs: (p.specs ?? {}) as ProductSpecs,
      pc_slot: cat?.pc_slot ?? null
    };
  });

  return (
    <QuoteBuilder
      clients={clients ?? []}
      products={mappedProducts}
      profiles={(profiles ?? []).map((pr: Record<string, unknown>) => ({
        id: String(pr.id),
        name: String(pr.name),
        is_default: Boolean(pr.is_default),
        cash_discount_pct: Number(pr.cash_discount_pct ?? 10),
        max_seller_discount_pct: Number(pr.max_seller_discount_pct ?? 0)
      }))}
      initialClientId={clientId}
      isAdmin={session.role === 'ADMIN'}
    />
  );
}
