import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Text, View } from 'react-native';

import type { HealthResult } from '@/domain';

import { Card, CardTitle } from './screen';

/** Semáforo: color, ícono y texto, nunca solo color (RNF-06). */
export function HealthCard({ health }: { health: HealthResult }) {
  const { level, score } = health;
  return (
    <Card>
      <CardTitle>Semáforo</CardTitle>
      <View
        className="flex-row items-center gap-3"
        accessible
        accessibilityLabel={`Salud financiera: ${level.label}, ${level.text}, ${score} de 100`}>
        <View className="h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: level.color }}>
          <SymbolView name={level.icon as SFSymbol} tintColor="#ffffff" size={28} />
        </View>
        <View className="flex-1">
          <Text className="text-xl font-bold text-slate-900 dark:text-slate-50">{level.text}</Text>
          <Text className="text-sm text-slate-500 dark:text-slate-400">
            {level.label} · {score}/100
          </Text>
        </View>
      </View>
      {health.caps.map((c) => (
        <Text key={c} className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
          {c}
        </Text>
      ))}
      <View className="mt-3 gap-1">
        {health.components.map((c) => (
          <Text key={c.key} className="text-sm text-slate-600 dark:text-slate-300">
            {Math.round(c.points)}/{c.weight} · {c.reason}
          </Text>
        ))}
      </View>
    </Card>
  );
}
