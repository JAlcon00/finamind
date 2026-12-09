import { computeBudget } from './budget';
import { cardStatus, cardStatusIn } from './cards';
import { addMonths, dateOf, dayOf, monthIndex, ymOf } from './dates';
import { fixedReserveForPeriod, fixedSource, isOneTimePayment } from './fixed-expenses';
import { goalProgress } from './goals';
import { cardUnbudgetedDebt } from './links';
import { periodIncome } from './income';
import { loanPaysVat, loanStatus } from './loans';
import { sum } from './money';
import { allFixedExpenses } from './msi';
import { PERIODS_PER_YEAR, periodOf, shiftPeriod } from './period';
import { monthlyInterest } from './interest';
import { bucketSpending } from './spending';
import type { CreditCard, FinanceState, FixedExpense, ISODate, Loan } from './types';

export { INTEREST_VAT, monthlyInterest } from './interest';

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
  return toMonthly(availablePerPeriod(state, today), state);
}

function availablePerPeriod(state: FinanceState, today: ISODate): number {
  const range = periodOf(today, state.settings);
  const income = periodIncome(state.incomes, state.transactions, range, state.settings).projected;
  // FM-40: las mensualidades de préstamos no se restan: el plan las paga como pago mínimo de cada préstamo.
  const recurring = allFixedExpenses(state).filter((fe) => !(fe.cardId && isOneTimePayment(fe)) && fixedSource(fe) !== 'loan');
  const fixed = fixedReserveForPeriod(recurring, range, state.settings);
  const goals = sum(state.goals.map((g) => goalProgress(state, g, today).suggestedPerPeriodCents ?? 0));
  const variable = averageVariableSpending(state, today) ?? computeBudget({ ...state, cards: [] }, range, today).free.allocatedCents;
  return income - fixed - goals - variable;
}

function toMonthly(perPeriodCents: number, state: FinanceState): number {
  return Math.floor((Math.max(0, perPeriodCents) * PERIODS_PER_YEAR[state.settings.period]) / 12);
}

/**
 * Lo disponible para deudas mes a mes (el primero es hoy). Si ya anotaste que te suben (o bajan) el sueldo
 * desde una fecha futura, desde ese mes el plan cuenta con el monto nuevo; lo demás se queda igual.
 */
export function payoffAvailableByMonth(state: FinanceState, today: ISODate): number[] {
  const base = availablePerPeriod(state, today);
  const upcoming = state.incomes.filter((i) => i.active).flatMap((i) => (i.amountChanges ?? []).map((c) => c.from).filter((d) => d > today));
  if (!upcoming.length) return [toMonthly(base, state)];
  const last = upcoming.sort().at(-1) as ISODate;
  const projected = (d: ISODate) => periodIncome(state.incomes, [], periodOf(d, state.settings), state.settings).projected;
  const now = projected(today);
  // Un mes más que el del último cambio, para que su monto ya aplique completo.
  const months = monthIndex(ymOf(last)) - monthIndex(ymOf(today)) + 2;
  return Array.from({ length: months }, (_, n) => toMonthly(base + projected(addMonthsTo(today, n)) - now, state));
}

function addMonthsTo(d: ISODate, n: number): ISODate {
  const ym = addMonths(ymOf(d), n);
  return dateOf(ym.year, ym.month, dayOf(d));
}

/** Tope de meses que se simulan: si no se liquida antes, el plan no es viable. */
export const MAX_PAYOFF_MONTHS = 360;

export interface PayoffDebt {
  /** Id de la tarjeta, o `loan:<id>` para un préstamo. */
  id: string;
  balanceCents: number;
  /** Tasa anual sin IVA en puntos base; 0 si se desconoce. */
  annualRateBp: number;
  minPaymentCents: number;
  firstDue: ISODate;
  /** Los intereses pagan IVA (todo menos crédito hipotecario). Sin valor = sí. */
  vat?: boolean;
}

export interface PayoffInstallment {
  date: ISODate;
  amountCents: number;
  /** Intereses con IVA que se generaron ese mes. */
  interestCents: number;
}

