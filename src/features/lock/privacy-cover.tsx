import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { BrandBadge } from '@/components/brand';

/**
 * S2: al cambiar de app, iOS toma una foto de la pantalla para el selector de apps.
 * En cuanto la app deja de estar activa ('inactive' llega antes de esa foto) se tapa todo,
 * para que no se vean saldos ni movimientos. Al volver se quita sola.
 */
export function PrivacyCover() {
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setCovered(s !== 'active'));
    return () => sub.remove();
  }, []);

  if (!covered) return null;
  return (
    <View className="absolute inset-0 z-50 items-center justify-center bg-canvas dark:bg-canvas-dark" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <BrandBadge size={88} />
    </View>
  );
}
