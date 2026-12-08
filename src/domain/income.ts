import { inRange } from './dates';
import { sum } from './money';
import { perPeriod } from './period';
import { everyNDays, everyNMonths, fixedDaysOfMonth } from './schedule';
import type { DateRange, Income, IncomeFrequency, ISODate, PeriodSettings, Transaction } from './types';

/** RN-01: pagos por año de cada frecuencia. */
export const PAYS_PER_YEAR: Record<IncomeFrequency, number> = {
  weekly: 52,
  biweekly: 26,
  semimonthly: 24,
  monthly: 12,
  annual: 1,
  once: 0,
};

/** Quincenal por defecto: el 15 y el último día del mes (RN-02). */
export const DEFAULT_PAY_DAYS = [15, 31];

/** RN-02: fechas de pago de un ingreso dentro de un rango. */
export function payDatesInRange(inc: Income, range: DateRange): ISODate[] {
  if (!inc.active || inc.startDate > range.end) return [];
  const { start, end } = range;
  switch (inc.frequency) {
    case 'once':
      return inRange(inc.startDate, start, end) ? [inc.startDate] : [];
    case 'weekly':
      return everyNDays(inc.startDate, 7, start, end);
    case 'biweekly':
      return everyNDays(inc.startDate, 14, start, end);
    case 'semimonthly':
      return fixedDaysOfMonth(inc.payDays?.length ? inc.payDays : DEFAULT_PAY_DAYS, inc.startDate, start, end);
    case 'monthly':
      return everyNMonths(inc.startDate, 1, start, end);
    case 'annual':
      return everyNMonths(inc.startDate, 12, start, end);
  }
}

export interface PayEvent {
  date: ISODate;
  incomeId: string;
  name: string;
  amountCents: number;
}

/** Calendario de pagos de todos los ingresos en un rango, ordenado por fecha. */
export function incomeSchedule(incomes: Income[], range: DateRange): PayEvent[] {
  return incomes
    .flatMap((inc) => payDatesInRange(inc, range).map((date) => ({ date, incomeId: inc.id, name: inc.name, amountCents: inc.amountCents })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** RN-01: equivalente de un ingreso fijo en el periodo de presupuesto. */
export function incomePerPeriod(inc: Income, s: PeriodSettings): number {
  return perPeriod(inc.amountCents, PAYS_PER_YEAR[inc.frequency], s.period);
}

/**
 * RN-03: ingreso del periodo = equivalente de fijos + variables realmente recibidos.
 * Los ingresos únicos cuentan solo si su fecha cae en el periodo.
 */
export function periodIncome(incomes: Income[], txs: Transaction[], range: DateRange, s: PeriodSettings) {
  const active = incomes.filter((i) => i.active);
  // Un ingreso cuyo primer pago es posterior al periodo todavía no cuenta.
  const projected = sum(active.filter((i) => i.frequency !== 'once' && i.startDate <= range.end).map((i) => incomePerPeriod(i, s)));
  const once = sum(active.filter((i) => i.frequency === 'once' && inRange(i.startDate, range.start, range.end)).map((i) => i.amountCents));
  // Un cobro ligado a un ingreso borrado o pausado ya no se proyecta: cuenta como variable para no perderlo.
  const projectedIds = new Set(active.map((i) => i.id));
  const isVariable = (t: Transaction) => !t.incomeId || !projectedIds.has(t.incomeId);
  const variable = sum(txs.filter((t) => t.type === 'income' && isVariable(t) && inRange(t.date, range.start, range.end)).map((t) => t.amountCents));
  return { projected: projected + once, variable, total: projected + once + variable };
}
