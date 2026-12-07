import { toBucket, toPeriodSettings, toTransaction } from '../mappers';

describe('mapeo de filas a dominio', () => {
  it('convierte null en campos opcionales ausentes', () => {
    const t = toTransaction({
      id: 'x',
      date: '2026-12-07',
      type: 'expense',
      amountCents: 80000,
      description: null,
      categoryId: 'comida',
      accountId: null,
      cardId: null,
      incomeId: null,
      goalId: null,
      isRefund: false,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    });
    expect(t).toEqual({ id: 'x', date: '2026-12-07', type: 'expense', amountCents: 80000, categoryId: 'comida', isRefund: false, description: undefined, accountId: undefined, cardId: undefined, incomeId: undefined, goalId: undefined });
  });
  it('ajustes y cubetas', () => {
    expect(toPeriodSettings({ id: 1, budgetPeriod: 'weekly', weekStartsOn: 8, fixedCoversCommitments: true, onboardingDone: false, onboardingStep: 0 })).toEqual({ period: 'weekly', weekStartsOn: 1 });
    expect(toBucket({ key: 'savings', label: 'Ahorro', pct: 20, priority: 2, enabled: true })).toMatchObject({ key: 'savings', pct: 20 });
  });
});
