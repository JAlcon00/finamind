import { addMonths, dateOf, daysInMonth, ymOf } from './dates';
import { periodTotals } from './spending';
import type { FinanceState, ISODate, Transaction } from './types';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export interface MonthTrend {
  label: string;
  incomeCents: number;
  expenseCents: number;
  savingCents: number;
}

/** FM-19 (RF-64): ingresos, gastos y ahorro de los últimos `months` meses, del más viejo al actual. */
export function monthlyTrend(
  txs: Transaction[],
  today: ISODate,
  months = 6,
  auto: Pick<FinanceState, 'msiPlans' | 'fixedExpenses'> & { transactions?: Transaction[] } = { msiPlans: [], fixedExpenses: [] },
): MonthTrend[] {
  const current = ymOf(today);
  return Array.from({ length: months }, (_, i) => {
    const ym = addMonths(current, i - months + 1);
    const totals = periodTotals(txs, { start: dateOf(ym.year, ym.month, 1), end: dateOf(ym.year, ym.month, daysInMonth(ym.year, ym.month)) }, auto, today);
    return { label: MONTHS[ym.month - 1], ...totals };
  });
}
