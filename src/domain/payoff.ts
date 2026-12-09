import { computeBudget } from './budget';
import { cardStatus, cardStatusIn } from './cards';
import { addMonths, dateOf, dayOf, ymOf } from './dates';
import { fixedReserveForPeriod, isOneTimePayment } from './fixed-expenses';
import { goalProgress } from './goals';
import { cardUnbudgetedDebt } from './links';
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
 * FM-36: no resta los pagos de planes "pagar todo" ya aceptados (así recalcular no se come a sí mismo)
 * ni la deuda de tarjetas, que es justo lo que se va a planear.
 */
export function payoffAvailablePerMonth(state: FinanceState, today: ISODate): number {
  const range = periodOf(today, state.settings);
  const income = periodIncome(state.incomes, state.transactions, range, state.settings).projected;
  const recurring = allFixedExpenses(state).filter((fe) => !(fe.cardId && isOneTimePayment(fe)));
  const fixed = fixedReserveForPeriod(recurring, range, state.settings);
  const goals = sum(state.goals.map((g) => goalProgress(state, g, today).suggestedPerPeriodCents ?? 0));
  const variable = averageVariableSpending(state, today) ?? computeBudget({ ...state, cards: [] }, range, today).free.allocatedCents;
  const perPeriod = Math.max(0, income - fixed - goals - variable);
  return Math.floor((perPeriod * PERIODS_PER_YEAR[state.settings.period]) / 12);
}

/** IVA que se cobra sobre los intereses de tarjeta en México. */
export const INTEREST_VAT = 0.16;
/** Tope de meses que se simulan: si no se liquida antes, el plan no es viable. */
export const MAX_PAYOFF_MONTHS = 360;

export interface PayoffDebt {
  cardId: string;
  balanceCents: number;
  /** Tasa anual sin IVA en puntos base; 0 si se desconoce. */
  annualRateBp: number;
  minPaymentCents: number;
  firstDue: ISODate;
}

export interface PayoffInstallment {
  date: ISODate;
  amountCents: number;
  /** Intereses con IVA que se generaron ese mes. */
  interestCents: number;
}

export interface PayoffSchedule {
  cardId: string;
  installments: PayoffInstallment[];
  interestCents: number;
}

/** Interés mensual con IVA: saldo × tasa anual ÷ 12 × 1.16. */
export function monthlyInterest(balanceCents: number, annualRateBp: number): number {
  return Math.round(((balanceCents * annualRateBp) / 10000 / 12) * (1 + INTEREST_VAT));
}

function dueOn(firstDue: ISODate, n: number): ISODate {
  const ym = addMonths(ymOf(firstDue), n);
  return dateOf(ym.year, ym.month, dayOf(firstDue));
}

/** Avalancha: primero la tasa más alta; a igual tasa, el saldo menor. */
function byAvalanche(a: PayoffDebt, b: PayoffDebt): number {
  return b.annualRateBp - a.annualRateBp || a.balanceCents - b.balanceCents;
}

export interface PayoffSimulation {
  schedules: PayoffSchedule[];
  /** false si con lo disponible la deuda no baja o no se liquida en MAX_PAYOFF_MONTHS. */
  feasible: boolean;
  /** Cuánto faltó al mes para cubrir los mínimos de todas (0 si alcanza). */
  shortCents: number;
}

/**
 * FM-36: plan para todas las tarjetas con un solo disponible al mes. Cada mes se cobran intereses
 * (con IVA) sobre el saldo que quedó, se paga el mínimo de cada tarjeta y lo que sobra va a la de
 * tasa más alta (método avalancha). El primer pago es en la fecha límite de cada tarjeta.
 */
