import { SymbolView } from 'expo-symbols';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountsCard } from '@/components/accounts-card';
import { AddMovementButton } from '@/components/add-button';
import { BucketBars } from '@/components/bucket-bars';
import { CardsCard } from '@/components/cards-card';
import { CategoryDonut } from '@/components/category-donut';
import { HealthCard } from '@/components/health-card';
import { Kpis } from '@/components/kpis';
import { Reveal, Screen } from '@/components/screen';
import { TrendCard } from '@/components/trend-card';
import { UpcomingCard } from '@/components/upcoming-card';
import { buildDashboard, formatDate, monthlyTrend, normalizeLayout, periodOf, todayISO, type DashboardCardKey } from '@/domain';
import { DashboardEditor } from '@/features/dashboard/dashboard-editor';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';
import { enterFade, exitFade } from '@/theme/motion';
import { usePalette } from '@/theme/use-theme-sync';

function EditToggle({ editing, onPress }: { editing: boolean; onPress: () => void }) {
  const colors = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={editing ? 'Terminar de personalizar' : 'Personalizar dashboard'}
      className={`h-11 flex-row items-center justify-center gap-1 rounded-full px-4 ${editing ? 'bg-brand dark:bg-brand-dark' : 'bg-brand-soft dark:bg-brand-soft-dark'}`}>
      {editing ? (
        <Text className="text-[15px] font-semibold text-on-brand dark:text-on-brand-dark">Listo</Text>
      ) : (
        <SymbolView name="slider.horizontal.3" tintColor={colors.brand} size={18} />
      )}
    </Pressable>
  );
}

/**
 * FM-13 + FM-19 + FM-27: dashboard con tarjetas en el orden que elijas.
 * Mantén presionada cualquier tarjeta (o toca el botón de ajustes) para entrar al modo de edición
 * y reordenar arrastrando.
 */
export default function HomeScreen() {
  const state = useFinance((f) => f.state);
  const saved = usePreferences((p) => p.dashboard);
  const layout = useMemo(() => normalizeLayout(saved), [saved]);
  const [editing, setEditing] = useState(false);
  const today = todayISO();
  const d = useMemo(() => buildDashboard(state, periodOf(today, state.settings), today), [state, today]);
  const trend = useMemo(() => monthlyTrend(state.transactions, today), [state.transactions, today]);

  const toggleEditing = () => {
    haptic.lift();
    setEditing((e) => !e);
  };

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
    <Screen
      title={editing ? 'Personalizar' : 'FinaMind'}
      subtitle={editing ? 'Ordena y elige qué ver en Inicio' : `Periodo ${formatDate(d.range.start)} al ${formatDate(d.range.end)}`}
      action={
        <View className="flex-row items-center gap-2">
          <EditToggle editing={editing} onPress={toggleEditing} />
          {editing ? null : <AddMovementButton />}
        </View>
      }>
      {editing ? (
        <Animated.View key="editor" entering={enterFade} exiting={exitFade}>
          <DashboardEditor />
        </Animated.View>
      ) : (
        layout.order
          .filter((k) => !layout.hidden.includes(k))
          .map((k, i) => (
            <Reveal key={k} index={i}>
              <Pressable onLongPress={toggleEditing} delayLongPress={450} accessible={false}>
                {cards[k]}
              </Pressable>
            </Reveal>
          ))
      )}
    </Screen>
  );
}
