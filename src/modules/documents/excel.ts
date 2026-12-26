import ExcelJS from 'exceljs';
import { D } from '@/lib/money';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { PC_SLOT_LABELS, type PcSlot } from '@/modules/products/compatibility';

export interface QuoteDocumentData {
  displayCode: string;
  version: number;
  issuedAt: string;
  validUntil: string | null;
  quoteType: 'STANDARD' | 'PC_BUILD';
  paymentMode: 'BOTH' | 'LIST_CARD' | 'CASH';
  companyName: string;
  companyCuit?: string | null;
  companyAddress?: string | null;
  companyPhone?: string | null;
  companyEmail?: string | null;
  clientName: string;
  clientDoc?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  sellerName: string;
  cashDiscountPct: number;
  globalDiscountType: 'NONE' | 'PERCENT' | 'FIXED';
  globalDiscountValue: number;
  notes?: string | null;
  termsAndConditions?: string | null;
  items: Array<{
    sku: string;
    name: string;
    brand?: string | null;
    pcSlot?: PcSlot | null;
    quantity: number;
    unitListPrice: number;
    unitCashPrice: number;
    lineDiscountPct: number;
  }>;
}

/**
 * Genera un archivo .xlsx editable con FÓRMULAS REALES de Excel.
 * Nunca incluye costos, proveedor, dólar ni márgenes.
 */
