import { computeBudget, type BudgetResult } from './budget';
import { healthScore, type HealthResult } from './health';
import { periodTotals, spendingByCategory, type CategorySpending, type PeriodTotals } from './spending';
import { committedByCategory, startingPoint, type StartingPoint } from './starting-point';
import type { DateRange, FinanceState, ISODate } from './types';
import { weekView, type WeekView } from './week-view';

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
  /** Cifras del onboarding (cuentas, deudas, metas) para que el Inicio no salga en $0 al empezar. */
  start: StartingPoint;
  /** Pagos fijos del periodo por categoría: lo que muestra la dona mientras no hay gastos. */
  committed: CategorySpending[];
  /** Presupuesto por mes: tu parte de "Para gastar" de esta semana. Null si presupuestas por semana o quincena. */
  week: WeekView | null;
}

/** FM-13: todo lo que muestra el dashboard en una sola pasada. */
export function buildDashboard(state: FinanceState, range: DateRange, today: ISODate): Dashboard {
  const budget = computeBudget(state, range, today);
  const byCategory = spendingByCategory(state, range).filter((c) => c.amountCents > 0);
  return {
    range,
    budget,
    health: healthScore(state, range, today),
    totals: periodTotals(state.transactions, range, state, today),
    incomeCents: budget.incomeCents,
    freeAvailableCents: Math.max(0, budget.freeAvailableCents),
    byCategory,
    top5: byCategory.slice(0, 5),
    start: startingPoint(state, range, today),
    committed: committedByCategory(state, range),
    week: state.settings.period === 'monthly' ? weekView(state, budget, today) : null,
  };
}
