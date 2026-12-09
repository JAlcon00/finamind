import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_500Medium } from '@expo-google-fonts/roboto/500Medium';
import { Roboto_600SemiBold } from '@expo-google-fonts/roboto/600SemiBold';
import { Roboto_700Bold } from '@expo-google-fonts/roboto/700Bold';
import { Roboto_800ExtraBold } from '@expo-google-fonts/roboto/800ExtraBold';

import { FONT_FAMILY } from './font-weight';

/**
 * Tipografía única de la app: Roboto. Sus números miden lo mismo (tabulares) y es angosta, así que
 * los montos se alinean en columna y caben sin encogerse tanto. Para cambiarla, sustituye estos
 * archivos y los nombres de `FONT_FAMILY` en `font-weight.ts`.
 */
export const appFonts = {
  [FONT_FAMILY.regular]: Roboto_400Regular,
  [FONT_FAMILY.medium]: Roboto_500Medium,
  [FONT_FAMILY.semibold]: Roboto_600SemiBold,
  [FONT_FAMILY.bold]: Roboto_700Bold,
  [FONT_FAMILY.extrabold]: Roboto_800ExtraBold,
};
