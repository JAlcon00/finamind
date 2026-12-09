/**
 * Con fuentes propias, iOS y Android no eligen el grosor a partir de `fontWeight`: cada grosor es
 * un archivo con su propio nombre. Aquí se traduce `font-bold`, `fontWeight: '800'`, etc. al archivo.
 * Sin dependencias de React Native para poder probarlo solo.
 */
export const FONT_FAMILY = {
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  semibold: 'Roboto_600SemiBold',
  bold: 'Roboto_700Bold',
  extrabold: 'Roboto_800ExtraBold',
} as const;

export type FontWeightValue = string | number | undefined;

/** Nombre de la fuente para un grosor de React Native. Lo que no se carga cae al más cercano. */
export function fontFor(weight: FontWeightValue): string {
  if (weight === 'bold') return FONT_FAMILY.bold;
  const n = Number(weight);
  if (!Number.isFinite(n) || n <= 400) return FONT_FAMILY.regular;
  if (n <= 500) return FONT_FAMILY.medium;
  if (n <= 600) return FONT_FAMILY.semibold;
  if (n <= 700) return FONT_FAMILY.bold;
  return FONT_FAMILY.extrabold;
}
