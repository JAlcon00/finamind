import { monthlyTrend } from '../trend';
import type { Transaction } from '../types';

const txs: Transaction[] = [
  { id: '1', date: '2026-12-05', type: 'expense', amountCents: 100, categoryId: 'comida' },
  { id: '2', date: '2026-12-01', type: 'income', amountCents: 1000 },
  { id: '3', date: '2026-07-31', type: 'expense', amountCents: 300, categoryId: 'comida' },
  { id: '4', date: '2026-06-30', type: 'expense', amountCents: 999, categoryId: 'comida' },
  { id: '5', date: '2026-10-10', type: 'saving', amountCents: 50, goalId: 'g' },
];

describe('FM-19 tendencia de 6 meses', () => {
  it('suma por mes calendario del más viejo al actual', () => {
    const t = monthlyTrend(txs, '2026-12-08');
    expect(t.map((m) => m.label)).toEqual(['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']);
    expect(t[0].expenseCents).toBe(300);
    expect(t[3].savingCents).toBe(50);
    expect(t[5]).toEqual({ label: 'Dic', incomeCents: 1000, expenseCents: 100, savingCents: 0 });
  });

  it('cruza el cambio de año', () => {
    expect(monthlyTrend([], '2027-02-01', 3).map((m) => m.label)).toEqual(['Dic', 'Ene', 'Feb']);
  });
});
