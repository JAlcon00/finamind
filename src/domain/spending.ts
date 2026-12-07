import { inRange } from './dates';
import type { Category, DateRange, FinanceState, Transaction } from './types';

/** Monto con signo: una devolución resta (RN-14). */
export function signedAmount(t: Transaction): number {
  return t.isRefund ? -t.amountCents : t.amountCents;
}

export function txsInRange(txs: Transaction[], range: DateRange): Transaction[] {
  return txs.filter((t) => inRange(t.date, range.start, range.end));
}

export interface BucketSpending {
  fixed: number;
  free: number;
  savings: number;
}

/**
 * RN-06: consumo de cada cubeta en el periodo.
 * - Fijos: gastos de categorías fijas pagados con cuenta + pagos de tarjeta.
 * - Libre: gastos de categorías variables pagados con cuenta.
 * - Ahorro: aportaciones a metas menos retiros.
 * Los cargos con tarjeta no consumen cubeta el día de la compra: se pagan después desde Fijos.
 */
export function bucketSpending(state: FinanceState, range: DateRange): BucketSpending {
  const kind = new Map(state.categories.map((c) => [c.id, c.kind]));
  const out: BucketSpending = { fixed: 0, free: 0, savings: 0 };
  for (const t of txsInRange(state.transactions, range)) {
    const key = bucketOfTx(t, kind);
    if (key) out[key] += key === 'savings' && t.type === 'goal_withdrawal' ? -t.amountCents : signedAmount(t);
  }
  return out;
}

function bucketOfTx(t: Transaction, kind: Map<string, Category['kind']>): keyof BucketSpending | null {
  if (t.type === 'card_payment') return 'fixed';
  if (t.type === 'saving' || t.type === 'goal_withdrawal') return 'savings';
  if (t.type !== 'expense' || t.cardId) return null;
  return kind.get(t.categoryId ?? '') === 'fixed' ? 'fixed' : 'free';
}

export interface CategorySpending {
  categoryId: string;
  name: string;
  color: string;
  amountCents: number;
}

/**
 * Gasto por categoría (RF-61). Incluye cargos con tarjeta y resta devoluciones;
 * los pagos de tarjeta no cuentan para no duplicar (RN-06).
 */
export function spendingByCategory(state: FinanceState, range: DateRange): CategorySpending[] {
  const totals = new Map<string, number>();
  for (const t of txsInRange(state.transactions, range)) {
    if (t.type !== 'expense') continue;
    const k = t.categoryId ?? 'otros';
    totals.set(k, (totals.get(k) ?? 0) + signedAmount(t));
  }
  return [...totals.entries()]
    .map(([categoryId, amountCents]) => {
      const c = state.categories.find((x) => x.id === categoryId);
      return { categoryId, name: c?.name ?? 'Sin categoría', color: c?.color ?? '#94a3b8', amountCents };
    })
    .sort((a, b) => b.amountCents - a.amountCents);
}

export interface PeriodTotals {
  incomeCents: number;
  expenseCents: number;
  savingCents: number;
}

/** Totales registrados en el periodo. El gasto incluye compras con tarjeta. */
export function periodTotals(txs: Transaction[], range: DateRange): PeriodTotals {
  const out: PeriodTotals = { incomeCents: 0, expenseCents: 0, savingCents: 0 };
  for (const t of txsInRange(txs, range)) {
    if (t.type === 'income') out.incomeCents += t.amountCents;
    else if (t.type === 'expense') out.expenseCents += signedAmount(t);
    else if (t.type === 'saving') out.savingCents += t.amountCents;
    else if (t.type === 'goal_withdrawal') out.savingCents -= t.amountCents;
  }
  return out;
}
