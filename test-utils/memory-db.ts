/**
 * Base SQLite en memoria para pruebas en Node.
 *
 * Imita la parte síncrona de expo-sqlite que usa Drizzle (`prepareSync`, `executeSync`,
 * `executeForRawResultSync`, `execSync`) sobre `node:sqlite`. Así las pruebas pasan por el mismo
 * driver de Drizzle que la app (transacciones síncronas incluidas) y corren las migraciones reales.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';

import type { DB } from '@/data/db';
import * as schema from '@/data/schema';
import { seedDatabase } from '@/data/seed';

import migrations from '../drizzle/migrations';

type Param = SQLInputValue | boolean | undefined;

/** expo-sqlite acepta booleanos y undefined; node:sqlite no. */
const toParams = (params: Param[] = []): SQLInputValue[] => params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p));

function wrapStatement(stmt: StatementSync) {
  const result = (params: Param[], arrays: boolean) => {
    const values = toParams(params);
    if (!stmt.columns().length) {
      const { changes, lastInsertRowid } = stmt.run(...values);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid), getAllSync: () => [], getFirstSync: () => null };
    }
    stmt.setReturnArrays(arrays);
    const rows = stmt.all(...values) as unknown[];
    return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
  };
  return {
    executeSync: (params?: Param[]) => result(params ?? [], false),
    executeForRawResultSync: (params?: Param[]) => result(params ?? [], true),
    finalizeSync: () => undefined,
  };
}

export interface MemoryDb {
  db: DB;
  raw: DatabaseSync;
  close: () => void;
}

/** Abre una base vacía en memoria con todas las migraciones aplicadas. Con `seed`, también los datos iniciales. */
export async function openMemoryDb({ seed = true } = {}): Promise<MemoryDb> {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const client = {
    prepareSync: (sql: string) => wrapStatement(raw.prepare(sql)),
    execSync: (sql: string) => raw.exec(sql),
  };
  const db = drizzle(client as never, { schema }) as unknown as DB;
  await migrate(db, migrations);
  if (seed) await seedDatabase(db);
  return { db, raw, close: () => raw.close() };
}
