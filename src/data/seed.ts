import { DEFAULT_CATEGORIES, defaultBudget } from '@/domain';

import type { DB } from './db';
import { buckets, categories, settings } from './schema';

/** Crea la fila de ajustes, las categorías predefinidas y las cubetas por defecto (FM-02). Es idempotente. */
export async function seedDatabase(db: DB): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(settings).values({ id: 1 }).onConflictDoNothing();
    await tx
      .insert(categories)
      .values(DEFAULT_CATEGORIES.map((c, i) => ({ ...c, hidden: false, sortOrder: i })))
      .onConflictDoNothing();
    await tx.insert(buckets).values(defaultBudget().buckets).onConflictDoNothing();
  });
}