export async function generateQuoteExcel(data: QuoteDocumentData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = data.companyName;
  wb.created = new Date();

  const ws = wb.addWorksheet(data.displayCode, {
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1 }
  });

  ws.columns = [
    { width: 15 }, // A: SKU / Categoría
    { width: 44 }, // B: Producto
    { width: 9 },  // C: Cant.
    { width: 17 }, // D: Unit. Lista
    { width: 10 }, // E: Desc. %
    { width: 18 }, // F: Subtotal Lista
    { width: 18 }  // G: Subtotal Contado
  ];

  // Encabezado corporativo provisional (se actualizará al recibir plantilla oficial de Cyberlink)
  ws.mergeCells('A1:G1');
  const title = ws.getCell('A1');
  title.value = `${data.companyName.toUpperCase()} — PRESUPUESTO ${data.displayCode}`;
  title.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
  title.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:G2');
  const sub = ws.getCell('A2');
  sub.value = [data.companyCuit ? `CUIT: ${data.companyCuit}` : null, data.companyAddress, data.companyPhone, data.companyEmail]
    .filter(Boolean)
    .join('  ·  ') || 'Documento comercial en pesos argentinos (ARS) con IVA incluido';
  sub.font = { size: 9, color: { argb: 'FF475569' } };
  sub.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  // Datos del cliente y presupuesto
  ws.getCell('A4').value = 'Cliente:';
  ws.getCell('A4').font = { bold: true };
  ws.mergeCells('B4:D4');
  ws.getCell('B4').value = data.clientName;
  ws.getCell('E4').value = 'Fecha:';
  ws.getCell('E4').font = { bold: true };
  ws.mergeCells('F4:G4');
  ws.getCell('F4').value = formatArgentinaDateTime(data.issuedAt);

  ws.getCell('A5').value = 'DNI / CUIT:';
  ws.getCell('A5').font = { bold: true };
  ws.mergeCells('B5:D5');
  ws.getCell('B5').value = data.clientDoc || '-';
  ws.getCell('E5').value = 'Vendedor:';
  ws.getCell('E5').font = { bold: true };
  ws.mergeCells('F5:G5');
  ws.getCell('F5').value = data.sellerName;

  ws.getCell('A6').value = 'Contacto:';
  ws.getCell('A6').font = { bold: true };
  ws.mergeCells('B6:D6');
  ws.getCell('B6').value = [data.clientPhone, data.clientEmail].filter(Boolean).join(' / ') || '-';
  ws.getCell('E6').value = 'Validez:';
  ws.getCell('E6').font = { bold: true };
  ws.mergeCells('F6:G6');
  ws.getCell('F6').value = data.validUntil || '7 días corridos';

  // Cabecera de tabla
  const headerRowIdx = 8;
  const header = ws.getRow(headerRowIdx);
  header.values = [
    data.quoteType === 'PC_BUILD' ? 'Componente' : 'SKU',
    'Descripción',
    'Cant.',
    'Unit. Lista (ARS)',
    'Desc. %',
    'Subtotal Lista',
    `Contado (-${data.cashDiscountPct}%)`
  ];
  header.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  header.alignment = { horizontal: 'center', vertical: 'middle' };
  header.height = 22;

  const firstItemRow = headerRowIdx + 1;
  const arsFmt = '$#,##0.00';

  data.items.forEach((it, index) => {
    const r = firstItemRow + index;
    const row = ws.getRow(r);
    const colA = data.quoteType === 'PC_BUILD' && it.pcSlot ? PC_SLOT_LABELS[it.pcSlot] : it.sku;
    const lineListCalc = D(it.unitListPrice)
      .mul(it.quantity)
      .mul(D(1).minus(D(it.lineDiscountPct).div(100)))
      .toDecimalPlaces(2)
      .toNumber();
    const lineCashCalc = D(it.unitCashPrice)
      .mul(it.quantity)
      .mul(D(1).minus(D(it.lineDiscountPct).div(100)))
      .toDecimalPlaces(2)
      .toNumber();

    row.values = [
      colA,
      it.brand ? `${it.name} (${it.brand})` : it.name,
      it.quantity,
      it.unitListPrice,
      it.lineDiscountPct / 100,
      { formula: `ROUND(C${r}*D${r}*(1-E${r}),2)`, result: lineListCalc },
      { formula: `ROUND(F${r}*(1-${data.cashDiscountPct / 100}),2)`, result: lineCashCalc }
    ];

    row.getCell(3).alignment = { horizontal: 'center' };
    row.getCell(4).numFmt = arsFmt;
    row.getCell(5).numFmt = '0.0%';
    row.getCell(6).numFmt = arsFmt;
    row.getCell(7).numFmt = arsFmt;
    row.getCell(7).font = { color: { argb: 'FF047857' } };

    for (let c = 1; c <= 7; c++) {
      row.getCell(c).border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    }
  });

  const lastItemRow = firstItemRow + Math.max(data.items.length, 1) - 1;
  const subtotalRowIdx = lastItemRow + 2;

  // Subtotales
  ws.getCell(`E${subtotalRowIdx}`).value = 'SUBTOTAL';
  ws.getCell(`E${subtotalRowIdx}`).font = { bold: true };
  ws.getCell(`F${subtotalRowIdx}`).value = { formula: `SUM(F${firstItemRow}:F${lastItemRow})` };
  ws.getCell(`G${subtotalRowIdx}`).value = { formula: `SUM(G${firstItemRow}:G${lastItemRow})` };
  ws.getCell(`F${subtotalRowIdx}`).numFmt = arsFmt;
  ws.getCell(`G${subtotalRowIdx}`).numFmt = arsFmt;

  // Descuento global
  const discRowIdx = subtotalRowIdx + 1;
  ws.getCell(`E${discRowIdx}`).value = 'DESCUENTO';
  ws.getCell(`E${discRowIdx}`).font = { bold: true };
  if (data.globalDiscountType === 'PERCENT' && data.globalDiscountValue > 0) {
    ws.getCell(`F${discRowIdx}`).value = { formula: `ROUND(F${subtotalRowIdx}*${data.globalDiscountValue / 100},2)` };
    ws.getCell(`G${discRowIdx}`).value = { formula: `ROUND(G${subtotalRowIdx}*${data.globalDiscountValue / 100},2)` };
  } else if (data.globalDiscountType === 'FIXED' && data.globalDiscountValue > 0) {
    ws.getCell(`F${discRowIdx}`).value = data.globalDiscountValue;
    ws.getCell(`G${discRowIdx}`).value = data.globalDiscountValue;
  } else {
    ws.getCell(`F${discRowIdx}`).value = 0;
    ws.getCell(`G${discRowIdx}`).value = 0;
  }
  ws.getCell(`F${discRowIdx}`).numFmt = arsFmt;
  ws.getCell(`G${discRowIdx}`).numFmt = arsFmt;

  // Totales finales
  const totalRowIdx = discRowIdx + 1;
  ws.getCell(`E${totalRowIdx}`).value = 'TOTAL ARS';
  ws.getCell(`E${totalRowIdx}`).font = { bold: true, size: 11 };
  ws.getCell(`F${totalRowIdx}`).value = { formula: `MAX(0,F${subtotalRowIdx}-F${discRowIdx})` };
  ws.getCell(`G${totalRowIdx}`).value = { formula: `MAX(0,G${subtotalRowIdx}-G${discRowIdx})` };
  ['E', 'F', 'G'].forEach((col) => {
    const cell = ws.getCell(`${col}${totalRowIdx}`);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
    cell.font = { bold: true, size: 11, color: { argb: col === 'G' ? 'FF047857' : 'FF1E3A8A' } };
    cell.border = { top: { style: 'medium', color: { argb: 'FF1D4ED8' } } };
  });
  ws.getCell(`F${totalRowIdx}`).numFmt = arsFmt;
  ws.getCell(`G${totalRowIdx}`).numFmt = arsFmt;

  // Observaciones y condiciones
  const noteIdx = totalRowIdx + 2;
  ws.mergeCells(`A${noteIdx}:G${noteIdx}`);
  ws.getCell(`A${noteIdx}`).value = 'Observaciones y condiciones comerciales';
  ws.getCell(`A${noteIdx}`).font = { bold: true, size: 10 };

  ws.mergeCells(`A${noteIdx + 1}:G${noteIdx + 2}`);
  const obsCell = ws.getCell(`A${noteIdx + 1}`);
  obsCell.value = [data.notes, data.termsAndConditions].filter(Boolean).join('\n');
  obsCell.alignment = { wrapText: true, vertical: 'top' };
  obsCell.font = { size: 9, color: { argb: 'FF475569' } };

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
