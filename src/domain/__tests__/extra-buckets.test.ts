import { computeBudget } from '../budget';
import { bucketKeyFrom, DEFAULT_CATEGORIES, SUGGESTED_BUCKETS } from '../defaults';
import { periodOf } from '../period';
import { bucketSpending } from '../spending';
import { MONTHLY, inc, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);

describe('FM-20 categorías propias y cubetas extra (RF-22, RF-32)', () => {
  const s = stateWith({
    incomes: [inc({ amountCents: 1000000 })],
    categories: [...DEFAULT_CATEGORIES, { id: 'curso', name: 'Cursos', kind: 'variable', color: '#000', icon: 'book.fill', bucketKey: 'educacion' }, { id: 'oculta', name: 'Vieja', kind: 'variable', color: '#000', icon: 'x', hidden: true }],
    transactions: [
      { id: '1', date: '2026-12-02', type: 'expense', amountCents: 150000, categoryId: 'curso' },
      { id: '2', date: '2026-12-03', type: 'expense', amountCents: 20000, categoryId: 'oculta' },
    ],
  });
  s.budget.buckets.push({ key: 'educacion', label: 'Educación', pct: 10, priority: 3, enabled: true });

  it('el gasto de una categoría con cubeta extra consume esa cubeta', () => {
    expect(bucketSpending(s, DEC)).toMatchObject({ free: 20000, extra: { educacion: 150000 } });
    const b = computeBudget(s, DEC, '2026-12-05');
    expect(b.buckets.find((x) => x.key === 'educacion')).toMatchObject({ allocatedCents: 100000, spentCents: 150000 });
    expect(b.free.allocatedCents).toBe(200000);
  });
  it('una categoría oculta conserva su historial', () => {
    expect(bucketSpending(s, DEC).free).toBe(20000);
  });
  it('dos categorías en la misma cubeta extra se suman; una cubeta sin gasto vale 0', () => {
    s.categories.push({ id: 'libros', name: 'Libros', kind: 'variable', color: '#000', icon: 'book', bucketKey: 'educacion' });
    s.transactions.push({ id: '3', date: '2026-12-04', type: 'expense', amountCents: 5000, categoryId: 'libros' });
    expect(bucketSpending(s, DEC).extra.educacion).toBe(155000);
    s.budget.buckets.push({ key: 'deudas', label: 'Deudas', pct: 5, priority: 4, enabled: true });
    expect(computeBudget(s, DEC, '2026-12-05').buckets.find((x) => x.key === 'deudas')?.spentCents).toBe(0);
  });
  it('sugeridas y claves', () => {
    expect(SUGGESTED_BUCKETS.map((b) => b.label)).toEqual(['Deudas', 'Inversión', 'Educación']);
    expect(bucketKeyFrom('Inversión')).toBe('inversion');
    expect(bucketKeyFrom('  Viajes y Más! ')).toBe('viajes-y-mas');
  });
});
