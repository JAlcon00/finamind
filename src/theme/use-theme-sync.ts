import { colorScheme, useColorScheme } from 'nativewind';
import { useEffect } from 'react';

import { usePreferences } from '@/state/preferences-store';
import { palette } from './colors';

/** Aplica Claro / Oscuro / Automático sin reiniciar la app (FM-01). */
export function useThemeSync() {
  const theme = usePreferences((p) => p.theme);
  useEffect(() => {
    colorScheme.set(theme);
  }, [theme]);
}

export function usePalette() {
  const { colorScheme: scheme } = useColorScheme();
  return palette[scheme === 'dark' ? 'dark' : 'light'];
}

export function useIsDark() {
  const { colorScheme: scheme } = useColorScheme();
  return scheme === 'dark';
}
