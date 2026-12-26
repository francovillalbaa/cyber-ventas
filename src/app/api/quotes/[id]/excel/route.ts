import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { recordAuditLog } from '@/modules/audit/log';
import { getCurrentSession } from '@/modules/auth/session';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createServerSupabase();

  const { data: doc, error } = await supabase
    .from('quote_documents')
    .select('storage_bucket, storage_path, quote_version')
    .eq('quote_id', id)
    .eq('doc_type', 'EXCEL')
    .order('quote_version', { ascending: false })
    .limit(1)
    .single();

  if (error || !doc) {
    return NextResponse.json({ error: 'Documento Excel no encontrado' }, { status: 404 });
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from(doc.storage_bucket)
    .createSignedUrl(doc.storage_path, 90);

  if (signErr || !signed) {
    return NextResponse.json({ error: 'No se pudo generar el enlace seguro' }, { status: 500 });
  }

  await recordAuditLog({
    userId: session.userId,
    action: 'DOC_DOWNLOADED',
    entityType: 'quote_document',
    entityId: id,
    afterData: { docType: 'EXCEL', version: doc.quote_version }
  });

  return NextResponse.redirect(signed.signedUrl);
}
