import { dateOf, daysInMonth, monthLabel, ymOf, type YM } from './dates';
import { PAYS_PER_YEAR, payDatesInRange } from './income';
import { sum } from './money';
import { perPeriod } from './period';
import { periodTotals, txsInRange } from './spending';
import type { DateRange, FinanceState, IncomeFrequency, ISODate } from './types';

/**
 * FM-31: estado de resultados del mes (ingresos − gastos = resultado), sin importar el periodo de
 * presupuesto ni la frecuencia con la que te pagan. Un sueldo semanal se suma por sus pagos reales
 * del mes (4 o 5), no por el promedio, y se compara con lo que ya registraste.
 */

export interface StatementIncomeLine {
  incomeId: string;
  name: string;
  frequency: IncomeFrequency;
  /** Monto de cada pago. */
  amountCents: number;
  /** Fechas de pago que caen en el mes. */
  payDates: ISODate[];
  /** Pagos del mes × monto de cada pago. */
  expectedCents: number;
  /** Lo que registraste como ingreso ligado a este ingreso fijo en el mes. */
  receivedCents: number;
  /** Lo que cuenta en el estado: lo esperado, o lo recibido si registraste más. */
  amountForMonthCents: number;
  /** Promedio mensual (RN-01): semanal × 52 ÷ 12. 0 para ingresos únicos. */
  monthlyAverageCents: number;
}

export interface MonthStatement {
  month: YM;
  label: string;
  range: DateRange;
  incomes: StatementIncomeLine[];
  /** Ingresos registrados como "Variable" (aguinaldo, extras…). */
  variableCents: number;
  /** Ingresos del mes: fijos (esperado o recibido, lo mayor) + variables. */
  incomeCents: number;
  /** Ingresos que ya registraste en el mes. */
  receivedCents: number;
  /** Ingresos fijos que faltan por llegar o por registrar. */
  pendingCents: number;
  /** Gastos del mes (incluye compras con tarjeta y resta devoluciones). */
  expenseCents: number;
  /** Ingresos − gastos. */
  resultCents: number;
  /** Lo que apartaste a metas en el mes (sale del resultado, no es gasto). */
  savingCents: number;
}

export function monthRange(ym: YM): DateRange {
  return { start: dateOf(ym.year, ym.month, 1), end: dateOf(ym.year, ym.month, daysInMonth(ym.year, ym.month)) };
}

/** Estado de resultados del mes `ym` (por defecto, el mes de `today`). */
export function monthStatement(state: FinanceState, ymOrDate: YM | ISODate): MonthStatement {
  const month = typeof ymOrDate === 'string' ? ymOf(ymOrDate) : ymOrDate;
  const range = monthRange(month);
  const txs = txsInRange(state.transactions, range).filter((t) => t.type === 'income');
  const known = new Set(state.incomes.map((i) => i.id));

  const incomes = state.incomes
    .map((inc): StatementIncomeLine => {
      const payDates = payDatesInRange(inc, range);
      const expectedCents = payDates.length * inc.amountCents;
      const receivedCents = sum(txs.filter((t) => t.incomeId === inc.id).map((t) => t.amountCents));
      return {
        incomeId: inc.id,
        name: inc.name,
        frequency: inc.frequency,
        amountCents: inc.amountCents,
        payDates,
        expectedCents,
        receivedCents,
        amountForMonthCents: Math.max(expectedCents, receivedCents),
        monthlyAverageCents: perPeriod(inc.amountCents, PAYS_PER_YEAR[inc.frequency], 'monthly'),
      };
    })
    .filter((l) => l.amountForMonthCents > 0);

  const variableCents = sum(txs.filter((t) => !t.incomeId || !known.has(t.incomeId)).map((t) => t.amountCents));
  const fixedCents = sum(incomes.map((l) => l.amountForMonthCents));
  const fixedReceived = sum(incomes.map((l) => l.receivedCents));
  const totals = periodTotals(state.transactions, range, state);
  const incomeCents = fixedCents + variableCents;

  return {
    month,
    label: monthLabel(month),
    range,
    incomes,
    variableCents,
    incomeCents,
    receivedCents: fixedReceived + variableCents,
    pendingCents: fixedCents - fixedReceived,
    expenseCents: totals.expenseCents,
    resultCents: incomeCents - totals.expenseCents,
    savingCents: totals.savingCents,
  };
}
