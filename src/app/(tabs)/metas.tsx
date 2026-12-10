import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { PrimaryButton } from '@/components/form';
import { GoalBar } from '@/components/goal-bar';
import { PressableScale } from '@/components/pressable-scale';
import { HelpButton } from '@/components/help-button';
import { Card, EmptyState, Reveal, Screen } from '@/components/screen';
import { ACHIEVEMENTS, formatDate, formatMXN, formatRatePct, goalProgress, goalsFitInSavings } from '@/domain';
import { Medal } from '@/features/achievements/medal';
import { useAchievements } from '@/features/achievements/use-achievements';
import { useCurrentPeriod } from '@/hooks/use-period';
import { EstimateNote } from '@/features/legal/estimate-note';
import { usePalette } from '@/theme/use-theme-sync';

const PERIOD_WORD = { weekly: 'semana', semimonthly: 'quincena', monthly: 'mes' } as const;

/** FM-12: metas con aportación sugerida y barra gamificada. */
export default function GoalsScreen() {
  const colors = usePalette();
  const { state, today, budget } = useCurrentPeriod();
  const savings = budget.buckets.find((b) => b.key === 'savings')?.allocatedCents ?? 0;
  const fit = goalsFitInSavings(state, savings, today);
  const per = PERIOD_WORD[state.settings.period];
  const achievements = useAchievements();

  return (
    <Screen title="Metas" action={<HelpButton topic="meta" size={24} />}>
      <PressableScale
        onPress={() => router.push('/logros')}
        accessibilityRole="button"
        accessibilityLabel={`Mis logros: ${achievements.points} puntos, ${achievements.unlockedCount} de ${ACHIEVEMENTS.length} logros`}>
        <Card className="flex-row items-center gap-3">
          <Medal tier="gold" icon="trophy.fill" unlocked size={44} />
          <View className="flex-1">
            <Text className="text-base font-semibold text-ink dark:text-ink-dark">Mis logros</Text>
            <Text className="text-sm text-ink2 dark:text-ink2-dark" style={{ fontVariant: ['tabular-nums'] }}>
              {achievements.points.toLocaleString('es-MX')} puntos · {achievements.unlockedCount} de {ACHIEVEMENTS.length} medallas
            </Text>
          </View>
          <Icon name="chevron.right" color={colors.muted} size={14} />
        </Card>
      </PressableScale>

      {state.goals.length === 0 ? (
        <EmptyState
          icon={<Icon name="flag.checkered" color={colors.brand} size={28} />}
          title="Aún no tienes metas"
          detail={`Dime cuánto quieres juntar y para cuándo, y te digo cuánto guardar cada ${per}.`}
        />
      ) : null}

      {fit.missingCents > 0 ? (
        <Card className="bg-warning-soft dark:bg-warning-soft-dark">
          <Text className="text-sm text-warning dark:text-warning-dark">
            Para tus metas tendrías que guardar {formatMXN(fit.neededCents)} por {per}, pero solo apartas {formatMXN(fit.availableCents)} para ahorrar. Te faltan{' '}
            {formatMXN(fit.missingCents)}.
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
                  <Icon name="chevron.right" color={colors.muted} size={14} />
                </View>
                <GoalBar pct={p.pct} level={p.level} color={g.color} />
                <Text className="text-sm text-ink2 dark:text-ink2-dark">
                  {formatMXN(p.savedCents)} de {formatMXN(g.targetCents)}
                  {g.deadline ? ` · para el ${formatDate(g.deadline)}` : ''}
                </Text>
                {p.rateBp ? (
                  <Text className="text-sm text-positive dark:text-positive-dark">
                    Rinde {formatRatePct(p.rateBp)} al año · +{formatMXN(p.earnedCents)} ganados
                  </Text>
                ) : null}
                {p.reachesWithYield ? <Text className="text-sm font-medium text-ink dark:text-ink-dark">Con lo que gana, llega sola a la meta</Text> : null}
                {p.suggestedPerPeriodCents ? (
                  <Text className="text-sm font-medium text-ink dark:text-ink-dark">
                    Guarda {formatMXN(p.suggestedPerPeriodCents)} cada {per} (te quedan {p.periodsLeft})
                  </Text>
                ) : null}
              </Card>
            </PressableScale>
          </Reveal>
        );
      })}

      <PrimaryButton label="Nueva meta" onPress={() => router.push('/meta-nueva')} />
      <EstimateNote />
    </Screen>
  );
}
