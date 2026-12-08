import { computeBudget } from './budget';
import { periodOf, shiftPeriod } from './period';
import type { DateRange, FinanceState, ISODate, Transaction } from './types';

export interface PendingClose {
  range: DateRange;
  leftoverCents: number;
}

/** ¿Hay datos desde antes de que terminara el periodo? Evita preguntar por periodos anteriores a usar la app. */
function usedDuring(state: FinanceState, range: DateRange): boolean {
  return state.incomes.some((i) => i.startDate <= range.end) || state.transactions.some((t) => t.date <= range.end);
}

/**
 * FM-16: si el periodo anterior no se ha cerrado y le sobró Libre, hay que preguntar
 * si el sobrante va a Ahorro o se queda en Libre (RF-33).
 */
export function pendingPeriodClose(state: FinanceState, today: ISODate): PendingClose | null {
  const prev = shiftPeriod(periodOf(today, state.settings), -1, state.settings);
  if (state.periodCloses.some((c) => c.periodStart === prev.start)) return null;
  if (!usedDuring(state, prev)) return null;
  const b = computeBudget(state, prev, prev.end);
  // FM-34: sobrante real = Libre que quedó (ya descontado lo que Fijos gastó de más) + lo que Fijos no necesita guardar.
  const leftoverCents = b.freeAvailableCents + b.fixedExcessCents;
  return leftoverCents > 0 ? { range: prev, leftoverCents } : null;
}

/** RN-12: mandar el sobrante a Ahorro es una aportación con fecha del último día del periodo. */
export function closeToSavingsTx(pending: PendingClose, goalId?: string): Omit<Transaction, 'id'> {
  return { date: pending.range.end, type: 'saving', amountCents: pending.leftoverCents, goalId, description: 'Sobrante de Libre' };
}
