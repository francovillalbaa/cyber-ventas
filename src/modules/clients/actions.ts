'use server';

import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/lib/supabase/server';
import { recordAuditLog } from '@/modules/audit/log';
import { requireSession } from '@/modules/auth/session';
import { clientSchema } from '@/modules/clients/validation';

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function createClientAction(rawInput: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireSession();
  const parsed = clientSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  const supabase = await createServerSupabase();
  const v = parsed.data;

  // Detección de duplicados por DNI/CUIT o teléfono
  if (v.doc_number) {
    const { data: dupDoc } = await supabase
      .from('clients')
      .select('id, full_name')
      .eq('doc_number', v.doc_number)
      .is('deleted_at', null)
      .maybeSingle();
    if (dupDoc) {
      return { ok: false, error: `Ya existe un cliente con ese DNI/CUIT: ${dupDoc.full_name}.` };
    }
  }

  const { data: created, error } = await supabase
    .from('clients')
    .insert({
      full_name: v.full_name,
      doc_type: v.doc_type ?? null,
      doc_number: v.doc_number ?? null,
      phone: v.phone ?? null,
      whatsapp: v.whatsapp ?? null,
      email: v.email ?? null,
      notes: v.notes ?? null,
      assigned_seller_id: session.userId,
      created_by: session.userId
    })
    .select('id')
    .single();

  if (error || !created) {
    return { ok: false, error: 'No se pudo registrar el cliente.' };
  }

  await supabase.from('client_interactions').insert({
    client_id: created.id,
    user_id: session.userId,
    type: 'NOTE',
    summary: 'Cliente registrado en el CRM.'
  });

  await recordAuditLog({
    userId: session.userId,
    action: 'CLIENT_CREATED',
    entityType: 'client',
    entityId: created.id,
    afterData: { full_name: v.full_name, doc_number: v.doc_number }
  });

  revalidatePath('/clientes');
  return { ok: true, data: { id: created.id } };
}

export async function addClientInteractionAction(
  clientId: string,
  type: 'NOTE' | 'CALL' | 'WHATSAPP' | 'EMAIL',
  summary: string
): Promise<ActionResult> {
  const session = await requireSession();
  const clean = summary.trim();
  if (!clean) return { ok: false, error: 'Escribí un comentario o detalle.' };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from('client_interactions').insert({
    client_id: clientId,
    user_id: session.userId,
    type,
    summary: clean
  });

  if (error) return { ok: false, error: 'No se pudo registrar la actividad.' };
  revalidatePath(`/clientes/${clientId}`);
  return { ok: true };
}
