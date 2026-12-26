'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

// =============================================================================
// CLIENTES
// =============================================================================

const clientSchema = z.object({
  full_name: z.string().trim().min(2, 'El nombre es obligatorio.').max(160),
  doc_number: z.string().trim().max(30).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  whatsapp: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable()
});

export async function createClientAction(rawInput: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = clientSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const supabase = await createServerSupabase();
  const v = parsed.data;

  const { data: created, error } = await supabase
    .from('clients')
    .insert({
      full_name: v.full_name,
      doc_number: v.doc_number ?? null,
      phone: v.phone ?? null,
      whatsapp: v.whatsapp ?? null,
      email: v.email ?? null,
      notes: v.notes ?? null,
      created_by: 'default'
    })
    .select('id')
    .single();

  if (error || !created) {
    return { ok: false, error: 'No se pudo registrar el cliente.' };
  }

  revalidatePath('/clientes');
  revalidatePath('/dashboard');
  return { ok: true, data: { id: created.id } };
}

// =============================================================================
// PRODUCTOS
// =============================================================================

const productSchema = z.object({
  sku: z.string().trim().min(1, 'El SKU es obligatorio.').max(80),
  name: z.string().trim().min(2, 'El nombre es obligatorio.').max(220),
  brand: z.string().trim().optional().nullable(),
  price_list: z.coerce.number().min(0),
  price_cash: z.coerce.number().min(0),
  is_active: z.boolean().default(true)
});

export async function createProductAction(rawInput: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = productSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const supabase = await createServerSupabase();
  const v = parsed.data;

  const { data: created, error } = await supabase
    .from('products')
    .insert({
      sku: v.sku,
      name: v.name,
      brand: v.brand ?? null,
      price_list: v.price_list,
      price_cash: v.price_cash,
      is_active: v.is_active
    })
    .select('id')
    .single();

  if (error || !created) {
    return { ok: false, error: 'No se pudo crear el producto (verificá que el SKU no esté repetido).' };
  }

  revalidatePath('/productos');
  return { ok: true, data: { id: created.id } };
}

// =============================================================================
// PRESUPUESTOS
// =============================================================================

const quoteItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.coerce.number().positive().max(9999),
  unitPrice: z.coerce.number().min(0)
});

const quoteSchema = z.object({
  clientId: z.string().uuid('Seleccioná un cliente válido.'),
  items: z.array(quoteItemSchema).min(1, 'Agregá al menos un producto.'),
  notes: z.string().trim().max(1000).optional().nullable(),
  validDays: z.coerce.number().min(1).max(365).default(7)
});

export async function createQuoteAction(rawInput: unknown): Promise<ActionResult<{ quoteId: string; displayCode: string }>> {
  const parsed = quoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const supabase = await createServerSupabase();
  const v = parsed.data;

  // Calcular totales
  const totalList = v.items.reduce((sum: number, it: { unitPrice: number; quantity: number }) => sum + it.unitPrice * it.quantity, 0);
  const totalCash = totalList;

  // Generar código de presupuesto
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const { count: countData } = await supabase
    .from('quotes')
    .select('id', { count: 'exact', head: true });
  const nextNumber = (countData ?? 0) + 1;
  const displayCode = `PRES-${dateStr}-${String(nextNumber).padStart(4, '0')}`;

  const validUntil = new Date(now);
  validUntil.setDate(validUntil.getDate() + v.validDays);

  const { data: quote, error } = await supabase
    .from('quotes')
    .insert({
      display_code: displayCode,
      client_id: v.clientId,
      user_id: 'default',
      items: v.items.map((it: { productId: string; productName: string; quantity: number; unitPrice: number }) => ({
        productId: it.productId,
        productName: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        lineTotal: it.unitPrice * it.quantity
      })),
      total_list: totalList,
      total_cash: totalCash,
      status: 'PENDIENTE',
      valid_until: validUntil.toISOString().slice(0, 10),
      notes: v.notes ?? null
    })
    .select('id, display_code')
    .single();

  if (error || !quote) {
    return { ok: false, error: 'No se pudo guardar el presupuesto.' };
  }

  // Crear seguimiento automático para dentro de 3 días
  const followupDate = new Date(now);
  followupDate.setDate(followupDate.getDate() + 3);

  await supabase.from('followups').insert({
    client_id: v.clientId,
    quote_id: quote.id,
    scheduled_for: followupDate.toISOString(),
    status: 'PENDIENTE',
    notes: 'Seguimiento automático post-presupuesto',
    created_by: 'default'
  });

  revalidatePath('/presupuestos');
  revalidatePath('/dashboard');
  revalidatePath('/seguimientos');
  revalidatePath(`/clientes/${v.clientId}`);

  return { ok: true, data: { quoteId: quote.id, displayCode: quote.display_code } };
}

// =============================================================================
// SEGUIMIENTOS
// =============================================================================

const followupSchema = z.object({
  clientId: z.string().uuid(),
  quoteId: z.string().uuid().optional().nullable(),
  scheduledFor: z.string().datetime(),
  notes: z.string().trim().max(1000).optional().nullable()
});

export async function createFollowupAction(rawInput: unknown): Promise<ActionResult> {
  const parsed = followupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const supabase = await createServerSupabase();
  const v = parsed.data;

  const { error } = await supabase.from('followups').insert({
    client_id: v.clientId,
    quote_id: v.quoteId ?? null,
    scheduled_for: v.scheduledFor,
    status: 'PENDIENTE',
    notes: v.notes ?? null,
    created_by: 'default'
  });

  if (error) {
    return { ok: false, error: 'No se pudo crear el seguimiento.' };
  }

  revalidatePath('/seguimientos');
  revalidatePath('/dashboard');
  return { ok: true };
}

export async function completeFollowupAction(followupId: string): Promise<ActionResult> {
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from('followups')
    .update({ status: 'HECHO', completed_at: new Date().toISOString() })
    .eq('id', followupId);

  if (error) {
    return { ok: false, error: 'No se pudo completar el seguimiento.' };
  }

  revalidatePath('/seguimientos');
  revalidatePath('/dashboard');
  return { ok: true };
}
