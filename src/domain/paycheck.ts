import { computeBudget, enabledBuckets, FREE_LABEL, fixedCarryIn, type BudgetResult } from './budget';
import { addDays } from './dates';
import { fixedExpenseSchedule, isOneTimePayment } from './fixed-expenses';
import { incomeSchedule } from './income';
import { cardCommitments } from './links';
import { formatMXN, sum } from './money';
import { allFixedExpenses } from './msi';
import { periodOf } from './period';
import { bucketSpending } from './spending';
import type { BucketKey, DateRange, FinanceState, ISODate } from './types';

/**
 * FM-38: reparto de cada pago. Cada vez que te pagan (semanal, quincenal o mensual) la app te dice
 * cuánto de ESE pago va a cada apartado, con los mismos % o montos del presupuesto (computeBudget),
 * y revisa que lo que vence antes de tu siguiente pago ya esté cubierto. Si no alcanza, sube lo de
 * pagos fijos tomándolo primero de "Para gastar".
 */

/** Hasta dónde se busca un pago hacia atrás o hacia adelante (un ingreso anual cabe). */
const SEARCH_DAYS = 370;

export interface Payday {
  date: ISODate;
  /** Ingresos que caen ese día (normalmente uno: "Sueldo"). */
  names: string[];
  amountCents: number;
}

/** Pagos agrupados por día dentro de un rango. */
export function paydaysInRange(state: FinanceState, range: DateRange): Payday[] {
  const byDate = new Map<ISODate, Payday>();
  for (const e of incomeSchedule(state.incomes, range)) {
    const day = byDate.get(e.date) ?? { date: e.date, names: [], amountCents: 0 };
    day.names.push(e.name);
    day.amountCents += e.amountCents;
    byDate.set(e.date, day);
  }
  return [...byDate.values()];
}

/** El último pago en o antes de `date`. */
export function lastPaydayOn(state: FinanceState, date: ISODate): Payday | null {
  return paydaysInRange(state, { start: addDays(date, -SEARCH_DAYS), end: date }).at(-1) ?? null;
}

/** El primer pago después de `date`. */
export function nextPaydayAfter(state: FinanceState, date: ISODate): Payday | null {
  return paydaysInRange(state, { start: addDays(date, 1), end: addDays(date, SEARCH_DAYS) })[0] ?? null;
}

export interface PaycheckShare {
  key: BucketKey | 'free';
  label: string;
  /** Lo que apartas de este pago. */
  amountCents: number;
  /** Lo que se le sumó (pagos fijos) o quitó (los demás) para cubrir lo que vence antes del siguiente pago. */
  adjustCents: number;
}

export interface PaycheckDue {
  date: ISODate;
  name: string;
  amountCents: number;
  /** fixed: gasto fijo o pago del plan; card_charge: se carga solo a tu tarjeta; card: pago a la tarjeta. */
  kind: 'fixed' | 'card_charge' | 'card';
}

export interface PaycheckPlan {
  payday: Payday;
  /** Siguiente pago (null si ya no hay más programados). */
  next: Payday | null;
  /** Último día que cubre este pago (el día antes del siguiente). */
  until: ISODate;
  /** Apartados en orden de prioridad y al final "Para gastar". Suman exactamente el pago. */
  shares: PaycheckShare[];
  /** Lo que vence desde el día del pago hasta `until`. */
  due: PaycheckDue[];
  dueCents: number;
  /** Lo que ya tenías para pagos fijos más lo que le toca de este pago, antes de ajustar. */
  fixedReadyCents: number;
  /** Lo que se movió a pagos fijos desde los otros apartados. */
  raisedCents: number;
  /** Lo que aún falta para lo que vence aunque se use todo el pago. */
  shortCents: number;
}

/**
 * Parte de un pago para cada apartado, proporcional a lo que el presupuesto le asigna en el periodo
 * (sin lo que Fijos ya traía acumulado). "Para gastar" recibe lo que queda, así suman el pago exacto.
 */
function baseShares(budget: BudgetResult, payCents: number): PaycheckShare[] {
  const income = budget.incomeCents;
  let left = payCents;
  const shares = budget.buckets.map((b): PaycheckShare => {
    const own = b.allocatedCents - b.carryInCents;
    const amountCents = Math.min(left, income > 0 ? Math.round((own * payCents) / income) : 0);
    left -= amountCents;
    return { key: b.key, label: b.label, amountCents, adjustCents: 0 };
  });
  return [...shares, { key: 'free', label: FREE_LABEL, amountCents: left, adjustCents: 0 }];
}

