import { addDays, dateOf, daysInMonth, monthLabel, ymOf, type YM } from './dates';
import { fixedExpenseSchedule, isOneTimePayment } from './fixed-expenses';
import { allFixedExpenses } from './msi';
import { cardCommitments, cardUnbudgetedDebt } from './links';
import { PAYS_PER_YEAR, amountForRange, amountOn, payDatesInRange } from './income';
import { sum } from './money';
import { fundedWindow } from './month-funding';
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
  /** Gastos del mes hasta hoy (incluye compras con tarjeta, cargos automáticos, pagos de deuda de tarjeta sin anotar y resta devoluciones). */
  expenseCents: number;
  /**
   * FM-35: gastos que faltan en el mes según su fecha: gastos fijos, cargos automáticos, deuda de tarjeta por pagar (FM-47) y movimientos a futuro.
   * Incluye los fijos y la tarjeta que vencen justo después del mes, antes de tu siguiente pago (month-funding).
   */
  pendingExpenseCents: number;
  /** FM-35: lo que de verdad llevas: ingresos recibidos − gastos hasta hoy. */
  resultCents: number;
  /** FM-35: cómo cerrarías el mes: ingresos esperados − gastos hasta hoy − gastos por venir. */
  expectedResultCents: number;
  /** Lo que apartaste a metas en el mes (sale del resultado, no es gasto). */
  savingCents: number;
}

export function monthRange(ym: YM): DateRange {
  return { start: dateOf(ym.year, ym.month, 1), end: dateOf(ym.year, ym.month, daysInMonth(ym.year, ym.month)) };
}

/** Gastos fijos que se pagan desde tus cuentas en (desde, hasta]; los de tarjeta ya van como cargos automáticos. */
function upcomingFixedCents(state: FinanceState, from: ISODate, to: ISODate): number {
  // Incluye las mensualidades de préstamos (FM-40); los MSI van con tarjeta.
  const own = allFixedExpenses(state).filter((fe) => !fe.cardId && !isOneTimePayment(fe));
  return sum(fixedExpenseSchedule(own, { start: addDays(from, 1), end: to }).map((p) => p.amountCents));
}

/**
 * FM-47: deuda de tarjeta sin presupuestar (de antes de la app, intereses) que vence en (desde, hasta], vista en `asOf`:
 * pagarla será gasto. Las compras con tarjeta no entran: ya contaron el día que las hiciste.
 */
function upcomingCardDebtCents(state: FinanceState, from: ISODate, to: ISODate, asOf: ISODate): number {
  if (from >= to) return 0;
  const due = cardCommitments(state, { start: addDays(from, 1), end: to }, asOf);
  return sum(
    state.cards.flatMap((card) => due.filter((c) => c.cardId === card.id).map((c) => Math.max(0, Math.min(c.plannedCents, cardUnbudgetedDebt(card, state, asOf)) - c.linkedCents))),
  );
}

/**
 * Vencimientos por venir que paga el dinero del mes: también los que caen justo después, antes de tu
 * primer pago del mes siguiente (la tarjeta del 1 de enero), y no los del inicio del mes que ya cubrió
 * el mes pasado. Un mes que ya terminó no tiene nada por venir.
 */
function pendingDueWindow(state: FinanceState, range: DateRange, pendingFrom: ISODate, today: ISODate | undefined) {
  if (!today || today > range.end) return { dueFrom: pendingFrom, dueTo: range.end };
  const funded = fundedWindow(state, range);
  const fundedFrom = addDays(funded.start, -1);
  return { dueFrom: pendingFrom < fundedFrom ? fundedFrom : pendingFrom, dueTo: funded.end };
}

/**
 * Estado de resultados del mes `ym` (o del mes de la fecha). `today` separa lo que ya pasó de lo que falta;
 * sin él se toma el mes completo como transcurrido.
 */
export function monthStatement(state: FinanceState, ymOrDate: YM | ISODate, today?: ISODate): MonthStatement {
  const month = typeof ymOrDate === 'string' ? ymOf(ymOrDate) : ymOrDate;
  const range = monthRange(month);
  const asOf = today && today < range.end ? today : range.end;
  const txs = txsInRange(state.transactions, range).filter((t) => t.type === 'income');
  const known = new Set(state.incomes.map((i) => i.id));

  const incomes = state.incomes
    .map((inc): StatementIncomeLine => {
      const payDates = payDatesInRange(inc, range);
      const expectedCents = sum(payDates.map((d) => amountOn(inc, d)));
      const receivedCents = sum(txs.filter((t) => t.incomeId === inc.id).map((t) => t.amountCents));
      return {
        incomeId: inc.id,
        name: inc.name,
        frequency: inc.frequency,
        amountCents: amountOn(inc, range.end),
        payDates,
        expectedCents,
        receivedCents,
        amountForMonthCents: Math.max(expectedCents, receivedCents),
        monthlyAverageCents: perPeriod(amountForRange(inc, range), PAYS_PER_YEAR[inc.frequency], 'monthly'),
      };
    })
    .filter((l) => l.amountForMonthCents > 0);

  const variableCents = sum(txs.filter((t) => !t.incomeId || !known.has(t.incomeId)).map((t) => t.amountCents));
  const fixedCents = sum(incomes.map((l) => l.amountForMonthCents));
  const fixedReceived = sum(incomes.map((l) => l.receivedCents));
  const totals = periodTotals(state.transactions, { start: range.start, end: asOf }, state);
  // Lo que falta del mes empieza mañana, o el día 1 si el mes aún no empieza.
  const pendingFrom = asOf < range.start ? addDays(range.start, -1) : asOf;
  const later = periodTotals(state.transactions, { start: addDays(pendingFrom, 1), end: range.end }, state);
  const { dueFrom, dueTo } = pendingDueWindow(state, range, pendingFrom, today);
  const pendingExpenseCents = later.expenseCents + upcomingFixedCents(state, dueFrom, dueTo) + upcomingCardDebtCents(state, dueFrom, dueTo, pendingFrom);
  const incomeCents = fixedCents + variableCents;
  const receivedCents = fixedReceived + variableCents;
  const savingCents = totals.savingCents + later.savingCents;

  return {
    month,
    label: monthLabel(month),
    range,
    incomes,
    variableCents,
    incomeCents,
    receivedCents,
    pendingCents: fixedCents - fixedReceived,
    expenseCents: totals.expenseCents,
    pendingExpenseCents,
    resultCents: receivedCents - totals.expenseCents,
    expectedResultCents: incomeCents - totals.expenseCents - pendingExpenseCents,
    savingCents,
  };
}
