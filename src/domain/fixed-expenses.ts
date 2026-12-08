import { addMonths, dateOf, dayOf, inRange, ymOf } from './dates';
import { sum } from './money';
import { perPeriod } from './period';
import { everyNMonths } from './schedule';
import type { DateRange, FixedExpense, FixedFrequency, ISODate, PeriodSettings } from './types';

export const MONTHS_BETWEEN_PAYMENTS: Record<FixedFrequency, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

/** Fechas reales de pago de un gasto fijo dentro de un rango (RF-23). */
export function dueDatesInRange(fe: FixedExpense, range: DateRange): ISODate[] {
  const end = fe.endDate && fe.endDate < range.end ? fe.endDate : range.end;
  if (end < range.start) return [];
  return everyNMonths(fe.anchorDate, MONTHS_BETWEEN_PAYMENTS[fe.frequency], range.start, end);
}

/**
 * RN-04: lo que se reserva por periodo para un gasto fijo.
 * Bimestral de $1,200 en periodo mensual → $600; anual de $12,000 semanal → $230.77.
 */
export function reservePerPeriod(fe: FixedExpense, s: PeriodSettings): number {
  return perPeriod(fe.amountCents, 12 / MONTHS_BETWEEN_PAYMENTS[fe.frequency], s.period);
}

/** Pago único (p. ej. un pago del plan "pagar todo"): empieza y termina el mismo día. */
export function isOneTimePayment(fe: FixedExpense): boolean {
  return fe.endDate === fe.anchorDate;
}

/**
 * Gastos fijos vigentes en el periodo (los que ya terminaron no se reservan).
 * Un pago único solo está vigente en el periodo de su fecha.
 */
export function activeFixedExpenses(list: FixedExpense[], range: DateRange): FixedExpense[] {
  return list.filter((fe) => (isOneTimePayment(fe) ? inRange(fe.anchorDate, range.start, range.end) : !fe.endDate || fe.endDate >= range.start));
}

/** Reserva del periodo: un pago único se aparta completo en su periodo; lo recurrente, su parte proporcional (RN-04). */
export function fixedReserveForPeriod(list: FixedExpense[], range: DateRange, s: PeriodSettings): number {
  return sum(activeFixedExpenses(list, range).map((fe) => (isOneTimePayment(fe) ? fe.amountCents : reservePerPeriod(fe, s))));
}

export interface DuePayment {
  date: ISODate;
  fixedExpenseId: string;
  name: string;
  amountCents: number;
}

/** Calendario de pagos reales de gastos fijos en un rango. */
export function fixedExpenseSchedule(list: FixedExpense[], range: DateRange): DuePayment[] {
  return list
    .flatMap((fe) => dueDatesInRange(fe, range).map((date) => ({ date, fixedExpenseId: fe.id, name: fe.name, amountCents: fe.amountCents })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * RF-07: un MSI vigente capturado en el onboarding se registra como gasto fijo mensual de la tarjeta.
 * Primer pago en `firstDue` y último después de `remainingMonths` mensualidades.
 */
export function msiAsFixedExpense(name: string, monthlyCents: number, remainingMonths: number, firstDue: ISODate, categoryId: string, cardId: string): Omit<FixedExpense, 'id'> {
  const months = Math.max(1, Math.floor(remainingMonths));
  const last = addMonths(ymOf(firstDue), months - 1);
  return { name, amountCents: monthlyCents, categoryId, frequency: 'monthly', anchorDate: firstDue, cardId, endDate: dateOf(last.year, last.month, dayOf(firstDue)) };
}
