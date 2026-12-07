import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable } from 'react-native';

/** Botón "+" para capturar un movimiento (RF-20). */
export function AddMovementButton() {
  return (
    <Pressable
      onPress={() => router.push('/movimiento')}
      accessibilityRole="button"
      accessibilityLabel="Capturar movimiento"
      className="h-11 w-11 items-center justify-center rounded-full bg-brand active:opacity-80">
      <SymbolView name="plus" tintColor="#ffffff" size={20} weight="bold" />
    </Pressable>
  );
}
