import { fixedCommitments } from '../budget';
import { cutoffOnOrAfter } from '../card-cycle';
import { allFixedExpenses, msiFirstDue, msiInstallments, msiPlanAsFixedExpense, msiRemaining } from '../msi';
import { periodOf } from '../period';
import type { MsiPlan } from '../types';
import { MONTHLY, stateWith } from './helpers';

const card = { cutoffDay: 20, paymentDay: 10 };
const plan: MsiPlan = { id: 'p', cardId: 'c', name: 'Laptop', totalCents: 1000000, months: 3, firstDue: '2027-01-10', categoryId: 'otros' };

describe('FM-14 MSI (RN-08)', () => {
  it('$10,000 a 3 MSI: $3,333.33, $3,333.33 y $3,333.34', () => {
    expect(msiInstallments(plan)).toEqual([
      { n: 1, date: '2027-01-10', amountCents: 333333 },
      { n: 2, date: '2027-02-10', amountCents: 333333 },
      { n: 3, date: '2027-03-10', amountCents: 333334 },
    ]);
  });
  it('se agenda desde el siguiente corte', () => {
    expect(cutoffOnOrAfter(20, '2026-12-07')).toBe('2026-12-20');
    expect(cutoffOnOrAfter(20, '2026-12-20')).toBe('2026-12-20');
    expect(cutoffOnOrAfter(20, '2026-12-21')).toBe('2027-01-20');
    expect(msiFirstDue(card, '2026-12-07')).toBe('2027-01-10');
    expect(msiFirstDue(card, '2026-12-21')).toBe('2027-02-10');
  });
  it('meses inválidos cuentan como 1', () => {
    expect(msiInstallments({ ...plan, months: 0 })).toEqual([{ n: 1, date: '2027-01-10', amountCents: 1000000 }]);
  });
  it('lo que falta por pagar', () => {
    expect(msiRemaining(plan, '2027-01-11')).toMatchObject({ count: 2, cents: 666667, next: { n: 2 } });
    expect(msiRemaining(plan, '2027-04-01')).toMatchObject({ count: 0, cents: 0, next: undefined });
  });
  it('cuenta como gasto fijo de la tarjeta en los compromisos hasta liquidarse', () => {
    expect(msiPlanAsFixedExpense(plan)).toMatchObject({ id: 'msi:p', amountCents: 333333, endDate: '2027-03-10', cardId: 'c' });
    const s = stateWith({ msiPlans: [plan] });
    expect(allFixedExpenses(s)).toHaveLength(1);
    expect(fixedCommitments(s, periodOf('2027-02-01', MONTHLY), '2027-02-01')).toBe(333333);
    expect(fixedCommitments(s, periodOf('2027-05-01', MONTHLY), '2027-05-01')).toBe(0);
  });
});
