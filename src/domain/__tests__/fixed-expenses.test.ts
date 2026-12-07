import { dueDatesInRange, fixedExpenseSchedule, msiAsFixedExpense, fixedReserveForPeriod, reservePerPeriod } from '../fixed-expenses';
import { periodOf } from '../period';
import type { FixedExpense } from '../types';
import { MONTHLY, SEMI, WEEKLY } from './helpers';

const fe = (p: Partial<FixedExpense>): FixedExpense => ({ id: 'f', name: 'Luz', amountCents: 120000, categoryId: 'servicios', frequency: 'monthly', anchorDate: '2026-01-10', ...p });

describe('FM-07 gastos fijos por frecuencia (RN-04)', () => {
  it('luz bimestral de $1,200 reserva $600 al mes y el pago se agenda en su fecha', () => {
    const luz = fe({ frequency: 'bimonthly' });
    expect(reservePerPeriod(luz, MONTHLY)).toBe(60000);
    expect(dueDatesInRange(luz, periodOf('2026-03-01', MONTHLY))).toEqual(['2026-03-10']);
    expect(dueDatesInRange(luz, periodOf('2026-04-01', MONTHLY))).toEqual([]);
  });
  it('seguro anual de $12,000 reserva $230.77 por semana', () => {
    expect(reservePerPeriod(fe({ amountCents: 1200000, frequency: 'annual' }), WEEKLY)).toBe(23077);
  });
  it('trimestral y semestral en quincenas', () => {
    expect(reservePerPeriod(fe({ amountCents: 300000, frequency: 'quarterly' }), SEMI)).toBe(50000);
    expect(reservePerPeriod(fe({ amountCents: 600000, frequency: 'semiannual' }), SEMI)).toBe(50000);
  });
  it('respeta la fecha final (MSI vigente) y no reserva lo que ya terminó', () => {
    const msi = fe({ endDate: '2026-03-10' });
    expect(dueDatesInRange(msi, { start: '2026-01-01', end: '2026-12-31' })).toEqual(['2026-01-10', '2026-02-10', '2026-03-10']);
    expect(dueDatesInRange(msi, periodOf('2026-05-01', MONTHLY))).toEqual([]);
    expect(fixedReserveForPeriod([msi, fe({ id: 'g', amountCents: 50000 })], periodOf('2026-05-01', MONTHLY), MONTHLY)).toBe(50000);
  });
  it('calendario de pagos ordenado', () => {
    const s = fixedExpenseSchedule([fe({ id: 'a', anchorDate: '2026-01-20' }), fe({ id: 'b', anchorDate: '2026-01-02' })], periodOf('2026-02-01', MONTHLY));
    expect(s.map((x) => x.date)).toEqual(['2026-02-02', '2026-02-20']);
  });
});

describe('MSI vigentes del onboarding (RF-07)', () => {
  it('6 meses restantes desde el 10 de enero terminan el 10 de junio', () => {
    const fe = msiAsFixedExpense('Laptop', 150000, 6, '2027-01-10', 'otros', 'c');
    expect(fe).toMatchObject({ frequency: 'monthly', anchorDate: '2027-01-10', endDate: '2027-06-10', cardId: 'c' });
    expect(dueDatesInRange({ ...fe, id: 'x' }, { start: '2027-01-01', end: '2027-12-31' })).toHaveLength(6);
    expect(msiAsFixedExpense('x', 1, 0, '2027-01-31', 'otros', 'c').endDate).toBe('2027-01-31');
  });
});
