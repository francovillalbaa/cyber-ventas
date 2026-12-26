import React from 'react';
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { D, formatARS, roundMoney } from '@/lib/money';
import { formatArgentinaDateTime } from '@/lib/timezone';
import { PC_SLOT_LABELS } from '@/modules/products/compatibility';
import type { QuoteDocumentData } from './excel';

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: 'Helvetica', color: '#0f172a' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 2,
    borderBottomColor: '#1d4ed8',
    paddingBottom: 12,
    marginBottom: 14
  },
  brandBox: { maxWidth: '60%' },
  brandTitle: { fontSize: 18, fontFamily: 'Helvetica-Bold', color: '#1d4ed8', letterSpacing: 0.5 },
  brandSub: { fontSize: 8, color: '#475569', marginTop: 2 },
  metaBox: { textAlign: 'right' },
  quoteCode: { fontSize: 13, fontFamily: 'Helvetica-Bold' },
  metaLine: { fontSize: 8, color: '#475569', marginTop: 2 },
  infoCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 4,
    padding: 10,
    marginBottom: 14
  },
  infoCol: { width: '48%' },
  label: { fontSize: 7, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 },
  value: { fontSize: 9, fontFamily: 'Helvetica-Bold', marginBottom: 3 },
  valueLight: { fontSize: 8, color: '#334155' },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    color: '#ffffff',
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 8,
    fontFamily: 'Helvetica-Bold'
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 8.5
  },
  colCat: { width: '16%' },
  colDesc: { width: '40%' },
  colQty: { width: '7%', textAlign: 'center' },
  colUnit: { width: '18%', textAlign: 'right' },
  colSub: { width: '19%', textAlign: 'right' },
  totalsWrapper: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 },
  totalsBox: { width: '48%', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 4, padding: 10 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, fontSize: 9 },
  totalMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#1d4ed8',
    paddingTop: 6,
    marginTop: 4,
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: '#1e3a8a'
  },
  totalCash: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 3,
    padding: 6,
    marginTop: 6,
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#047857'
  },
  footer: {
    marginTop: 18,
    borderTopWidth: 0.5,
    borderTopColor: '#cbd5e1',
    paddingTop: 8,
    fontSize: 7.5,
    color: '#475569'
  },
  disclaimer: { fontSize: 7, color: '#94a3b8', marginTop: 8 }
});

/**
 * Plantilla PDF A4 provisional de Cyberlink.
 * Será ajustada al recibir el logotipo y plantilla A4 oficial de la empresa.
 */
function QuotePdfDocument({ data }: { data: QuoteDocumentData }) {
  let subtotalList = D(0);
  let subtotalCash = D(0);

  const lines = data.items.map((it) => {
    const factor = D(1).minus(D(it.lineDiscountPct).div(100));
    const subList = roundMoney(D(it.unitListPrice).mul(it.quantity).mul(factor));
    const subCash = roundMoney(D(it.unitCashPrice).mul(it.quantity).mul(factor));
    subtotalList = subtotalList.plus(subList);
    subtotalCash = subtotalCash.plus(subCash);
    return { ...it, subList: subList.toNumber(), subCash: subCash.toNumber() };
  });

  let discList = D(0);
  let discCash = D(0);
  if (data.globalDiscountType === 'PERCENT' && data.globalDiscountValue > 0) {
    discList = roundMoney(subtotalList.mul(D(data.globalDiscountValue).div(100)));
    discCash = roundMoney(subtotalCash.mul(D(data.globalDiscountValue).div(100)));
  } else if (data.globalDiscountType === 'FIXED' && data.globalDiscountValue > 0) {
    discList = roundMoney(data.globalDiscountValue);
    discCash = roundMoney(data.globalDiscountValue);
  }

  const totalList = roundMoney(subtotalList.minus(discList)).toNumber();
  const totalCash = roundMoney(subtotalCash.minus(discCash)).toNumber();

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brandBox}>
            <Text style={styles.brandTitle}>{data.companyName.toUpperCase()}</Text>
            <Text style={styles.brandSub}>
              {[data.companyCuit ? `CUIT ${data.companyCuit}` : null, data.companyAddress, data.companyPhone, data.companyEmail]
                .filter(Boolean)
                .join(' · ') || 'Tecnología · Componentes de PC · Notebooks · Periféricos'}
            </Text>
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.quoteCode}>{data.displayCode}</Text>
            <Text style={styles.metaLine}>Fecha: {formatArgentinaDateTime(data.issuedAt)}</Text>
            <Text style={styles.metaLine}>
              {data.quoteType === 'PC_BUILD' ? 'Armado de PC' : 'Presupuesto comercial'} · v{data.version}
            </Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoCol}>
            <Text style={styles.label}>Cliente</Text>
            <Text style={styles.value}>{data.clientName}</Text>
            <Text style={styles.valueLight}>
              {[data.clientDoc ? `DNI/CUIT: ${data.clientDoc}` : null, data.clientPhone, data.clientEmail]
                .filter(Boolean)
                .join(' · ') || 'Sin datos adicionales'}
            </Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.label}>Atendido por</Text>
            <Text style={styles.value}>{data.sellerName}</Text>
            <Text style={styles.valueLight}>Validez: {data.validUntil || '7 días corridos'} · ARS IVA incluido</Text>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colCat}>{data.quoteType === 'PC_BUILD' ? 'Componente' : 'SKU'}</Text>
          <Text style={styles.colDesc}>Producto</Text>
          <Text style={styles.colQty}>Cant.</Text>
          <Text style={styles.colUnit}>Unit. Lista</Text>
          <Text style={styles.colSub}>Subtotal Lista</Text>
        </View>

        {lines.map((it, idx) => (
          <View key={idx} style={styles.row} wrap={false}>
            <Text style={styles.colCat}>
              {data.quoteType === 'PC_BUILD' && it.pcSlot ? PC_SLOT_LABELS[it.pcSlot] : it.sku}
            </Text>
            <Text style={styles.colDesc}>
              {it.brand ? `${it.name} (${it.brand})` : it.name}
            </Text>
            <Text style={styles.colQty}>{it.quantity}</Text>
            <Text style={styles.colUnit}>{formatARS(it.unitListPrice)}</Text>
            <Text style={styles.colSub}>{formatARS(it.subList)}</Text>
          </View>
        ))}

        <View style={styles.totalsWrapper}>
          <View style={styles.totalsBox}>
            <View style={styles.totalRow}>
              <Text>Subtotal Lista:</Text>
              <Text>{formatARS(subtotalList)}</Text>
            </View>
            {discList.gt(0) && (
              <View style={styles.totalRow}>
                <Text>Descuento:</Text>
                <Text>-{formatARS(discList)}</Text>
              </View>
            )}
            <View style={styles.totalMain}>
              <Text>TOTAL LISTA / TARJETA:</Text>
              <Text>{formatARS(Math.max(0, totalList))}</Text>
            </View>
            <View style={styles.totalCash}>
              <Text>CONTADO (-{data.cashDiscountPct}%):</Text>
              <Text>{formatARS(Math.max(0, totalCash))}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          {data.notes ? <Text style={{ marginBottom: 4 }}>Observaciones: {data.notes}</Text> : null}
          {data.termsAndConditions ? <Text>{data.termsAndConditions}</Text> : null}
          <Text style={styles.disclaimer}>
            Documento generado automáticamente por Cyberlink Gestión Comercial. Precios expresados en pesos argentinos con IVA incluido.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function generateQuotePdf(data: QuoteDocumentData): Promise<Buffer> {
  return renderToBuffer(<QuotePdfDocument data={data} />);
}
