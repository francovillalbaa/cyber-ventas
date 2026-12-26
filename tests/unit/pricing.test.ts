import { describe, expect, it } from 'vitest';
import { calculateQuoteTotals, calculateSalePrice } from '@/modules/pricing/engine';

describe('Motor de precios Cyberlink', () => {
  it('reproduce exactamente el caso real AIR SKU 27664 (PC + WIN 10 PRO) con perfil Estándar 35% + 15% compuesto', () => {
    const result = calculateSalePrice(
      {
        currency: 'USD',
        exchangeRate: '1655.00',
        netCost: '574.93',
        taxRate: '10.5',
        taxAmount: '60.37',
        internalTaxAmount: '0.00',
        costTaxIncluded: false
      },
      {
        mode: 'MARKUP_ON_COST',
        profitPct: '35',
        cardSurchargePct: '15',
        surchargeCalculation: 'COMPOUND',
        cashDiscountPct: '10',
        roundingMode: 'NONE'
      }
    );

    expect(result.unitCostFinalInCurrency).toBe('635.30');
    expect(result.unitCostArs).toBe('1051421.50');
    expect(result.priceAfterProfit).toBe('1419419.03');
    expect(result.unitListCardPrice).toBe('1632331.88');
    expect(result.unitCashPrice).toBe('1469098.69');
    expect(result.realMarginListPct).toBe('35.59');
    expect(result.realMarginCashPct).toBe('28.43');
  });

  it('reproduce exactamente el perfil Descuento 30% + 15% compuesto sobre AIR SKU 27664', () => {
    const result = calculateSalePrice(
      {
        currency: 'USD',
        exchangeRate: '1655.00',
        finalCost: '635.30'
      },
      {
        mode: 'MARKUP_ON_COST',
        profitPct: '30',
        cardSurchargePct: '15',
        surchargeCalculation: 'COMPOUND',
        cashDiscountPct: '10',
        roundingMode: 'NONE'
      }
    );

    expect(result.unitCostArs).toBe('1051421.50');
    expect(result.priceAfterProfit).toBe('1366847.95');
    expect(result.unitListCardPrice).toBe('1571875.14');
    expect(result.unitCashPrice).toBe('1414687.63');
    expect(result.realMarginListPct).toBe('33.11');
    expect(result.realMarginCashPct).toBe('25.68');
  });

  it('distingue correctamente recargo sobre costo vs margen sobre precio de venta', () => {
    const markup = calculateSalePrice(
      { currency: 'ARS', finalCost: '100000' },
      {
        mode: 'MARKUP_ON_COST',
        profitPct: '30',
        cardSurchargePct: '0',
        surchargeCalculation: 'COMPOUND',
        cashDiscountPct: '0'
      }
    );
    expect(markup.unitListCardPrice).toBe('130000.00');
    expect(markup.realMarginListPct).toBe('23.08');

    const margin = calculateSalePrice(
      { currency: 'ARS', finalCost: '100000' },
      {
        mode: 'MARGIN_ON_SALE',
        profitPct: '30',
        cardSurchargePct: '0',
        surchargeCalculation: 'COMPOUND',
        cashDiscountPct: '0'
      }
    );
    expect(margin.unitListCardPrice).toBe('142857.14');
    expect(margin.realMarginListPct).toBe('30.00');
  });

  it('incluye impuestos internos (ii) en el costo final', () => {
    const res = calculateSalePrice(
      {
        currency: 'USD',
        exchangeRate: '1000',
        netCost: '100',
        taxRate: '21',
        internalTaxAmount: '10'
      },
      {
        mode: 'MARKUP_ON_COST',
        profitPct: '0',
        cardSurchargePct: '0',
        surchargeCalculation: 'COMPOUND',
        cashDiscountPct: '0'
      }
    );
    expect(res.unitCostFinalInCurrency).toBe('131.00');
    expect(res.unitCostArs).toBe('131000.00');
  });

  it('calcula totales de presupuesto con descuentos sin errores de punto flotante', () => {
    const totals = calculateQuoteTotals(
      [
        { quantity: 2, unitListPrice: '0.10', unitCashPrice: '0.09' },
        { quantity: 1, unitListPrice: '0.10', unitCashPrice: '0.09' }
      ],
      'NONE',
      0
    );
    expect(totals.totalList).toBe('0.30');
    expect(totals.totalCash).toBe('0.27');
  });

  it('rechaza dólares inválidos para productos en USD', () => {
    expect(() =>
      calculateSalePrice(
        { currency: 'USD', exchangeRate: '0', finalCost: '100' },
        {
          mode: 'MARKUP_ON_COST',
          profitPct: '35',
          cardSurchargePct: '15',
          surchargeCalculation: 'COMPOUND',
          cashDiscountPct: '10'
        }
      )
    ).toThrow();
  });
});
