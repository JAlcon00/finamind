import { isProfileTaskDone, nextProfileTask } from '../profile';
import type { FinanceState, FixedExpense } from '../types';
import { stateWith } from './helpers';

const fixed = (p: Partial<FixedExpense> = {}): FixedExpense => ({
  id: 'f',
  name: 'Renta',
  amountCents: 500000,
  categoryId: 'vivienda',
  frequency: 'monthly',
  anchorDate: '2026-01-05',
  source: 'expense',
  ...p,
});

const some = <T>(x: unknown) => [x] as T[];

describe('nextProfileTask', () => {
  it('sugiere primero tarjetas, luego pagos fijos, cuentas y metas', () => {
    const s = stateWith({ accounts: some<FinanceState['accounts'][number]>({ id: 'a' }) });
    expect(nextProfileTask(s, [])).toBe('cards');
    expect(nextProfileTask(s, ['cards'])).toBe('fixed');
    expect(nextProfileTask(s, ['cards', 'fixed'])).toBe('accounts');
    expect(nextProfileTask(s, ['cards', 'fixed', 'accounts'])).toBe('goals');
    expect(nextProfileTask(s, ['cards', 'fixed', 'accounts', 'goals'])).toBeNull();
  });

  it('salta lo que ya tiene datos', () => {
    const s = stateWith({
      cards: some({ id: 'c' }),
      fixedExpenses: [fixed()],
      accounts: [{ id: 'a' }, { id: 'b' }] as FinanceState['accounts'],
      goals: some({ id: 'g' }),
    });
    expect(nextProfileTask(s, [])).toBeNull();
  });

  it('un pago fijo de una deuda (MSI, préstamo) no cuenta como pagos fijos capturados', () => {
    expect(isProfileTaskDone('fixed', stateWith({ fixedExpenses: [fixed({ source: 'loan' })] }))).toBe(false);
    expect(isProfileTaskDone('fixed', stateWith({ fixedExpenses: [fixed()] }))).toBe(true);
  });
});
