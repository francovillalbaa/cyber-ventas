'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { D, roundMoney } from '@/lib/money';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { calculateNextFollowupAt, DEFAULT_CYBERLINK_HOURS, type BusinessHoursConfig } from '@/lib/timezone';
import { recordAuditLog } from '@/modules/audit/log';
import { requireSession } from '@/modules/auth/session';
import { generateAndPersistQuoteDocuments } from '@/modules/documents/storage';
import { calculateQuoteTotals, calculateSalePrice } from '@/modules/pricing/engine';
import { checkPcCompatibility, type PcSlot, type ProductSpecs } from '@/modules/products/compatibility';

const quoteItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().positive().max(9999),
  pcSlot: z
    .enum(['CPU', 'MOTHERBOARD', 'RAM', 'GPU', 'STORAGE', 'PSU', 'CASE', 'COOLING', 'PERIPHERAL', 'OTHER'])
    .optional()
    .nullable(),
  lineDiscountPct: z.coerce.number().min(0).max(100).default(0)
});

const createQuoteSchema = z.object({
  clientId: z.string().uuid('Seleccioná un cliente válido.'),
  quoteType: z.enum(['STANDARD', 'PC_BUILD']).default('STANDARD'),
  pricingProfileId: z.string().uuid().optional().nullable(),
  paymentMode: z.enum(['BOTH', 'LIST_CARD', 'CASH']).default('BOTH'),
  discountType: z.enum(['NONE', 'PERCENT', 'FIXED']).default('NONE'),
  discountValue: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(2000).optional().nullable(),
  internalNotes: z.string().trim().max(2000).optional().nullable(),
  items: z.array(quoteItemSchema).min(1, 'Agregá al menos un producto.')
});

