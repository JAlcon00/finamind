import { DEFAULT_CATEGORIES } from '../defaults';
import { filterMovements, groupByDay, movementBucket } from '../movements';
import type { Transaction } from '../types';

const txs: Transaction[] = [
  { id: '1', date: '2026-12-05', type: 'expense', amountCents: 100, categoryId: 'comida', accountId: 'd' },
  { id: '2', date: '2026-12-07', type: 'expense', amountCents: 200, categoryId: 'vivienda', cardId: 'c' },
  { id: '3', date: '2026-12-05', type: 'income', amountCents: 300, accountId: 'd' },
  { id: '4', date: '2026-12-06', type: 'saving', amountCents: 400, goalId: 'g' },
  { id: '5', date: '2026-12-06', type: 'card_payment', amountCents: 500, cardId: 'c', accountId: 'd' },
  { id: '6', date: '2026-12-06', type: 'goal_withdrawal', amountCents: 50, goalId: 'g' },
];
const ids = (list: Transaction[]) => list.map((t) => t.id);

describe('FM-10 filtros y agrupación (RF-26)', () => {
  it('filtra por categoría, cuenta, tarjeta y cubeta', () => {
    expect(ids(filterMovements(txs, { kind: 'all' }, DEFAULT_CATEGORIES))).toHaveLength(6);
    expect(ids(filterMovements(txs, { kind: 'category', id: 'comida' }, DEFAULT_CATEGORIES))).toEqual(['1']);
    expect(ids(filterMovements(txs, { kind: 'account', id: 'd' }, DEFAULT_CATEGORIES))).toEqual(['1', '3', '5']);
    expect(ids(filterMovements(txs, { kind: 'card', id: 'c' }, DEFAULT_CATEGORIES))).toEqual(['2', '5']);
    // FM-34: igual que el presupuesto, el pago de tarjeta (5) no es de ninguna cubeta.
    expect(ids(filterMovements(txs, { kind: 'bucket', key: 'fixed' }, DEFAULT_CATEGORIES))).toEqual(['2']);
    expect(ids(filterMovements(txs, { kind: 'bucket', key: 'free' }, DEFAULT_CATEGORIES))).toEqual(['1']);
    expect(ids(filterMovements(txs, { kind: 'bucket', key: 'savings' }, DEFAULT_CATEGORIES))).toEqual(['4', '6']);
  });
  it('un ingreso no pertenece a ninguna cubeta', () => {
    expect(movementBucket(txs[2], DEFAULT_CATEGORIES)).toBeNull();
  });
  it('agrupa por día del más reciente al más antiguo', () => {
    const g = groupByDay(txs);
    expect(g.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-06', '2026-12-05']);
    expect(ids(g[2].items)).toEqual(['1', '3']);
  });
});
