import { FadeIn, FadeInDown, FadeOut, LinearTransition, type WithSpringConfig } from 'react-native-reanimated';

/**
 * Tokens de movimiento (docs/DISENO.md). Equivalentes a los springs del sistema de iOS:
 * snappy para respuesta al toque, smooth para transiciones, bouncy para celebrar.
 * Las animaciones de Reanimated respetan "Reducir movimiento" del sistema (ReduceMotion.System por defecto).
 */
export const spring = {
  snappy: { damping: 22, stiffness: 320, mass: 0.8 } satisfies WithSpringConfig,
  smooth: { damping: 26, stiffness: 180, mass: 1 } satisfies WithSpringConfig,
  bouncy: { damping: 12, stiffness: 220, mass: 0.9 } satisfies WithSpringConfig,
};

export const duration = { micro: 180, standard: 320, expressive: 700 } as const;

/** Entrada escalonada de tarjetas: suben 12 pt y aparecen. */
export const enterCard = (index: number) =>
  FadeInDown.delay(Math.min(index, 8) * 45)
    .springify()
    .damping(20)
    .stiffness(180);
export const enterFade = FadeIn.duration(duration.micro);
export const exitFade = FadeOut.duration(duration.micro);
/** Cuando una tarjeta aparece, desaparece o cambia de tamaño, las demás se acomodan con este resorte. */
export const layoutSpring = LinearTransition.springify().damping(24).stiffness(200);
