import { useMemo } from 'react';

import { computeBudget, periodOf, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** Periodo actual, presupuesto y estado: lo que casi todas las pantallas necesitan. */
export function useCurrentPeriod() {
  const state = useFinance((f) => f.state);
  const today = todayISO();
  return useMemo(() => {
    const range = periodOf(today, state.settings);
    return { state, today, range, budget: computeBudget(state, range, today) };
  }, [state, today]);
}
