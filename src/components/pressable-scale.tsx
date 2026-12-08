import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { spring } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Botón con respuesta inmediata: se encoge al presionar y regresa con resorte (docs/DISENO.md).
 * Úsalo para tarjetas y botones tocables; las filas de listas usan resaltado, no escala.
 */
export function PressableScale({
  children,
  scaleTo = 0.97,
  className,
  style,
  ...props
}: PressableProps & { children: ReactNode; scaleTo?: number; className?: string; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...props}
      className={className}
      style={[style, animated]}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, spring.snappy));
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, spring.snappy));
        props.onPressOut?.(e);
      }}>
      {children}
    </AnimatedPressable>
  );
}
