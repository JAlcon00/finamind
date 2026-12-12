import { addDays } from './dates';
import { activeFixedExpenses, dueDatesInRange, fixedReserveForPeriod, isOneTimePayment } from './fixed-expenses';
import { periodIncome } from './income';
import { cardCommitments } from './links';
import { formatMXN, sum } from './money';
import { fundedWindow } from './month-funding';
import { allFixedExpenses } from './msi';
import { shiftPeriod, thisPeriod } from './period';
import { bucketSpending } from './spending';
import type { BucketConfig, BucketKey, DateRange, FinanceState, FixedExpense, ISODate } from './types';

/** Nombre del apartado que recibe lo que sobra (antes "Libre"). */
export const FREE_LABEL = 'Para gastar';

export interface BucketAllocation {
  key: BucketKey | 'free';
  label: string;
  pct: number;
  /** Lo que pide la cubeta. */
  targetCents: number;
  /** Lo que realmente alcanza según la prioridad. */
  allocatedCents: number;
  spentCents: number;
  shortfallCents: number;
  /** FM-34: solo Fijos. Apartado que se acumuló en periodos anteriores (ya incluido en `allocatedCents`). */
  carryInCents: number;
}

export interface BudgetResult {
  range: DateRange;
  incomeCents: number;
  fixedCommitmentsCents: number;
  /** RN-12: sobrante de Libre del periodo anterior que se quedó en Libre. */
  carryOverCents: number;
  buckets: BucketAllocation[];
  free: BucketAllocation;
  /** FM-34: lo que Fijos gastó de más sobre lo asignado y lo acumulado (salió de Libre). */
  fixedOverCents: number;
  /** FM-34: lo que Fijos guarda para el siguiente periodo (hasta su tope). */
  fixedCarryOutCents: number;
  /** FM-34: lo que no se usó de Fijos y pasa de su tope: vuelve como sobrante. */
  fixedExcessCents: number;
  /** Libre que de verdad queda: asignado − gastado − lo que Fijos gastó de más. */
  freeAvailableCents: number;
  warnings: string[];
}

/**
 * Días cuyos pagos de tarjeta se apartan en el periodo. Por mes, incluye los que vencen antes de tu
 * primer pago del mes siguiente (la tarjeta del 1 de enero sale de lo de diciembre).
 */
export function cardDueWindow(state: FinanceState, range: DateRange): DateRange {
  return state.settings.period === 'monthly' ? fundedWindow(state, range) : range;
}

/** Pagos de tarjeta (sin intereses, mínimo o monto elegido) que se pagan con el dinero del periodo. */
export function cardPaymentsDue(state: FinanceState, range: DateRange, today: ISODate): number {
  return sum(cardCommitments(state, cardDueWindow(state, range), today).map((c) => c.amountCents));
}

/**
 * Gastos fijos que el periodo aparta. Por mes, uno con fin (MSI, préstamo) solo se aparta en los meses
 * que pagan alguna de sus mensualidades: la del 1 de febrero sale de enero, así que febrero ya no la aparta
 * (un iPhone a 2 pagos se aparta 2 veces, no 3).
 */
function reservedFixedExpenses(state: FinanceState, range: DateRange): FixedExpense[] {
  const all = allFixedExpenses(state);
  if (state.settings.period !== 'monthly') return all;
  const window = fundedWindow(state, range);
  return all.filter((fe) => !fe.endDate || isOneTimePayment(fe) || dueDatesInRange(fe, window).length > 0);
}

/** Compromisos fijos del periodo: reserva de gastos fijos y mensualidades MSI + pagos de tarjeta que vencen en él. */
export function fixedCommitments(state: FinanceState, range: DateRange, today: ISODate): number {
  return fixedReserveForPeriod(reservedFixedExpenses(state, range), range, state.settings) + cardPaymentsDue(state, range, today);
}

/** Lo que pide una cubeta en el periodo: su monto fijo o su % del ingreso. */
export function bucketTargetCents(b: BucketConfig, incomeCents: number): number {
  return b.amountCents !== undefined ? b.amountCents : Math.round((incomeCents * b.pct) / 100);
}

/** % del ingreso que representa una cubeta; si se capturó en pesos, su equivalente. */
export function bucketPct(b: BucketConfig, incomeCents: number): number {
  if (b.amountCents === undefined) return b.pct;
  return incomeCents > 0 ? (b.amountCents / incomeCents) * 100 : 0;
}

/** Cuánto piden en total las cubetas activas y si rebasa el ingreso. */
export function bucketsDemand(buckets: BucketConfig[], incomeCents: number): { pct: number; over: boolean } {
  const active = buckets.filter((b) => b.enabled);
  const pct = sum(active.map((b) => bucketPct(b, incomeCents)));
  const byAmount = active.some((b) => b.amountCents !== undefined);
  return { pct, over: byAmount ? sum(active.map((b) => bucketTargetCents(b, incomeCents))) > incomeCents : pct > 100 };
}

