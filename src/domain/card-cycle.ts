import { addMonths, dateOf, ymOf } from './dates';
import type { ISODate } from './types';

/** Fechas del ciclo de una tarjeta: cortes y fecha límite (RN-07). Sin dependencias para que cards y msi la compartan. */

/** Último corte en o antes de `today`. */
export function lastCutoffOn(cutoffDay: number, today: ISODate): ISODate {
  const ym = ymOf(today);
  const thisMonth = dateOf(ym.year, ym.month, cutoffDay);
  if (thisMonth <= today) return thisMonth;
  const prev = addMonths(ym, -1);
  return dateOf(prev.year, prev.month, cutoffDay);
}

/** Corte en el que entra una compra: el primero en o después de la fecha de compra. */
export function cutoffOnOrAfter(cutoffDay: number, date: ISODate): ISODate {
  const ym = ymOf(date);
  const same = dateOf(ym.year, ym.month, cutoffDay);
  if (same >= date) return same;
  const next = addMonths(ym, 1);
  return dateOf(next.year, next.month, cutoffDay);
}

/** RN-07: la fecha límite es el primer día de pago posterior al corte. */
export function paymentDueAfter(cutoff: ISODate, paymentDay: number): ISODate {
  const ym = ymOf(cutoff);
  const same = dateOf(ym.year, ym.month, paymentDay);
  if (same > cutoff) return same;
  const next = addMonths(ym, 1);
  return dateOf(next.year, next.month, paymentDay);
}
