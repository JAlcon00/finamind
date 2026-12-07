import { useMemo } from 'react';
import { Text } from 'react-native';

import { AccountsCard } from '@/components/accounts-card';
import { AddMovementButton } from '@/components/add-button';
import { BucketBars } from '@/components/bucket-bars';
import { HealthCard } from '@/components/health-card';
import { Card, CardTitle, Screen } from '@/components/screen';
import { computeBudget, demoState, formatDate, formatMXN, goalProgress, healthScore, periodOf, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/**
 * Inicio. Mientras no exista el onboarding (FM-08) muestra datos de ejemplo
 * para ver el motor de cálculo funcionando en el iPhone.
 */
export default function HomeScreen() {
  const real = useFinance((f) => f.state);
  const today = todayISO();
  const isDemo = real.incomes.length === 0;

  const view = useMemo(() => {
    const state = isDemo ? demoState(today) : real;
    const range = periodOf(today, state.settings);
    return {
      state,
      range,
      budget: computeBudget(state, range, today),
      health: healthScore(state, range, today),
      goals: state.goals.map((g) => goalProgress(state, g, today)),
    };
  }, [isDemo, real, today]);

  return (
    <Screen title="FinaMind" subtitle={`Periodo ${formatDate(view.range.start)} al ${formatDate(view.range.end)}${isDemo ? ' · datos de ejemplo' : ''}`} action={<AddMovementButton />}>
      <HealthCard health={view.health} />
      <BucketBars budget={view.budget} />
      <AccountsCard state={view.state} />
      {view.goals.map((g) => (
        <Card key={g.goal.id}>
          <CardTitle>Meta · {g.goal.name}</CardTitle>
          <Text className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {formatMXN(g.savedCents)} de {formatMXN(g.goal.targetCents)} ({Math.round(g.pct * 100)}%)
          </Text>
          {g.suggestedPerPeriodCents ? (
            <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Aporta {formatMXN(g.suggestedPerPeriodCents)} por periodo durante {g.periodsLeft} periodos.
            </Text>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