/** Captura en pesos: guarda el monto y deja el % entero equivalente como respaldo. */
export function withBucketAmount(b: BucketConfig, amountCents: number, incomeCents: number): BucketConfig {
  const amount = Math.max(0, Math.round(amountCents));
  const pct = incomeCents > 0 ? Math.min(100, Math.round((amount / incomeCents) * 100)) : b.pct;
  return { ...b, amountCents: amount, pct };
}

/** Captura en %: quita el monto fijo. */
export function withBucketPct(b: BucketConfig, pct: number): BucketConfig {
  const { amountCents: _drop, ...rest } = b;
  return { ...rest, pct };
}

export function enabledBuckets(buckets: BucketConfig[]): BucketConfig[] {
  return buckets.filter((b) => b.enabled).sort((a, b) => a.priority - b.priority);
}

function spentOf(key: BucketKey, spent: ReturnType<typeof bucketSpending>): number {
  if (key === 'fixed') return spent.fixed;
  if (key === 'savings') return spent.savings;
  return spent.extra[key] ?? 0;
}

/**
 * RN-05: las cubetas se atienden por prioridad hasta agotar el ingreso y Libre recibe el residual.
 * Si los compromisos superan el % de Fijos, Fijos toma el monto real y se avisa dónde se recortó.
 * Una cubeta desactivada no pide nada, así que su % pasa a Libre.
 */
function allocate(state: FinanceState, range: DateRange, today: ISODate) {
  const income = periodIncome(state.incomes, state.transactions, range, state.settings).total;
  const commitments = fixedCommitments(state, range, today);
  const spent = bucketSpending(state, range, today);
  const active = enabledBuckets(state.budget.buckets);
  let remaining = income;
  const buckets = active.map((b): BucketAllocation => {
    const pctTarget = bucketTargetCents(b, income);
    const covers = b.key === 'fixed' && state.budget.fixedCoversCommitments && commitments > pctTarget;
    const targetCents = covers ? commitments : pctTarget;
    const allocatedCents = Math.max(0, Math.min(targetCents, remaining));
    remaining -= allocatedCents;
    return {
      key: b.key,
      label: b.label,
      pct: bucketPct(b, income),
      targetCents,
      allocatedCents,
      spentCents: spentOf(b.key, spent),
      shortfallCents: targetCents - allocatedCents,
      carryInCents: 0,
    };
  });
  return { income, commitments, spent, active, buckets, remaining };
}

/**
 * FM-34: tope del apartado de Fijos = un pago completo de cada gasto fijo vigente. Es lo máximo que
 * hace falta juntar (justo antes de que venzan todos); lo que pase de ahí vuelve como sobrante.
 */
export function fixedCarryCap(state: FinanceState, range: DateRange): number {
  return sum(activeFixedExpenses(allFixedExpenses(state), range).map((fe) => fe.amountCents));
}

interface FixedFlow {
  carryOut: number;
  over: number;
  excess: number;
}

function fixedFlow(state: FinanceState, range: DateRange, carryIn: number, fixed: BucketAllocation | undefined): FixedFlow {
  const available = carryIn + (fixed?.allocatedCents ?? 0);
  const spent = fixed?.spentCents ?? 0;
  const left = available - spent;
  const cap = fixed ? fixedCarryCap(state, range) : 0;
  return { carryOut: Math.min(Math.max(0, left), cap), over: Math.max(0, -left), excess: Math.max(0, left - cap) };
}

/** Periodos que se revisan hacia atrás para acumular el apartado de Fijos (dos años semanales). */
const MAX_CARRY_PERIODS = 104;
const carryCache = new WeakMap<FinanceState, Map<string, number>>();

/**
 * Primer movimiento registrado: antes de eso no usabas la app y no hay nada que acumular
 * (la fecha de inicio de un sueldo puede ser de mucho antes).
 */
function firstDataDate(state: FinanceState): ISODate | null {
  const dates = state.transactions.map((t) => t.date);
  return dates.length ? dates.reduce((a, d) => (d < a ? d : a)) : null;
}

/**
 * FM-34: apartado de Fijos que llega a `range`: lo que sobró de Fijos en cada periodo anterior
 * (asignado − gastado), sin pasar del tope. Si un periodo gastó de más, ese periodo empieza el siguiente en 0.
 */
