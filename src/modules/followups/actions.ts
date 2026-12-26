'use server';

import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/lib/supabase/server';
import { recordAuditLog } from '@/modules/audit/log';
import { requireSession } from '@/modules/auth/session';

export async function markFollowupDoneAction(formData: FormData) {
  const session = await requireSession();
  const id = String(formData.get('id') || '');
  const comments = String(formData.get('comments') || '').trim();
  if (!id) return;

  const supabase = await createServerSupabase();
  const { data: updated } = await supabase
    .from('followups')
    .update({
      status: 'DONE',
      completed_at: new Date().toISOString(),
      completed_by: session.userId,
      ...(comments ? { comments } : {})
    })
    .eq('id', id)
    .select('client_id, quote_id')
    .single();

  if (updated) {
    await supabase.from('client_interactions').insert({
      client_id: updated.client_id,
      user_id: session.userId,
      quote_id: updated.quote_id,
      type: 'FOLLOWUP_DONE',
      summary: comments || 'Seguimiento marcado como realizado.'
    });
    await recordAuditLog({
      userId: session.userId,
      action: 'FOLLOWUP_DONE',
      entityType: 'followup',
      entityId: id
    });
  }

  revalidatePath('/seguimientos');
  revalidatePath('/dashboard');
}