export function simulatePayoff(debts: PayoffDebt[], availableMonthlyCents: number): PayoffSimulation {
  const balances = new Map(debts.map((d) => [d.cardId, Math.max(0, d.balanceCents)]));
  const schedules = new Map(debts.map((d): [string, PayoffSchedule] => [d.cardId, { cardId: d.cardId, installments: [], interestCents: 0 }]));
  const bal = (d: PayoffDebt) => balances.get(d.cardId) as number;
  const sched = (d: PayoffDebt) => schedules.get(d.cardId) as PayoffSchedule;
  let shortCents = 0;
  for (let n = 0; n < MAX_PAYOFF_MONTHS; n++) {
    const open = debts.filter((d) => bal(d) > 0);
    if (!open.length) return { schedules: [...schedules.values()], feasible: true, shortCents };
    const interest = new Map(open.map((d) => [d.cardId, n === 0 ? 0 : monthlyInterest(bal(d), d.annualRateBp)]));
    for (const d of open) balances.set(d.cardId, bal(d) + (interest.get(d.cardId) as number));
    const pay = new Map(open.map((d) => [d.cardId, Math.min(d.minPaymentCents, bal(d))]));
    const mins = sum([...pay.values()]);
    shortCents = Math.max(shortCents, mins - availableMonthlyCents);
    let left = Math.max(0, availableMonthlyCents - mins);
    for (const d of [...open].sort(byAvalanche)) {
      const extra = Math.min(left, bal(d) - (pay.get(d.cardId) as number));
      pay.set(d.cardId, (pay.get(d.cardId) as number) + extra);
      left -= extra;
    }
    const paid = sum([...pay.values()]);
    if (paid <= sum([...interest.values()])) break;
    for (const d of open) {
      const amount = pay.get(d.cardId) as number;
      balances.set(d.cardId, bal(d) - amount);
      sched(d).interestCents += interest.get(d.cardId) as number;
      if (amount > 0) sched(d).installments.push({ date: dueOn(d.firstDue, n), amountCents: amount, interestCents: interest.get(d.cardId) as number });
    }
  }
  return { schedules: [...schedules.values()], feasible: false, shortCents };
}

export interface PayoffPlan {
  /** Deuda que se planea: la que no salió de tu presupuesto (FM-34). */
  debtCents: number;
  availableMonthlyCents: number;
  installments: PayoffInstallment[];
  interestCents: number;
  /** false si no hay dinero disponible para pagar. */
  feasible: boolean;
  /** La tarjeta no tiene tasa: el plan no puede incluir intereses. */
  missingRate: boolean;
  /** Otras tarjetas con deuda que comparten el mismo disponible. */
  sharedWith: string[];
  shortCents: number;
}

/** Fecha del primer pago: la fecha límite vigente, o la del siguiente corte si ya pasó. */
function firstDueFor(card: CreditCard, state: FinanceState, today: ISODate): ISODate {
  const s = cardStatusIn(card, state, today);
  return s.paymentDue >= today ? s.paymentDue : cardStatus(card, [], s.nextCutoff).paymentDue;
}

/** Deudas de todas las tarjetas que se planean juntas. */
export function payoffDebts(state: FinanceState, today: ISODate): PayoffDebt[] {
  return state.cards
    .map((c) => ({
      cardId: c.id,
      balanceCents: cardUnbudgetedDebt(c, state, today),
      annualRateBp: c.annualRateBp ?? 0,
      minPaymentCents: c.minPaymentCents ?? 0,
      firstDue: firstDueFor(c, state, today),
    }))
    .filter((d) => d.balanceCents > 0);
}

/**
 * Plan para una tarjeta con los datos actuales. Las compras que registraste ya salieron de tu
 * presupuesto y los MSI se cobran solos sin intereses: aquí se planea la deuda que no salió del
 * presupuesto, junto con las demás tarjetas para no prometer el mismo dinero dos veces.
 */
export function payoffPlanForCard(card: CreditCard, state: FinanceState, today: ISODate): PayoffPlan {
  const debts = payoffDebts(state, today);
  const available = payoffAvailablePerMonth(state, today);
  const sim = simulatePayoff(debts, available);
  const mine = sim.schedules.find((x) => x.cardId === card.id) ?? { installments: [], interestCents: 0 };
  return {
    debtCents: debts.find((d) => d.cardId === card.id)?.balanceCents ?? 0,
    availableMonthlyCents: available,
    installments: mine.installments,
    interestCents: mine.interestCents,
    feasible: sim.feasible,
    missingRate: !card.annualRateBp,
    sharedWith: state.cards.filter((c) => c.id !== card.id && debts.some((d) => d.cardId === c.id)).map((c) => c.name),
    shortCents: sim.shortCents,
  };
}

/** Al aceptar el plan, cada pago se agenda como pago único de la tarjeta (un pago por registro). */
export function payoffAsFixedExpenses(plan: PayoffPlan, card: CreditCard, categoryId: string): Omit<FixedExpense, 'id'>[] {
  return plan.installments.map((p, i) => ({
    name: `Pago ${card.name} (${i + 1}/${plan.installments.length})`,
    amountCents: p.amountCents,
    categoryId,
    frequency: 'monthly',
    anchorDate: p.date,
    cardId: card.id,
    endDate: p.date,
    source: 'payoff',
  }));
}
