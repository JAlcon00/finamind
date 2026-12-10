import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { backupDatabaseAsync, defaultDatabaseDirectory } from 'expo-sqlite';

import { DATABASE_NAME, databaseOpenError, db, isEncrypted, sqlite } from '@/data/db';
import { openCompanionDatabase } from '@/data/encryption';
import { seedDatabase } from '@/data/seed';
import { todayISO } from '@/domain';
import { shareBackup } from '@/services/backup';
import { reportError } from '@/services/telemetry';
import { useFinance } from '@/state/finance-store';
import migrations from '../../../drizzle/migrations';

import { needsSafetyCopy } from './migration-plan';

/** Copia de la base tomada justo antes de aplicar migraciones nuevas (se reemplaza en cada actualización). */
export const SAFETY_COPY_NAME = 'finamind-antes-de-actualizar.db';

export type StartupStage = 'open' | 'copy' | 'migrate' | 'seed' | 'load';

export class StartupError extends Error {
  constructor(
    readonly stage: StartupStage,
    readonly original: unknown,
  ) {
    super(original instanceof Error ? original.message : String(original));
    this.name = 'StartupError';
  }
}

/** Momento (folderMillis) de la última migración aplicada, o null si la base es nueva. */
export function lastAppliedMigration(): number | null {
  const table = sqlite.getFirstSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'");
  if (!table) return null;
  const row = sqlite.getFirstSync<{ created_at: number | string | null }>('SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1');
  return row?.created_at == null ? null : Number(row.created_at);
}

async function makeSafetyCopy(): Promise<void> {
  // Con la misma clave: la copia queda cifrada como la base.
  const dest = await openCompanionDatabase(SAFETY_COPY_NAME, isEncrypted);
  try {
    await backupDatabaseAsync({ sourceDatabase: sqlite, destDatabase: dest });
  } finally {
    await dest.closeAsync();
  }
}

async function step<T>(stage: StartupStage, fn: () => Promise<T> | T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw new StartupError(stage, e);
  }
}

/**
 * P2: arranque en orden. Si hay migraciones nuevas sobre una base con datos, primero se copia la base;
 * si la copia falla no se migra. drizzle aplica las migraciones en una transacción, así que un fallo
 * deja la base como estaba y "Reintentar" es seguro.
 */
export async function runStartup(): Promise<void> {
  if (databaseOpenError) throw new StartupError('open', databaseOpenError);
  const last = await step('copy', lastAppliedMigration);
  if (needsSafetyCopy(migrations.journal.entries, last)) await step('copy', makeSafetyCopy);
  await step('migrate', () => migrate(db, migrations));
  await step('seed', () => seedDatabase(db));
  await step('load', () => useFinance.getState().reload());
}

async function shareFile(file: File): Promise<void> {
  await Sharing.shareAsync(file.uri, { mimeType: 'application/x-sqlite3', dialogTitle: 'Guardar copia de FinaMind', UTI: 'public.database' });
}

/**
 * Salida de emergencia: primero intenta el respaldo normal (JSON que se puede restaurar en Ajustes);
 * si eso falla porque la base no está al día, comparte una copia completa de la base.
 * Si la base ni siquiera abrió, comparte el archivo tal cual está en el teléfono.
 */
export async function shareEmergencyBackup(): Promise<void> {
  if (databaseOpenError) {
    const dir = String(defaultDatabaseDirectory);
    await shareFile(new File(`${dir.startsWith('file://') ? '' : 'file://'}${dir}/${DATABASE_NAME}`));
    return;
  }
  try {
    await shareBackup();
    return;
  } catch (e) {
    reportError(e, { where: 'startup.export-json' });
  }
  const bytes = await sqlite.serializeAsync();
  const file = new File(Paths.cache, `finamind-base-${todayISO()}.db`);
  try {
    if (file.exists) file.delete();
    file.create();
    await file.write(bytes);
    await shareFile(file);
  } finally {
    if (file.exists) file.delete();
  }
}
