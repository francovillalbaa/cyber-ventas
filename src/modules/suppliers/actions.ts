'use server';

import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/lib/supabase/server';
import { recordAuditLog } from '@/modules/audit/log';
import { requireAdmin } from '@/modules/auth/session';

export async function updateSupplierExchangeRateAction(formData: FormData) {
  const session = await requireAdmin();
  const id = String(formData.get('id') || '');
  const rate = Number(formData.get('exchange_rate'));
  if (!id || !Number.isFinite(rate) || rate <= 0) return;

  const supabase = await createServerSupabase();
  const { data: before } = await supabase
    .from('suppliers')
    .select('code, exchange_rate')
    .eq('id', id)
    .single();

  await supabase
    .from('suppliers')
    .update({
      exchange_rate: rate,
      exchange_rate_updated_at: new Date().toISOString(),
      exchange_rate_updated_by: session.userId
    })
    .eq('id', id);

  await recordAuditLog({
    userId: session.userId,
    action: 'SUPPLIER_RATE_UPDATED',
    entityType: 'supplier',
    entityId: id,
    beforeData: { code: before?.code, exchange_rate: before?.exchange_rate },
    afterData: { code: before?.code, exchange_rate: rate }
  });

  revalidatePath('/proveedores');
  revalidatePath('/dashboard');
}
