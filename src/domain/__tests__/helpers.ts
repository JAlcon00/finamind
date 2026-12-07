import { emptyState } from '../defaults';
import type { FinanceState, Income, PeriodSettings } from '../types';

export const MONTHLY: PeriodSettings = { period: 'monthly', weekStartsOn: 1 };
export const SEMI: PeriodSettings = { period: 'semimonthly', weekStartsOn: 1 };
export const WEEKLY: PeriodSettings = { period: 'weekly', weekStartsOn: 1 };

export const inc = (p: Partial<Income> = {}): Income => ({
  id: 'i',
  name: 'Sueldo',
  amountCents: 100000,
  frequency: 'monthly',
  startDate: '2026-01-01',
  active: true,
  ...p,
});

export function stateWith(p: Partial<FinanceState> = {}): FinanceState {
  return { ...emptyState(), ...p };
}
