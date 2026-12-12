import { cardStatusIn, type CardStatus } from './cards';
import { inRange } from './dates';
import { isOneTimePayment } from './fixed-expenses';
import { sum } from './money';
import { cardDebtLedger } from './spending';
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

/**
 * FM-34: deuda de la tarjeta que no salió de tu presupuesto (lo que debías antes de usar la app,
 * intereses y comisiones). Las compras registradas ya gastaron su cubeta y los cargos automáticos
 * (MSI, gastos fijos con tarjeta) se apartan en Fijos; lo demás del saldo capturado sí hay que apartarlo.
 * FM-47: los pagos que la cubren cuentan como gasto (cardDebtLedger reparte cada pago).
 */
export function cardUnbudgetedDebt(card: CreditCard, state: FinanceState, today: ISODate): number {
  const ledger = cardDebtLedger(card, state, today);
  const paid = sum(ledger.payments.filter((p) => p.date <= today).map((p) => p.debtCents));
  return Math.max(0, ledger.introducedCents - paid);
}

/** FM-47: lo que ya pagaste de deuda sin presupuestar en el ciclo (desde, hasta]; ya gastó Fijos. */
function debtPaidBetween(card: CreditCard, state: FinanceState, from: ISODate, to: ISODate): number {
  return sum(
    cardDebtLedger(card, state, to)
      .payments.filter((p) => p.date > from && p.date <= to)
      .map((p) => p.debtCents),
  );
}

export interface CardCommitment {
  cardId: string;
  name: string;
  dueDate: ISODate;
  /** Lo que se aparta en Fijos por la tarjeta: su deuda sin presupuestar, hasta el pago elegido. */
  amountCents: number;
  /** Pago planeado al banco (sin intereses, mínimo o monto elegido); informativo. */
  plannedCents: number;
  /** Deuda de la tarjeta que no salió de tu presupuesto (con lo que ya pagaste de ella en el ciclo). */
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
    // Lo que ya pagaste de esa deuda en el ciclo sigue contando: ese pago gastó Fijos (FM-47).
    const unbudgetedCents = cardUnbudgetedDebt(c, state, today) + debtPaidBetween(c, state, s.lastCutoff, today);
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
