/** FM-21: formato del respaldo JSON (RF-71). */
export const BACKUP_APP = 'finamind';
export const BACKUP_VERSION = 1;

/** Tablas que viajan en el respaldo, en orden de inserción (padres antes que hijos). */
export const BACKUP_TABLES = [
  'settings',
  'buckets',
  'categories',
  'accounts',
  'incomes',
  'cards',
  'goals',
  'transactions',
  'fixedExpenses',
  'msiPlans',
  'periodCloses',
  'payoffPlans',
  'loans',
  'achievements',
  'noSpendDays',
] as const;

/** Tablas nuevas que un respaldo viejo no trae: se importan vacías. */
const OPTIONAL_TABLES: readonly BackupTable[] = ['loans', 'achievements', 'noSpendDays'];

export type BackupTable = (typeof BACKUP_TABLES)[number];
export type BackupRow = Record<string, unknown>;

export interface Backup {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: Record<BackupTable, BackupRow[]>;
}

export function makeBackup(data: Record<BackupTable, BackupRow[]>, exportedAt: string): Backup {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data };
}

export type BackupCheck = { ok: true; backup: Backup } | { ok: false; error: string };

/** S6: qué acepta cada columna. Sale del esquema de SQLite (capa de datos) para no repetirlo aquí. */
export interface ColumnSpec {
  type: 'string' | 'integer' | 'boolean' | 'json';
  /** Acepta `null`. */
  nullable: boolean;
  /** Puede faltar en el archivo (la base pone su valor por defecto). */
  hasDefault: boolean;
  /** Valores permitidos para texto con lista cerrada. */
  enum?: readonly string[];
  /** Fecha de negocio 'YYYY-MM-DD'. */
  date?: boolean;
}
export type TableSpec = Record<string, ColumnSpec>;
export type BackupSchema = Record<BackupTable, TableSpec>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function badType(v: unknown, spec: ColumnSpec): boolean {
  switch (spec.type) {
    case 'integer':
      return !Number.isSafeInteger(v);
    case 'boolean':
      return typeof v !== 'boolean';
    case 'json':
      return typeof v !== 'object';
    default:
      return typeof v !== 'string' || (spec.enum !== undefined && !spec.enum.includes(v)) || (spec.date === true && !ISO_DATE.test(v));
  }
}

/** Regresa por qué una celda no sirve, o `null` si está bien. */
export function cellProblem(v: unknown, spec: ColumnSpec): string | null {
  if (v === undefined) return spec.nullable || spec.hasDefault ? null : 'falta';
  if (v === null) return spec.nullable ? null : 'viene vacío';
  return badType(v, spec) ? 'tiene un valor que no corresponde' : null;
}

function rowProblem(row: unknown, spec: TableSpec): string | null {
  if (!isObject(row)) return 'no es un registro';
  for (const [col, colSpec] of Object.entries(spec)) {
    const p = cellProblem(row[col], colSpec);
    if (p) return `el dato "${col}" ${p}`;
  }
  return null;
}

function checkData(data: unknown, schema: BackupSchema): string | null {
  if (!isObject(data)) return 'El archivo no trae datos.';
  for (const t of OPTIONAL_TABLES) if (data[t] === undefined) data[t] = [];
  for (const t of BACKUP_TABLES) {
    const rows = data[t];
    if (!Array.isArray(rows)) return `Falta la tabla "${t}".`;
    for (let i = 0; i < rows.length; i++) {
      const p = rowProblem(rows[i], schema[t]);
      if (p) return `La tabla "${t}" tiene registros dañados (registro ${i + 1}: ${p}).`;
    }
  }
  return (data.settings as unknown[]).length === 1 ? null : 'Los ajustes del respaldo están dañados.';
}

/** Convierte texto a JSON sin lanzar error. */
function parseJSON(input: unknown): { ok: true; value: unknown } | { ok: false } {
  if (typeof input !== 'string') return { ok: true, value: input };
  try {
    return { ok: true, value: JSON.parse(input) };
  } catch {
    return { ok: false };
  }
}

