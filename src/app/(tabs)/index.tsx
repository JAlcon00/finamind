import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useMemo, type ReactNode } from 'react';
import { Pressable } from 'react-native';

import { AccountsCard } from '@/components/accounts-card';
import { AddMovementButton } from '@/components/add-button';
import { BucketBars } from '@/components/bucket-bars';
import { CardsCard } from '@/components/cards-card';
import { CategoryDonut } from '@/components/category-donut';
import { LinkButton } from '@/components/form';
import { HealthCard } from '@/components/health-card';
import { Kpis } from '@/components/kpis';
import { Screen } from '@/components/screen';
import { TrendCard } from '@/components/trend-card';
import { UpcomingCard } from '@/components/upcoming-card';
import { buildDashboard, formatDate, monthlyTrend, normalizeLayout, periodOf, todayISO, type DashboardCardKey } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';

const customize = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  router.push('/dashboard-orden');
};

/** FM-13 + FM-19: dashboard con tarjetas en el orden que elijas (mantén presionada una para personalizar). */
export default function HomeScreen() {
  const state = useFinance((f) => f.state);
  const saved = usePreferences((p) => p.dashboard);
  const layout = useMemo(() => normalizeLayout(saved), [saved]);
  const today = todayISO();
  const d = useMemo(() => buildDashboard(state, periodOf(today, state.settings), today), [state, today]);
  const trend = useMemo(() => monthlyTrend(state.transactions, today), [state.transactions, today]);

  const cards: Record<DashboardCardKey, ReactNode> = {
    kpis: <Kpis d={d} />,
    health: <HealthCard health={d.health} />,
    buckets: <BucketBars budget={d.budget} />,
    trend: <TrendCard trend={trend} />,
    upcoming: <UpcomingCard state={state} today={today} />,
    cards: <CardsCard state={state} today={today} />,
    donut: <CategoryDonut byCategory={d.byCategory} top5={d.top5} />,
    accounts: <AccountsCard state={state} />,
  };

  return (
    <Screen title="FinaMind" subtitle={`Periodo ${formatDate(d.range.start)} al ${formatDate(d.range.end)}`} action={<AddMovementButton />}>
      {layout.order
        .filter((k) => !layout.hidden.includes(k))
        .map((k) => (
          <Pressable key={k} onLongPress={customize} delayLongPress={400} accessibilityHint="Mantén presionado para ordenar u ocultar tarjetas">
            {cards[k]}
          </Pressable>
        ))}
      <LinkButton label="Personalizar dashboard" onPress={customize} />
    </Screen>
  );
}
