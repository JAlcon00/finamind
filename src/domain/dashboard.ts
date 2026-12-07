import { computeBudget, type BudgetResult } from './budget';
import { healthScore, type HealthResult } from './health';
import { periodTotals, spendingByCategory, type CategorySpending, type PeriodTotals } from './spending';
import type { DateRange, FinanceState, ISODate } from './types';

export interface Dashboard {
  range: DateRange;
  budget: BudgetResult;
  health: HealthResult;
  totals: PeriodTotals;
  /** RF-60: ingreso del periodo (proyectado + variable). */
  incomeCents: number;
  /** RF-60: lo que queda de Libre hoy. */
  freeAvailableCents: number;
  /** RF-61: gasto por categoría (solo positivos) y top 5. */
  byCategory: CategorySpending[];
  top5: CategorySpending[];
}

/** FM-13: todo lo que muestra el dashboard en una sola pasada. */
export function buildDashboard(state: FinanceState, range: DateRange, today: ISODate): Dashboard {
  const budget = computeBudget(state, range, today);
  const byCategory = spendingByCategory(state, range).filter((c) => c.amountCents > 0);
  return {
    range,
    budget,
    health: healthScore(state, range, today),
    totals: periodTotals(state.transactions, range),
    incomeCents: budget.incomeCents,
    freeAvailableCents: Math.max(0, budget.free.allocatedCents - budget.free.spentCents),
    byCategory,
    top5: byCategory.slice(0, 5),
  };
}
