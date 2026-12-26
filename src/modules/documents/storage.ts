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

  const basePath = `${params.year}/${params.data.displayCode}/v${params.version}`;

  const uploadSpecs: Array<{
    docType: 'PDF' | 'EXCEL';
    path: string;
    contentType: string;
    generate: () => Promise<Buffer>;
  }> = [
    {
      docType: 'PDF',
      path: `${basePath}.pdf`,
      contentType: 'application/pdf',
      generate: () => generateQuotePdf(params.data)
    },
    {
      docType: 'EXCEL',
      path: `${basePath}.xlsx`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      generate: () => generateQuoteExcel(params.data)
    }
  ];

  // 1. Generar los buffers en paralelo (trabajo de CPU: renderToBuffer + ExcelJS)
  const generated: Array<
    | { docType: 'PDF' | 'EXCEL'; path: string; buffer: Buffer }
    | null
  > = await Promise.all(
    uploadSpecs.map(async (spec) => {
      try {
        const buffer = await spec.generate();
        return { docType: spec.docType, path: spec.path, buffer };
      } catch (err) {
        console.error(`[${spec.docType}_GENERATION_ERROR]`, err);
        errors.push(
          `No se pudo generar el ${spec.docType === 'PDF' ? 'PDF' : 'Excel'} del presupuesto.`
        );
        return null;
      }
    })
  );

  const ok = generated.filter(
    (g): g is { docType: 'PDF' | 'EXCEL'; path: string; buffer: Buffer } => g !== null
  );
  if (ok.length === 0) {
    return { pdfPath: null, excelPath: null, errors };
  }

  // 2. Subir ambos archivos en paralelo
  const uploads = await Promise.allSettled(
    ok.map((g) =>
      supabase.storage
        .from(bucket)
        .upload(g.path, g.buffer, { contentType: uploadSpecs.find((s) => s.docType === g.docType)!.contentType, upsert: true })
    )
  );

  const toPersist: Array<{ docType: 'PDF' | 'EXCEL'; path: string; buffer: Buffer }> = [];
  uploads.forEach((result, idx) => {
    const g = ok[idx];
    if (result.status === 'fulfilled' && !result.value.error) {
      toPersist.push(g);
    } else {
      errors.push(`No se pudo subir el ${g.docType === 'PDF' ? 'PDF' : 'Excel'} del presupuesto.`);
    }
  });

  // 3. Insertar los registros de documentos en paralelo (solo los subidos correctamente)
  await Promise.all(
    toPersist.map((g) =>
      supabase.from('quote_documents').insert({
        quote_id: params.quoteId,
        quote_version: params.version,
        doc_type: g.docType,
        storage_bucket: bucket,
        storage_path: g.path,
        file_size_bytes: g.buffer.length,
        checksum_sha256: crypto.createHash('sha256').update(g.buffer).digest('hex'),
        generated_by: params.userId
      })
    )
  );

  pdfPath = toPersist.find((g) => g.docType === 'PDF')?.path ?? null;
  excelPath = toPersist.find((g) => g.docType === 'EXCEL')?.path ?? null;

  return { pdfPath, excelPath, errors };
}
