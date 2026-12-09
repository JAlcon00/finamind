import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen } from '@/components/form';
import { HelpButton } from '@/components/help-button';
import { Icon } from '@/components/icon';
import { ProgressBar } from '@/components/progress-bar';
import { Card, Reveal } from '@/components/screen';
import { ACHIEVEMENTS, GROUP_LABEL, GROUP_ORDER, progressText, shortDate, TIER_LABEL, TIER_POINTS, TOTAL_POINTS, type AchievementStatus, type MedalTier } from '@/domain';
import { Medal, MEDAL_COLORS } from '@/features/achievements/medal';
import { useAchievements } from '@/features/achievements/use-achievements';
import { usePalette } from '@/theme/use-theme-sync';

const TIERS: MedalTier[] = ['bronze', 'silver', 'gold', 'emerald'];

function Summary({ list, points, unlockedCount }: { list: AchievementStatus[]; points: number; unlockedCount: number }) {
  const colors = usePalette();
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <Medal tier="gold" icon="trophy.fill" unlocked size={56} />
        <View className="flex-1">
          <Text className="text-[28px] font-bold text-ink dark:text-ink-dark" style={{ fontVariant: ['tabular-nums'] }}>
            {points.toLocaleString('es-MX')} puntos
          </Text>
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            Llevas {unlockedCount} de {ACHIEVEMENTS.length} logros · máximo {TOTAL_POINTS.toLocaleString('es-MX')} puntos
          </Text>
        </View>
        <HelpButton topic="logros" size={20} />
      </View>
      <ProgressBar ratio={points / TOTAL_POINTS} colors={MEDAL_COLORS.gold.gradient} />
      <View className="flex-row justify-between">
        {TIERS.map((t) => {
          const won = list.filter((s) => s.unlocked && s.def.tier === t).length;
          const all = list.filter((s) => s.def.tier === t).length;
          return (
            <View key={t} className="items-center gap-1" accessible accessibilityLabel={`${TIER_LABEL[t]}: ${won} de ${all}`}>
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: MEDAL_COLORS[t].gradient[1] }} />
              <Text className="text-xs font-semibold text-ink dark:text-ink-dark">{TIER_LABEL[t]}</Text>
              <Text className="text-xs text-ink2 dark:text-ink2-dark" style={{ fontVariant: ['tabular-nums'] }}>
                {won}/{all}
              </Text>
            </View>
          );
        })}
      </View>
      <View className="flex-row items-start gap-2">
        <Icon name="star.fill" size={14} color={colors.goldText} />
        <Text className="flex-1 text-xs text-ink2 dark:text-ink2-dark">
          Bronce {TIER_POINTS.bronze}, Plata {TIER_POINTS.silver}, Oro {TIER_POINTS.gold} y Esmeralda {TIER_POINTS.emerald} puntos. Lo que ganas se queda aunque después bajes.
        </Text>
      </View>
    </Card>
  );
}

function Row({ s }: { s: AchievementStatus }) {
  const { def } = s;
  const ratio = s.current / def.target;
  const status = s.unlocked ? `Ganado el ${shortDate(s.unlockedAt!)}` : progressText(s);
  return (
    <View
      className="flex-row items-center gap-3 py-2.5"
      accessible
      accessibilityLabel={`${def.title}, medalla de ${TIER_LABEL[def.tier]}. ${def.how} ${s.unlocked ? status : `Por ganar: llevas ${status}.`}`}>
      <Medal tier={def.tier} icon={def.icon} unlocked={s.unlocked} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text className={`flex-1 text-base font-semibold ${s.unlocked ? 'text-ink dark:text-ink-dark' : 'text-ink2 dark:text-ink2-dark'}`}>{def.title}</Text>
          <Text className="text-xs font-semibold text-ink2 dark:text-ink2-dark">
            {TIER_LABEL[def.tier]} · {TIER_POINTS[def.tier]}
          </Text>
        </View>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">{def.how}</Text>
        {s.unlocked ? (
          <Text className="text-xs font-medium text-positive dark:text-positive-dark">{status}</Text>
        ) : ratio > 0 ? (
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <ProgressBar ratio={ratio} colors={MEDAL_COLORS[def.tier].gradient} height={6} />
            </View>
            <Text className="text-xs text-ink2 dark:text-ink2-dark" style={{ fontVariant: ['tabular-nums'] }}>
              {status}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** FM-41: "Mis logros": puntos, medallas ganadas a color y las que faltan con su avance. */
export default function AchievementsScreen() {
  const { list, points, unlockedCount } = useAchievements();
  return (
    <FormScreen>
      <Summary list={list} points={points} unlockedCount={unlockedCount} />
      {GROUP_ORDER.map((g, i) => {
        const items = list.filter((s) => s.def.group === g);
        const won = items.filter((s) => s.unlocked).length;
        return (
          <Reveal key={g} index={i + 1}>
            <View className="gap-1">
              <Text accessibilityRole="header" className="px-1 text-xs font-semibold uppercase text-ink2 dark:text-ink2-dark">
                {GROUP_LABEL[g]} · {won} de {items.length}
              </Text>
              <Card className="py-1">
                {items.map((s) => (
                  <Row key={s.def.key} s={s} />
                ))}
              </Card>
            </View>
          </Reveal>
        );
      })}
    </FormScreen>
  );
}
