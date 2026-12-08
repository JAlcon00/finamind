import { DEFAULT_CATEGORIES, defaultBudget } from '@/domain';

import type { DB } from './db';
import { buckets, categories, settings } from './schema';

/** Crea la fila de ajustes, las categorías predefinidas y las cubetas por defecto (FM-02). Es idempotente. */
export async function seedDatabase(db: DB): Promise<void> {
  // Callback síncrono para que sea atómico con expo-sqlite (ver finance-repository).
  db.transaction((tx) => {
    tx.insert(settings).values({ id: 1 }).onConflictDoNothing().run();
    tx.insert(categories)
      .values(DEFAULT_CATEGORIES.map((c, i) => ({ ...c, hidden: false, sortOrder: i })))
      .onConflictDoNothing()
      .run();
    tx.insert(buckets).values(defaultBudget().buckets).onConflictDoNothing().run();
  });
}
