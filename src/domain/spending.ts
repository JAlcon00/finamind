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
  /** Cubetas extra (RF-32), por clave. */
  extra: Record<string, number>;
}

/**
 * RN-06: consumo de cada cubeta en el periodo.
 * - Fijos: gastos de categorías fijas pagados con cuenta + pagos de tarjeta.
 * - Libre: gastos de categorías variables pagados con cuenta.
 * - Ahorro: aportaciones a metas menos retiros.
 * Los cargos con tarjeta no consumen cubeta el día de la compra: se pagan después desde Fijos.
 */
export function bucketSpending(state: FinanceState, range: DateRange): BucketSpending {
  const cats = new Map(state.categories.map((c) => [c.id, c]));
  const out: BucketSpending = { fixed: 0, free: 0, savings: 0, extra: {} };
  for (const t of txsInRange(state.transactions, range)) {
    const key = bucketOfTx(t, cats);
    if (!key) continue;
    const amount = t.type === 'goal_withdrawal' ? -t.amountCents : signedAmount(t);
    if (key === 'fixed' || key === 'free' || key === 'savings') out[key] += amount;
    else out.extra[key] = (out.extra[key] ?? 0) + amount;
  }
  return out;
}

/** Cubeta que consume un movimiento: Fijos, Libre, Ahorro o una cubeta extra de su categoría. */
function bucketOfTx(t: Transaction, cats: Map<string, Category>): string | null {
  if (t.type === 'card_payment') return 'fixed';
  if (t.type === 'saving' || t.type === 'goal_withdrawal') return 'savings';
  if (t.type !== 'expense' || t.cardId) return null;
  const c = cats.get(t.categoryId ?? '');
  if (c?.bucketKey) return c.bucketKey;
  return c?.kind === 'fixed' ? 'fixed' : 'free';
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
