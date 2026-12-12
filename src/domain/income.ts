import { addDays, inRange } from './dates';
import { sum } from './money';
import { perPeriod } from './period';
import { everyNDays, everyNMonths, fixedDaysOfMonth } from './schedule';
import type { Cents, DateRange, Income, IncomeFrequency, ISODate, PeriodSettings, Transaction } from './types';

/** RN-01: pagos por año de cada frecuencia. */
export const PAYS_PER_YEAR: Record<IncomeFrequency, number> = {
  weekly: 52,
  biweekly: 26,
  semimonthly: 24,
  monthly: 12,
  annual: 1,
  once: 0,
};

/** Días de un año en promedio contando los bisiestos (calendario gregoriano: 97 bisiestos cada 400 años). */
export const AVERAGE_DAYS_PER_YEAR = 365.2425;

/** Cada cuántos días llega un pago semanal o catorcenal. */
const DAYS_BETWEEN_PAYS: Partial<Record<IncomeFrequency, number>> = { weekly: 7, biweekly: 14 };

/**
 * Pagos al año en promedio. Semanal y catorcenal se cuentan por días: un año tiene 52 semanas y 1 día
 * (2 si es bisiesto), así que algunos años traen 53 viernes de pago; en promedio son 52.18.
 */
function averagePaysPerYear(frequency: IncomeFrequency): number {
  const every = DAYS_BETWEEN_PAYS[frequency];
  return every ? AVERAGE_DAYS_PER_YEAR / every : PAYS_PER_YEAR[frequency];
}

/**
 * Lo que te llega en cada pago si ganas `monthlyCents` al mes, proporcional al año (lo eligió Jesús,
 * dic 2026), contando los bisiestos: $14,000 al mes pagados cada semana = $14,000 × 12 ÷ 52.18 = $3,219.78.
 * Así, con los años de 53 pagos, a la larga suma exacto 12 meses de sueldo por año.
 * Anual = el sueldo de 12 meses; único = el monto tal cual.
 */
export function perPayFromMonthly(monthlyCents: Cents, frequency: IncomeFrequency): Cents {
  if (frequency === 'once') return monthlyCents;
  return Math.round((monthlyCents * 12) / averagePaysPerYear(frequency));
}

/** Al revés: cuánto es al mes, en promedio, un pago que llega con esa frecuencia. */
export function monthlyFromPerPay(perPayCents: Cents, frequency: IncomeFrequency): Cents {
  if (frequency === 'once') return perPayCents;
  return Math.round((perPayCents * averagePaysPerYear(frequency)) / 12);
}

/**
 * Corregir tu sueldo (no es un aumento): nuevo monto de cada pago, cada cuánto te pagan y cuándo.
 * Reemplaza todo el calendario, también los cambios de monto que tenía.
 */
