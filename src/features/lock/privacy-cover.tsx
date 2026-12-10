import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { usePalette } from '@/theme/use-theme-sync';

/**
 * S2: al cambiar de app, iOS toma una foto de la pantalla para el selector de apps.
 * En cuanto la app deja de estar activa ('inactive' llega antes de esa foto) se tapa todo,
 * para que no se vean saldos ni movimientos. Al volver se quita sola.
 */
export function PrivacyCover() {
  const colors = usePalette();
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setCovered(s !== 'active'));
    return () => sub.remove();
  }, []);

  if (!covered) return null;
  return (
    <View
      className="absolute inset-0 z-50 items-center justify-center gap-3 bg-canvas dark:bg-canvas-dark"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Icon name="lock.fill" size={40} color={colors.brand} />
      <Text className="text-2xl font-semibold text-ink dark:text-ink-dark">FinaMind</Text>
    </View>
  );
}
