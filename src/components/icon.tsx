import { SymbolView, type SymbolWeight } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

import { platformSymbol, type IconName } from '@/theme/icons';

/**
 * Único componente de íconos de la app: SF Symbols en iOS y Material Symbols en Android.
 *
 * Por defecto es decorativo y VoiceOver lo ignora (el texto de al lado ya dice qué es).
 * Si el ícono va solo y comunica algo, pasa `label` y se anuncia como imagen.
 */
export function Icon({
  name,
  size = 18,
  color,
  weight,
  label,
  style,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  weight?: SymbolWeight;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const a11y = label
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
    : { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  return <SymbolView name={platformSymbol(name)} size={size} tintColor={color} weight={weight} style={style} {...a11y} />;
}
