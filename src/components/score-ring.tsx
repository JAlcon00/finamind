import { Icon } from '@/components/icon';
import type { IconName } from '@/theme/icons';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { spring } from '@/theme/motion';
import { usePalette } from '@/theme/use-theme-sync';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Anillo de 0 a 100 que se llena con resorte; el ícono del nivel va al centro (el color nunca va solo). */
export function ScoreRing({ score, color, icon, size = 64 }: { score: number; color: string; icon: IconName; size?: number }) {
  const colors = usePalette();
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(150, withSpring(Math.max(0, Math.min(100, score)) / 100, spring.smooth)));
  }, [score, progress]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.fill} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          animatedProps={props}
        />
      </Svg>
      <Icon name={icon} color={color} size={size * 0.38} />
    </View>
  );
}
