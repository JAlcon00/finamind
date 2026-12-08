import { periodOf } from '../period';
import { bucketSpending, periodTotals, spendingByCategory } from '../spending';
import { MONTHLY, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);

describe('gasto por categoría y devoluciones (RN-14)', () => {
  const s = stateWith({
    transactions: [
      { id: '1', date: '2026-12-02', type: 'expense', amountCents: 120000, categoryId: 'restaurantes' },
      { id: '2', date: '2026-12-03', type: 'expense', amountCents: 30000, categoryId: 'restaurantes', isRefund: true },
      { id: '3', date: '2026-12-04', type: 'expense', amountCents: 50000, categoryId: 'comida', cardId: 'c' },
      { id: '4', date: '2026-12-04', type: 'card_payment', amountCents: 50000, cardId: 'c' },
      { id: '5', date: '2026-12-05', type: 'expense', amountCents: 1000 },
      { id: '6', date: '2026-12-05', type: 'expense', amountCents: 2000, categoryId: 'inexistente' },
      { id: '7', date: '2026-12-06', type: 'income', amountCents: 900000 },
      { id: '8', date: '2026-12-06', type: 'saving', amountCents: 40000, goalId: 'g' },
      { id: '9', date: '2026-12-07', type: 'goal_withdrawal', amountCents: 10000, goalId: 'g' },
      { id: '10', date: '2026-11-30', type: 'expense', amountCents: 999999, categoryId: 'comida' },
    ],
  });
  it('una devolución de $300 en Restaurantes baja esa categoría $300', () => {
    const cats = spendingByCategory(s, DEC);
    expect(cats[0]).toMatchObject({ categoryId: 'restaurantes', amountCents: 90000, name: 'Restaurantes' });
    expect(cats.find((c) => c.categoryId === 'comida')?.amountCents).toBe(50000);
    expect(cats.find((c) => c.categoryId === 'otros')?.amountCents).toBe(1000);
    expect(cats.find((c) => c.categoryId === 'inexistente')).toMatchObject({ name: 'Sin categoría', color: '#94a3b8' });
  });
  it('consumo por cubeta', () => {
    // FM-34: la compra con tarjeta (comida) gasta Libre al comprar; el pago de tarjeta no consume nada.
    expect(bucketSpending(s, DEC)).toEqual({ fixed: 0, free: 90000 + 50000 + 1000 + 2000, savings: 30000, extra: {} });
  });
  it('totales del periodo', () => {
    expect(periodTotals(s.transactions, DEC)).toEqual({ incomeCents: 900000, expenseCents: 90000 + 50000 + 3000, savingCents: 30000 });
  });
});
