import Decimal from 'decimal.js';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type NumericInput = number | string | Decimal;

export function D(value: NumericInput): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

export function roundMoney(value: NumericInput): Decimal {
  return D(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export type RoundingMode = 'NONE' | 'NEAREST_100' | 'UP_100' | 'UP_500' | 'UP_1000';

export function applyCommercialRounding(value: NumericInput, mode: RoundingMode): Decimal {
  const amount = D(value);
  switch (mode) {
    case 'NEAREST_100':
      return amount.div(100).round().mul(100).toDecimalPlaces(2);
    case 'UP_100':
      return amount.div(100).ceil().mul(100).toDecimalPlaces(2);
    case 'UP_500':
      return amount.div(500).ceil().mul(500).toDecimalPlaces(2);
    case 'UP_1000':
      return amount.div(1000).ceil().mul(1000).toDecimalPlaces(2);
    case 'NONE':
    default:
      return roundMoney(amount);
  }
}

export function formatARS(value: NumericInput): string {
  const num = roundMoney(value).toNumber();
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

export function formatUSD(value: NumericInput): string {
  const num = D(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
  return `u$s ${new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num)}`;
}
