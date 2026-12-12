import { lastCutoffOn, paymentDueAfter } from './card-cycle';
import { addDays, addMonths, daysBetween, dateOf, ymOf } from './dates';
import { sum } from './money';
import { msiPlanAsFixedExpense, msiTransactionIds } from './msi';
import { autoCharges, type AutoCharge } from './spending';
import type { CreditCard, DateRange, FinanceState, ISODate, Transaction } from './types';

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
  /** Mensualidades (MSI) que todavía no entran a un estado de cuenta (siguen ocupando línea). */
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

type AutoSource = Pick<FinanceState, 'msiPlans' | 'fixedExpenses'> & { transactions?: Transaction[] };
const NO_AUTO: AutoSource = { msiPlans: [], fixedExpenses: [] };

/** Día hasta el que el saldo capturado ya trae los cargos de pagos fijos: el de la captura o, sin él, su corte. */
export function balanceIncludesUntil(card: CreditCard): ISODate | undefined {
  return card.balanceAsOf ?? card.statementCutoff;
}

/**
 * El cargo de un pago fijo (gym) cobrado hasta el día en que capturaste «¿Cuánto debes hoy?» ya viene
 * en ese saldo: no se suma otra vez. Las mensualidades MSI siguen su propia regla (fecha límite).
 */
export function inCapturedBalance(card: CreditCard, c: Pick<AutoCharge, 'date' | 'installment'>): boolean {
  const until = balanceIncludesUntil(card);
  return !c.installment && !!until && c.date <= until;
}

/** Cargos automáticos de la tarjeta en el rango que todavía no vienen en el saldo capturado. */
function cardAutoCharges(auto: AutoSource, card: CreditCard, range: DateRange): AutoCharge[] {
  return autoCharges(auto, range).filter((c) => c.cardId === card.id && !inCapturedBalance(card, c));
}

/** Un gasto registrado a mano como el cargo de un pago fijo que ya venía en el saldo capturado. */
export function linkedToCapturedCharge(card: CreditCard, t: Transaction): boolean {
  const date = t.autoChargeKey?.split('@')[1];
  return !!date && inCapturedBalance(card, { date, installment: false });
}

/**
 * Cargos automáticos de la tarjeta que entran a los estados de cuenta de los cortes en (desde, hasta]:
 * un cargo (gym) si su fecha cae en esos ciclos; una mensualidad MSI si vence en sus fechas límite.
 */
function autoBetween(auto: AutoSource, card: CreditCard, from: ISODate, to: ISODate): number {
  const dueFrom = paymentDueAfter(from, card.paymentDay);
  const dueTo = paymentDueAfter(to, card.paymentDay);
  const list = cardAutoCharges(auto, card, { start: addDays(from, 1), end: dueTo });
  return sum(list.filter((c) => (c.installment ? c.date > dueFrom : c.date <= to)).map((c) => c.amountCents));
}

/** Mensualidades (MSI) de la tarjeta que vencen después de `after`: aún no entran a un estado de cuenta. */
function installmentsAfter(auto: AutoSource, card: CreditCard, after: ISODate): number {
  const ends = [
    ...auto.msiPlans.filter((p) => p.cardId === card.id).map((p) => msiPlanAsFixedExpense(p).endDate as ISODate),
    ...auto.fixedExpenses.filter((fe) => fe.cardId === card.id && fe.endDate).map((fe) => fe.endDate as ISODate),
  ];
  const last = ends.reduce((a, d) => (d > a ? d : a), after);
  if (last <= after) return 0;
  const list = autoCharges(auto, { start: addDays(after, 1), end: last }).filter((c) => c.cardId === card.id && c.installment);
  return sum(list.map((c) => c.amountCents));
}

/**
 * Saldo al último corte. Lo capturado ya incluye todo lo anterior a su corte; solo se suman
 * movimientos posteriores a ese corte y hasta el último, así una compra vieja no se duplica.
 * Una compra a MSI no entra completa: entra cada mensualidad en el estado de cuenta que la cobra,
 * igual que los cargos automáticos de gastos fijos pagados con la tarjeta.
 */
export function rolledStatement(card: CreditCard, cardTxs: Transaction[], lastCutoff: ISODate, auto: AutoSource = NO_AUTO): number {
  const from = card.statementCutoff;
  if (!from || from >= lastCutoff) return card.statementBalanceCents;
  // Lo registrado hasta el día de la captura ya viene en el saldo capturado.
  const txFrom = maxDate(from, txsIncludedUntil(card));
  const txs = txFrom >= lastCutoff ? 0 : netCharges(cardTxs, txFrom, lastCutoff);
  return Math.max(0, card.statementBalanceCents + txs + autoBetween(auto, card, from, lastCutoff));
}

