import { useMemo } from 'react';

import { AccountsCard } from '@/components/accounts-card';
import { AddMovementButton } from '@/components/add-button';
import { BucketBars } from '@/components/bucket-bars';
import { CardsCard } from '@/components/cards-card';
import { CategoryDonut } from '@/components/category-donut';
import { HealthCard } from '@/components/health-card';
import { Kpis } from '@/components/kpis';
import { Screen } from '@/components/screen';
import { UpcomingCard } from '@/components/upcoming-card';
import { buildDashboard, formatDate, periodOf, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** FM-13: dashboard con indicadores, semáforo, dona, top 5, cubetas y cuentas. */
export default function HomeScreen() {
  const state = useFinance((f) => f.state);
  const today = todayISO();
  const d = useMemo(() => buildDashboard(state, periodOf(today, state.settings), today), [state, today]);

  return (
    <Screen title="FinaMind" subtitle={`Periodo ${formatDate(d.range.start)} al ${formatDate(d.range.end)}`} action={<AddMovementButton />}>
      <Kpis d={d} />
      <HealthCard health={d.health} />
      <BucketBars budget={d.budget} />
      <UpcomingCard state={state} today={today} />
      <CardsCard state={state} today={today} />
      <CategoryDonut byCategory={d.byCategory} top5={d.top5} />
      <AccountsCard state={state} />
    </Screen>
  );
}
