import { addMonths, daysBetween, dateOf, ymOf } from './dates';
import { sum } from './money';
import type { CreditCard, ISODate, Transaction } from './types';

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
  /** (saldo por pagar + cargos del periodo) ÷ límite. */
  utilization: number;
  state: CardState;
}

/** Días antes de la fecha límite en que la tarjeta pasa a "pronto". */
export const CARD_SOON_DAYS = 5;

/** Último corte en o antes de `today`. */
export function lastCutoffOn(cutoffDay: number, today: ISODate): ISODate {
  const ym = ymOf(today);
  const thisMonth = dateOf(ym.year, ym.month, cutoffDay);
  if (thisMonth <= today) return thisMonth;
  const prev = addMonths(ym, -1);
  return dateOf(prev.year, prev.month, cutoffDay);
}

/** RN-07: la fecha límite es el primer día de pago posterior al corte. */
export function paymentDueAfter(cutoff: ISODate, paymentDay: number): ISODate {
  const ym = ymOf(cutoff);
  const same = dateOf(ym.year, ym.month, paymentDay);
  if (same > cutoff) return same;
  const next = addMonths(ym, 1);
  return dateOf(next.year, next.month, paymentDay);
}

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
 */
export function rolledStatement(card: CreditCard, cardTxs: Transaction[], lastCutoff: ISODate): number {
  const from = card.statementCutoff;
  if (!from || from >= lastCutoff) return card.statementBalanceCents;
  return Math.max(0, card.statementBalanceCents + netCharges(cardTxs, from, lastCutoff));
}

/** RF-41: cuenta regresiva, saldo por pagar y uso de línea. */
export function cardStatus(card: CreditCard, txs: Transaction[], today: ISODate): CardStatus {
  const lastCutoff = lastCutoffOn(card.cutoffDay, today);
  const nym = addMonths(ymOf(lastCutoff), 1);
  const nextCutoff = dateOf(nym.year, nym.month, card.cutoffDay);
  const paymentDue = paymentDueAfter(lastCutoff, card.paymentDay);
  const cardTxs = txs.filter((t) => t.cardId === card.id);
  const statementCents = rolledStatement(card, cardTxs, lastCutoff);
  const mine = cardTxs.filter((t) => t.date > lastCutoff && t.date <= today);
  const paidSinceCutoffCents = sum(mine.filter((t) => t.type === 'card_payment').map((t) => t.amountCents));
  const currentPeriodChargesCents = sum(mine.filter((t) => t.type === 'expense').map(signed));
  const pendingToPayCents = Math.max(0, statementCents - paidSinceCutoffCents);
  const daysToPayment = daysBetween(today, paymentDue);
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
    utilization: card.creditLimitCents > 0 ? (pendingToPayCents + currentPeriodChargesCents) / card.creditLimitCents : 0,
    state: stateOf(pendingToPayCents, daysToPayment),
  };
}
