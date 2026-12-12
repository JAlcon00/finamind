/**
 * Presupuesto por mes completo: el sueldo cuenta por sus pagos reales del mes (los que llegaron y
 * los que faltan) y la tarjeta que vence justo después del mes (1 de enero) sale de lo de diciembre.
 */
import { cardDueWindow, computeBudget } from '../budget';
import { monthPaysCents, periodIncome } from '../income';
import { fundedWindow } from '../month-funding';
import { convertPerPeriod, periodOf } from '../period';
import { DEFAULT_PERIOD, periodSwitch } from '../period-switch';
import { monthStatement } from '../statement';
import type { CreditCard, FinanceState, Transaction } from '../types';
import { weekView } from '../week-view';
import { inc, MONTHLY, SEMI, stateWith, WEEKLY } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);
const JAN = periodOf('2027-01-01', MONTHLY);
// Le pagan $3,500 cada viernes: en diciembre de 2026 son 4 pagos ($14,000); el siguiente es el 1 de enero.
const sueldo = inc({ amountCents: 350000, frequency: 'weekly', startDate: '2026-12-04' });
// Corta el 10 y se paga el 1: lo del corte del 10 de diciembre se paga el 1 de enero.
const tarjeta: CreditCard = {
  id: 'c',
  name: 'Nu',
  cutoffDay: 10,
  paymentDay: 1,
  creditLimitCents: 5000000,
  statementBalanceCents: 800000,
  statementCutoff: '2026-12-10',
  balanceAsOf: '2026-12-12',
};
const gasto = (id: string, date: string, amountCents: number): Transaction => ({ id, date, type: 'expense', amountCents, categoryId: 'comida' });
const base = (p: Partial<FinanceState> = {}) => stateWith({ settings: MONTHLY, incomes: [sueldo], cards: [tarjeta], transactions: [gasto('g0', '2026-11-28', 100)], ...p });

describe('ingreso del mes por sus pagos reales', () => {
  it('cuenta los 4 viernes de diciembre ($14,000), no el promedio', () => {
    expect(monthPaysCents(sueldo, DEC)).toBe(1400000);
    expect(periodIncome([sueldo], [], DEC, MONTHLY).projected).toBe(1400000);
    expect(periodIncome([sueldo], [], JAN, MONTHLY).projected).toBe(5 * 350000);
  });
  it('por semana o quincena sigue usando el equivalente', () => {
    expect(periodIncome([sueldo], [], periodOf('2026-12-14', WEEKLY), WEEKLY).projected).toBe(350000);
    expect(periodIncome([sueldo], [], periodOf('2026-12-14', SEMI), SEMI).projected).toBe(758333);
  });
});

describe('vencimientos justo después del mes', () => {
  it('diciembre cubre hasta tu primer pago de enero; enero empieza después de su primer pago', () => {
    const s = base();
    expect(fundedWindow(s, DEC)).toEqual({ start: '2026-12-05', end: '2027-01-01' });
    expect(fundedWindow(s, JAN)).toEqual({ start: '2027-01-02', end: '2027-02-05' });
  });
  it('en tu primer mes en la app no se recorta el inicio', () => {
    expect(fundedWindow(base({ transactions: [] }), DEC).start).toBe('2026-12-01');
  });
  it('sin pagos programados es el mes tal cual', () => {
    expect(fundedWindow(base({ incomes: [] }), DEC)).toEqual(DEC);
  });
  it('la tarjeta del 1 de enero se aparta en diciembre y no otra vez en enero', () => {
    const s = base();
    const dec = computeBudget(s, DEC, '2026-12-12');
    expect(dec.fixedCommitmentsCents).toBe(800000);
    expect(computeBudget(s, JAN, '2026-12-12').fixedCommitmentsCents).toBe(0);
  });
  it('por semana la tarjeta se aparta en la semana en que vence', () => {
    const s = base({ settings: WEEKLY });
    const week = periodOf('2026-12-14', WEEKLY);
    expect(cardDueWindow(s, week)).toEqual(week);
  });
  it('«Al final del mes» de diciembre incluye la tarjeta del 1 de enero', () => {
    const s = base();
    const dec = monthStatement(s, '2026-12-12', '2026-12-12');
    expect(dec.incomeCents).toBe(1400000);
    expect(dec.pendingExpenseCents).toBe(800000);
    expect(dec.expectedResultCents).toBe(1400000 - 800000);
    // Un mes que ya terminó no tiene nada por venir.
    expect(monthStatement(s, '2026-11-01', '2026-12-12').pendingExpenseCents).toBe(0);
    // Visto el 2 de diciembre, la renta del 3 la cubre lo de noviembre (aún no te pagan en diciembre)
    // y la del 3 de enero ya le toca a enero.
    const renta = { id: 'renta', name: 'Renta', amountCents: 500000, categoryId: 'vivienda', frequency: 'monthly' as const, anchorDate: '2026-12-03' };
    expect(monthStatement(base({ fixedExpenses: [renta], cards: [] }), '2026-12-01', '2026-12-02').pendingExpenseCents).toBe(0);
    // La del 1 de enero sí sale de lo de diciembre.
    expect(monthStatement(base({ fixedExpenses: [{ ...renta, anchorDate: '2026-12-01' }], cards: [] }), '2026-12-01', '2026-12-12').pendingExpenseCents).toBe(500000);
  });
});

