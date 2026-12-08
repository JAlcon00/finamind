import { inRange } from './dates';
import { sum } from './money';
import { periodsUntil } from './period';
import type { DateRange, FinanceState, Goal, ISODate, Transaction } from './types';

/** Niveles de la barra gamificada: 0 a 4 (25, 50, 75 y 100%) (S-03). */
export const GOAL_LEVELS = 4;

export function goalSaved(goal: Goal, txs: Transaction[]): number {
  const mine = txs.filter((t) => t.goalId === goal.id);
  const inCents = sum(mine.filter((t) => t.type === 'saving').map((t) => t.amountCents));
  const outCents = sum(mine.filter((t) => t.type === 'goal_withdrawal').map((t) => t.amountCents));
  return goal.initialCents + inCents - outCents;
}

export function progressLevel(pct: number): number {
  return Math.min(GOAL_LEVELS, Math.floor(pct * GOAL_LEVELS + 1e-9));
}

/** Nivel nuevo si el avance cruzó un umbral hacia arriba (para animación y vibración). */
export function crossedLevel(beforePct: number, afterPct: number): number | null {
  const a = progressLevel(beforePct);
  const b = progressLevel(afterPct);
  return b > a ? b : null;
}

export interface GoalProgress {
  goal: Goal;
  savedCents: number;
  remainingCents: number;
  pct: number; // 0-1
  level: number;
  /** RN-10: aportación sugerida por periodo; null sin fecha límite o si ya se cumplió. */
  suggestedPerPeriodCents: number | null;
  periodsLeft: number | null;
}

/** RN-10: (objetivo − ahorrado) ÷ periodos restantes hasta la fecha límite. */
export function goalProgress(state: FinanceState, goal: Goal, today: ISODate): GoalProgress {
  const savedCents = goalSaved(goal, state.transactions);
  const remainingCents = Math.max(0, goal.targetCents - savedCents);
  const pct = goal.targetCents > 0 ? Math.min(1, Math.max(0, savedCents / goal.targetCents)) : 0;
  const periodsLeft = goal.deadline ? periodsUntil(today, goal.deadline, state.settings) : null;
  const computed = periodsLeft && remainingCents > 0 ? Math.ceil(remainingCents / periodsLeft) : null;
  const suggestedPerPeriodCents = remainingCents > 0 && goal.contributionCents ? goal.contributionCents : computed;
  return { goal, savedCents, remainingCents, pct, level: progressLevel(pct), suggestedPerPeriodCents, periodsLeft };
}

/** RF-51: aviso si la suma de aportaciones sugeridas no cabe en Ahorro. */
export function goalsFitInSavings(state: FinanceState, savingsAllocatedCents: number, today: ISODate) {
  const needed = sum(state.goals.map((g) => goalProgress(state, g, today).suggestedPerPeriodCents ?? 0));
  return { neededCents: needed, availableCents: savingsAllocatedCents, missingCents: Math.max(0, needed - savingsAllocatedCents) };
}

/** Aportaciones netas a metas en el periodo. */
export function savedInRange(txs: Transaction[], range: DateRange): number {
  return sum(
    txs
      .filter((t) => inRange(t.date, range.start, range.end))
      .map((t) => (t.type === 'saving' ? t.amountCents : t.type === 'goal_withdrawal' ? -t.amountCents : 0)),
  );
}

/** RN-11: texto de responsabilidad que se confirma antes de retirar. */
export const WITHDRAWAL_WARNING = 'Retirar de tu meta es bajo tu responsabilidad y retrasa tu objetivo';

/** FM-17: lo máximo que se puede retirar es lo ahorrado. */
export function maxWithdrawal(state: FinanceState, goal: Goal): number {
  return Math.max(0, goalSaved(goal, state.transactions));
}

/** FM-17: aportación antes y después de un retiro para ofrecer recalcular o mantener (RN-11). */
export function withdrawalImpact(state: FinanceState, goal: Goal, amountCents: number, today: ISODate) {
  const before = goalProgress(state, goal, today);
  const after = goalProgress({ ...state, transactions: [...state.transactions, { id: '_', date: today, type: 'goal_withdrawal', amountCents, goalId: goal.id }] }, { ...goal, contributionCents: undefined }, today);
  return { keepCents: before.suggestedPerPeriodCents, recalculatedCents: after.suggestedPerPeriodCents, pctBefore: before.pct, pctAfter: after.pct };
}
