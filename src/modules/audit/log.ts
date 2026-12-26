import { createServerSupabase } from '@/lib/supabase/server';

export interface AuditEntry {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
}

export async function recordAuditLog(entry: AuditEntry): Promise<void> {
  try {
    const supabase = await createServerSupabase();
    await supabase.from('audit_logs').insert({
      user_id: entry.userId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      before_data: entry.beforeData ?? null,
      after_data: entry.afterData ?? null
    });
  } catch (err) {
    // Nunca ocultar errores operativos en logs de servidor
    console.error('[AUDIT_LOG_ERROR]', err);
  }
}
