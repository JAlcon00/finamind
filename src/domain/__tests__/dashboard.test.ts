import { buildDashboard } from '../dashboard';
import { DEFAULT_CATEGORIES } from '../defaults';
import { periodOf } from '../period';
import type { Transaction } from '../types';
import { MONTHLY, inc, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);

describe('FM-13 dashboard (RF-60, RF-61)', () => {
  it('indicadores, top 5 y Libre disponible', () => {
    const cats = DEFAULT_CATEGORIES.map((c) => c.id);
    const s = stateWith({
      incomes: [inc({ amountCents: 1000000 })],
      transactions: [
        ...cats.slice(3, 10).map((id, i): Transaction => ({ id, date: '2026-12-02', type: 'expense', amountCents: (i + 1) * 1000, categoryId: id })),
        { id: 'r', date: '2026-12-03', type: 'expense', amountCents: 50000, categoryId: 'vivienda', isRefund: true },
      ],
    });
    const d = buildDashboard(s, DEC, '2026-12-15');
    expect(d.incomeCents).toBe(1000000);
    expect(d.byCategory).toHaveLength(7); // la devolución sola deja Vivienda en negativo y no se grafica
    expect(d.top5.map((c) => c.amountCents)).toEqual([7000, 6000, 5000, 4000, 3000]);
    expect(d.freeAvailableCents).toBe(300000 - 28000);
    expect(d.health.level).toBeDefined();
  });
  it('Libre disponible nunca es negativo', () => {
    const s = stateWith({ incomes: [inc({ amountCents: 100000 })], transactions: [{ id: '1', date: '2026-12-02', type: 'expense', amountCents: 900000, categoryId: 'comida' }] });
    expect(buildDashboard(s, DEC, '2026-12-15').freeAvailableCents).toBe(0);
  });
  it('RNF-02: con 5,000 movimientos se calcula rápido', () => {
    const transactions: Transaction[] = Array.from({ length: 5000 }, (_, i) => ({
      id: String(i),
      date: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
      type: i % 10 === 0 ? 'income' : 'expense',
      amountCents: 1000 + i,
      categoryId: DEFAULT_CATEGORIES[i % 10].id,
      cardId: i % 7 === 0 ? 'c' : undefined,
    }));
    const s = stateWith({ incomes: [inc({ amountCents: 1000000 })], transactions, cards: [{ id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 5000000, statementBalanceCents: 100000 }] });
    const t0 = performance.now();
    buildDashboard(s, DEC, '2026-12-15');
    expect(performance.now() - t0).toBeLessThan(300);
  });
});
