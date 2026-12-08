import { useEffect } from 'react';
import { AppState } from 'react-native';

import { shouldLock } from '@/domain';
import { useLock } from '@/state/lock-store';
import { usePreferences } from '@/state/preferences-store';

/** FM-22: bloquea al abrir y al volver de segundo plano tras el tiempo de gracia. */
export function useAppLock(): boolean {
  const enabled = usePreferences((p) => p.lock);
  const locked = useLock((l) => l.locked);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      const { backgroundedAt, setBackgroundedAt, setLocked } = useLock.getState();
      if (s === 'background') setBackgroundedAt(Date.now());
      if (s === 'active' && backgroundedAt !== null) {
        if (shouldLock(usePreferences.getState().lock, backgroundedAt, Date.now())) setLocked(true);
        setBackgroundedAt(null);
      }
    });
    return () => sub.remove();
  }, []);

  return enabled && locked;
}
