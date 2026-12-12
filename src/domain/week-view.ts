import type { BudgetResult } from './budget';
import { addDays, daysBetween } from './dates';
import { periodOf } from './period';
import { bucketSpending } from './spending';
import type { DateRange, FinanceState, ISODate } from './types';

/**
 * Vista de la semana dentro del presupuesto del mes. El mes manda (ingresos, pagos fijos, tarjeta);
 * la semana es tu parte de "Para gastar": lo que te quedaba al empezar la semana repartido entre los
 * días que faltan del mes. Si esta semana gastas de menos, la siguiente te toca más, y al revés.
 */
export interface WeekView {
  /** La semana, recortada al mes (la del 28 de diciembre termina el 31). */
  range: DateRange;
  /** Lo que te toca gastar esta semana. */
  allowanceCents: number;
  /** Lo que ya gastaste de "Para gastar" esta semana. */
  spentCents: number;
  /** Lo que te queda esta semana (negativo si te pasaste). */
  availableCents: number;
}

export function weekView(state: FinanceState, month: BudgetResult, today: ISODate): WeekView {
  const week = periodOf(today, { period: 'weekly', weekStartsOn: state.settings.weekStartsOn });
  const start = week.start < month.range.start ? month.range.start : week.start;
  const end = week.end > month.range.end ? month.range.end : week.end;
  const before = start > month.range.start ? bucketSpending(state, { start: month.range.start, end: addDays(start, -1) }).free : 0;
  const spentCents = bucketSpending(state, { start, end }).free;
  const left = month.free.allocatedCents - month.fixedOverCents - before;
  const share = (daysBetween(start, end) + 1) / (daysBetween(start, month.range.end) + 1);
  const allowanceCents = Math.max(0, Math.round(left * share));
  return { range: { start, end }, allowanceCents, spentCents, availableCents: allowanceCents - spentCents };
}
