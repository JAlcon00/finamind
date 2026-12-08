import { cardStatus } from './cards';
import { addDays, inRange } from './dates';
import { fixedReserveForPeriod } from './fixed-expenses';
import { periodIncome } from './income';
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

/** Saldos de tarjeta cuya fecha límite cae en el periodo. */
export function cardPaymentsDue(state: FinanceState, range: DateRange, today: ISODate): number {
  return sum(
    state.cards.map((c) => {
      const s = cardStatus(c, state.transactions, today);
      return inRange(s.paymentDue, range.start, range.end) ? c.statementBalanceCents : 0;
    }),
  );
}

/** Compromisos fijos del periodo: reserva de gastos fijos y mensualidades MSI + pagos de tarjeta que vencen en él. */
export function fixedCommitments(state: FinanceState, range: DateRange, today: ISODate): number {
  return fixedReserveForPeriod(allFixedExpenses(state), range, state.settings) + cardPaymentsDue(state, range, today);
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

  if (sum(active.map((b) => b.pct)) > 100) warnings.push('Los porcentajes de tus cubetas suman más de 100%.');

  let remaining = income;
  const buckets = active.map((b): BucketAllocation => {
    const pctTarget = Math.round((income * b.pct) / 100);
    const covers = b.key === 'fixed' && state.budget.fixedCoversCommitments && commitments > pctTarget;
    const targetCents = covers ? commitments : pctTarget;
    const allocatedCents = Math.max(0, Math.min(targetCents, remaining));
    remaining -= allocatedCents;
    return { key: b.key, label: b.label, pct: b.pct, targetCents, allocatedCents, spentCents: spentOf(b.key, spent), shortfallCents: targetCents - allocatedCents };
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
  const fixedPctTarget = fixed ? Math.round((income * fixed.pct) / 100) : 0;
  const cut = buckets.filter((b) => b.shortfallCents > 0);
  if (fixed && commitments > fixedPctTarget) {
    const where = cut.length ? cut.map((b) => b.label).join(', ') : 'Libre';
    const verb = state.budget.fixedCoversCommitments ? `Se recortó de: ${where}.` : 'Fijos no alcanza a cubrirlos.';
    out.push(`Tus compromisos fijos (${formatMXN(commitments)}) superan el ${fixed.pct}% de Fijos (${formatMXN(fixedPctTarget)}). ${verb}`);
  }
  for (const b of cut) out.push(`A "${b.label}" le faltan ${formatMXN(b.shortfallCents)} en este periodo.`);
  return out;
}
