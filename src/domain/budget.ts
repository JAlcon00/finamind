import { addDays } from './dates';
import { fixedReserveForPeriod } from './fixed-expenses';
import { periodIncome } from './income';
import { cardCommitments } from './links';
import { formatMXN, sum } from './money';
import { allFixedExpenses } from './msi';
import { bucketSpending } from './spending';
import type { BucketConfig, BucketKey, DateRange, FinanceState, ISODate } from './types';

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
}

export interface BudgetResult {
  range: DateRange;
  incomeCents: number;
  fixedCommitmentsCents: number;
  /** RN-12: sobrante de Libre del periodo anterior que se quedó en Libre. */
  carryOverCents: number;
  buckets: BucketAllocation[];
  free: BucketAllocation;
  warnings: string[];
}

/** Pagos de tarjeta (sin intereses, mínimo o monto elegido) cuya fecha límite cae en el periodo. */
export function cardPaymentsDue(state: FinanceState, range: DateRange, today: ISODate): number {
  return sum(cardCommitments(state, range, today).map((c) => c.amountCents));
}

/** Compromisos fijos del periodo: reserva de gastos fijos y mensualidades MSI + pagos de tarjeta que vencen en él. */
export function fixedCommitments(state: FinanceState, range: DateRange, today: ISODate): number {
  return fixedReserveForPeriod(allFixedExpenses(state), range, state.settings) + cardPaymentsDue(state, range, today);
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
export function computeBudget(state: FinanceState, range: DateRange, today: ISODate): BudgetResult {
  const income = periodIncome(state.incomes, state.transactions, range, state.settings).total;
  const commitments = fixedCommitments(state, range, today);
  const spent = bucketSpending(state, range);
  const active = enabledBuckets(state.budget.buckets);
  const warnings: string[] = [];

  const demand = bucketsDemand(active, income);
  if (demand.over) {
    const byAmount = active.some((b) => b.amountCents !== undefined);
    warnings.push(byAmount ? `Tus cubetas piden ${Math.round(demand.pct)}% de tu ingreso del periodo.` : 'Los porcentajes de tus cubetas suman más de 100%.');
  }

  let remaining = income;
  const buckets = active.map((b): BucketAllocation => {
    const pctTarget = bucketTargetCents(b, income);
    const covers = b.key === 'fixed' && state.budget.fixedCoversCommitments && commitments > pctTarget;
    const targetCents = covers ? commitments : pctTarget;
    const allocatedCents = Math.max(0, Math.min(targetCents, remaining));
    remaining -= allocatedCents;
    return { key: b.key, label: b.label, pct: bucketPct(b, income), targetCents, allocatedCents, spentCents: spentOf(b.key, spent), shortfallCents: targetCents - allocatedCents };
  });

  const carryOverCents = carryOver(state, range);
  const free: BucketAllocation = {
    key: 'free',
    label: 'Libre',
    pct: income > 0 ? (remaining / income) * 100 : 0,
    targetCents: remaining + carryOverCents,
    allocatedCents: remaining + carryOverCents,
    spentCents: spent.free,
    shortfallCents: 0,
  };

  warnings.push(...budgetWarnings(state, buckets, commitments, income));
  return { range, incomeCents: income, fixedCommitmentsCents: commitments, carryOverCents, buckets, free, warnings };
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
    const where = others.length ? others.map((b) => b.label).join(', ') : 'Libre';
    const verb = state.budget.fixedCoversCommitments ? `Se recortó de: ${where}.` : 'Fijos no alcanza a cubrirlos.';
    const assigned = fixedCfg.amountCents !== undefined ? `lo que asignaste a Fijos (${formatMXN(fixedTarget)})` : `el ${fixed.pct}% de Fijos (${formatMXN(fixedTarget)})`;
    out.push(`Tus compromisos fijos (${formatMXN(commitments)}) superan ${assigned}. ${verb}`);
  }
  for (const b of cut) out.push(`A "${b.label}" le faltan ${formatMXN(b.shortfallCents)} en este periodo.`);
  return out;
}
