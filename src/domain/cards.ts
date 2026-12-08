import { lastCutoffOn, paymentDueAfter } from './card-cycle';
import { addMonths, daysBetween, dateOf, ymOf } from './dates';
import { sum } from './money';
import { msiInstallmentsBetween, msiTransactionIds } from './msi';
import type { CreditCard, FinanceState, ISODate, MsiPlan, Transaction } from './types';

export type CardState = 'paid' | 'ok' | 'soon' | 'overdue';

export interface CardStatus {
  card: CreditCard;
  lastCutoff: ISODate;
  nextCutoff: ISODate;
  /** Fecha límite de pago del último corte (RN-07). */
  paymentDue: ISODate;
  /**
   * Saldo del estado de cuenta al último corte: el capturado más los cargos y menos los pagos
   * registrados entre el corte del saldo capturado y el último corte (no se cuentan dos veces).
   */
  statementCents: number;
  daysToCutoff: number;
  daysToPayment: number;
  paidSinceCutoffCents: number;
  pendingToPayCents: number;
  /** Cargos desde el último corte: irán en el siguiente estado de cuenta. */
  currentPeriodChargesCents: number;
  /** Mensualidades MSI que todavía no entran a un estado de cuenta (siguen ocupando línea). */
  msiPendingCents: number;
  /** (saldo por pagar + cargos del periodo + MSI pendientes) ÷ límite. */
  utilization: number;
  state: CardState;
}

/** Días antes de la fecha límite en que la tarjeta pasa a "pronto". */
export const CARD_SOON_DAYS = 5;

export { lastCutoffOn, paymentDueAfter };

function stateOf(pending: number, daysToPayment: number): CardState {
  if (pending <= 0) return 'paid';
  if (daysToPayment < 0) return 'overdue';
  if (daysToPayment <= CARD_SOON_DAYS) return 'soon';
  return 'ok';
}

function signed(t: Transaction): number {
  return t.isRefund ? -t.amountCents : t.amountCents;
}

/** Cargos menos pagos de una tarjeta en (desde, hasta]. Solo cargos y pagos llevan `cardId`. */
function netCharges(txs: Transaction[], from: ISODate, to: ISODate): number {
  const inCycle = txs.filter((t) => t.date > from && t.date <= to);
  return sum(inCycle.map((t) => (t.type === 'card_payment' ? -t.amountCents : signed(t))));
}

/**
 * Saldo al último corte. Lo capturado ya incluye todo lo anterior a su corte; solo se suman
 * movimientos posteriores a ese corte y hasta el último, así una compra vieja no se duplica.
 * Una compra a MSI no entra completa: entra cada mensualidad en el estado de cuenta que la cobra.
 */
export function rolledStatement(card: CreditCard, cardTxs: Transaction[], lastCutoff: ISODate, msiPlans: MsiPlan[] = []): number {
  const from = card.statementCutoff;
  if (!from || from >= lastCutoff) return card.statementBalanceCents;
  const installments = msiInstallmentsBetween(msiPlans, card.id, paymentDueAfter(from, card.paymentDay), paymentDueAfter(lastCutoff, card.paymentDay));
  return Math.max(0, card.statementBalanceCents + netCharges(cardTxs, from, lastCutoff) + installments);
}

/**
 * RF-41: cuenta regresiva, saldo por pagar y uso de línea. `msiPlans` hace que las compras a MSI
 * cuenten por mensualidad y no por el total.
 */
export function cardStatus(card: CreditCard, txs: Transaction[], today: ISODate, msiPlans: MsiPlan[] = []): CardStatus {
  const lastCutoff = lastCutoffOn(card.cutoffDay, today);
  const nym = addMonths(ymOf(lastCutoff), 1);
  const nextCutoff = dateOf(nym.year, nym.month, card.cutoffDay);
  const paymentDue = paymentDueAfter(lastCutoff, card.paymentDay);
  const msiTx = msiTransactionIds(msiPlans);
  const cardTxs = txs.filter((t) => t.cardId === card.id && !msiTx.has(t.id));
  const statementCents = rolledStatement(card, cardTxs, lastCutoff, msiPlans);
  const mine = cardTxs.filter((t) => t.date > lastCutoff && t.date <= today);
  const paidSinceCutoffCents = sum(mine.filter((t) => t.type === 'card_payment').map((t) => t.amountCents));
  const currentPeriodChargesCents = sum(mine.filter((t) => t.type === 'expense').map(signed));
  const pendingToPayCents = Math.max(0, statementCents - paidSinceCutoffCents);
  const msiPendingCents = msiInstallmentsBetween(msiPlans, card.id, paymentDue, '9999-12-31');
  const daysToPayment = daysBetween(today, paymentDue);
  const used = pendingToPayCents + currentPeriodChargesCents + msiPendingCents;
  return {
    card,
    lastCutoff,
    nextCutoff,
    paymentDue,
    statementCents,
    daysToCutoff: daysBetween(today, nextCutoff),
    daysToPayment,
    paidSinceCutoffCents,
    pendingToPayCents,
    currentPeriodChargesCents,
    msiPendingCents,
    utilization: card.creditLimitCents > 0 ? used / card.creditLimitCents : 0,
    state: stateOf(pendingToPayCents, daysToPayment),
  };
}

/** Estado de la tarjeta con todos los datos (movimientos y planes MSI). Úsalo fuera de las pruebas. */
export function cardStatusIn(card: CreditCard, state: Pick<FinanceState, 'transactions' | 'msiPlans'>, today: ISODate): CardStatus {
  return cardStatus(card, state.transactions, today, state.msiPlans);
}
