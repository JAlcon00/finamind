import { daysBetween, inRange } from './dates';
import { contributionWithYield, dailyEarning, goalEarned, goalRateBp } from './goal-yield';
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
  /** Lo que hay en la meta hoy: lo guardado más los intereses ganados (FM-45). */
  savedCents: number;
  /** FM-45: intereses ganados (aprox.); 0 si la meta no tiene rendimiento. */
  earnedCents: number;
  /** FM-45: tasa anual en puntos base (0 = sin rendimiento). */
  rateBp: number;
  /** FM-45: lo que gana hoy en un día, en centavos con decimales. */
  dailyEarningCents: number;
  /** FM-45: cuánto de lo que falta pone el rendimiento en lugar de tu bolsillo (con fecha límite). */
  yieldHelpCents: number;
  /** FM-45: con lo que ya hay y el rendimiento, llega a la meta sin guardar más. */
  reachesWithYield: boolean;
  remainingCents: number;
  pct: number; // 0-1
  level: number;
  /** RN-10: aportación sugerida por periodo; null sin fecha límite o si ya se cumplió. */
  suggestedPerPeriodCents: number | null;
  periodsLeft: number | null;
}

/**
 * RN-10: (objetivo − ahorrado) ÷ periodos restantes hasta la fecha límite.
 * FM-45: si la meta tiene rendimiento, lo ya ahorrado y cada aportación crecen con interés
 * compuesto diario, así que la aportación sugerida baja.
 */
export function goalProgress(state: FinanceState, goal: Goal, today: ISODate): GoalProgress {
  const rateBp = goalRateBp(goal);
  const earnedCents = goalEarned(goal, state.transactions, today);
  const savedCents = goalSaved(goal, state.transactions) + earnedCents;
  const remainingCents = Math.max(0, goal.targetCents - savedCents);
  const pct = goal.targetCents > 0 ? Math.min(1, Math.max(0, savedCents / goal.targetCents)) : 0;
  const periodsLeft = goal.deadline ? periodsUntil(today, goal.deadline, state.settings) : null;
  const days = goal.deadline ? Math.max(0, daysBetween(today, goal.deadline)) : 0;
  const computed = periodsLeft && remainingCents > 0 ? contributionWithYield(savedCents, goal.targetCents, rateBp, days, periodsLeft) : null;
  const suggestedPerPeriodCents = remainingCents > 0 && goal.contributionCents ? goal.contributionCents : computed || null;
  const yieldHelpCents = rateBp && computed !== null && periodsLeft ? Math.max(0, remainingCents - computed * periodsLeft) : 0;
  return {
    goal,
    savedCents,
    earnedCents,
    rateBp,
    dailyEarningCents: rateBp ? dailyEarning(savedCents, rateBp) : 0,
    yieldHelpCents,
    reachesWithYield: computed === 0,
    remainingCents,
    pct,
    level: progressLevel(pct),
    suggestedPerPeriodCents,
    periodsLeft,
  };
}

/** RF-51: aviso si la suma de aportaciones sugeridas no cabe en Ahorro. */
export function goalsFitInSavings(state: FinanceState, savingsAllocatedCents: number, today: ISODate) {
  const needed = sum(state.goals.map((g) => goalProgress(state, g, today).suggestedPerPeriodCents ?? 0));
  return { neededCents: needed, availableCents: savingsAllocatedCents, missingCents: Math.max(0, needed - savingsAllocatedCents) };
}

/** Aportaciones netas a metas en el periodo. */
export function savedInRange(txs: Transaction[], range: DateRange): number {
  return sum(txs.filter((t) => inRange(t.date, range.start, range.end)).map((t) => (t.type === 'saving' ? t.amountCents : t.type === 'goal_withdrawal' ? -t.amountCents : 0)));
}

/** RN-11: texto de responsabilidad que se confirma antes de retirar. */
export const WITHDRAWAL_WARNING = 'Sacar dinero de tu meta es tu decisión, pero tardarás más en lograrla';

/** FM-17: lo máximo que se puede retirar es lo ahorrado (FM-45: con los intereses ganados hasta `today`). */
export function maxWithdrawal(state: FinanceState, goal: Goal, today?: ISODate): number {
  const earned = today ? goalEarned(goal, state.transactions, today) : 0;
  return Math.max(0, goalSaved(goal, state.transactions) + earned);
}

/** FM-17: aportación antes y después de un retiro para ofrecer recalcular o mantener (RN-11). */
export function withdrawalImpact(state: FinanceState, goal: Goal, amountCents: number, today: ISODate) {
  const before = goalProgress(state, goal, today);
  const after = goalProgress(
    { ...state, transactions: [...state.transactions, { id: '_', date: today, type: 'goal_withdrawal', amountCents, goalId: goal.id }] },
    { ...goal, contributionCents: undefined },
    today,
  );
  return { keepCents: before.suggestedPerPeriodCents, recalculatedCents: after.suggestedPerPeriodCents, pctBefore: before.pct, pctAfter: after.pct };
}
