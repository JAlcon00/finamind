import { elapsedFraction, periodIndex, periodOf, periodsUntil, perPeriod, shiftPeriod } from '../period';
import { MONTHLY, SEMI, WEEKLY } from './helpers';

describe('periodo de presupuesto', () => {
  it('mensual', () => {
    expect(periodOf('2026-02-10', MONTHLY)).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });
  it('quincenal: 1-15 y 16-fin de mes', () => {
    expect(periodOf('2026-02-15', SEMI)).toEqual({ start: '2026-02-01', end: '2026-02-15' });
    expect(periodOf('2026-02-16', SEMI)).toEqual({ start: '2026-02-16', end: '2026-02-28' });
  });
  it('semanal con inicio en lunes o domingo', () => {
    expect(periodOf('2026-12-09', WEEKLY)).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(periodOf('2026-12-06', WEEKLY)).toEqual({ start: '2026-11-30', end: '2026-12-06' });
    expect(periodOf('2026-12-09', { period: 'weekly', weekStartsOn: 0 })).toEqual({ start: '2026-12-06', end: '2026-12-12' });
  });
  it('mueve periodos hacia adelante y atrás', () => {
    const p = periodOf('2026-12-20', SEMI);
    expect(shiftPeriod(p, 1, SEMI)).toEqual({ start: '2027-01-01', end: '2027-01-15' });
    expect(shiftPeriod(p, -2, SEMI)).toEqual({ start: '2026-11-16', end: '2026-11-30' });
  });
  it('cuenta periodos hasta una fecha', () => {
    expect(periodsUntil('2026-12-07', '2027-05-01', MONTHLY)).toBe(5);
    expect(periodsUntil('2026-12-07', '2027-05-31', WEEKLY)).toBe(25);
    expect(periodsUntil('2026-12-07', '2026-12-20', SEMI)).toBe(1);
    expect(periodsUntil('2026-12-07', '2026-12-08', WEEKLY)).toBe(1); // mínimo 1
    expect(periodIndex('2026-12-16', SEMI) - periodIndex('2026-12-15', SEMI)).toBe(1);
  });
  it('fracción transcurrida', () => {
    const p = { start: '2026-12-07', end: '2026-12-13' };
    expect(elapsedFraction(p, '2026-12-01')).toBe(0);
    expect(elapsedFraction(p, '2026-12-20')).toBe(1);
    expect(elapsedFraction(p, '2026-12-07')).toBeCloseTo(1 / 7);
  });
  it('RN-01: equivalentes por periodo', () => {
    expect(perPeriod(209280, 52, 'monthly')).toBe(906880);
    expect(perPeriod(209280, 52, 'semimonthly')).toBe(453440);
    expect(perPeriod(209280, 52, 'weekly')).toBe(209280);
  });
});
