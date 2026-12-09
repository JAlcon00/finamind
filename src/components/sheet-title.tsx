import { View } from 'react-native';
import { Text } from '@/components/text';

import { usePalette } from '@/theme/use-theme-sync';

/**
 * Título de las hojas con la rayita (grabber) encima, para indicar que se cierran deslizando hacia abajo.
 * Se dibuja en el encabezado porque la rayita nativa solo existe en `formSheet`, y `formSheet`
 * hace desaparecer la hoja cuando un campo con autoFocus abre el teclado al presentarse.
 */
export function SheetTitle({ children }: { children: string }) {
  const colors = usePalette();
  return (
    <View className="items-center">
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="mb-1.5 h-[5px] w-9 rounded-full"
        style={{ backgroundColor: colors.muted, opacity: 0.45 }}
      />
      <Text accessibilityRole="header" numberOfLines={1} className="text-[17px] font-semibold text-ink dark:text-ink-dark">
        {children}
      </Text>
    </View>
  );
}
