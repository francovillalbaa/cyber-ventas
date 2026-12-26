import Decimal from 'decimal.js';
import { applyCommercialRounding, D, roundMoney, type NumericInput, type RoundingMode } from '@/lib/money';

export type PricingMode = 'MARKUP_ON_COST' | 'MARGIN_ON_SALE';
export type SurchargeCalcMode = 'COMPOUND' | 'ADDITIVE';
export type CurrencyCode = 'ARS' | 'USD';

export interface PricingRuleInput {
  mode: PricingMode;
  profitPct: NumericInput; // Ej: 35 o 30
  cardSurchargePct: NumericInput; // Ej: 15
  surchargeCalculation: SurchargeCalcMode; // COMPOUND confirmado por Cyberlink
  cashDiscountPct: NumericInput; // Ej: 10
  additionalCostFixed?: NumericInput;
  additionalCostPct?: NumericInput;
  roundingMode?: RoundingMode;
}

export interface ProductCostInput {
  currency: CurrencyCode;
  exchangeRate?: NumericInput; // Obligatorio si currency === 'USD'
  netCost?: NumericInput;
  taxRate?: NumericInput; // Ej: 10.5 o 21
  taxAmount?: NumericInput;
  internalTaxAmount?: NumericInput; // Impuestos internos (ii)
  /** Si se informa, se usa directamente como precio final con IVA e II incluidos */
  finalCost?: NumericInput;
  costTaxIncluded?: boolean;
}

export interface PricingResult {
  unitCostFinalInCurrency: string;
  unitCostArs: string;
  priceAfterProfit: string;
  unitListCardPrice: string; // ARS con IVA incluido (Lista / Tarjeta)
  unitCashPrice: string; // ARS con IVA incluido (Contado)
  grossProfitList: string;
  grossProfitCash: string;
  realMarginListPct: string; // Sobre precio de venta Lista
  realMarginCashPct: string; // Sobre precio de venta Contado
  markupOnCostListPct: string;
  markupOnCostCashPct: string;
}

/**
 * Calcula el precio final de venta de Cyberlink en ARS con IVA incluido.
 * Fórmula confirmada (caso real AIR SKU 27664):
 *   Final = Neto + IVA + II
 *   Costo ARS = Final × dólar del proveedor
 *   Lista/Tarjeta (COMPOUND) = Costo ARS × (1 + ganancia%) × (1 + tarjeta%)
 *   Contado = Lista/Tarjeta × (1 - descuento_contado%)
 */
export function calculateSalePrice(cost: ProductCostInput, rule: PricingRuleInput): PricingResult {
  const taxRate = D(cost.taxRate ?? 0);
  const internalTax = D(cost.internalTaxAmount ?? 0);

  if (taxRate.lt(0) || taxRate.gte(100)) {
    throw new Error('La alícuota de IVA debe estar entre 0% y 99.99%.');
  }

  let unitCostFinal;
  if (cost.finalCost !== undefined) {
    unitCostFinal = D(cost.finalCost);
  } else {
    const net = D(cost.netCost ?? 0);
    if (cost.costTaxIncluded) {
      unitCostFinal = net.plus(internalTax);
    } else {
      const taxAmount = cost.taxAmount !== undefined ? D(cost.taxAmount) : net.mul(taxRate.div(100));
      unitCostFinal = net.plus(taxAmount).plus(internalTax);
    }
  }

  if (unitCostFinal.lt(0)) {
    throw new Error('El costo no puede ser negativo.');
  }

  const exchangeRate = cost.currency === 'USD' ? D(cost.exchangeRate ?? 0) : D(1);
  if (cost.currency === 'USD' && exchangeRate.lte(0)) {
    throw new Error('Se requiere una cotización de dólar válida (> 0) para productos en USD.');
  }

  // Costo convertido a ARS + costos adicionales opcionales
  let costArs = unitCostFinal.mul(exchangeRate);
  const addFixed = D(rule.additionalCostFixed ?? 0);
  const addPct = D(rule.additionalCostPct ?? 0);
  if (addPct.gt(0)) {
    costArs = costArs.mul(D(1).plus(addPct.div(100)));
  }
  costArs = costArs.plus(addFixed);

  const profitPct = D(rule.profitPct);
  const cardPct = D(rule.cardSurchargePct);
  const cashDiscountPct = D(rule.cashDiscountPct);

  if (profitPct.lt(0)) throw new Error('El porcentaje de ganancia no puede ser negativo.');
  if (cardPct.lt(0)) throw new Error('El recargo de tarjeta no puede ser negativo.');
  if (cashDiscountPct.lt(0) || cashDiscountPct.gte(100)) {
    throw new Error('El descuento de contado debe estar entre 0% y 99.99%.');
  }

  let afterProfit;
  let rawListCard;

  if (rule.mode === 'MARGIN_ON_SALE') {
    if (profitPct.gte(100)) {
      throw new Error('En modo margen sobre venta, el porcentaje debe ser menor a 100%.');
    }
    afterProfit = costArs.div(D(1).minus(profitPct.div(100)));
    rawListCard =
      rule.surchargeCalculation === 'ADDITIVE'
        ? costArs.div(D(1).minus(profitPct.plus(cardPct).div(100)))
        : afterProfit.mul(D(1).plus(cardPct.div(100)));
  } else {
    afterProfit = costArs.mul(D(1).plus(profitPct.div(100)));
    rawListCard =
      rule.surchargeCalculation === 'ADDITIVE'
        ? costArs.mul(D(1).plus(profitPct.plus(cardPct).div(100)))
        : afterProfit.mul(D(1).plus(cardPct.div(100)));
  }

  const roundingMode = rule.roundingMode ?? 'NONE';
  const unitListCard = applyCommercialRounding(rawListCard, roundingMode);
  const unitCash = applyCommercialRounding(
    unitListCard.mul(D(1).minus(cashDiscountPct.div(100))),
    roundingMode
  );

  const roundedCostArs = roundMoney(costArs);
  const grossProfitList = roundMoney(unitListCard.minus(roundedCostArs));
  const grossProfitCash = roundMoney(unitCash.minus(roundedCostArs));

  const realMarginListPct = unitListCard.gt(0)
    ? grossProfitList.div(unitListCard).mul(100).toDecimalPlaces(2)
    : D(0);
  const realMarginCashPct = unitCash.gt(0)
    ? grossProfitCash.div(unitCash).mul(100).toDecimalPlaces(2)
    : D(0);
  const markupOnCostListPct = roundedCostArs.gt(0)
    ? grossProfitList.div(roundedCostArs).mul(100).toDecimalPlaces(2)
    : D(0);
  const markupOnCostCashPct = roundedCostArs.gt(0)
    ? grossProfitCash.div(roundedCostArs).mul(100).toDecimalPlaces(2)
    : D(0);

  return {
    unitCostFinalInCurrency: unitCostFinal.toDecimalPlaces(2).toFixed(2),
    unitCostArs: roundedCostArs.toFixed(2),
    priceAfterProfit: roundMoney(afterProfit).toFixed(2),
    unitListCardPrice: unitListCard.toFixed(2),
    unitCashPrice: unitCash.toFixed(2),
    grossProfitList: grossProfitList.toFixed(2),
    grossProfitCash: grossProfitCash.toFixed(2),
    realMarginListPct: realMarginListPct.toFixed(2),
    realMarginCashPct: realMarginCashPct.toFixed(2),
    markupOnCostListPct: markupOnCostListPct.toFixed(2),
    markupOnCostCashPct: markupOnCostCashPct.toFixed(2)
  };
}

