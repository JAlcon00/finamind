import { router } from 'expo-router';
import { Icon } from '@/components/icon';

import { haptic } from '@/services/haptics';
import { usePalette } from '@/theme/use-theme-sync';

import { PressableScale } from './pressable-scale';

/** Botón "+" para capturar un movimiento (RF-20). Es la acción principal: acento lleno y respuesta táctil. */
export function AddMovementButton() {
  const colors = usePalette();
  return (
    <PressableScale
      scaleTo={0.9}
      onPress={() => {
        haptic.tap();
        router.push('/movimiento');
      }}
      accessibilityRole="button"
      accessibilityLabel="Anotar un gasto o un ingreso"
      className="h-11 w-11 items-center justify-center rounded-full bg-brand dark:bg-brand-dark"
      style={{ shadowColor: '#064E3B', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}>
      <Icon name="plus" color={colors.onBrand} size={20} weight="bold" />
    </PressableScale>
  );
}