describe('cambiar de periodo', () => {
  it('convierte apartados en pesos y aportaciones elegidas; los % no cambian', () => {
    const s = base({
      settings: WEEKLY,
      budget: {
        fixedCoversCommitments: true,
        buckets: [
          { key: 'fixed', label: 'Pagos fijos', pct: 50, amountCents: 50000, priority: 1, enabled: true },
          { key: 'savings', label: 'Ahorro', pct: 10, priority: 2, enabled: true },
        ],
      },
      goals: [
        { id: 'a', name: 'Viaje', targetCents: 1000000, initialCents: 0, color: '#000', contributionCents: 12000 },
        { id: 'b', name: 'Sola', targetCents: 1000000, initialCents: 0, color: '#000' },
      ],
    });
    const r = periodSwitch(s, DEFAULT_PERIOD);
    expect(r.buckets[0].amountCents).toBe(216667);
    expect(r.buckets[1]).toEqual(s.budget.buckets[1]);
    expect(r.goals).toEqual([{ id: 'a', contributionCents: 52000 }]);
    expect(convertPerPeriod(500, 'monthly', 'monthly')).toBe(500);
  });
});

describe('vista de la semana dentro del mes', () => {
  it('reparte lo que queda de "Para gastar" entre los días que faltan del mes', () => {
    const s = base({ incomes: [inc({ amountCents: 3100000, startDate: '2026-12-01' })], cards: [], transactions: [gasto('a', '2026-12-02', 100000), gasto('b', '2026-12-08', 20000)] });
    const month = computeBudget(s, DEC, '2026-12-09');
    // Del 7 al 13: 7 de los 25 días que faltaban al empezar la semana.
    const w = weekView(s, month, '2026-12-09');
    expect(w.range).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    const left = month.free.allocatedCents - 100000;
    expect(w.allowanceCents).toBe(Math.round((left * 7) / 25));
    expect(w.spentCents).toBe(20000);
    expect(w.availableCents).toBe(w.allowanceCents - 20000);
  });
  it('la semana que cruza el mes se corta el último día', () => {
    const s = base({ cards: [], transactions: [] });
    const month = computeBudget(s, DEC, '2026-12-29');
    const w = weekView(s, month, '2026-12-29');
    expect(w.range).toEqual({ start: '2026-12-28', end: '2026-12-31' });
    // Es lo último del mes: le toca todo lo que queda.
    expect(w.allowanceCents).toBe(month.free.allocatedCents);
    // La primera semana empieza el día 1 aunque sea martes.
    expect(weekView(s, month, '2026-12-01').range.start).toBe('2026-12-01');
    // Si ya te pasaste en el mes, no te toca nada.
    const pasado = base({ cards: [], transactions: [gasto('x', '2026-12-01', 9000000)] });
    expect(weekView(pasado, computeBudget(pasado, DEC, '2026-12-15'), '2026-12-15').allowanceCents).toBe(0);
  });
});
