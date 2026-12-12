import { inCapturedBalance, installmentsIncludedUntil, linkedToCapturedCharge, txsIncludedUntil } from './captured-balance';
import { lastCutoffOn } from './card-cycle';
import { inRange } from './dates';
import { dueDatesInRange, fixedSource } from './fixed-expenses';
import { sum } from './money';
import { msiInstallments, msiTransactionIds } from './msi';
import type { Category, CreditCard, DateRange, FinanceState, ISODate, MsiPlan, Transaction } from './types';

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

/** `cards` hace que la parte de un pago de tarjeta que cubre deuda sin presupuestar cuente como gasto (FM-47). */
type AutoSource = Pick<FinanceState, 'msiPlans' | 'fixedExpenses'> & { transactions?: Transaction[]; cards?: CreditCard[] };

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

/** Cargos automáticos del rango que ya llegaron: uno que vence después de `asOf` todavía no es gasto. */
function autoChargesUntil(src: AutoSource, range: DateRange, asOf?: ISODate): AutoCharge[] {
  return autoCharges(src, asOf && asOf < range.end ? { start: range.start, end: asOf } : range);
}

/**
 * FM-47: un pago de tarjeta es gasto solo por la parte que cubre deuda que nunca anotaste como compra
 * (lo que debías antes de usar la app, intereses y comisiones). Lo que paga compras ya anotadas es una
 * transferencia: esas compras contaron como gasto el día que las hiciste.
 */
export interface CardPaymentDebt {
  txId: string;
  cardId: string;
  date: ISODate;
  amountCents: number;
  /** Parte del pago que cubre deuda sin presupuestar: cuenta como gasto (en Fijos). */
  debtCents: number;
}

/** Línea con la que aparece en gastos por categoría la parte de los pagos que cubre deuda de tarjeta. */
export const CARD_DEBT_CATEGORY = { id: 'deuda_tarjeta', name: 'Deuda de tarjetas', color: '#64748b' } as const;

export interface CardDebtLedger {
  /** Deuda sin presupuestar que trajo la tarjeta hasta su corte capturado (vieja, intereses, comisiones). */
  introducedCents: number;
  /** Pagos de la tarjeta, del más viejo al más nuevo, con la parte que fue a esa deuda. */
  payments: CardPaymentDebt[];
}

type LedgerSource = Pick<FinanceState, 'msiPlans' | 'fixedExpenses'> & { transactions: Transaction[] };

/**
 * Reparte cada pago entre lo que compraste con la tarjeta (ya anotado) y la deuda sin presupuestar.
 * - Deuda sin presupuestar = saldo capturado − cargos anotados hasta su corte + pagos hasta su corte.
 * - Un pago hasta el corte paga primero las compras anotadas que ya existían; lo que sobra fue a la deuda vieja.
 * - Un pago después del corte va primero a la deuda sin presupuestar, como hace el banco con lo más antiguo.
 * Nunca cuenta como gasto más que esa deuda, así una compra nunca se cuenta dos veces.
 */
export function cardDebtLedger(card: CreditCard, src: LedgerSource, today: ISODate): CardDebtLedger {
  // Desde el día en que capturaste el saldo: lo anotado antes ya viene en él.
  const cutoff = txsIncludedUntil(card) ?? lastCutoffOn(card.cutoffDay, today);
  const msi = msiTransactionIds(src.msiPlans);
  const mine = src.transactions.filter((t) => t.cardId === card.id && !msi.has(t.id));
  const charges = mine.filter((t) => t.type === 'expense' && (t.date <= cutoff || linkedToCapturedCharge(card, t))).map((t) => ({ date: t.date, amountCents: signedAmount(t) }));
  // Un cargo entra al estado si es del ciclo; una mensualidad, si vence en su fecha límite. El cargo de un
  // pago fijo cobrado hasta el día en que capturaste el saldo ya viene en él (y ya gastó Pagos fijos).
  const due = installmentsIncludedUntil(card, cutoff);
  for (const c of autoCharges(src, { start: '0000-01-01', end: due && due > cutoff ? due : cutoff })) {
    const included = c.installment ? !!due && c.date <= due : c.date <= cutoff || inCapturedBalance(card, c);
    if (c.cardId === card.id && included) charges.push({ date: c.date, amountCents: c.amountCents });
  }
  const payments = mine.filter((t) => t.type === 'card_payment').sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const paidToCutoff = sum(payments.filter((p) => p.date <= cutoff).map((p) => p.amountCents));
  const introducedCents = Math.max(0, card.statementBalanceCents - sum(charges.map((c) => c.amountCents)) + paidToCutoff);

  let debtLeft = introducedCents;
  let budgetedPaid = 0;
  const out = payments.map((p): CardPaymentDebt => {
    let debtCents: number;
    if (p.date <= cutoff) {
      const owed = Math.max(0, sum(charges.filter((c) => c.date <= p.date).map((c) => c.amountCents)) - budgetedPaid);
      debtCents = Math.min(Math.max(0, p.amountCents - owed), debtLeft);
      budgetedPaid += p.amountCents - debtCents;
    } else {
      debtCents = Math.min(p.amountCents, debtLeft);
    }
    debtLeft -= debtCents;
    return { txId: p.id, cardId: card.id, date: p.date, amountCents: p.amountCents, debtCents };
  });
  return { introducedCents, payments: out };
}

