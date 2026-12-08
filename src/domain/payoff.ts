import { computeBudget } from './budget';
import { cardStatus, cardStatusIn } from './cards';
import { addMonths, dateOf, dayOf, ymOf } from './dates';
import { fixedReserveForPeriod } from './fixed-expenses';
import { goalProgress } from './goals';
import { periodIncome } from './income';
import { sum } from './money';
import { allFixedExpenses } from './msi';
import { PERIODS_PER_YEAR, periodOf, shiftPeriod } from './period';
import { bucketSpending } from './spending';
import type { CreditCard, FinanceState, FixedExpense, ISODate } from './types';

/**
 * Todo lo que se debe en la tarjeta: saldo por pagar + cargos desde el corte + MSI que aún no entran a un
 * estado de cuenta. La compra a MSI no cuenta como cargo (su mensualidad del estado ya va en el saldo).
 */
export function cardDebt(card: CreditCard, state: FinanceState, today: ISODate) {
  const s = cardStatusIn(card, state, today);
  const msi = s.msiPendingCents;
  return {
    statusCents: s.pendingToPayCents,
    chargesCents: Math.max(0, s.currentPeriodChargesCents),
    msiCents: msi,
    totalCents: s.pendingToPayCents + Math.max(0, s.currentPeriodChargesCents) + msi,
  };
}

/** Promedio de gasto variable (Libre) de los últimos 3 periodos; null si no hay historial. */
export function averageVariableSpending(state: FinanceState, today: ISODate): number | null {
  const current = periodOf(today, state.settings);
  const past = [1, 2, 3].map((n) => bucketSpending(state, shiftPeriod(current, -n, state.settings)).free);
  const withData = past.filter((x) => x > 0);
  return withData.length ? Math.round(sum(withData) / withData.length) : null;
}

/**
 * RN-09: disponible por periodo = ingreso proyectado − gastos fijos − aportación a metas
 * − promedio de gasto variable (o el Libre asignado si no hay historial). Se convierte a mes.
 */
export function payoffAvailablePerMonth(state: FinanceState, today: ISODate): number {
  const range = periodOf(today, state.settings);
  const income = periodIncome(state.incomes, state.transactions, range, state.settings).projected;
  const fixed = fixedReserveForPeriod(allFixedExpenses(state), range, state.settings);
  const goals = sum(state.goals.map((g) => goalProgress(state, g, today).suggestedPerPeriodCents ?? 0));
  const variable = averageVariableSpending(state, today) ?? computeBudget(state, range, today).free.allocatedCents;
  const perPeriod = Math.max(0, income - fixed - goals - variable);
  return Math.floor((perPeriod * PERIODS_PER_YEAR[state.settings.period]) / 12);
}

export interface PayoffPlan {
  debtCents: number;
  availableMonthlyCents: number;
  installments: { date: ISODate; amountCents: number }[];
  /** false si no hay dinero disponible para pagar. */
  feasible: boolean;
}

/**
 * RN-09: si el disponible cubre la deuda, un solo pago; si no, pagos iguales hasta liquidarla,
 * nunca menores al pago mínimo. Las fechas son las fechas límite mensuales desde `firstDue`.
 */
export function buildPayoffPlan(debtCents: number, availableMonthlyCents: number, minPaymentCents: number, firstDue: ISODate): PayoffPlan {
  const base = { debtCents, availableMonthlyCents };
  if (debtCents <= 0) return { ...base, installments: [], feasible: true };
  const pay = Math.max(availableMonthlyCents, minPaymentCents);
  if (pay <= 0) return { ...base, installments: [], feasible: false };
  const n = Math.ceil(debtCents / pay);
  const first = ymOf(firstDue);
  const installments = Array.from({ length: n }, (_, i) => {
    const ym = addMonths(first, i);
    return { date: dateOf(ym.year, ym.month, dayOf(firstDue)), amountCents: i === n - 1 ? debtCents - pay * (n - 1) : pay };
  });
  return { ...base, installments, feasible: true };
}

/** Plan completo para una tarjeta con los datos actuales. */
export function payoffPlanForCard(card: CreditCard, state: FinanceState, today: ISODate): PayoffPlan {
  const s = cardStatusIn(card, state, today);
  const firstDue = s.paymentDue >= today ? s.paymentDue : cardStatus(card, [], s.nextCutoff).paymentDue;
  return buildPayoffPlan(cardDebt(card, state, today).totalCents, payoffAvailablePerMonth(state, today), card.minPaymentCents ?? 0, firstDue);
}

/** Al aceptar el plan, cada pago se agenda como gasto fijo de la tarjeta (un pago por registro). */
export function payoffAsFixedExpenses(plan: PayoffPlan, card: CreditCard, categoryId: string): Omit<FixedExpense, 'id'>[] {
  return plan.installments.map((p, i) => ({
    name: `Pago ${card.name} (${i + 1}/${plan.installments.length})`,
    amountCents: p.amountCents,
    categoryId,
    frequency: 'monthly',
    anchorDate: p.date,
    cardId: card.id,
    endDate: p.date,
  }));
}