export interface PayoffSchedule {
  /** El mismo `id` de la deuda. */
  id: string;
  installments: PayoffInstallment[];
  interestCents: number;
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
 * FM-36 / FM-40: plan para todas las deudas (tarjetas y préstamos) con un solo disponible al mes. Cada mes se cobran intereses
 * (con IVA) sobre el saldo que quedó, se paga el mínimo de cada tarjeta y lo que sobra va a la de
 * tasa más alta (método avalancha). El primer pago es en la fecha límite de cada tarjeta.
 */
export function simulatePayoff(debts: PayoffDebt[], available: number | number[]): PayoffSimulation {
  // Con una lista, el mes n usa su valor; después del último se repite el último (p. ej. el sueldo nuevo).
  const byMonth = typeof available === 'number' ? [available] : available;
  const balances = new Map(debts.map((d) => [d.id, Math.max(0, d.balanceCents)]));
  const schedules = new Map(debts.map((d): [string, PayoffSchedule] => [d.id, { id: d.id, installments: [], interestCents: 0 }]));
  const bal = (d: PayoffDebt) => balances.get(d.id) as number;
  const sched = (d: PayoffDebt) => schedules.get(d.id) as PayoffSchedule;
  let shortCents = 0;
  for (let n = 0; n < MAX_PAYOFF_MONTHS; n++) {
    const open = debts.filter((d) => bal(d) > 0);
    if (!open.length) return { schedules: [...schedules.values()], feasible: true, shortCents };
    const interest = new Map(open.map((d) => [d.id, n === 0 ? 0 : monthlyInterest(bal(d), d.annualRateBp, d.vat ?? true)]));
    for (const d of open) balances.set(d.id, bal(d) + (interest.get(d.id) as number));
    const pay = new Map(open.map((d) => [d.id, Math.min(d.minPaymentCents, bal(d))]));
    const mins = sum([...pay.values()]);
    const availableMonthlyCents = byMonth[Math.min(n, byMonth.length - 1)];
    shortCents = Math.max(shortCents, mins - availableMonthlyCents);
    let left = Math.max(0, availableMonthlyCents - mins);
    for (const d of [...open].sort(byAvalanche)) {
      const extra = Math.min(left, bal(d) - (pay.get(d.id) as number));
      pay.set(d.id, (pay.get(d.id) as number) + extra);
      left -= extra;
    }
    const paid = sum([...pay.values()]);
    if (paid <= sum([...interest.values()])) break;
    for (const d of open) {
      const amount = pay.get(d.id) as number;
      balances.set(d.id, bal(d) - amount);
      sched(d).interestCents += interest.get(d.id) as number;
      if (amount > 0) sched(d).installments.push({ date: dueOn(d.firstDue, n), amountCents: amount, interestCents: interest.get(d.id) as number });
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

/** Deudas que se planean juntas: lo que no salió del presupuesto en cada tarjeta y lo que debes de cada préstamo. */
export function payoffDebts(state: FinanceState, today: ISODate): PayoffDebt[] {
  const cards = state.cards.map((c) => ({
    id: c.id,
    balanceCents: cardUnbudgetedDebt(c, state, today),
    annualRateBp: c.annualRateBp ?? 0,
    minPaymentCents: c.minPaymentCents ?? 0,
    firstDue: firstDueFor(c, state, today),
  }));
  const loans = state.loans.map((l) => {
    const s = loanStatus(l, today);
    return {
      id: loanDebtId(l.id),
      balanceCents: s.balanceCents,
      annualRateBp: l.annualRateBp ?? 0,
      minPaymentCents: l.paymentCents,
      firstDue: s.next?.date ?? today,
      vat: loanPaysVat(l),
    };
  });
  return [...cards, ...loans].filter((d) => d.balanceCents > 0);
}

/** Id de un préstamo dentro del plan para pagar todo. */
export const loanDebtId = (loanId: string) => `loan:${loanId}`;

/** Nombre de una deuda del plan: la tarjeta o el préstamo. */
function debtNames(state: FinanceState): Map<string, string> {
  return new Map([...state.cards.map((c): [string, string] => [c.id, c.name]), ...state.loans.map((l): [string, string] => [loanDebtId(l.id), l.name])]);
}

/**
 * Plan para una tarjeta con los datos actuales. Las compras que registraste ya salieron de tu
 * presupuesto y los MSI se cobran solos sin intereses: aquí se planea la deuda que no salió del
 * presupuesto, junto con las demás tarjetas para no prometer el mismo dinero dos veces.
 */
export function payoffPlanForCard(card: CreditCard, state: FinanceState, today: ISODate): PayoffPlan {
  const debts = payoffDebts(state, today);
  const byMonth = payoffAvailableByMonth(state, today);
  const available = byMonth[0];
  const sim = simulatePayoff(debts, byMonth);
  const mine = sim.schedules.find((x) => x.id === card.id) ?? { installments: [], interestCents: 0 };
  return {
    debtCents: debts.find((d) => d.id === card.id)?.balanceCents ?? 0,
    availableMonthlyCents: available,
    installments: mine.installments,
    interestCents: mine.interestCents,
    feasible: sim.feasible,
    missingRate: !card.annualRateBp,
    sharedWith: debts.filter((d) => d.id !== card.id).map((d) => debtNames(state).get(d.id) as string),
    shortCents: sim.shortCents,
  };
}

export interface LoanPayoffAdvice {
  /** El plan para todas tus deudas cabe en lo que te alcanza. */
  feasible: boolean;
  /** Pagos del préstamo según el plan (mensualidad + lo que le toque de lo que sobra). */
  installments: PayoffInstallment[];
  interestCents: number;
  /** Lo que te ahorras de intereses contra pagar solo la mensualidad. */
  savedInterestCents: number;
  /** Mensualidades menos que con solo la mensualidad. */
  monthsSaved: number;
  /** Lo que el plan propone pagar de más en la primera mensualidad (abono a capital). */
  extraFirstCents: number;
}

/**
 * FM-40: qué pasa con un préstamo si lo que te alcanza al mes se reparte entre todas tus deudas
 * (primero la que cobra más interés). Se compara contra pagar solo la mensualidad.
 */
export function payoffAdviceForLoan(loan: Loan, state: FinanceState, today: ISODate): LoanPayoffAdvice {
  const sim = simulatePayoff(payoffDebts(state, today), payoffAvailableByMonth(state, today));
  const mine = sim.schedules.find((x) => x.id === loanDebtId(loan.id)) ?? { installments: [], interestCents: 0 };
  const base = loanStatus(loan, today);
  const planned = sim.feasible && base.ends && mine.installments.length > 0;
  return {
    feasible: sim.feasible,
    installments: mine.installments,
    interestCents: mine.interestCents,
    savedInterestCents: planned ? Math.max(0, base.interestLeftCents - mine.interestCents) : 0,
    monthsSaved: planned ? Math.max(0, base.paymentsLeft - mine.installments.length) : 0,
    extraFirstCents: planned ? Math.max(0, mine.installments[0].amountCents - loan.paymentCents) : 0,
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
