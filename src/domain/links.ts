import { lastCutoffOn, paymentDueAfter } from './card-cycle';
import { cardStatusIn, txsIncludedUntil, inCapturedBalance, linkedToCapturedCharge, type CardStatus } from './cards';
import { inRange } from './dates';
import { isOneTimePayment } from './fixed-expenses';
import { sum } from './money';
import { msiTransactionIds } from './msi';
import { autoCharges, signedAmount } from './spending';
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
 * Pagos del plan "pagar todo" de la tarjeta que vencen en el periodo. Ya se apartan en Fijos como pagos
 * únicos, así que se restan de lo que la tarjeta pide por su deuda sin presupuestar.
 */
export function cardPlanPaymentsCents(state: FinanceState, cardId: string, range: DateRange): number {
  return sum(state.fixedExpenses.filter((fe) => fe.cardId === cardId && isOneTimePayment(fe) && inRange(fe.anchorDate, range.start, range.end)).map((fe) => fe.amountCents));
}

/** Cargos de la tarjeta que ya salieron de tu presupuesto (compras registradas y cargos automáticos) menos pagos. */
function budgetedBalance(state: FinanceState, card: CreditCard, cutoff: ISODate): number {
  const msi = msiTransactionIds(state.msiPlans);
  const mine = state.transactions.filter((t) => t.cardId === card.id && !msi.has(t.id) && (t.date <= cutoff || linkedToCapturedCharge(card, t)));
  const txs = sum(mine.map((t) => (t.type === 'card_payment' ? -t.amountCents : signedAmount(t))));
  // Un cargo entra al estado si es del ciclo; una mensualidad, si vence en su fecha límite. El cargo de un
  // pago fijo cobrado hasta el día en que capturaste el saldo ya viene en él (y ya gastó Pagos fijos).
  const due = paymentDueAfter(cutoff, card.paymentDay);
  const auto = autoCharges(state, { start: '0000-01-01', end: due }).filter(
    (c) => c.cardId === card.id && (c.installment || c.date <= cutoff || inCapturedBalance(card, c)),
  );
  return txs + sum(auto.map((c) => c.amountCents));
}

/**
 * FM-34: deuda de la tarjeta que no salió de tu presupuesto (lo que debías antes de usar la app,
 * intereses y comisiones). Las compras registradas ya gastaron su cubeta y los cargos automáticos
 * (MSI, gastos fijos con tarjeta) se apartan en Fijos; lo demás del saldo capturado sí hay que apartarlo.
 * Los pagos se aplican primero a esta deuda, como hace el banco con lo más antiguo.
 */
export function cardUnbudgetedDebt(card: CreditCard, state: FinanceState, today: ISODate): number {
  // Desde el día en que capturaste el saldo: lo registrado hasta entonces ya viene en él.
  const cutoff = txsIncludedUntil(card) ?? lastCutoffOn(card.cutoffDay, today);
  // Pagos viejos no inflan la deuda: lo registrado cuenta hasta lo que ya habías apartado.
  const atCutoff = Math.max(0, card.statementBalanceCents - Math.max(0, budgetedBalance(state, card, cutoff)));
  const paidAfter = sum(state.transactions.filter((t) => t.cardId === card.id && t.type === 'card_payment' && t.date > cutoff && t.date <= today).map((t) => t.amountCents));
  return Math.max(0, atCutoff - paidAfter);
}

export interface CardCommitment {
  cardId: string;
  name: string;
  dueDate: ISODate;
  /** Lo que se aparta en Fijos por la tarjeta: su deuda sin presupuestar, hasta el pago elegido. */
  amountCents: number;
  /** Pago planeado al banco (sin intereses, mínimo o monto elegido); informativo. */
  plannedCents: number;
  /** Deuda de la tarjeta que no salió de tu presupuesto. */
  unbudgetedCents: number;
  /** Parte que ya cubren los pagos del plan "pagar todo" de ese periodo. */
  linkedCents: number;
  /** Cuenta desde la que se paga (si está ligada). */
  accountId?: string;
}

/**
 * FM-34: la tarjeta solo entra a Fijos por la deuda que no salió de tu presupuesto. Pagar lo que
 * compraste con ella es una transferencia: cada compra ya gastó su cubeta el día que la hiciste.
 */
export function cardCommitments(state: FinanceState, range: DateRange, today: ISODate): CardCommitment[] {
  return state.cards.flatMap((c) => {
    const s = cardStatusIn(c, state, today);
    if (!inRange(s.paymentDue, range.start, range.end)) return [];
    const plannedCents = cardPlannedPayment(c, s.statementCents);
    const unbudgetedCents = cardUnbudgetedDebt(c, state, today);
    const due = Math.min(plannedCents, unbudgetedCents);
    if (due <= 0) return [];
    const linkedCents = Math.min(due, cardPlanPaymentsCents(state, c.id, range));
    return [
      {
        cardId: c.id,
        name: c.name,
        dueDate: s.paymentDue,
        amountCents: due - linkedCents,
        plannedCents,
        unbudgetedCents,
        linkedCents,
        accountId: cardPayAccount(c, state.accounts)?.id,
      },
    ];
  });
}