/** Lo que vence entre el pago y el día antes del siguiente: gastos fijos, cargos a tarjeta y pagos de tarjeta. */
export function dueBeforeNextPay(state: FinanceState, window: DateRange, today: ISODate): PaycheckDue[] {
  const fixed = fixedExpenseSchedule(allFixedExpenses(state), window);
  const all = allFixedExpenses(state);
  const kindOf = (id: string): PaycheckDue['kind'] => {
    const fe = all.find((f) => f.id === id);
    return fe?.cardId && !isOneTimePayment(fe) ? 'card_charge' : 'fixed';
  };
  const items: PaycheckDue[] = fixed.map((p) => ({ date: p.date, name: p.name, amountCents: p.amountCents, kind: kindOf(p.fixedExpenseId) }));
  for (const c of cardCommitments(state, window, today)) items.push({ date: c.dueDate, name: `Tarjeta ${c.name}`, amountCents: c.amountCents, kind: 'card' });
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Dinero para pagos fijos que ya tienes el día del pago: lo acumulado de periodos anteriores, más lo
 * que apartaste de los pagos anteriores del mismo periodo y de este, menos lo que ya se usó antes de hoy.
 */
function fixedReady(state: FinanceState, period: DateRange, payday: Payday, budget: BudgetResult): number {
  const fixedOf = (p: Payday) => (baseShares(budget, p.amountCents).find((s) => s.key === 'fixed') as PaycheckShare).amountCents;
  const pays = paydaysInRange(state, { start: period.start, end: payday.date });
  // Si te pagan el primer día del periodo, el rango queda vacío y no hay nada usado.
  const used = bucketSpending(state, { start: period.start, end: addDays(payday.date, -1) }).fixed;
  return fixedCarryIn(state, period) + sum(pays.map(fixedOf)) - used;
}

/** Sube pagos fijos lo que falta, tomándolo de "Para gastar" y luego de los demás apartados (el último en prioridad primero). */
function raiseFixed(shares: PaycheckShare[], missing: number): number {
  const fixed = shares.find((s) => s.key === 'fixed') as PaycheckShare;
  const donors = shares.filter((s) => s.key !== 'fixed').reverse();
  let raised = 0;
  for (const d of donors) {
    const take = Math.min(d.amountCents, missing - raised);
    d.amountCents -= take;
    d.adjustCents -= take;
    raised += take;
  }
  fixed.amountCents += raised;
  fixed.adjustCents += raised;
  return raised;
}

/** FM-38: cómo repartir el pago que cae en `date` (null si ese día no te pagan). */
export function paycheckPlan(state: FinanceState, date: ISODate, today: ISODate): PaycheckPlan | null {
  const payday = paydaysInRange(state, { start: date, end: date })[0];
  if (!payday) return null;
  const next = nextPaydayAfter(state, date);
  const period = periodOf(date, state.settings);
  const until = next ? addDays(next.date, -1) : period.end;
  const budget = computeBudget(state, period, today);
  const shares = baseShares(budget, payday.amountCents);
  const due = dueBeforeNextPay(state, { start: date, end: until }, today);
  const dueCents = sum(due.map((d) => d.amountCents));
  const hasFixed = enabledBuckets(state.budget.buckets).some((b) => b.key === 'fixed');
  const ready = hasFixed ? fixedReady(state, period, payday, budget) : 0;
  const missing = Math.max(0, dueCents - ready);
  const raised = hasFixed && missing > 0 ? raiseFixed(shares, missing) : 0;
  return { payday, next, until, shares, due, dueCents, fixedReadyCents: ready, raisedCents: raised, shortCents: hasFixed ? missing - raised : 0 };
}

/** El pago que estás usando hoy (el último que recibiste) o, si aún no te pagan, el primero que viene. */
export function currentPaycheck(state: FinanceState, today: ISODate): PaycheckPlan | null {
  const payday = lastPaydayOn(state, today) ?? nextPaydayAfter(state, today);
  return payday ? paycheckPlan(state, payday.date, today) : null;
}

/** Explicación corta, en palabras de todos los días, de por qué el reparto cambió o si alcanza. */
export function paycheckNotes(plan: PaycheckPlan): string[] {
  const out: string[] = [];
  if (plan.raisedCents > 0) {
    const from = plan.shares
      .filter((s) => s.adjustCents < 0)
      .reverse()
      .map((s) => `“${s.label}”`)
      .join(' y ');
    out.push(`Aparté ${formatMXN(plan.raisedCents)} más para pagos fijos porque vence algo antes de tu siguiente pago. Lo tomé de ${from}.`);
  }
  if (plan.shortCents > 0) {
    out.push(`Aun con todo este pago te faltan ${formatMXN(plan.shortCents)} para lo que vence. Ve si puedes pagar una parte después o cambiar la fecha.`);
  } else if (plan.dueCents > 0 && plan.raisedCents === 0) {
    out.push('Con lo que ya apartaste te alcanza para lo que vence antes de tu siguiente pago.');
  }
  return out;
}
