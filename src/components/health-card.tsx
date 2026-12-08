import { type SFSymbol } from 'expo-symbols';
import { Text, View } from 'react-native';

import type { HealthResult } from '@/domain';

import { healthColor } from '@/theme/colors';
import { useIsDark } from '@/theme/use-theme-sync';

import { ScoreRing } from './score-ring';
import { Card, CardTitle } from './screen';

/** Semáforo: color, ícono y texto, nunca solo color (RNF-06). */
export function HealthCard({ health }: { health: HealthResult }) {
  const { level, score } = health;
  const dark = useIsDark();
  return (
    <Card>
      <CardTitle>Semáforo</CardTitle>
      <View className="flex-row items-center gap-3" accessible accessibilityLabel={`Salud financiera: ${level.label}, ${level.text}, ${score} de 100`}>
        <ScoreRing score={score} color={healthColor(level.key, dark)} icon={level.icon as SFSymbol} />
        <View className="flex-1">
          <Text className="text-xl font-bold text-ink dark:text-ink-dark">{level.text}</Text>
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            {level.label} · {score}/100
          </Text>
        </View>
      </View>
      {health.caps.map((c) => (
        <Text key={c} className="mt-3 text-sm font-medium text-danger dark:text-danger-dark">
          {c}
        </Text>
      ))}
      <View className="mt-3 gap-1">
        {health.components.map((c) => (
          <Text key={c.key} className="text-sm text-ink2 dark:text-ink2-dark">
            {Math.round(c.points)}/{c.weight} · {c.reason}
          </Text>
        ))}
      </View>
    </Card>
  );
}
