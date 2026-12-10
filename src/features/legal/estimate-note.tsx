import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { usePalette } from '@/theme/use-theme-sync';

import { ESTIMATE_NOTE } from './documents';

/**
 * Aviso corto y siempre visible debajo de las cifras: son aproximadas, salen de lo que el usuario anotó
 * y no descuentan impuestos (como la retención del SAT). Al tocarlo abre los Términos, donde está completo.
 */
export function EstimateNote() {
  const colors = usePalette();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terminos' } })}
      accessibilityRole="link"
      accessibilityLabel={ESTIMATE_NOTE}
      accessibilityHint="Abre los Términos y condiciones"
      className="min-h-11 flex-row items-start gap-2 px-1 py-2">
      <Icon name="info.circle.fill" size={14} color={colors.muted} style={{ marginTop: 2 }} />
      <View className="flex-1">
        <Text className="text-xs leading-[18px] text-ink2 dark:text-ink2-dark">
          {ESTIMATE_NOTE} <Text className="font-medium text-brand dark:text-brand-dark">Más info</Text>
        </Text>
      </View>
    </Pressable>
  );
}
