import { cardStatusIn, type CardStatus } from './cards';
import { inRange } from './dates';
import { activeFixedExpenses, isOneTimePayment, MONTHS_BETWEEN_PAYMENTS } from './fixed-expenses';
import { sum } from './money';
import { allFixedExpenses } from './msi';
import type { Account, CreditCard, DateRange, FinanceState, Income, ISODate } from './types';

/** Cuenta ligada que todavía existe (una cuenta borrada deja el vínculo sin efecto). */
function linked(accounts: Account[], id: string | undefined): Account | undefined {
  return id ? accounts.find((a) => a.id === id) : undefined;
}

/** Cuenta donde se deposita un ingreso fijo, si la tiene. */
export function incomeAccount(income: Income, accounts: Account[]): Account | undefined {
  return linked(accounts, income.accountId);
}

/** Cuenta desde la que se paga una tarjeta, si la tiene. */
export function cardPayAccount(card: CreditCard, accounts: Account[]): Account | undefined {
  return linked(accounts, card.payFromAccountId);
}

/**
 * Lo que se aparta en Fijos para un estado de cuenta: el saldo completo (sin intereses),
 * el mínimo o el monto elegido. Nunca más que el saldo del estado de cuenta.
 */
export function cardPlannedPayment(card: CreditCard, statementCents = card.statementBalanceCents): number {
  const statement = Math.max(0, statementCents);
  const mode = card.fixedPayment ?? 'no_interest';
  if (mode === 'minimum') return Math.min(card.minPaymentCents ?? statement, statement);
  if (mode === 'custom') return Math.min(card.fixedPaymentCents ?? statement, statement);
  return statement;
}

/** Lo que falta pagar del monto planeado después de los pagos desde el corte. */
export function cardPlannedPending(card: CreditCard, status: Pick<CardStatus, 'paidSinceCutoffCents' | 'statementCents'>): number {
  return Math.max(0, cardPlannedPayment(card, status.statementCents) - status.paidSinceCutoffCents);
}

/**
 * Cargo mensual de los gastos fijos que se pagan con la tarjeta (gym, recargas, MSI, plan para pagar todo).
 * Ya se apartan en Fijos por su cuenta, así que no se vuelven a apartar en el pago de la tarjeta.
 */
export function cardLinkedMonthlyCents(state: FinanceState, cardId: string, range: DateRange): number {
  // Los que empiezan después del periodo todavía no vienen en este estado de cuenta.
  const mine = activeFixedExpenses(allFixedExpenses(state), range).filter((fe) => fe.cardId === cardId && fe.anchorDate <= range.end);
  return Math.round(sum(mine.map((fe) => (isOneTimePayment(fe) ? fe.amountCents : fe.amountCents / MONTHS_BETWEEN_PAYMENTS[fe.frequency]))));
}

export interface CardCommitment {
  cardId: string;
  name: string;
  dueDate: ISODate;
  /** Lo que se aparta en Fijos por el pago de la tarjeta (sin contar sus gastos fijos ligados). */
  amountCents: number;
  /** Pago planeado completo (sin intereses, mínimo o monto elegido). */
  plannedCents: number;
  /** Parte del pago que ya cubren sus gastos fijos ligados. */
  linkedCents: number;
  /** Cuenta desde la que se paga (si está ligada). */
  accountId?: string;
}

/**
 * Pagos de tarjeta que vencen en el periodo, como compromisos de Fijos. Los gastos fijos
 * cargados a la tarjeta se restan para no contarlos dos veces.
 */
export function cardCommitments(state: FinanceState, range: DateRange, today: ISODate): CardCommitment[] {
  return state.cards.flatMap((c) => {
    const s = cardStatusIn(c, state, today);
    if (!inRange(s.paymentDue, range.start, range.end)) return [];
    const plannedCents = cardPlannedPayment(c, s.statementCents);
    if (plannedCents <= 0) return [];
    const linkedCents = Math.min(plannedCents, cardLinkedMonthlyCents(state, c.id, range));
    return [
      { cardId: c.id, name: c.name, dueDate: s.paymentDue, amountCents: plannedCents - linkedCents, plannedCents, linkedCents, accountId: cardPayAccount(c, state.accounts)?.id },
    ];
  });
}
