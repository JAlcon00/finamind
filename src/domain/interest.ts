/** IVA que se cobra sobre los intereses de tarjetas y préstamos personales en México. */
export const INTEREST_VAT = 0.16;

/**
 * Interés de un mes: saldo × tasa anual ÷ 12, más IVA (× 1.16). Un crédito hipotecario no paga IVA
 * sobre sus intereses: para él, `vat` es false.
 */
export function monthlyInterest(balanceCents: number, annualRateBp: number, vat = true): number {
  return Math.round(((balanceCents * annualRateBp) / 10000 / 12) * (vat ? 1 + INTEREST_VAT : 1));
}
