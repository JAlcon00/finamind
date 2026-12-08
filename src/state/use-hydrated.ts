import { useSyncExternalStore } from 'react';

import { usePreferences } from './preferences-store';

/** true cuando las preferencias guardadas ya se cargaron (evita mostrar la app antes de saber si hay bloqueo). */
export function usePreferencesHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => usePreferences.persist.onFinishHydration(cb),
    () => usePreferences.persist.hasHydrated(),
  );
}
