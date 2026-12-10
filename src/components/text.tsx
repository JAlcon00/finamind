import { cssInterop } from 'nativewind';
import { createContext, use } from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet, type StyleProp, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

import { fontFor } from '@/theme/font-weight';

/**
 * Todo texto de la app pasa por aquí para usar Roboto (src/theme/fonts.ts). Respeta el grosor que
 * venga de `font-bold`, `font-semibold` o `fontWeight`, y deja intacta una `fontFamily` explícita.
 * El tamaño sigue escalando con el texto grande del sistema (Dynamic Type), igual que antes.
 */
function withAppFont(style: StyleProp<TextStyle>, inherited?: TextStyle['fontWeight']): { style: TextStyle; weight: TextStyle['fontWeight'] } {
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  const { fontWeight, ...rest } = flat;
  const weight = fontWeight ?? inherited;
  if (flat.fontFamily) return { style: flat, weight };
  return { style: { ...rest, fontFamily: fontFor(weight) }, weight };
}

// Un texto dentro de otro (`<Text className="font-bold">Total <Text>$5</Text></Text>`) hereda el grosor
// del de afuera, como pasaba con la fuente del sistema.
const ParentWeight = createContext<TextStyle['fontWeight']>(undefined);

/**
 * Tope para el texto grande del sistema dentro de un espacio fijo (los widgets de Inicio, como en iOS).
 * Fuera de un `<MaxFontScale>` el texto crece sin tope.
 */
export const MaxFontScale = createContext<number | undefined>(undefined);

function AppText({ style, maxFontSizeMultiplier, ...props }: TextProps) {
  const { style: resolved, weight } = withAppFont(style, use(ParentWeight));
  const cap = use(MaxFontScale);
  return (
    <ParentWeight value={weight}>
      <RNText {...props} maxFontSizeMultiplier={maxFontSizeMultiplier ?? cap} style={resolved} />
    </ParentWeight>
  );
}

function AppTextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={withAppFont(style).style} />;
}

// NativeWind convierte `className` en `style` antes de llegar aquí, así se ve el grosor final.
cssInterop(AppText, { className: 'style' });
cssInterop(AppTextInput, { className: { target: 'style', nativeStyleToProp: { textAlign: true } } });

export { AppText as Text, AppTextInput as TextInput };
