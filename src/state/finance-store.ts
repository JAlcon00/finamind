import { Alert } from 'react-native';
import { create } from 'zustand';

import { db } from '@/data/db';
import { createFinanceRepository, type FinanceRepository, type OnboardingStatus } from '@/data/repositories/finance-repository';
import { emptyState, type FinanceState } from '@/domain';

const repo = createFinanceRepository(db);

interface FinanceStore {
  state: FinanceState;
  onboarding: OnboardingStatus;
  loaded: boolean;
  reload: () => Promise<void>;
  /** Ejecuta una escritura en el repositorio y recarga el estado. */
  mutate: <T>(fn: (repo: FinanceRepository) => Promise<T>) => Promise<T>;
}

/**
 * Estado en memoria leído de SQLite. La UI lee de aquí y le pasa `state` al motor;
 * toda escritura pasa por `mutate`, que recarga al terminar.
 */
export const useFinance = create<FinanceStore>()((set, get) => ({
  state: emptyState(),
  onboarding: { done: false, step: 0 },
  loaded: false,
  reload: async () => {
    const [state, onboarding] = await Promise.all([repo.loadState(), repo.getOnboarding()]);
    set({ state, onboarding, loaded: true });
  },
  mutate: async (fn) => {
    try {
      const result = await fn(repo);
      await get().reload();
      return result;
    } catch (e) {
      // FM-25: un guardado que falla nunca es silencioso. Se relanza para que la pantalla no siga como si hubiera salido bien.
      Alert.alert('No se pudo guardar', `${(e as Error).message ?? 'Error desconocido'}. Intenta de nuevo.`);
      throw e;
    }
  },
}));
