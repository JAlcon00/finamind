import { addDays } from './dates';
import { incomeSchedule } from './income';
import type { DateRange, FinanceState, ISODate } from './types';

/**
 * Presupuesto por mes: un pago que vence justo después del mes (la tarjeta el 1 de enero) se paga con
 * el dinero del mes que termina, porque tu siguiente sueldo todavía no llega. Cada vencimiento le toca
 * al mes de tu último pago ANTES de esa fecha; así cuenta una sola vez: en diciembre y no en enero.
 */

/** Hasta dónde se busca tu siguiente pago después del mes (más de un mes = ya no es "justo después"). */
const LOOKAHEAD_DAYS = 31;

/** Primer día que te pagan en o después de `from` y no más allá de `limit`. */
function firstPayday(state: FinanceState, from: ISODate, limit: ISODate): ISODate | null {
  return incomeSchedule(state.incomes, { start: from, end: limit })[0]?.date ?? null;
}

/** ¿Registraste algo antes de `date`? Si no, el mes anterior no existió en la app y no se le deja nada. */
function hasDataBefore(state: FinanceState, date: ISODate): boolean {
  return state.transactions.some((t) => t.date < date);
}

/**
 * Días cuyos vencimientos se pagan con el dinero del mes `range`: desde el día después de tu primer pago
 * del mes (lo de antes lo cubrió el mes pasado) hasta tu primer pago del mes siguiente (ese día aún no
 * llega el sueldo). Sin pagos programados es el mes tal cual. En el primer mes que usas la app no se
 * recorta el inicio, para que nada se quede sin apartar.
 */
export function fundedWindow(state: FinanceState, range: DateRange): DateRange {
  const nextPay = firstPayday(state, addDays(range.end, 1), addDays(range.end, LOOKAHEAD_DAYS));
  const firstPay = firstPayday(state, range.start, range.end);
  const start = firstPay && hasDataBefore(state, range.start) ? addDays(firstPay, 1) : range.start;
  return { start, end: nextPay ?? range.end };
}