export function fixedCarryIn(state: FinanceState, range: DateRange): number {
  const cache = carryCache.get(state) ?? new Map<string, number>();
  carryCache.set(state, cache);
  const hit = cache.get(range.start);
  if (hit !== undefined) return hit;
  const first = firstDataDate(state);
  const fixedOn = state.budget.buckets.some((b) => b.key === 'fixed' && b.enabled);
  let carry = 0;
  if (first && fixedOn && first < range.start) {
    const periods: DateRange[] = [];
    for (let p = shiftPeriod(range, -1, state.settings); p.end >= first && periods.length < MAX_CARRY_PERIODS; p = shiftPeriod(p, -1, state.settings)) periods.unshift(p);
    for (const p of periods) {
      const cached = cache.get(addDays(p.end, 1));
      if (cached !== undefined) {
        carry = cached;
        continue;
      }
      const fixed = allocate(state, p, p.end).buckets.find((b) => b.key === 'fixed');
      carry = fixedFlow(state, p, carry, fixed).carryOut;
      cache.set(addDays(p.end, 1), carry);
    }
  }
  cache.set(range.start, carry);
  return carry;
}

export function computeBudget(state: FinanceState, range: DateRange, today: ISODate): BudgetResult {
  const { income, commitments, spent, active, buckets: raw, remaining } = allocate(state, range, today);
  const warnings: string[] = [];

  const demand = bucketsDemand(active, income);
  if (demand.over) {
    const byAmount = active.some((b) => b.amountCents !== undefined);
    warnings.push(
      byAmount ? `Tus apartados piden ${Math.round(demand.pct)}% de lo que ganas ${thisPeriod(state.settings.period)}.` : 'Tus apartados suman más de 100% de lo que ganas.',
    );
  }

  const carryIn = fixedCarryIn(state, range);
  const buckets = raw.map((b) => (b.key === 'fixed' ? { ...b, allocatedCents: b.allocatedCents + carryIn, carryInCents: carryIn } : b));
  const flow = fixedFlow(
    state,
    range,
    carryIn,
    raw.find((b) => b.key === 'fixed'),
  );

  const carryOverCents = carryOver(state, range);
  const free: BucketAllocation = {
    key: 'free',
    label: FREE_LABEL,
    pct: income > 0 ? (remaining / income) * 100 : 0,
    targetCents: remaining + carryOverCents,
    allocatedCents: remaining + carryOverCents,
    spentCents: spent.free,
    shortfallCents: 0,
    carryInCents: 0,
  };

  warnings.push(...budgetWarnings(state, buckets, commitments, income));
  if (flow.over > 0) warnings.push(`Tus pagos fijos costaron ${formatMXN(flow.over)} más de lo que apartaste; lo tomé de “${FREE_LABEL}”.`);
  return {
    range,
    incomeCents: income,
    fixedCommitmentsCents: commitments,
    carryOverCents,
    buckets,
    free,
    fixedOverCents: flow.over,
    fixedCarryOutCents: flow.carryOut,
    fixedExcessCents: flow.excess,
    freeAvailableCents: free.allocatedCents - free.spentCents - flow.over,
    warnings,
  };
}

/** RN-12: lo que se dejó en Libre al cerrar el periodo inmediato anterior. */
export function carryOver(state: FinanceState, range: DateRange): number {
  const prevEnd = addDays(range.start, -1);
  return sum(state.periodCloses.filter((c) => c.destination === 'free' && c.periodEnd === prevEnd).map((c) => c.leftoverCents));
}

function budgetWarnings(state: FinanceState, buckets: BucketAllocation[], commitments: number, income: number): string[] {
  const out: string[] = [];
  const fixed = buckets.find((b) => b.key === 'fixed');
  const fixedCfg = state.budget.buckets.find((b) => b.key === 'fixed');
  const fixedTarget = fixedCfg ? bucketTargetCents(fixedCfg, income) : 0;
  const cut = buckets.filter((b) => b.shortfallCents > 0);
  if (fixed && fixedCfg && commitments > fixedTarget) {
    // Fijos no se recorta a sí mismo: se nombran las otras cubetas que cedieron.
    const others = cut.filter((b) => b.key !== 'fixed');
    const where = others.length ? others.map((b) => b.label).join(', ') : FREE_LABEL;
    const verb = state.budget.fixedCoversCommitments ? `Lo tomé de: ${where}.` : 'Lo que apartaste no alcanza para pagarlos.';
    const assigned =
      fixedCfg.amountCents !== undefined ? `lo que apartaste para ellos (${formatMXN(fixedTarget)})` : `el ${fixed.pct}% que apartaste para ellos (${formatMXN(fixedTarget)})`;
    out.push(`Tus pagos fijos (${formatMXN(commitments)}) son más que ${assigned}. ${verb}`);
  }
  for (const b of cut) out.push(`A “${b.label}” le faltan ${formatMXN(b.shortfallCents)} ${thisPeriod(state.settings.period)}.`);
  return out;
}
