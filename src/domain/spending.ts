import { inRange } from './dates';
import { dueDatesInRange, fixedSource } from './fixed-expenses';
import { msiInstallments, msiTransactionIds } from './msi';
import type { Category, DateRange, FinanceState, ISODate, MsiPlan, Transaction } from './types';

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
 * FM-34: cargo automático a una tarjeta que no se registra a mano: cada mensualidad MSI (de una compra
 * o capturada en el onboarding) y cada cargo de un gasto fijo que pagas con la tarjeta (gym, recargas).
 * Cuenta como gasto de Fijos en su fecha y forma parte del saldo de la tarjeta.
 */
export interface AutoCharge {
  /** Identifica este cargo en su fecha: `<gasto fijo o plan MSI>@<fecha>`. */
  key: string;
  /** Nombre del gasto fijo o de la compra a MSI. */
  name: string;
  date: ISODate;
  cardId: string;
  categoryId: string;
  amountCents: number;
  /** true: mensualidad que se cobra en la fecha límite; false: cargo que entra al corte siguiente. */
  installment: boolean;
}

type AutoSource = Pick<FinanceState, 'msiPlans' | 'fixedExpenses'> & { transactions?: Transaction[] };

export const autoChargeKey = (sourceId: string, date: ISODate) => `${sourceId}@${date}`;

/** Cargos automáticos que ya registraste a mano: cuentan por el movimiento, no solos. */
export function registeredChargeKeys(txs: Transaction[] = []): Set<string> {
  return new Set(txs.filter((t) => t.autoChargeKey && t.type === 'expense').map((t) => t.autoChargeKey as string));
}

/** Todos los cargos automáticos del rango, también los que ya registraste a mano. */
export function scheduledAutoCharges(src: Pick<FinanceState, 'msiPlans' | 'fixedExpenses'>, range: DateRange): AutoCharge[] {
  const fromPlans = src.msiPlans.flatMap((p) =>
    msiInstallments(p)
      .filter((i) => inRange(i.date, range.start, range.end))
      .map((i) => ({ key: autoChargeKey(p.id, i.date), name: p.name, date: i.date, cardId: p.cardId, categoryId: p.categoryId, amountCents: i.amountCents, installment: true })),
  );
  // Los pagos del plan "pagar todo" y de un préstamo no son cargos: son pagos a una deuda.
  const charged = src.fixedExpenses.filter((fe) => fe.cardId && (fixedSource(fe) === 'expense' || fixedSource(fe) === 'msi'));
  const fromFixed = charged.flatMap((fe) =>
    dueDatesInRange(fe, range).map((date) => ({
      key: autoChargeKey(fe.id, date),
      name: fe.name,
      date,
      cardId: fe.cardId as string,
      categoryId: fe.categoryId,
      amountCents: fe.amountCents,
      installment: fixedSource(fe) === 'msi',
    })),
  );
  return [...fromPlans, ...fromFixed];
}

/** Cargos automáticos que cuentan solos: los programados menos los que registraste a mano. */
export function autoCharges(src: AutoSource, range: DateRange): AutoCharge[] {
  const registered = registeredChargeKeys(src.transactions);
  return scheduledAutoCharges(src, range).filter((c) => !registered.has(c.key));
}

const sumAuto = (list: AutoCharge[]) => list.reduce((a, c) => a + c.amountCents, 0);

/** Movimientos que cuentan como gasto: todo menos la compra a MSI, que cuenta por mensualidades. */
function countedTxs(txs: Transaction[], plans: MsiPlan[], range: DateRange): Transaction[] {
  const msi = msiTransactionIds(plans);
  return txsInRange(txs, range).filter((t) => !msi.has(t.id));
}

/**
 * RN-06 (FM-34, criterio único): consumo de cada cubeta en el periodo.
 * - Toda compra consume la cubeta de su categoría el día que se hace, con cuenta o con tarjeta.
 * - Una compra a MSI y los gastos fijos que pagas con tarjeta consumen Fijos solos, en su fecha (cargos automáticos).
 * - Pagar la tarjeta es una transferencia: no consume ninguna cubeta (la compra ya contó).
 * - Ahorro: aportaciones a metas menos retiros.
 */
export function bucketSpending(state: FinanceState, range: DateRange): BucketSpending {
  const cats = new Map(state.categories.map((c) => [c.id, c]));
  const out: BucketSpending = { fixed: 0, free: 0, savings: 0, extra: {} };
  for (const t of countedTxs(state.transactions, state.msiPlans, range)) {
    const key = bucketOfTx(t, cats);
    if (!key) continue;
    const amount = t.type === 'goal_withdrawal' ? -t.amountCents : signedAmount(t);
    if (key === 'fixed' || key === 'free' || key === 'savings') out[key] += amount;
    else out.extra[key] = (out.extra[key] ?? 0) + amount;
  }
  out.fixed += sumAuto(autoCharges(state, range));
  return out;
}

/** Cubeta que consume un movimiento: Fijos, Libre, Ahorro o una cubeta extra de su categoría; null si no consume. */
export function bucketOfTx(t: Transaction, cats: Map<string, Category>): string | null {
  if (t.type === 'saving' || t.type === 'goal_withdrawal') return 'savings';
  if (t.type !== 'expense') return null;
  // Un cargo automático registrado a mano sigue siendo pago fijo, como cuando se cobra solo.
  if (t.autoChargeKey) return 'fixed';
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
 * Gasto por categoría (RF-61). Incluye cargos con tarjeta y resta devoluciones; una compra a MSI
 * cuenta por la mensualidad que vence en el rango, igual que los cargos automáticos de gastos fijos. Los pagos de tarjeta no cuentan (RN-06).
 */
export function spendingByCategory(state: FinanceState, range: DateRange): CategorySpending[] {
  const totals = new Map<string, number>();
  const add = (k: string, v: number) => totals.set(k, (totals.get(k) ?? 0) + v);
  for (const t of countedTxs(state.transactions, state.msiPlans, range)) {
    if (t.type === 'expense') add(t.categoryId ?? 'otros', signedAmount(t));
  }
  for (const c of autoCharges(state, range)) add(c.categoryId, c.amountCents);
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

/** Totales registrados en el periodo. El gasto incluye compras con tarjeta y los cargos automáticos que vencen. */
export function periodTotals(txs: Transaction[], range: DateRange, auto: AutoSource = { msiPlans: [], fixedExpenses: [] }): PeriodTotals {
  auto = { ...auto, transactions: auto.transactions ?? txs };
  const out: PeriodTotals = { incomeCents: 0, expenseCents: 0, savingCents: 0 };
  for (const t of countedTxs(txs, auto.msiPlans, range)) {
    if (t.type === 'income') out.incomeCents += t.amountCents;
    else if (t.type === 'expense') out.expenseCents += signedAmount(t);
    else if (t.type === 'saving') out.savingCents += t.amountCents;
    else if (t.type === 'goal_withdrawal') out.savingCents -= t.amountCents;
  }
  out.expenseCents += sumAuto(autoCharges(auto, range));
  return out;
}
