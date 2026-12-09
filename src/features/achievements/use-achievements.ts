import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';

import { evaluateAchievements, todayISO, unlockMessage, type AchievementsResult, type FinanceState } from '@/domain';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { useToast } from '@/state/toast-store';

// El cálculo revisa varios periodos: se comparte entre el vigilante y las pantallas mientras los datos no cambien.
let cache: { state: FinanceState; today: string; result: AchievementsResult } | null = null;

function evaluate(state: FinanceState, today: string): AchievementsResult {
  if (cache?.state !== state || cache.today !== today) cache = { state, today, result: evaluateAchievements(state, today) };
  return cache.result;
}

/** FM-41: logros con los datos de hoy (lo ya guardado nunca se pierde). */
export function useAchievements() {
  const state = useFinance((f) => f.state);
  const today = todayISO();
  return useMemo(() => evaluate(state, today), [state, today]);
}

/**
 * FM-41: cuando los datos ganan un logro nuevo, lo guarda con la fecha de hoy y lo festeja con
 * un aviso y vibración. Vive en el layout raíz para enterarse sin importar la pantalla.
 */
export function useAchievementWatcher(enabled: boolean) {
  const { newlyUnlocked } = useAchievements();
  const saving = useRef(false);

  useEffect(() => {
    if (!enabled || !newlyUnlocked.length || saving.current) return;
    saving.current = true;
    const today = todayISO();
    useFinance
      .getState()
      .mutate((repo) => repo.unlockAchievements(newlyUnlocked.map((d) => ({ key: d.key, unlockedAt: today }))))
      .then(() => {
        haptic.success();
        useToast.getState().show(unlockMessage(newlyUnlocked), undefined, { icon: 'medal.fill', action: { label: 'Ver', run: () => router.push('/logros') } });
      })
      .catch(() => undefined)
      .finally(() => {
        saving.current = false;
      });
  }, [enabled, newlyUnlocked]);
}
