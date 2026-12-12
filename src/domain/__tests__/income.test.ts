import { incomePerPeriod, incomeSchedule, payDatesInRange, periodIncome } from '../income';
import { periodOf } from '../period';
import { MONTHLY, SEMI, WEEKLY, inc } from './helpers';

const month = (y: number, m: number) => periodOf(`${y}-${String(m).padStart(2, '0')}-01`, MONTHLY);

describe('FM-03 calendario de ingresos (RN-01, RN-02)', () => {
  it('$2,092.80 semanal equivale a $9,068.80 al mes y $4,534.40 a la quincena', () => {
    const sueldo = inc({ amountCents: 209280, frequency: 'weekly' });
    expect(incomePerPeriod(sueldo, MONTHLY)).toBe(906880);
    expect(incomePerPeriod(sueldo, SEMI)).toBe(453440);
    expect(incomePerPeriod(sueldo, WEEKLY)).toBe(209280);
  });
  it('quincenal 15 y 30 paga el 15 y el 28 en febrero (y 29 en bisiesto)', () => {
    const q = inc({ frequency: 'semimonthly', payDays: [15, 30] });
    expect(payDatesInRange(q, month(2026, 2))).toEqual(['2026-02-15', '2026-02-28']);
    expect(payDatesInRange(q, month(2028, 2))).toEqual(['2028-02-15', '2028-02-29']);
  });
  it('quincenal por defecto: 15 y último día', () => {
    expect(payDatesInRange(inc({ frequency: 'semimonthly' }), month(2026, 4))).toEqual(['2026-04-15', '2026-04-30']);
  });
  it('semanal que empezó el 1 de diciembre paga 5 veces en diciembre', () => {
    const w = inc({ frequency: 'weekly', startDate: '2026-12-01' });
    expect(payDatesInRange(w, month(2026, 12))).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
  });
  it('catorcenal respeta el ancla', () => {
    expect(payDatesInRange(inc({ frequency: 'biweekly', startDate: '2026-01-09' }), month(2026, 2))).toEqual(['2026-02-06', '2026-02-20']);
  });
  it('mensual el día 31 cae el último día', () => {
    expect(payDatesInRange(inc({ startDate: '2026-01-31' }), month(2026, 4))).toEqual(['2026-04-30']);
  });
  it('anual y único', () => {
    const aguinaldo = inc({ frequency: 'annual', startDate: '2026-12-15' });
    expect(payDatesInRange(aguinaldo, month(2027, 12))).toEqual(['2027-12-15']);
    expect(payDatesInRange(aguinaldo, month(2027, 11))).toEqual([]);
    const bono = inc({ frequency: 'once', startDate: '2026-12-20' });
    expect(payDatesInRange(bono, month(2026, 12))).toEqual(['2026-12-20']);
    expect(payDatesInRange(bono, month(2027, 1))).toEqual([]);
  });
  it('no paga antes del primer pago ni si está inactivo', () => {
    expect(payDatesInRange(inc({ startDate: '2026-05-10' }), month(2026, 4))).toEqual([]);
    expect(payDatesInRange(inc({ active: false }), month(2026, 4))).toEqual([]);
  });
  it('calendario combinado ordenado', () => {
    const s = incomeSchedule([inc({ id: 'a', startDate: '2026-01-20' }), inc({ id: 'b', startDate: '2026-01-05' })], month(2026, 3));
    expect(s.map((e) => e.incomeId)).toEqual(['b', 'a']);
  });
  it('RN-03: ingreso del periodo = fijos (pagos reales del mes) + variables recibidos + únicos del periodo', () => {
    const r = periodIncome(
      [inc({ amountCents: 209280, frequency: 'weekly' }), inc({ id: 'u', frequency: 'once', amountCents: 50000, startDate: '2026-12-20' }), inc({ id: 'x', active: false })],
      [
        { id: '1', date: '2026-12-18', type: 'income', amountCents: 1500000, description: 'Aguinaldo' },
        { id: '2', date: '2026-12-05', type: 'income', amountCents: 209280, incomeId: 'i' },
        { id: '3', date: '2027-01-02', type: 'income', amountCents: 99900 },
      ],
      month(2026, 12),
      MONTHLY,
    );
    // Por mes cuenta los 5 jueves de diciembre de 2026, no el promedio de $9,068.80.
    expect(r).toEqual({ projected: 5 * 209280 + 50000, variable: 1500000, total: 5 * 209280 + 50000 + 1500000 });
  });
});
