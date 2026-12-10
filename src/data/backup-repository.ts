import { getTableColumns } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import { BACKUP_TABLES, type Backup, type BackupRow, type BackupSchema, type BackupTable, type ColumnSpec, type TableSpec } from '@/domain';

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
  loans: s.loans,
  achievements: s.achievements,
  noSpendDays: s.noSpendDays,
};

const CHUNK = 50;

/** Columnas de texto que guardan una fecha de negocio 'YYYY-MM-DD'. */
const DATE_COLUMNS = new Set([
  'date',
  'startDate',
  'anchorDate',
  'endDate',
  'balanceDate',
  'nextPaymentDate',
  'statementCutoff',
  'balanceAsOf',
  'deadline',
  'firstDue',
  'periodStart',
  'periodEnd',
  'yieldSince',
]);

const TYPE: Record<string, ColumnSpec['type']> = { number: 'integer', boolean: 'boolean', json: 'json', string: 'string' };

function tableSpec(table: SQLiteTable): TableSpec {
  const spec: TableSpec = {};
  for (const [key, col] of Object.entries(getTableColumns(table))) {
    const type = TYPE[col.dataType];
    if (!type) throw new Error(`Columna "${key}" de tipo ${col.dataType} sin regla de respaldo.`);
    spec[key] = {
      type,
      nullable: !col.notNull,
      hasDefault: col.hasDefault,
      ...(col.enumValues?.length ? { enum: col.enumValues } : {}),
      ...(DATE_COLUMNS.has(key) ? { date: true } : {}),
    };
  }
  return spec;
}

/** S6: reglas de cada columna sacadas del esquema de SQLite, para validar un respaldo antes de importarlo. */
export function backupSchema(): BackupSchema {
  return Object.fromEntries(BACKUP_TABLES.map((t) => [t, tableSpec(TABLES[t])])) as BackupSchema;
}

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
  // Callback síncrono: ver `wipeData`. Si cualquier INSERT falla, se deshace todo.
  db.transaction((tx) => {
    for (const t of [...BACKUP_TABLES].reverse()) tx.delete(TABLES[t]).run();
    for (const t of BACKUP_TABLES) {
      const rows = backup.data[t];
      for (let i = 0; i < rows.length; i += CHUNK) {
        tx.insert(TABLES[t])
          .values(rows.slice(i, i + CHUNK) as never[])
          .run();
      }
    }
  });
}

/**
 * Borra todas las filas de todas las tablas (para "Borrar todo y empezar de cero").
 * El callback es síncrono a propósito: con expo-sqlite, Drizzle hace COMMIT en cuanto el callback regresa,
 * así que un callback async dejaría los DELETE fuera de la transacción. Así, o se borra todo o nada.
 */
export function wipeData(db: DB): void {
  db.transaction((tx) => {
    for (const t of [...BACKUP_TABLES].reverse()) tx.delete(TABLES[t]).run();
  });
}
