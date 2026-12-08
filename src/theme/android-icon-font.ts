import { MaterialSymbolsRounded_400Regular } from '@expo-google-fonts/material-symbols-rounded/400Regular';
import { MaterialSymbolsRounded_400Regular_Filled } from '@expo-google-fonts/material-symbols-rounded/400Regular_Filled';
/** Fuente de Material Symbols que recibe `SymbolView` en Android y web. */
export type AndroidIconFont = { name: string; font: number };

/**
 * Android y web: Material Symbols Rounded, el estilo de Google en Pixel y el más cercano a
 * One UI de Samsung. Los SF Symbols `.fill` usan la variante rellena, como en el sistema.
 */
export function androidIconFont(filled: boolean): AndroidIconFont | undefined {
  return filled
    ? { name: 'MaterialSymbolsRounded_400Regular_Filled', font: MaterialSymbolsRounded_400Regular_Filled }
    : { name: 'MaterialSymbolsRounded_400Regular', font: MaterialSymbolsRounded_400Regular };
}
