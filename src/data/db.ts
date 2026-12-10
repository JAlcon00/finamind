import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { openEncryptedDatabase } from './encryption';
import type { OpenPlan } from './encryption-plan';
import * as schema from './schema';

export const DATABASE_NAME = 'finamind.db';

function open(): { sqlite: SQLiteDatabase; plan: OpenPlan | 'failed'; openError: unknown } {
  try {
    const { db, plan } = openEncryptedDatabase(DATABASE_NAME, { enableChangeListener: true });
    return { sqlite: db, plan, openError: null };
  } catch (e) {
    // P2: si la base no abre, la app no truena al importar este archivo: usa una base vacía en memoria
    // y el arranque (runStartup) muestra la pantalla de recuperación con el error.
    return { sqlite: openDatabaseSync(':memory:'), plan: 'failed', openError: e };
  }
}

const opened = open();

export const sqlite = opened.sqlite;
/** Cómo se abrió la base: 'plain' en Expo Go, 'create'/'open'/'migrate' con SQLCipher, 'failed' si no abrió. */
export const databasePlan = opened.plan;
/** Error al abrir finamind.db (null si abrió bien). */
export const databaseOpenError = opened.openError;
export const isEncrypted = databasePlan !== 'plain' && databasePlan !== 'failed';

sqlite.execSync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

export const db = drizzle(sqlite, { schema });
export type DB = typeof db;