function maxDate(a: ISODate, b: ISODate | undefined): ISODate {
  return b && b > a ? b : a;
}

/**
 * Último día cuyos movimientos registrados ya vienen en el saldo capturado: el anterior a la captura.
 * Lo que anotas el mismo día que capturas sí cuenta (no sabemos si el banco ya lo trae).
 */
export function txsIncludedUntil(card: CreditCard): ISODate | undefined {
  if (!card.balanceAsOf || !card.statementCutoff || card.balanceAsOf <= card.statementCutoff) return card.statementCutoff;
  return addDays(card.balanceAsOf, -1);
}

/**
 * RF-41: cuenta regresiva, saldo por pagar y uso de línea. `auto` (planes MSI y gastos fijos) hace que
 * las compras a MSI cuenten por mensualidad y que los cargos automáticos entren al saldo.
 */
export function cardStatus(card: CreditCard, txs: Transaction[], today: ISODate, auto: AutoSource = NO_AUTO): CardStatus {
  // Un cargo automático que registraste a mano cuenta por el movimiento, no solo.
  auto = { ...auto, transactions: auto.transactions ?? txs };
  const lastCutoff = lastCutoffOn(card.cutoffDay, today);
  const nym = addMonths(ymOf(lastCutoff), 1);
  const nextCutoff = dateOf(nym.year, nym.month, card.cutoffDay);
  const paymentDue = paymentDueAfter(lastCutoff, card.paymentDay);
  const msiTx = msiTransactionIds(auto.msiPlans);
  const cardTxs = txs.filter((t) => t.cardId === card.id && !msiTx.has(t.id) && !linkedToCapturedCharge(card, t));
  const statementCents = rolledStatement(card, cardTxs, lastCutoff, auto);
  // Si capturaste «¿Cuánto debes hoy?» después del corte, lo anotado antes de ese día ya viene en el saldo.
  // (Así, lo que pagar incluye las compras de antes de la captura: el banco las marca juntas.)
  const countFrom = maxDate(lastCutoff, txsIncludedUntil(card));
  const mine = cardTxs.filter((t) => t.date > countFrom && t.date <= today);
  const paidSinceCutoffCents = sum(mine.filter((t) => t.type === 'card_payment').map((t) => t.amountCents));
  const autoSinceCutoff = cardAutoCharges(auto, card, { start: addDays(lastCutoff, 1), end: today }).filter((c) => !c.installment);
  const currentPeriodChargesCents = sum(mine.filter((t) => t.type === 'expense').map(signed)) + sum(autoSinceCutoff.map((c) => c.amountCents));
  const pendingToPayCents = Math.max(0, statementCents - paidSinceCutoffCents);
  const msiPendingCents = installmentsAfter(auto, card, paymentDue);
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

/** Estado de la tarjeta con todos los datos (movimientos, planes MSI y gastos fijos). Úsalo fuera de las pruebas. */
export function cardStatusIn(card: CreditCard, state: Pick<FinanceState, 'transactions' | 'msiPlans' | 'fixedExpenses'>, today: ISODate): CardStatus {
  return cardStatus(card, state.transactions, today, state);
}

export interface CardConditionsInput {
  creditLimitCents: number;
  cutoffDay: number;
  paymentDay: number;
  /** «¿Cuánto debes hoy?» capturado de nuevo; sin valor, el saldo no cambia. */
  owedTodayCents?: number;
}

/**
 * Cambios al editar las condiciones de la tarjeta. Si vuelves a capturar lo que debes hoy, ese saldo
 * ya trae todo lo registrado hasta hoy (compras, pagos y cargos automáticos): solo se suma lo posterior.
 */
export function cardConditionsPatch(card: CreditCard, input: CardConditionsInput, today: ISODate): Partial<Omit<CreditCard, 'id'>> {
  const patch: Partial<Omit<CreditCard, 'id'>> = {};
  if (input.creditLimitCents !== card.creditLimitCents) patch.creditLimitCents = input.creditLimitCents;
  if (input.cutoffDay !== card.cutoffDay) patch.cutoffDay = input.cutoffDay;
  if (input.paymentDay !== card.paymentDay) patch.paymentDay = input.paymentDay;
  if (input.owedTodayCents !== undefined) {
    patch.statementBalanceCents = input.owedTodayCents;
    patch.statementCutoff = lastCutoffOn(input.cutoffDay, today);
    patch.balanceAsOf = today;
  }
  return patch;
}
