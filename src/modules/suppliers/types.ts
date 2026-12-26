export type SupplierCode = 'AIR' | 'INVID' | 'JAR' | 'MANUAL';

export interface NormalizedSupplierOffer {
  supplierCode: SupplierCode;
  supplierSku: string;
  ean?: string | null;
  partNumber?: string | null;
  name: string;
  brand?: string | null;
  model?: string | null;
  currency: 'USD' | 'ARS';
  netPrice: string;
  taxRate: string;
  taxAmount: string;
  internalTaxAmount: string;
  finalPrice: string;
  availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'ON_REQUEST';
  stockQty?: number | null;
  stockByBranch?: Record<string, boolean>;
  rawPayload?: Record<string, unknown>;
}

export interface SupplierAdapter {
  readonly code: SupplierCode;
  syncCatalog(options?: { since?: Date }): Promise<NormalizedSupplierOffer[]>;
  checkHealth(): Promise<{ ok: boolean; message?: string }>;
}
