import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { spring } from '@/theme/motion';

/** Barra de avance con degradado que crece con resorte cuando cambia el valor (0 a 1). */
export function ProgressBar({ ratio, colors, height = 10 }: { ratio: number; colors: [string, string]; height?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withSpring(Math.max(0, Math.min(1, ratio)), spring.smooth));
  }, [ratio, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View className="overflow-hidden rounded-full bg-fill dark:bg-fill-dark" style={{ height }}>
      <Animated.View style={[{ height: '100%', borderRadius: 999, overflow: 'hidden' }, fill]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}