/**
 * Valida un respaldo antes de importarlo: app, versión y cada columna de cada tabla (tipo,
 * requerido, lista cerrada y fechas). Un archivo de otra app, de otra versión o dañado se
 * rechaza sin tocar los datos actuales.
 */
export function validateBackup(input: unknown, schema: BackupSchema): BackupCheck {
  const json = parseJSON(input);
  if (!json.ok) return { ok: false, error: 'El archivo no es un JSON válido.' };
  const parsed = json.value;
  if (!isObject(parsed) || parsed.app !== BACKUP_APP) return { ok: false, error: 'El archivo no es un respaldo de FinaMind.' };
  if (parsed.version !== BACKUP_VERSION) return { ok: false, error: `El respaldo es de la versión ${String(parsed.version)} y esta app usa la ${BACKUP_VERSION}.` };
  const error = checkData(parsed.data, schema);
  return error ? { ok: false, error } : { ok: true, backup: parsed as unknown as Backup };
}

/* ---------- S5: respaldo con contraseña ---------- */

export const BACKUP_KDF = 'pbkdf2-sha256';
/** Vueltas de PBKDF2. Se guardan en el archivo, así que se pueden subir sin romper respaldos viejos. */
export const BACKUP_KDF_ITERATIONS = 100_000;
export const BACKUP_MIN_PASSWORD = 8;

export interface EncryptedPayload {
  kdf: typeof BACKUP_KDF;
  iterations: number;
  /** base64 */
  salt: string;
  /** base64 */
  iv: string;
  /** base64: texto cifrado + etiqueta de AES-GCM. */
  data: string;
}

export interface EncryptedBackup {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  encrypted: EncryptedPayload;
}

export function makeEncryptedBackup(payload: EncryptedPayload, exportedAt: string): EncryptedBackup {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, encrypted: payload };
}

/** Datos extra que AES-GCM autentica: si alguien cambia las vueltas o la sal, el descifrado falla. */
export function encryptedAAD(p: Pick<EncryptedPayload, 'kdf' | 'iterations' | 'salt'>): string {
  return `${BACKUP_APP}:${BACKUP_VERSION}:${p.kdf}:${p.iterations}:${p.salt}`;
}

const B64_TEXT = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_ITERATIONS = 5_000_000;

function validPayload(p: unknown): p is EncryptedPayload {
  if (!isObject(p) || p.kdf !== BACKUP_KDF) return false;
  if (!Number.isSafeInteger(p.iterations) || (p.iterations as number) < 1 || (p.iterations as number) > MAX_ITERATIONS) return false;
  return [p.salt, p.iv, p.data].every((v) => typeof v === 'string' && B64_TEXT.test(v));
}

export type BackupFile = { kind: 'plain'; text: string } | { kind: 'encrypted'; backup: EncryptedBackup } | { kind: 'invalid'; error: string };

/** Distingue un respaldo con contraseña de uno normal. El normal se valida después con `validateBackup`. */
export function readBackupFile(text: string): BackupFile {
  const json = parseJSON(text);
  if (!json.ok || !isObject(json.value) || json.value.encrypted === undefined) return { kind: 'plain', text };
  const v = json.value;
  if (v.app !== BACKUP_APP) return { kind: 'invalid', error: 'El archivo no es un respaldo de FinaMind.' };
  if (v.version !== BACKUP_VERSION) return { kind: 'invalid', error: `El respaldo es de la versión ${String(v.version)} y esta app usa la ${BACKUP_VERSION}.` };
  if (!validPayload(v.encrypted)) return { kind: 'invalid', error: 'El respaldo con contraseña está dañado.' };
  return { kind: 'encrypted', backup: v as unknown as EncryptedBackup };
}

/** Regla de la contraseña del respaldo. Regresa el problema o `null`. */
export function backupPasswordProblem(password: string, repeat: string): string | null {
  if (password.length < BACKUP_MIN_PASSWORD) return `Usa al menos ${BACKUP_MIN_PASSWORD} caracteres.`;
  if (password !== repeat) return 'Las dos contraseñas no son iguales.';
  return null;
}
