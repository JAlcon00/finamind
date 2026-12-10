import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { Icon } from '@/components/icon';
import { DEFAULT_PIN_LENGTH, type PinLength } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

function Key({ k, onPress, bioLabel }: { k: (typeof KEYS)[number]; onPress: () => void; bioLabel?: string | null }) {
  const colors = usePalette();
  if (k === 'bio' && !bioLabel) return <View className="h-20 w-20" />;
  const label = k === 'bio' ? bioLabel! : k;
  const a11y = k === 'del' ? 'Borrar' : k === 'bio' ? `Usar ${bioLabel}` : k;
  const digit = k !== 'del' && k !== 'bio';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      className={`h-20 w-20 items-center justify-center rounded-full ${digit ? 'bg-card active:bg-fill dark:bg-card-dark dark:active:bg-fill-dark' : ''}`}>
      {k === 'del' ? (
        <Icon name="delete.left" size={26} color={colors.brand} />
      ) : (
        <Text className={digit ? 'text-3xl text-ink dark:text-ink-dark' : 'text-sm font-medium text-brand dark:text-brand-dark'}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Teclado numérico con puntos de progreso para el código de 4 o 6 dígitos (FM-22, S8). */
export function PinPad({
  value,
  onChange,
  onBiometric,
  bioLabel,
  disabled,
  length = DEFAULT_PIN_LENGTH,
}: {
  value: string;
  onChange: (v: string) => void;
  onBiometric?: () => void;
  bioLabel?: string | null;
  disabled?: boolean;
  length?: PinLength;
}) {
  const press = (k: (typeof KEYS)[number]) => {
    if (disabled) return;
    Haptics.selectionAsync().catch(() => undefined);
    if (k === 'bio') onBiometric?.();
    else if (k === 'del') onChange(value.slice(0, -1));
    else if (value.length < length) onChange(value + k);
  };
  return (
    <View className="items-center gap-8">
      <View className="flex-row gap-4" accessible accessibilityLabel={`${value.length} de ${length} dígitos`}>
        {Array.from({ length }, (_, i) => (
          <View key={i} className={`h-4 w-4 rounded-full border-2 border-brand dark:border-brand-dark ${i < value.length ? 'bg-brand dark:bg-brand-dark' : ''}`} />
        ))}
      </View>
      <View className={`w-72 flex-row flex-wrap justify-between gap-y-4 ${disabled ? 'opacity-40' : ''}`}>
        {KEYS.map((k) => (
          <Key key={k} k={k} onPress={() => press(k)} bioLabel={bioLabel} />
        ))}
      </View>
    </View>
  );
}
