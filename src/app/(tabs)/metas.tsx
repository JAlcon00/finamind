import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';

import { PrimaryButton } from '@/components/form';
import { GoalBar } from '@/components/goal-bar';
import { PressableScale } from '@/components/pressable-scale';
import { Card, EmptyState, Reveal, Screen } from '@/components/screen';
import { formatDate, formatMXN, goalProgress, goalsFitInSavings } from '@/domain';
import { useCurrentPeriod } from '@/hooks/use-period';
import { usePalette } from '@/theme/use-theme-sync';

const PERIOD_WORD = { weekly: 'semana', semimonthly: 'quincena', monthly: 'mes' } as const;

/** FM-12: metas con aportación sugerida y barra gamificada. */
export default function GoalsScreen() {
  const colors = usePalette();
  const { state, today, budget } = useCurrentPeriod();
  const savings = budget.buckets.find((b) => b.key === 'savings')?.allocatedCents ?? 0;
  const fit = goalsFitInSavings(state, savings, today);
  const per = PERIOD_WORD[state.settings.period];

  return (
    <Screen title="Metas">
      {state.goals.length === 0 ? (
        <EmptyState
          icon={<SymbolView name="flag.checkered" tintColor={colors.brand} size={28} />}
          title="Aún no tienes metas"
          detail="Crea una meta con monto y fecha límite y te diré cuánto apartar cada periodo."
        />
      ) : null}

      {fit.missingCents > 0 ? (
        <Card className="bg-warning-soft dark:bg-warning-soft-dark">
          <Text className="text-sm text-warning dark:text-warning-dark">
            Tus metas piden {formatMXN(fit.neededCents)} por {per}, pero Ahorro tiene {formatMXN(fit.availableCents)}. Faltan {formatMXN(fit.missingCents)}.
          </Text>
        </Card>
      ) : null}

      {state.goals.map((g, i) => {
        const p = goalProgress(state, g, today);
        return (
          <Reveal key={g.id} index={i}>
            <PressableScale onPress={() => router.push({ pathname: '/meta/[id]', params: { id: g.id } })} accessibilityRole="button">
              <Card className="gap-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-lg font-semibold text-ink dark:text-ink-dark">{g.name}</Text>
                  <SymbolView name="chevron.right" tintColor={colors.muted} size={14} />
                </View>
                <GoalBar pct={p.pct} level={p.level} color={g.color} />
                <Text className="text-sm text-ink2 dark:text-ink2-dark">
                  {formatMXN(p.savedCents)} de {formatMXN(g.targetCents)}
                  {g.deadline ? ` · para el ${formatDate(g.deadline)}` : ''}
                </Text>
                {p.suggestedPerPeriodCents ? (
                  <Text className="text-sm font-medium text-ink dark:text-ink-dark">
                    Aparta {formatMXN(p.suggestedPerPeriodCents)} por {per} ({p.periodsLeft} restantes)
                  </Text>
                ) : null}
              </Card>
            </PressableScale>
          </Reveal>
        );
      })}

      <PrimaryButton label="Nueva meta" onPress={() => router.push('/meta-nueva')} />
    </Screen>
  );
}
