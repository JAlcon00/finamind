import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { haptic } from '@/services/haptics';

import { PressableScale } from './pressable-scale';

/** Botón "+" para capturar un movimiento (RF-20). Es la acción principal: acento lleno y respuesta táctil. */
export function AddMovementButton() {
  return (
    <PressableScale
      scaleTo={0.9}
      onPress={() => {
        haptic.tap();
        router.push('/movimiento');
      }}
      accessibilityRole="button"
      accessibilityLabel="Capturar movimiento"
      className="h-11 w-11 items-center justify-center rounded-full bg-brand"
      style={{ shadowColor: '#4F46E5', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}>
      <SymbolView name="plus" tintColor="#FFFFFF" size={20} weight="bold" />
    </PressableScale>
  );
}
