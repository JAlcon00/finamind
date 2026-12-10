import { getRandomBytes } from 'expo-crypto';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseAsync, openDatabaseSync, type SQLiteDatabase, type SQLiteOpenOptions } from 'expo-sqlite';

import { planOpen, type OpenPlan } from './encryption-plan';

/**
 * S4: clave de la base en el llavero. AFTER_FIRST_UNLOCK (sin "this device only") para que, al pasar a un iPhone
 * nuevo desde un respaldo cifrado de iCloud o de la Mac, la clave viaje con la base y no se pierdan los datos.
 */
const KEY_ITEM = 'finamind.db.key.v1';
const KEY_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

const TMP_SUFFIX = '.cifrando';
const PLAIN_SUFFIX = '.sin-cifrar';

export class DatabaseUnreadableError extends Error {
  constructor() {
    super('La base está cifrada y no se encontró su clave en el llavero.');
    this.name = 'DatabaseUnreadableError';
  }
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const keyClause = (hex: string) => `"x'${hex}'"`;

function readKey(): string | null {
  return SecureStore.getItem(KEY_ITEM, KEY_OPTIONS);
}

function createKey(): string {
  const hex = toHex(getRandomBytes(32));
  SecureStore.setItem(KEY_ITEM, hex, KEY_OPTIONS);
  return hex;
}

function hasCipher(db: SQLiteDatabase): boolean {
  try {
    return Boolean(db.getFirstSync<{ cipher_version?: string }>('PRAGMA cipher_version')?.cipher_version);
  } catch {
    return false;
  }
}

function tableCount(db: SQLiteDatabase): number | null {
  try {
    return db.getFirstSync<{ n: number }>("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'")?.n ?? 0;
  } catch {
    return null;
  }
}

const fileFor = (path: string) => new File(path.startsWith('file://') ? path : `file://${path}`);

function openKeyed(name: string, hex: string, options: SQLiteOpenOptions): SQLiteDatabase {
  const db = openDatabaseSync(name, options);
  db.execSync(`PRAGMA key = ${keyClause(hex)};`);
  if (tableCount(db) == null) {
    db.closeSync();
    throw new DatabaseUnreadableError();
  }
  return db;
}

/**
 * Si una migración a cifrado se cortó (app cerrada a la mitad), deja todo como antes de empezar:
 * - quedó la copia sin cifrar y no hay base: se regresa la copia.
 * - quedó la copia sin cifrar y la base nueva: la base nueva ya está completa, se borra la copia.
 * - quedó un archivo temporal a medio cifrar: se borra y se vuelve a cifrar desde la base.
 */
function recoverInterruptedMigration(dir: string, name: string): void {
  const main = fileFor(`${dir}/${name}`);
  const plain = fileFor(`${dir}/${name}${PLAIN_SUFFIX}`);
  const tmp = fileFor(`${dir}/${name}${TMP_SUFFIX}`);
  if (plain.exists) {
    if (main.exists) plain.delete();
    else plain.rename(name);
  }
  if (tmp.exists) tmp.delete();
}

function migrateToEncrypted(probe: SQLiteDatabase, name: string, hex: string): void {
  const path = probe.databasePath;
  const dir = path.slice(0, path.lastIndexOf('/'));
  const tmpPath = `${path}${TMP_SUFFIX}`;
  const version = probe.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  probe.execSync(`ATTACH DATABASE '${tmpPath.replace(/'/g, "''")}' AS cifrada KEY ${keyClause(hex)};`);
  probe.execSync("SELECT sqlcipher_export('cifrada');");
  probe.execSync(`PRAGMA cifrada.user_version = ${Number(version)};`);
  probe.execSync('DETACH DATABASE cifrada;');
  probe.closeSync();
  // Al cerrar, SQLite vacía el WAL en el archivo. Restos -wal/-shm de la base sin cifrar ya no sirven.
  for (const ext of ['-wal', '-shm']) {
    const f = fileFor(`${path}${ext}`);
    if (f.exists) f.delete();
  }
  // Cambio en dos pasos para que un corte a la mitad nunca deje sin base (ver recoverInterruptedMigration).
  fileFor(path).rename(`${name}${PLAIN_SUFFIX}`);
  fileFor(tmpPath).rename(name);
  fileFor(`${dir}/${name}${PLAIN_SUFFIX}`).delete();
}

export interface OpenedDatabase {
  db: SQLiteDatabase;
  plan: OpenPlan;
}

/**
 * S4: abre finamind.db cifrada con SQLCipher. La primera vez después de actualizar, convierte la base sin cifrar.
 * En Expo Go (sin SQLCipher) abre la base normal, como antes.
 */
export function openEncryptedDatabase(name: string, options: SQLiteOpenOptions): OpenedDatabase {
  let probe = openDatabaseSync(name, options);
  if (!hasCipher(probe)) return { db: probe, plan: 'plain' };

  const path = probe.databasePath;
  const dir = path.slice(0, path.lastIndexOf('/'));
  const tmp = fileFor(`${path}${TMP_SUFFIX}`);
  const plainLeft = fileFor(`${path}${PLAIN_SUFFIX}`);
  if (tmp.exists || plainLeft.exists) {
    probe.closeSync();
    recoverInterruptedMigration(dir, name);
    probe = openDatabaseSync(name, options);
  }

  const count = tableCount(probe);
  const existingKey = readKey();
  const plan = planOpen({ hasCipher: true, plainReadable: count != null, tableCount: count ?? 0, hasKey: existingKey != null });

  switch (plan) {
    case 'migrate': {
      // La clave se guarda antes de cifrar: si la app se cierra después del cambio, la clave ya existe.
      const hex = existingKey ?? createKey();
      migrateToEncrypted(probe, name, hex);
      return { db: openKeyed(name, hex, options), plan };
    }
    case 'create':
      probe.closeSync();
      return { db: openKeyed(name, createKey(), options), plan };
    case 'open':
      probe.closeSync();
      return { db: openKeyed(name, existingKey as string, options), plan };
    default:
      probe.closeSync();
      throw new DatabaseUnreadableError();
  }
}

/**
 * Abre otra base (p. ej. la copia antes de actualizar) con la misma clave que finamind.db, para que la copia
 * también quede cifrada y la API de respaldo de SQLite pueda copiar entre las dos.
 */
export async function openCompanionDatabase(name: string, encrypted: boolean): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(name);
  const hex = encrypted ? readKey() : null;
  if (hex) await db.execAsync(`PRAGMA key = ${keyClause(hex)};`);
  return db;
}
