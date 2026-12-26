'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';
import { recordAuditLog } from '@/modules/audit/log';
import { requireAdmin } from '@/modules/auth/session';
import { calculateSalePrice } from '@/modules/pricing/engine';

const productInputSchema = z.object({
  sku: z.string().trim().min(1, 'El SKU es obligatorio.').max(80),
  ean: z.string().trim().optional().nullable(),
  name: z.string().trim().min(2, 'El nombre es obligatorio.').max(220),
  brand: z.string().trim().optional().nullable(),
  model: z.string().trim().optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  supplier_id: z.string().uuid().optional().nullable(),
  cost_currency: z.enum(['USD', 'ARS']).default('USD'),
  net_cost: z.coerce.number().min(0),
  tax_rate: z.coerce.number().min(0).max(99).default(10.5),
  internal_tax_amount: z.coerce.number().min(0).default(0),
  cost_tax_included: z.boolean().default(false),
  availability: z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'ON_REQUEST']).default('IN_STOCK')
});

export async function createProductAdminAction(rawInput: unknown) {
  const session = await requireAdmin();
  const parsed = productInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const v = parsed.data;
  const supabase = await createServerSupabase();

  // Obtener regla global por defecto y cotización del proveedor
  const [{ data: defaultRule }, { data: settings }, supplierRes] = await Promise.all([
    supabase
      .from('pricing_rules')
      .select('*')
      .eq('scope', 'GLOBAL')
      .eq('is_active', true)
      .order('is_default', { ascending: false })
      .order('priority', { ascending: false })
      .limit(1)
      .single(),
    supabase.from('business_settings').select('usd_exchange_rate').eq('id', 1).single(),
    v.supplier_id
      ? supabase.from('suppliers').select('exchange_rate, exchange_rate_mode').eq('id', v.supplier_id).single()
      : Promise.resolve({ data: null })
  ]);

  const exchangeRate =
    supplierRes.data?.exchange_rate_mode === 'SUPPLIER' && supplierRes.data?.exchange_rate
      ? supplierRes.data.exchange_rate
      : settings?.usd_exchange_rate ?? 1655;

  const calc = calculateSalePrice(
    {
      currency: v.cost_currency,
      exchangeRate,
      netCost: v.net_cost,
      taxRate: v.tax_rate,
      internalTaxAmount: v.internal_tax_amount,
      costTaxIncluded: v.cost_tax_included
    },
    {
      mode: defaultRule?.mode ?? 'MARKUP_ON_COST',
      profitPct: defaultRule?.percentage ?? 35,
      cardSurchargePct: defaultRule?.card_surcharge_pct ?? 15,
      surchargeCalculation: defaultRule?.surcharge_calculation ?? 'COMPOUND',
      cashDiscountPct: defaultRule?.cash_discount_pct ?? 10,
      roundingMode: defaultRule?.rounding_mode ?? 'NONE'
    }
  );

  // 1. Insertar producto visible (SOLO precios finales ARS IVA incluido)
  const { data: product, error: prodErr } = await supabase
    .from('products')
    .insert({
      sku: v.sku,
      ean: v.ean || null,
      name: v.name,
      brand: v.brand || null,
      model: v.model || null,
      category_id: v.category_id || null,
      tax_rate: v.tax_rate,
      sale_list_price: Number(calc.unitListCardPrice),
      sale_cash_price: Number(calc.unitCashPrice),
      availability: v.availability,
      updated_by: session.userId
    })
    .select('id')
    .single();

  if (prodErr || !product) {
    return { ok: false, error: 'No se pudo crear el producto (verificá que el SKU no esté repetido).' };
  }

  // 2. Insertar costos en tabla separada product_costs (RLS exclusivo ADMIN)
  const taxAmt = v.cost_tax_included ? 0 : (v.net_cost * v.tax_rate) / 100;
  await supabase.from('product_costs').insert({
    product_id: product.id,
    default_supplier_id: v.supplier_id || null,
    cost_currency: v.cost_currency,
    net_cost: v.net_cost,
    tax_amount: taxAmt,
    internal_tax_amount: v.internal_tax_amount,
    cost_final: Number(calc.unitCostFinalInCurrency),
    cost_tax_included: v.cost_tax_included,
    applied_rule_id: defaultRule?.id ?? null,
    updated_by: session.userId
  });

  await recordAuditLog({
    userId: session.userId,
    action: 'PRODUCT_CREATED',
    entityType: 'product',
    entityId: product.id,
    afterData: { sku: v.sku, sale_list_price: calc.unitListCardPrice, sale_cash_price: calc.unitCashPrice }
  });

  revalidatePath('/productos');
  return { ok: true, id: product.id };
}