/** Pagos de tarjeta del rango que cubren deuda sin presupuestar (la parte que cuenta como gasto). */
export function cardDebtPayments(src: LedgerSource & { cards?: CreditCard[] }, range: DateRange): CardPaymentDebt[] {
  if (!src.cards?.length) return [];
  return src.cards.flatMap((c) => cardDebtLedger(c, src, range.end).payments.filter((p) => p.debtCents > 0 && inRange(p.date, range.start, range.end)));
}

/** Parte de cada pago de tarjeta que cuenta como gasto, por id del movimiento. */
export function cardPaymentDebtById(state: Pick<FinanceState, 'cards' | 'transactions' | 'msiPlans' | 'fixedExpenses'>, today: ISODate): Map<string, number> {
  return new Map(state.cards.flatMap((c) => cardDebtLedger(c, state, today).payments.map((p) => [p.txId, p.debtCents] as const)));
}

const sumDebt = (list: CardPaymentDebt[]) => list.reduce((a, p) => a + p.debtCents, 0);

/** Movimientos que cuentan como gasto: todo menos la compra a MSI, que cuenta por mensualidades. */
function countedTxs(txs: Transaction[], plans: MsiPlan[], range: DateRange): Transaction[] {
  const msi = msiTransactionIds(plans);
  return txsInRange(txs, range).filter((t) => !msi.has(t.id));
}

/**
 * RN-06 (FM-34, criterio único): consumo de cada cubeta en el periodo.
 * - Toda compra consume la cubeta de su categoría el día que se hace, con cuenta o con tarjeta.
 * - Una compra a MSI y los gastos fijos que pagas con tarjeta consumen Fijos solos, en su fecha (cargos automáticos).
 *   Con `asOf` (hoy), los que vencen después todavía no cuentan: la mensualidad del 25 no es gasto el día 12.
 * - Pagar la tarjeta es una transferencia: no consume ninguna cubeta (la compra ya contó), salvo la parte
 *   que cubre deuda sin presupuestar (de antes de la app, intereses, comisiones): esa gasta Fijos (FM-47).
 * - Ahorro: aportaciones a metas menos retiros.
 */
export function bucketSpending(state: FinanceState, range: DateRange, asOf?: ISODate): BucketSpending {
  const cats = new Map(state.categories.map((c) => [c.id, c]));
  const out: BucketSpending = { fixed: 0, free: 0, savings: 0, extra: {} };
  for (const t of countedTxs(state.transactions, state.msiPlans, range)) {
    const key = bucketOfTx(t, cats);
    if (!key) continue;
    const amount = t.type === 'goal_withdrawal' ? -t.amountCents : signedAmount(t);
    if (key === 'fixed' || key === 'free' || key === 'savings') out[key] += amount;
    else out.extra[key] = (out.extra[key] ?? 0) + amount;
  }
  out.fixed += sumAuto(autoChargesUntil(state, range, asOf)) + sumDebt(cardDebtPayments(state, range));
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
 * cuenta por la mensualidad que vence en el rango, igual que los cargos automáticos de gastos fijos. Los pagos de tarjeta no cuentan (RN-06),
 * salvo la parte que cubre deuda sin presupuestar, que aparece como «Deuda de tarjetas» (FM-47).
 */
export function spendingByCategory(state: FinanceState, range: DateRange): CategorySpending[] {
  const totals = new Map<string, number>();
  const add = (k: string, v: number) => totals.set(k, (totals.get(k) ?? 0) + v);
  for (const t of countedTxs(state.transactions, state.msiPlans, range)) {
    if (t.type === 'expense') add(t.categoryId ?? 'otros', signedAmount(t));
  }
  for (const c of autoCharges(state, range)) add(c.categoryId, c.amountCents);
  const debt = sumDebt(cardDebtPayments(state, range));
  if (debt) add(CARD_DEBT_CATEGORY.id, debt);
  return [...totals.entries()]
    .map(([categoryId, amountCents]) => {
      const c = state.categories.find((x) => x.id === categoryId);
      if (!c && categoryId === CARD_DEBT_CATEGORY.id) return { categoryId, name: CARD_DEBT_CATEGORY.name, color: CARD_DEBT_CATEGORY.color, amountCents };
      return { categoryId, name: c?.name ?? 'Sin categoría', color: c?.color ?? '#94a3b8', amountCents };
    })
    .sort((a, b) => b.amountCents - a.amountCents);
}

export interface PeriodTotals {
  incomeCents: number;
  expenseCents: number;
  savingCents: number;
}

/**
 * Totales registrados en el periodo. El gasto incluye compras con tarjeta, los cargos automáticos que vencen
 * (con `asOf`, solo los que ya llegaron) y, si `auto` trae las tarjetas, la parte de cada pago de tarjeta que cubre deuda sin presupuestar (FM-47).
 */
export function periodTotals(txs: Transaction[], range: DateRange, auto: AutoSource = { msiPlans: [], fixedExpenses: [] }, asOf?: ISODate): PeriodTotals {
  const src = { ...auto, transactions: auto.transactions ?? txs };
  const out: PeriodTotals = { incomeCents: 0, expenseCents: 0, savingCents: 0 };
  for (const t of countedTxs(txs, src.msiPlans, range)) {
    if (t.type === 'income') out.incomeCents += t.amountCents;
    else if (t.type === 'expense') out.expenseCents += signedAmount(t);
    else if (t.type === 'saving') out.savingCents += t.amountCents;
    else if (t.type === 'goal_withdrawal') out.savingCents -= t.amountCents;
  }
  out.expenseCents += sumAuto(autoChargesUntil(src, range, asOf)) + sumDebt(cardDebtPayments(src, range));
  return out;
}
