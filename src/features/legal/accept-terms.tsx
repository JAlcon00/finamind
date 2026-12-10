import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { haptic } from '@/services/haptics';
import { usePalette } from '@/theme/use-theme-sync';

import type { LegalDocKey } from './documents';

const open = (doc: LegalDocKey) => router.push({ pathname: '/legal/[doc]', params: { doc } });

/** Casilla "Leí y acepto" con enlaces a los dos documentos. Se usa en el primer paso del onboarding. */
export function AcceptTerms({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const colors = usePalette();
  return (
    <View className="gap-2 rounded-2xl bg-card px-4 py-3 dark:bg-card-dark">
      <Pressable
        onPress={() => {
          haptic.select();
          onChange(!checked);
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        className="min-h-11 flex-row items-center gap-3">
        <Icon name={checked ? 'checkmark.circle.fill' : 'circle'} size={24} color={checked ? colors.brand : colors.muted} />
        <Text className="flex-1 text-base text-ink dark:text-ink-dark">Leí y acepto los Términos y el Aviso de privacidad</Text>
      </Pressable>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">Las cifras de FinaMind son aproximadas: salen de lo que tú anotes y no descuentan impuestos del SAT.</Text>
      <View className="flex-row flex-wrap gap-x-5">
        <Pressable onPress={() => open('terminos')} accessibilityRole="link" hitSlop={8} className="min-h-11 justify-center">
          <Text className="text-base font-medium text-brand dark:text-brand-dark">Términos</Text>
        </Pressable>
        <Pressable onPress={() => open('privacidad')} accessibilityRole="link" hitSlop={8} className="min-h-11 justify-center">
          <Text className="text-base font-medium text-brand dark:text-brand-dark">Aviso de privacidad</Text>
        </Pressable>
      </View>
    </View>
  );
}
