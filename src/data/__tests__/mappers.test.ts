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
      autoChargeKey: null,
      toAccountId: null,
      fromTxId: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    });
    expect(t).toEqual({ id: 'x', date: '2026-12-07', type: 'expense', amountCents: 80000, categoryId: 'comida', isRefund: false, description: undefined, accountId: undefined, cardId: undefined, incomeId: undefined, goalId: undefined, autoChargeKey: undefined, toAccountId: undefined, fromTxId: undefined });
  });
  it('ajustes y cubetas', () => {
    expect(toPeriodSettings({ id: 1, budgetPeriod: 'weekly', weekStartsOn: 8, periodStartDay: 1, fixedCoversCommitments: true, onboardingDone: false, onboardingStep: 0 })).toEqual({ period: 'weekly', weekStartsOn: 1 });
    expect(toPeriodSettings({ id: 1, budgetPeriod: 'monthly', weekStartsOn: 5, periodStartDay: 5, fixedCoversCommitments: true, onboardingDone: false, onboardingStep: 0 })).toEqual({ period: 'monthly', weekStartsOn: 5, startDay: 5 });
    expect(toBucket({ key: 'savings', label: 'Ahorro', pct: 20, amountCents: null, priority: 2, enabled: true })).toMatchObject({ key: 'savings', pct: 20, amountCents: undefined });
    expect(toBucket({ key: 'fixed', label: 'Fijos', pct: 40, amountCents: 1200000, priority: 1, enabled: true })).toMatchObject({ amountCents: 1200000 });
  });
});
