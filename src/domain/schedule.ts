import { addDays, clampDay, daysBetween, dateOf, dayOf, inRange, monthIndex, monthsInRange, ymOf } from './dates';
import type { ISODate } from './types';

/**
 * Fechas que se repiten cada `step` días desde `anchor`, dentro de [start, end].
 * Nunca antes del ancla.
 */
export function everyNDays(anchor: ISODate, step: number, start: ISODate, end: ISODate): ISODate[] {
  let d = anchor;
  if (d < start) d = addDays(anchor, Math.ceil(daysBetween(anchor, start) / step) * step);
  const out: ISODate[] = [];
  for (; d <= end; d = addDays(d, step)) out.push(d);
  return out;
}

/**
 * Fechas que se repiten cada `n` meses desde `anchor`, el mismo día del mes
 * (o el último día si el mes es más corto), dentro de [start, end]. Nunca antes del ancla.
 */
export function everyNMonths(anchor: ISODate, n: number, start: ISODate, end: ISODate): ISODate[] {
  const a = ymOf(anchor);
  const day = dayOf(anchor);
  const out: ISODate[] = [];
  for (const ym of monthsInRange(start, end)) {
    const diff = monthIndex(ym) - monthIndex(a);
    if (diff < 0 || diff % n !== 0) continue;
    const d = dateOf(ym.year, ym.month, day);
    if (inRange(d, start, end)) out.push(d);
  }
  return out;
}

/** Días fijos de cada mes (p. ej. 15 y 31 = último), dentro de [start, end] y desde `from`. */
export function fixedDaysOfMonth(days: number[], from: ISODate, start: ISODate, end: ISODate): ISODate[] {
  const out = new Set<ISODate>();
  for (const ym of monthsInRange(start, end)) {
    for (const day of days) {
      const d = dateOf(ym.year, ym.month, clampDay(ym.year, ym.month, day));
      if (d >= from && inRange(d, start, end)) out.add(d);
    }
  }
  return [...out].sort();
}

