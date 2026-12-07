import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { GOAL_LEVELS } from '@/domain';

const LEVEL_NAMES = ['Arrancando', 'Nivel 1', 'Nivel 2', 'Nivel 3', '¡Meta cumplida!'];

/**
 * Barra de progreso gamificada (S-03): 4 niveles en 25, 50, 75 y 100%.
 * Al subir de nivel la insignia rebota; la vibración la dispara quien aporta.
 */
export function GoalBar({ pct, level, color }: { pct: number; level: number; color: string }) {
  const width = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    width.value = withTiming(pct, { duration: 700 });
  }, [pct, width]);

  useEffect(() => {
    if (level > 0) scale.value = withSequence(withSpring(1.25), withSpring(1));
  }, [level, scale]);

  const fill = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  const badge = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View className="gap-2" accessible accessibilityLabel={`Avance ${Math.round(pct * 100)}%, ${LEVEL_NAMES[level]}`}>
      <View className="h-4 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <Animated.View className="h-4 rounded-full" style={[{ backgroundColor: color }, fill]} />
        {[1, 2, 3].map((i) => (
          <View key={i} className="absolute h-4 w-0.5 bg-white/70 dark:bg-black/50" style={{ left: `${(i / GOAL_LEVELS) * 100}%` }} />
        ))}
      </View>
      <View className="flex-row items-center justify-between">
        <Animated.View style={badge} className="flex-row gap-1">
          {Array.from({ length: GOAL_LEVELS }, (_, i) => (
            <Text key={i} className="text-base">
              {i < level ? '⭐️' : '☆'}
            </Text>
          ))}
        </Animated.View>
        <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          {LEVEL_NAMES[level]} · {Math.round(pct * 100)}%
        </Text>
      </View>
    </View>
  );
}
