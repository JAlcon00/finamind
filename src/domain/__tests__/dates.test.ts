import { addDays, addMonths, daysBetween, daysWord, inDays, formatDate, monthLabel, monthsInRange, parseISO, shortDate, toISO, todayISO, weekdayOf } from '../dates';

describe('fechas', () => {
  it('aritmética básica', () => {
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(daysBetween('2026-03-01', '2026-11-01')).toBe(245);
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(weekdayOf('2026-12-07')).toBe(1); // lunes
    expect(toISO(parseISO('2026-07-04'))).toBe('2026-07-04');
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('meses de un rango', () => {
    expect(monthsInRange('2026-11-25', '2027-01-03')).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
  });
  it('formatos en español de México', () => {
    expect(formatDate('2026-12-07')).toBe('07/12/2026');
    expect(shortDate('2026-12-07')).toBe('7 dic');
    expect(monthLabel({ year: 2026, month: 12 })).toBe('diciembre 2026');
  });
});

describe('días en palabras', () => {
  it('no dice "1 días"', () => {
    expect(daysWord(1)).toBe('1 día');
    expect(daysWord(-1)).toBe('-1 día');
    expect(daysWord(0)).toBe('0 días');
    expect(daysWord(4)).toBe('4 días');
  });

  it('dice hoy, mañana o en N días', () => {
    expect(inDays(0)).toBe('hoy');
    expect(inDays(-3)).toBe('hoy');
    expect(inDays(1)).toBe('mañana');
    expect(inDays(6)).toBe('en 6 días');
  });
});
