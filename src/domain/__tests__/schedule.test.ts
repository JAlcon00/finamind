import { everyNDays, everyNMonths, fixedDaysOfMonth } from '../schedule';

describe('repeticiones de fechas', () => {
  it('cada N días salta al primer múltiplo dentro del rango', () => {
    expect(everyNDays('2026-01-01', 7, '2026-01-10', '2026-01-20')).toEqual(['2026-01-15']);
    expect(everyNDays('2026-01-25', 7, '2026-01-10', '2026-01-20')).toEqual([]);
  });
  it('cada N meses ignora meses fuera de ciclo y fechas fuera del rango', () => {
    expect(everyNMonths('2026-01-10', 2, '2026-01-01', '2026-06-30')).toEqual(['2026-01-10', '2026-03-10', '2026-05-10']);
    expect(everyNMonths('2026-01-10', 1, '2026-02-15', '2026-03-05')).toEqual([]);
    expect(everyNMonths('2026-06-10', 1, '2026-01-01', '2026-05-31')).toEqual([]);
  });
  it('días fijos: no duplica (30 y 31 en febrero) y respeta el inicio', () => {
    expect(fixedDaysOfMonth([30, 31], '2026-01-01', '2026-02-01', '2026-02-28')).toEqual(['2026-02-28']);
    expect(fixedDaysOfMonth([15, 31], '2026-02-20', '2026-02-01', '2026-02-28')).toEqual(['2026-02-28']);
    expect(fixedDaysOfMonth([1, 15], '2026-01-01', '2026-02-10', '2026-02-28')).toEqual(['2026-02-15']);
  });
});
