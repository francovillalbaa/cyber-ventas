import crypto from 'node:crypto';
import { createServerSupabase } from '@/lib/supabase/server';
import { generateQuoteExcel, type QuoteDocumentData } from './excel';
import { generateQuotePdf } from './pdf';

export async function generateAndPersistQuoteDocuments(params: {
  quoteId: string;
  version: number;
  year: number;
  data: QuoteDocumentData;
  userId: string;
}): Promise<{ pdfPath: string | null; excelPath: string | null; errors: string[] }> {
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'quote-documents';
  const supabase = await createServerSupabase();
  const errors: string[] = [];
  let pdfPath: string | null = null;
  let excelPath: string | null = null;

  // PDF A4
  try {
    const pdfBuffer = await generateQuotePdf(params.data);
    const path = `${params.year}/${params.data.displayCode}/v${params.version}.pdf`;
    const checksum = crypto.createHash('sha256').update(pdfBuffer).digest('hex');

    const { error: uploadError } = await supabase.storage.from(bucket).upload(path, pdfBuffer, {
      contentType: 'application/pdf',
      upsert: true
    });
    if (uploadError) throw uploadError;

    await supabase.from('quote_documents').insert({
      quote_id: params.quoteId,
      quote_version: params.version,
      doc_type: 'PDF',
      storage_bucket: bucket,
      storage_path: path,
      file_size_bytes: pdfBuffer.length,
      checksum_sha256: checksum,
      generated_by: params.userId
    });
    pdfPath = path;
  } catch (err) {
    console.error('[PDF_GENERATION_ERROR]', err);
    errors.push('No se pudo generar o guardar el PDF automáticamente.');
  }

  // Excel editable con fórmulas
  try {
    const excelBuffer = await generateQuoteExcel(params.data);
    const path = `${params.year}/${params.data.displayCode}/v${params.version}.xlsx`;
    const checksum = crypto.createHash('sha256').update(excelBuffer).digest('hex');

    const { error: uploadError } = await supabase.storage.from(bucket).upload(path, excelBuffer, {
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      upsert: true
    });
    if (uploadError) throw uploadError;

    await supabase.from('quote_documents').insert({
      quote_id: params.quoteId,
      quote_version: params.version,
      doc_type: 'EXCEL',
      storage_bucket: bucket,
      storage_path: path,
      file_size_bytes: excelBuffer.length,
      checksum_sha256: checksum,
      generated_by: params.userId
    });
    excelPath = path;
  } catch (err) {
    console.error('[EXCEL_GENERATION_ERROR]', err);
    errors.push('No se pudo generar o guardar el Excel automáticamente.');
  }

  return { pdfPath, excelPath, errors };
}
