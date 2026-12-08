import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import { BACKUP_TABLES, type Backup, type BackupRow, type BackupTable } from '@/domain';

import type { DB } from './db';
import * as s from './schema';

const TABLES: Record<BackupTable, SQLiteTable> = {
  settings: s.settings,
  buckets: s.buckets,
  categories: s.categories,
  accounts: s.accounts,
  incomes: s.incomes,
  cards: s.cards,
  goals: s.goals,
  transactions: s.transactions,
  fixedExpenses: s.fixedExpenses,
  msiPlans: s.msiPlans,
  periodCloses: s.periodCloses,
  payoffPlans: s.payoffPlans,
};

const CHUNK = 50;

/** FM-21: lee todas las tablas tal cual (incluye borrados suaves para no perder historial). */
export async function exportData(db: DB): Promise<Record<BackupTable, BackupRow[]>> {
  const entries = await Promise.all(BACKUP_TABLES.map(async (t) => [t, (await db.select().from(TABLES[t])) as BackupRow[]] as const));
  return Object.fromEntries(entries) as Record<BackupTable, BackupRow[]>;
}

/**
 * FM-21: reemplaza todos los datos con los del respaldo en una sola transacción.
 * Si algo falla, SQLite deshace todo y los datos actuales quedan intactos.
 */
export async function importData(db: DB, backup: Backup): Promise<void> {
  await db.transaction(async (tx) => {
    for (const t of [...BACKUP_TABLES].reverse()) await tx.delete(TABLES[t]);
    for (const t of BACKUP_TABLES) {
      const rows = backup.data[t];
      for (let i = 0; i < rows.length; i += CHUNK) {
        await tx.insert(TABLES[t]).values(rows.slice(i, i + CHUNK) as never[]);
      }
    }
  });
}

/** Borra todas las filas de todas las tablas en una sola transacción (para "Borrar todo y empezar de cero"). */
export async function wipeData(db: DB): Promise<void> {
  await db.transaction(async (tx) => {
    for (const t of [...BACKUP_TABLES].reverse()) await tx.delete(TABLES[t]);
  });
}
