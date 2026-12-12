import { addDays, addMonths, daysBetween, dayOf, dateOf, monthIndex, weekdayOf, ymOf } from './dates';
import type { BudgetPeriod, DateRange, ISODate, PeriodSettings } from './types';

export const PERIODS_PER_YEAR: Record<BudgetPeriod, number> = {
  weekly: 52,
  semimonthly: 24,
  monthly: 12,
};

/** Cómo se dice el periodo en palabras de todos los días. */
export const PERIOD_WORD: Record<BudgetPeriod, string> = { weekly: 'semana', semimonthly: 'quincena', monthly: 'mes' };

/** "esta semana", "esta quincena" o "este mes". */
export function thisPeriod(period: BudgetPeriod): string {
  return period === 'monthly' ? 'este mes' : `esta ${PERIOD_WORD[period]}`;
}

/** Día del mes más alto para empezar el periodo: mensual hasta el 28, quincenal hasta el 13 (su otra mitad, el 28). */
export const MAX_START_DAY: Record<Exclude<BudgetPeriod, 'weekly'>, number> = { monthly: 28, semimonthly: 13 };

/** Día en que empieza el periodo mensual o quincenal, dentro de lo permitido. */
export function startDayOf(s: PeriodSettings): number {
  const max = s.period === 'weekly' ? 1 : MAX_START_DAY[s.period];
  return Math.min(max, Math.max(1, Math.floor(s.startDay ?? 1)));
}

/** Mes que empieza el día `day` y contiene `date`: el 5 = del 5 de este mes al 4 del siguiente. */
function monthFrom(date: ISODate, day: number): DateRange {
  const ym = ymOf(date);
  const startYm = dayOf(date) >= day ? ym : addMonths(ym, -1);
  const next = addMonths(startYm, 1);
  return { start: dateOf(startYm.year, startYm.month, day), end: addDays(dateOf(next.year, next.month, day), -1) };
}

/** Quincenas que empiezan el día `day` y el `day + 15` de cada mes. */
function halfFrom(date: ISODate, day: number): DateRange {
  const month = monthFrom(date, day);
  const ym = ymOf(month.start);
  const mid = dateOf(ym.year, ym.month, day + 15);
  return date < mid ? { start: month.start, end: addDays(mid, -1) } : { start: mid, end: month.end };
}

/** Rango del periodo de presupuesto que contiene `date`. */
export function periodOf(date: ISODate, s: PeriodSettings): DateRange {
  if (s.period === 'monthly') return monthFrom(date, startDayOf(s));
  if (s.period === 'semimonthly') return halfFrom(date, startDayOf(s));
  const back = (weekdayOf(date) - s.weekStartsOn + 7) % 7;
  const start = addDays(date, -back);
  return { start, end: addDays(start, 6) };
}

/** Siguiente periodo (o el anterior con n negativo). */
export function shiftPeriod(range: DateRange, n: number, s: PeriodSettings): DateRange {
  let r = range;
  for (let i = 0; i < Math.abs(n); i++) r = periodOf(n > 0 ? addDays(r.end, 1) : addDays(r.start, -1), s);
  return r;
}

/** Número consecutivo del periodo; sirve para contar periodos entre dos fechas. */
export function periodIndex(date: ISODate, s: PeriodSettings): number {
  if (s.period !== 'weekly') {
    const start = periodOf(date, s).start;
    const m = monthIndex(ymOf(start));
    return s.period === 'monthly' ? m : m * 2 + (dayOf(start) > startDayOf(s) ? 1 : 0);
  }
  // 1970-01-04 fue domingo; se cuenta en semanas desde el inicio de semana elegido.
  const epoch = addDays('1970-01-04', s.weekStartsOn);
  return Math.floor(daysBetween(epoch, periodOf(date, s).start) / 7);
}

/**
 * Periodos que quedan antes del periodo que contiene `to` (mínimo 1).
 * Ej.: hoy en diciembre y fecha límite en mayo, mensual → 5 (dic, ene, feb, mar, abr).
 */
export function periodsUntil(from: ISODate, to: ISODate, s: PeriodSettings): number {
  return Math.max(1, periodIndex(to, s) - periodIndex(from, s));
}

/** Fracción transcurrida del periodo en `today` (0 a 1). */
export function elapsedFraction(range: DateRange, today: ISODate): number {
  if (today < range.start) return 0;
  if (today > range.end) return 1;
  return (daysBetween(range.start, today) + 1) / (daysBetween(range.start, range.end) + 1);
}

/** RN-01: equivalente por periodo de un monto que ocurre `timesPerYear` veces al año. */
export function perPeriod(amountCents: number, timesPerYear: number, period: BudgetPeriod): number {
  return Math.round((amountCents * timesPerYear) / PERIODS_PER_YEAR[period]);
}

/** Pasa un monto "por periodo" a otro periodo: $500 a la semana son $2,167 al mes. */
export function convertPerPeriod(amountCents: number, from: BudgetPeriod, to: BudgetPeriod): number {
  return from === to ? amountCents : Math.round((amountCents * PERIODS_PER_YEAR[from]) / PERIODS_PER_YEAR[to]);
}