export interface QuoteTotalsLineInput {
  quantity: NumericInput;
  unitListPrice: NumericInput;
  unitCashPrice: NumericInput;
  lineDiscountPct?: NumericInput;
}

export interface QuoteTotalsResult {
  subtotalList: string;
  subtotalCash: string;
  discountAmountList: string;
  discountAmountCash: string;
  totalList: string;
  totalCash: string;
}

export function calculateQuoteTotals(
  lines: QuoteTotalsLineInput[],
  globalDiscountType: 'NONE' | 'PERCENT' | 'FIXED' = 'NONE',
  globalDiscountValue: NumericInput = 0
): QuoteTotalsResult {
  let subtotalList = D(0);
  let subtotalCash = D(0);

  for (const line of lines) {
    const qty = D(line.quantity);
    if (qty.lte(0)) throw new Error('La cantidad debe ser mayor a 0.');
    const discPct = D(line.lineDiscountPct ?? 0);
    if (discPct.lt(0) || discPct.gt(100)) {
      throw new Error('El descuento por ítem debe estar entre 0% y 100%.');
    }
    const factor = D(1).minus(discPct.div(100));
    subtotalList = subtotalList.plus(roundMoney(D(line.unitListPrice).mul(qty).mul(factor)));
    subtotalCash = subtotalCash.plus(roundMoney(D(line.unitCashPrice).mul(qty).mul(factor)));
  }

  subtotalList = roundMoney(subtotalList);
  subtotalCash = roundMoney(subtotalCash);

  const gVal = D(globalDiscountValue);
  if (gVal.lt(0)) throw new Error('El descuento global no puede ser negativo.');

  let discList = D(0);
  let discCash = D(0);

  if (globalDiscountType === 'PERCENT') {
    if (gVal.gt(100)) throw new Error('El descuento porcentual no puede superar el 100%.');
    discList = roundMoney(subtotalList.mul(gVal.div(100)));
    discCash = roundMoney(subtotalCash.mul(gVal.div(100)));
  } else if (globalDiscountType === 'FIXED') {
    discList = roundMoney(Decimal.min(gVal, subtotalList));
    discCash = roundMoney(Decimal.min(gVal, subtotalCash));
  }

  return {
    subtotalList: subtotalList.toFixed(2),
    subtotalCash: subtotalCash.toFixed(2),
    discountAmountList: discList.toFixed(2),
    discountAmountCash: discCash.toFixed(2),
    totalList: roundMoney(subtotalList.minus(discList)).toFixed(2),
    totalCash: roundMoney(subtotalCash.minus(discCash)).toFixed(2)
  };
}
