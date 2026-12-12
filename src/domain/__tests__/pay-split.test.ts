/**
 * Sueldo repartido por pago y periodo que empieza el día de tu corte: si ganas $14,000 al mes y te
 * pagan cada semana, cada pago es $3,219.78 (proporcional al año, con bisiestos), y tu mes puede ir del 5 al 4.
 */
import { monthlyFromPerPay, payDatesInRange, perPayFromMonthly, periodIncome, withIncomeSchedule } from '../income';
import { periodIndex, periodOf, periodsUntil, shiftPeriod, startDayOf } from '../period';
import type { PeriodSettings } from '../types';
import { inc, MONTHLY } from './helpers';

const month = (startDay?: number): PeriodSettings => ({ period: 'monthly', weekStartsOn: 5, startDay });
const half = (startDay?: number): PeriodSettings => ({ period: 'semimonthly', weekStartsOn: 5, startDay });

describe('lo que ganas al mes, repartido en cada pago', () => {
  it('$14,000 al mes: semanal $3,219.78, catorcenal $6,439.56, quincenal $7,000, mensual igual', () => {
    // 365.2425 días al año ÷ 7 = 52.18 pagos: hay años con 53 viernes de pago.
    expect(perPayFromMonthly(1400000, 'weekly')).toBe(321978);
    expect(perPayFromMonthly(1400000, 'biweekly')).toBe(643956);
    expect(perPayFromMonthly(1400000, 'semimonthly')).toBe(700000);
    expect(perPayFromMonthly(1400000, 'monthly')).toBe(1400000);
    expect(perPayFromMonthly(1400000, 'annual')).toBe(16800000);
    expect(perPayFromMonthly(50000, 'once')).toBe(50000);
  });
  it('a la larga suma 12 meses de sueldo por año, con bisiestos y años de 53 pagos', () => {
    const viernes = inc({ amountCents: perPayFromMonthly(1400000, 'weekly'), frequency: 'weekly', startDate: '2026-01-02' });
    // 400 años del calendario gregoriano repiten exacto sus días de la semana.
    const pagos = payDatesInRange(viernes, { start: '2026-01-01', end: '2425-12-31' }).length;
    expect(pagos).toBe(20871);
    expect(Math.abs(pagos * viernes.amountCents - 400 * 12 * 1400000)).toBeLessThan(pagos);
  });
  it('y al revés, para mostrar cuánto es al mes', () => {
    expect(monthlyFromPerPay(321978, 'weekly')).toBe(1400001);
    expect(monthlyFromPerPay(700000, 'semimonthly')).toBe(1400000);
    expect(monthlyFromPerPay(50000, 'once')).toBe(50000);
  });
  it('corregir el sueldo cambia monto, frecuencia y fecha, y borra los cambios de antes', () => {
    const viejo = inc({ amountCents: 1400000, frequency: 'monthly', startDate: '2026-12-12', amountChanges: [{ from: '2027-01-12', amountCents: 1500000 }] });
    const nuevo = withIncomeSchedule(viejo, { amountCents: 321978, frequency: 'weekly', startDate: '2026-12-18' });
    expect(nuevo).toEqual({ amountCents: 321978, frequency: 'weekly', startDate: '2026-12-18', payDays: undefined, amountChanges: [] });
    // Entró el 11 de diciembre y le pagan los viernes: en diciembre solo llegan 2 pagos, no $14,000 cerrados.
    const s = { ...viejo, ...nuevo };
    expect(payDatesInRange(s, periodOf('2026-12-15', MONTHLY))).toEqual(['2026-12-18', '2026-12-25']);
    expect(periodIncome([s], [], periodOf('2026-12-15', MONTHLY), MONTHLY).projected).toBe(2 * 321978);
  });
  it('quincenal conserva o propone sus días de pago', () => {
    expect(withIncomeSchedule(inc(), { amountCents: 1, frequency: 'semimonthly', startDate: '2026-12-15' }).payDays).toEqual([15, 31]);
    expect(withIncomeSchedule(inc({ payDays: [10, 25] }), { amountCents: 1, frequency: 'semimonthly', startDate: '2026-12-10' }).payDays).toEqual([10, 25]);
    expect(withIncomeSchedule(inc(), { amountCents: 1, frequency: 'semimonthly', startDate: '2026-12-10', payDays: [5, 20] }).payDays).toEqual([5, 20]);
    expect(withIncomeSchedule(inc(), { amountCents: -5.4, frequency: 'monthly', startDate: '2026-12-10' }).amountCents).toBe(0);
  });
});

describe('periodo que empieza el día de tu corte', () => {
  it('mes que empieza el 5: del 5 al 4 del siguiente', () => {
    expect(periodOf('2026-12-12', month(5))).toEqual({ start: '2026-12-05', end: '2027-01-04' });
    expect(periodOf('2026-12-03', month(5))).toEqual({ start: '2026-11-05', end: '2026-12-04' });
    expect(periodOf('2026-12-12', month())).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(shiftPeriod(periodOf('2026-12-12', month(5)), 1, month(5))).toEqual({ start: '2027-01-05', end: '2027-02-04' });
    expect(periodsUntil('2026-12-12', '2027-03-01', month(5))).toBe(2);
    expect(periodIndex('2027-01-04', month(5))).toBe(periodIndex('2026-12-05', month(5)));
  });
  it('quincena que empieza el 10: del 10 al 24 y del 25 al 9', () => {
    expect(periodOf('2026-12-12', half(10))).toEqual({ start: '2026-12-10', end: '2026-12-24' });
    expect(periodOf('2026-12-28', half(10))).toEqual({ start: '2026-12-25', end: '2027-01-09' });
    expect(periodOf('2027-01-03', half(10))).toEqual({ start: '2026-12-25', end: '2027-01-09' });
    expect(periodOf('2026-12-20', half())).toEqual({ start: '2026-12-16', end: '2026-12-31' });
    expect(periodIndex('2026-12-28', half(10)) - periodIndex('2026-12-12', half(10))).toBe(1);
    expect(periodIndex('2027-01-12', half(10)) - periodIndex('2026-12-28', half(10))).toBe(1);
  });
  it('el día se queda dentro de lo permitido', () => {
    expect(startDayOf(month(31))).toBe(28);
    expect(startDayOf(half(20))).toBe(13);
    expect(startDayOf(month(0))).toBe(1);
    expect(startDayOf({ period: 'weekly', weekStartsOn: 5, startDay: 9 })).toBe(1);
  });
});