export function withIncomeSchedule(
  inc: Income,
  next: Pick<Income, 'amountCents' | 'frequency' | 'startDate'> & { payDays?: number[] },
): Pick<Income, 'amountCents' | 'frequency' | 'startDate' | 'payDays' | 'amountChanges'> {
  return {
    amountCents: Math.max(0, Math.round(next.amountCents)),
    frequency: next.frequency,
    startDate: next.startDate,
    payDays: next.frequency === 'semimonthly' ? (next.payDays?.length ? next.payDays : inc.payDays?.length ? inc.payDays : DEFAULT_PAY_DAYS) : undefined,
    amountChanges: [],
  };
}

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
    .flatMap((inc) => payDatesInRange(inc, range).map((date) => ({ date, incomeId: inc.id, name: inc.name, amountCents: amountOn(inc, date) })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Monto de cada pago en una fecha: el del último cambio que ya empezó, o el original. */
export function amountOn(inc: Income, date: ISODate): Cents {
  let amount = inc.amountCents;
  for (const c of inc.amountChanges ?? []) if (c.from <= date) amount = c.amountCents;
  return amount;
}

/**
 * Monto de cada pago dentro de un rango. Si en el rango hay pagos con montos distintos
 * (el aumento empieza a la mitad), se promedian; sin pagos en el rango, vale el monto del inicio.
 */
export function amountForRange(inc: Income, range: DateRange): Cents {
  if (!inc.amountChanges?.length) return inc.amountCents;
  const dates = payDatesInRange(inc, range);
  if (!dates.length) return amountOn(inc, range.start);
  return Math.round(sum(dates.map((d) => amountOn(inc, d))) / dates.length);
}

/**
 * Registra que desde `from` cada pago vale `amountCents`. Los pagos anteriores se quedan como estaban;
 * cualquier cambio que ya estuviera anotado para esa fecha o después se reemplaza por este.
 * Si el cambio es desde el primer pago (o antes), simplemente corrige el monto original.
 */
export function withAmountChange(inc: Income, from: ISODate, amountCents: Cents): Pick<Income, 'amountCents' | 'amountChanges'> {
  if (from <= inc.startDate) return { amountCents, amountChanges: [] };
  const before = (inc.amountChanges ?? []).filter((c) => c.from < from);
  const previous = before.length ? before[before.length - 1].amountCents : inc.amountCents;
  if (previous === amountCents) return { amountCents: inc.amountCents, amountChanges: before };
  return { amountCents: inc.amountCents, amountChanges: [...before, { from, amountCents }] };
}

/**
 * Fechas para elegir desde cuándo aplica un cambio: el último pago que ya llegó y los siguientes.
 * Así la persona toca "el 15 de enero" en vez de buscar en un calendario.
 */
export function payDateChoices(inc: Income, today: ISODate, count = 3): ISODate[] {
  const past = payDatesInRange(inc, { start: addDays(today, -62), end: today }).slice(-1);
  const next = payDatesInRange(inc, { start: addDays(today, 1), end: addDays(today, 400) }).slice(0, count);
  return [...past, ...next];
}

/** RN-01: equivalente de un ingreso fijo en el periodo de presupuesto, con el monto que aplica en `range`. */
export function incomePerPeriod(inc: Income, s: PeriodSettings, range?: DateRange): number {
  const amount = range ? amountForRange(inc, range) : inc.amountCents;
  return perPeriod(amount, PAYS_PER_YEAR[inc.frequency], s.period);
}

/**
 * Presupuesto por mes: el sueldo cuenta por sus pagos reales del mes (los que ya llegaron y los que
 * faltan), no por el promedio. Un sueldo semanal suma 4 o 5 pagos según el mes; un pago anual
 * (aguinaldo) cuenta completo en su mes.
 */
export function monthPaysCents(inc: Income, range: DateRange): Cents {
  return sum(payDatesInRange(inc, range).map((d) => amountOn(inc, d)));
}

/**
 * RN-03: ingreso del periodo = equivalente de fijos (en mensual, sus pagos reales del mes) + variables realmente recibidos.
 * Los ingresos únicos cuentan solo si su fecha cae en el periodo.
 */
export function periodIncome(incomes: Income[], txs: Transaction[], range: DateRange, s: PeriodSettings) {
  const active = incomes.filter((i) => i.active);
  // Un ingreso cuyo primer pago es posterior al periodo todavía no cuenta.
  const recurring = active.filter((i) => i.frequency !== 'once' && i.startDate <= range.end);
  const projected = sum(recurring.map((i) => (s.period === 'monthly' ? monthPaysCents(i, range) : incomePerPeriod(i, s, range))));
  const once = sum(active.filter((i) => i.frequency === 'once' && inRange(i.startDate, range.start, range.end)).map((i) => i.amountCents));
  // Un cobro ligado a un ingreso borrado o pausado ya no se proyecta: cuenta como variable para no perderlo.
  const projectedIds = new Set(active.map((i) => i.id));
  const isVariable = (t: Transaction) => !t.incomeId || !projectedIds.has(t.incomeId);
  const variable = sum(txs.filter((t) => t.type === 'income' && isVariable(t) && inRange(t.date, range.start, range.end)).map((t) => t.amountCents));
  return { projected: projected + once, variable, total: projected + once + variable };
}
