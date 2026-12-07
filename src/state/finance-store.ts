import { create } from 'zustand';

import { db } from '@/data/db';
import { createFinanceRepository } from '@/data/repositories/finance-repository';
import { emptyState, type FinanceState } from '@/domain';

const repo = createFinanceRepository(db);

interface FinanceStore {
  state: FinanceState;
  loaded: boolean;
  reload: () => Promise<void>;
}

/**
 * Estado en memoria leído de SQLite. La UI lee de aquí y le pasa `state` al motor;
 * después de cada escritura en el repositorio se llama `reload()`.
 */
export const useFinance = create<FinanceStore>()((set) => ({
  state: emptyState(),
  loaded: false,
  reload: async () => set({ state: await repo.loadState(), loaded: true }),
}));

export { repo as financeRepository };
