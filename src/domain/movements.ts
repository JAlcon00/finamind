import type { BucketKey, Category, ISODate, Transaction } from './types';

export type MovementFilter =
  | { kind: 'all' }
  | { kind: 'category'; id: string }
  | { kind: 'account'; id: string }
  | { kind: 'card'; id: string }
  | { kind: 'bucket'; key: Extract<BucketKey, 'fixed' | 'savings'> | 'free' };

/** Cubeta a la que pertenece un movimiento para filtrar (por la categoría, aunque se pague con tarjeta). */
export function movementBucket(t: Transaction, categories: Category[]): 'fixed' | 'free' | 'savings' | null {
  if (t.type === 'saving' || t.type === 'goal_withdrawal') return 'savings';
  if (t.type === 'card_payment') return 'fixed';
  if (t.type !== 'expense') return null;
  return categories.find((c) => c.id === t.categoryId)?.kind === 'fixed' ? 'fixed' : 'free';
}

function matches(t: Transaction, f: MovementFilter, categories: Category[]): boolean {
  switch (f.kind) {
    case 'all':
      return true;
    case 'category':
      return t.categoryId === f.id;
    case 'account':
      return t.accountId === f.id;
    case 'card':
      return t.cardId === f.id;
    case 'bucket':
      return movementBucket(t, categories) === f.key;
  }
}

/** RF-26: filtros por categoría, cuenta, cubeta y tarjeta. */
export function filterMovements(txs: Transaction[], f: MovementFilter, categories: Category[]): Transaction[] {
  return txs.filter((t) => matches(t, f, categories));
}

export interface DayGroup {
  date: ISODate;
  items: Transaction[];
}

/** Agrupa por día, del más reciente al más antiguo, conservando el orden dentro del día. */
export function groupByDay(txs: Transaction[]): DayGroup[] {
  const map = new Map<ISODate, Transaction[]>();
  for (const t of txs) {
    const list = map.get(t.date);
    if (list) list.push(t);
    else map.set(t.date, [t]);
  }
  return [...map.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, items]) => ({ date, items }));
}
