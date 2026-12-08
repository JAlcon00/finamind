import * as Haptics from 'expo-haptics';

const ignore = () => undefined;

/**
 * Hápticos con significado (docs/DISENO.md): no se usan en cada toque.
 * - select: cambio de selección (segmentos, reordenar al pasar sobre otra fila)
 * - lift / drop: levantar y soltar algo que se arrastra
 * - success / warning: confirmar o advertir
 */
export const haptic = {
  select: () => Haptics.selectionAsync().catch(ignore),
  lift: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore),
  drop: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(ignore),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(ignore),
};