export async function createQuoteAction(rawInput: unknown) {
  const session = await requireSession();
  const parsed = createQuoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const input = parsed.data;
  const supabase = await createServerSupabase();
  // Cliente admin EXCLUSIVO server-side para leer costos y escribir tablas *_financials
  const adminDb = createAdminSupabase();

  // 1. Verificar cliente y configuración
  const [{ data: client }, { data: settings }] = await Promise.all([
    supabase
      .from('clients')
      .select('id, full_name, doc_number, phone, whatsapp, email')
      .eq('id', input.clientId)
      .is('deleted_at', null)
      .single(),
    adminDb.from('business_settings').select('*').eq('id', 1).single()
  ]);

  if (!client) return { ok: false as const, error: 'El cliente seleccionado no existe.' };

  // 2. Obtener regla comercial (no expuesta al vendedor)
  let ruleQuery = adminDb.from('pricing_rules').select('*').eq('is_active', true);
  if (input.pricingProfileId) {
    ruleQuery = ruleQuery.eq('id', input.pricingProfileId);
  } else {
    ruleQuery = ruleQuery.eq('scope', 'GLOBAL').order('is_default', { ascending: false }).order('priority', { ascending: false }).limit(1);
  }
  const { data: ruleRows } = await ruleQuery;
  const rule = ruleRows?.[0];
  if (!rule) return { ok: false as const, error: 'No hay un perfil comercial activo configurado.' };

  // Validar permiso de descuento para vendedor
  if (session.role !== 'ADMIN' && input.discountType === 'PERCENT') {
    const maxDisc = Number(rule.max_seller_discount_pct ?? 0);
    if (input.discountValue > maxDisc) {
      return { ok: false as const, error: `Tu rol permite hasta ${maxDisc}% de descuento adicional.` };
    }
  }
  if (session.role !== 'ADMIN' && input.discountType === 'FIXED' && input.discountValue > 0) {
    return { ok: false as const, error: 'Solo un administrador puede aplicar descuentos fijos.' };
  }

  // 3. Cargar productos y costos desde backend
  const productIds = input.items.map((i) => i.productId);
  const [{ data: products }, { data: costs }, { data: suppliers }] = await Promise.all([
    adminDb.from('products').select('id, sku, name, brand, tax_rate, sale_list_price, sale_cash_price, is_manual_price, specs, categories(pc_slot)').in('id', productIds),
    adminDb.from('product_costs').select('*').in('product_id', productIds),
    adminDb.from('suppliers').select('id, name, exchange_rate, exchange_rate_mode')
  ]);

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const costMap = new Map((costs ?? []).map((c) => [c.product_id, c]));
  const supplierMap = new Map((suppliers ?? []).map((s) => [s.id, s]));

  // 4. Recalcular cada ítem en backend
  let totalCostArs = D(0);
  const computedItems = [];

  for (let idx = 0; idx < input.items.length; idx++) {
    const item = input.items[idx];
    const prod = productMap.get(item.productId);
    if (!prod) return { ok: false as const, error: 'Uno de los productos ya no está disponible.' };

    const cost = costMap.get(prod.id);
    const sup = cost?.default_supplier_id ? supplierMap.get(cost.default_supplier_id) : null;
    const fxRate =
      sup?.exchange_rate_mode === 'SUPPLIER' && sup?.exchange_rate
        ? Number(sup.exchange_rate)
        : Number(settings?.usd_exchange_rate ?? 1655);

    let unitList = Number(prod.sale_list_price);
    let unitCash = Number(prod.sale_cash_price);
    let unitCostArs = 0;
    let unitNet = 0;
    let unitTax = 0;
    let unitIi = 0;
    let unitCostFinal = 0;

    if (cost && !prod.is_manual_price) {
      const calc = calculateSalePrice(
        {
          currency: cost.cost_currency,
          exchangeRate: fxRate,
          finalCost: cost.cost_final,
          taxRate: prod.tax_rate
        },
        {
          mode: rule.mode,
          profitPct: rule.percentage,
          cardSurchargePct: rule.card_surcharge_pct,
          surchargeCalculation: rule.surcharge_calculation,
          cashDiscountPct: rule.cash_discount_pct,
          additionalCostFixed: rule.additional_cost_fixed,
          additionalCostPct: rule.additional_cost_pct,
          roundingMode: rule.rounding_mode
        }
      );
      unitList = Number(calc.unitListCardPrice);
      unitCash = Number(calc.unitCashPrice);
      unitCostArs = Number(calc.unitCostArs);
      unitNet = Number(cost.net_cost);
      unitTax = Number(cost.tax_amount);
      unitIi = Number(cost.internal_tax_amount);
      unitCostFinal = Number(cost.cost_final);
    }

    const factor = D(1).minus(D(item.lineDiscountPct).div(100));
    const lineSubtotal = roundMoney(D(unitList).mul(item.quantity).mul(factor));
    const lineCashSubtotal = roundMoney(D(unitCash).mul(item.quantity).mul(factor));
    totalCostArs = totalCostArs.plus(roundMoney(D(unitCostArs).mul(item.quantity)));

    const cat = Array.isArray(prod.categories) ? prod.categories[0] : (prod.categories as { pc_slot?: PcSlot | null } | null);
    const pcSlot = item.pcSlot ?? cat?.pc_slot ?? null;

    computedItems.push({
      product_id: prod.id,
      pc_slot: input.quoteType === 'PC_BUILD' ? (pcSlot ?? 'OTHER') : null,
      sort_order: idx,
      sku_snapshot: prod.sku,
      name_snapshot: prod.name,
      brand_snapshot: prod.brand,
      quantity: item.quantity,
      tax_rate_snapshot: prod.tax_rate,
      unit_price_snapshot: unitList,
      unit_cash_price_snapshot: unitCash,
      line_discount_pct: item.lineDiscountPct,
      line_subtotal: lineSubtotal.toNumber(),
      line_cash_subtotal: lineCashSubtotal.toNumber(),
      specs: (prod.specs ?? {}) as ProductSpecs,
      financial: {
        supplier_id_snapshot: sup?.id ?? null,
        supplier_name_snapshot: sup?.name ?? null,
        supplier_exchange_rate_snapshot: fxRate,
        cost_currency_snapshot: cost?.cost_currency ?? 'ARS',
        unit_net_cost_snapshot: unitNet,
        unit_tax_snapshot: unitTax,
        unit_ii_snapshot: unitIi,
        unit_cost_final_snapshot: unitCostFinal,
        unit_cost_ars_snapshot: unitCostArs,
        pricing_mode_snapshot: rule.mode,
        profit_pct_snapshot: rule.percentage,
        card_surcharge_pct_snapshot: rule.card_surcharge_pct,
        surcharge_calculation_snapshot: rule.surcharge_calculation
      }
    });
  }

  // 5. Totales globales y compatibilidad PC
  const totals = calculateQuoteTotals(
    computedItems.map((i) => ({
      quantity: i.quantity,
      unitListPrice: i.unit_price_snapshot,
      unitCashPrice: i.unit_cash_price_snapshot,
      lineDiscountPct: i.line_discount_pct
    })),
    input.discountType,
    input.discountValue
  );

  const compatWarnings =
    input.quoteType === 'PC_BUILD'
      ? checkPcCompatibility(
          computedItems.map((i) => ({
            name: i.name_snapshot,
            pcSlot: i.pc_slot,
            specs: i.specs
          }))
        )
      : [];

  // 6. Número correlativo atómico en PostgreSQL
  const { data: seqData, error: seqErr } = await adminDb.rpc('next_quote_code');
  const seqRow = Array.isArray(seqData) ? seqData[0] : seqData;
  if (seqErr || !seqRow) {
    return { ok: false as const, error: 'No se pudo asignar un número correlativo.' };
  }

  const issuedAt = new Date();
  const validityDays = Number(settings?.default_quote_validity_days ?? 7);
  const validUntil = new Date(issuedAt.getTime() + validityDays * 86400000)
    .toISOString()
    .slice(0, 10);

  // 7. Insertar cabecera de presupuesto
  const { data: quote, error: quoteErr } = await supabase
    .from('quotes')
    .insert({
      quote_number: seqRow.quote_number,
      display_code: seqRow.display_code,
      quote_type: input.quoteType,
      client_id: client.id,
      seller_id: session.userId,
      pricing_profile_id: rule.id,
      pricing_profile_label: rule.name,
      status: 'PENDING',
      currency: 'ARS',
      payment_mode: input.paymentMode,
      subtotal: Number(totals.subtotalList),
      discount_type: input.discountType,
      discount_value: input.discountValue,
      discount_amount: Number(totals.discountAmountList),
      total: Number(totals.totalList),
      cash_discount_pct: Number(rule.cash_discount_pct),
      cash_total: Number(totals.totalCash),
      valid_until: validUntil,
      notes: input.notes ?? null,
      internal_notes: input.internalNotes ?? null,
      compatibility_warnings: compatWarnings,
      version: 1,
      issued_at: issuedAt.toISOString(),
      updated_by: session.userId
    })
    .select('id, display_code, issued_at')
    .single();

  if (quoteErr || !quote) {
    return { ok: false as const, error: 'No se pudo guardar el presupuesto.' };
  }

  // 8. Guardar snapshots financieros del presupuesto (solo ADMIN via RLS)
  const listTot = D(totals.totalList);
  const cashTot = D(totals.totalCash);
  const grossList = roundMoney(listTot.minus(totalCostArs));
  const grossCash = roundMoney(cashTot.minus(totalCostArs));
  await adminDb.from('quote_financials').insert({
    quote_id: quote.id,
    total_cost_ars_snapshot: roundMoney(totalCostArs).toNumber(),
    gross_profit_list_snapshot: grossList.toNumber(),
    gross_profit_cash_snapshot: grossCash.toNumber(),
    real_margin_list_pct: listTot.gt(0) ? grossList.div(listTot).mul(100).toDecimalPlaces(2).toNumber() : 0,
    real_margin_cash_pct: cashTot.gt(0) ? grossCash.div(cashTot).mul(100).toDecimalPlaces(2).toNumber() : 0
  });

  // 9. Insertar ítems comerciales + financieros por lotes (2 viajes a la BD en lugar de 2N secuenciales)
  const itemRows = computedItems.map((it) => ({
    quote_id: quote.id,
    product_id: it.product_id,
    pc_slot: it.pc_slot,
    sort_order: it.sort_order,
    sku_snapshot: it.sku_snapshot,
    name_snapshot: it.name_snapshot,
    brand_snapshot: it.brand_snapshot,
    quantity: it.quantity,
    tax_rate_snapshot: it.tax_rate_snapshot,
    unit_price_snapshot: it.unit_price_snapshot,
    unit_cash_price_snapshot: it.unit_cash_price_snapshot,
    line_discount_pct: it.line_discount_pct,
    line_subtotal: it.line_subtotal,
    line_cash_subtotal: it.line_cash_subtotal
  }));

  const { data: savedItems, error: itemsErr } = await supabase
    .from('quote_items')
    .insert(itemRows)
    .select('id, sort_order');

  if (itemsErr || !savedItems) {
    return { ok: false as const, error: 'No se pudieron guardar los ítems del presupuesto.' };
  }

  const itemBySort = new Map(computedItems.map((it) => [it.sort_order, it]));
  await Promise.all(
    savedItems.map((saved) => {
      const it = itemBySort.get(saved.sort_order);
      if (!it) return Promise.resolve();
      return adminDb.from('quote_item_financials').insert({
        quote_item_id: saved.id,
        ...it.financial
      });
    })
  );

  // 10. Crear seguimiento automático (~24 hs en horario comercial ARG)
  const hoursConfig = (settings?.business_hours as BusinessHoursConfig | null) ?? DEFAULT_CYBERLINK_HOURS;
  const scheduledFor = calculateNextFollowupAt(
    issuedAt,
    Number(settings?.default_followup_hours ?? 24),
    hoursConfig
  );

  await supabase.from('followups').insert({
    quote_id: quote.id,
    client_id: client.id,
    assigned_to: session.userId,
    scheduled_for: scheduledFor.toISOString(),
    status: 'PENDING',
    comments: 'Seguimiento automático 24 hs posterior a la emisión del presupuesto.'
  });

  await supabase.from('client_interactions').insert({
    client_id: client.id,
    user_id: session.userId,
    quote_id: quote.id,
    type: 'QUOTE_CREATED',
    summary: `Se emitió ${quote.display_code} — Lista: $${totals.totalList} / Contado: $${totals.totalCash}`
  });

  await recordAuditLog({
    userId: session.userId,
    action: 'QUOTE_CREATED',
    entityType: 'quote',
    entityId: quote.id,
    afterData: { display_code: quote.display_code, total: totals.totalList, cash_total: totals.totalCash }
  });

  // 11. Generar y persistir automáticamente PDF A4 y Excel con fórmulas
  const docResult = await generateAndPersistQuoteDocuments({
    quoteId: quote.id,
    version: 1,
    year: issuedAt.getUTCFullYear(),
    userId: session.userId,
    data: {
      displayCode: quote.display_code,
      version: 1,
      issuedAt: quote.issued_at,
      validUntil,
      quoteType: input.quoteType,
      paymentMode: input.paymentMode,
      companyName: settings?.company_name ?? 'Cyberlink',
      companyCuit: settings?.cuit,
      companyAddress: settings?.address,
      companyPhone: settings?.phone,
      companyEmail: settings?.email,
      clientName: client.full_name,
      clientDoc: client.doc_number,
      clientPhone: client.whatsapp ?? client.phone,
      clientEmail: client.email,
      sellerName: session.fullName,
      cashDiscountPct: Number(rule.cash_discount_pct),
      globalDiscountType: input.discountType,
      globalDiscountValue: input.discountValue,
      notes: input.notes,
      termsAndConditions: settings?.terms_and_conditions,
      items: computedItems.map((it) => ({
        sku: it.sku_snapshot,
        name: it.name_snapshot,
        brand: it.brand_snapshot,
        pcSlot: it.pc_slot,
        quantity: it.quantity,
        unitListPrice: it.unit_price_snapshot,
        unitCashPrice: it.unit_cash_price_snapshot,
        lineDiscountPct: it.line_discount_pct
      }))
    }
  });

  revalidatePath('/presupuestos');
  revalidatePath('/dashboard');
  revalidatePath('/seguimientos');

  return {
    ok: true as const,
    quoteId: quote.id,
    displayCode: quote.display_code,
    docErrors: docResult.errors
  };
}
