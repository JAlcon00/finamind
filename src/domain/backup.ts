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

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Los montos deben venir en centavos enteros (R-04). */
function badRow(row: unknown): boolean {
  if (!isObject(row)) return true;
  return Object.entries(row).some(([k, v]) => k.endsWith('Cents') && v !== null && !Number.isInteger(v));
}

function checkData(data: unknown): string | null {
  if (!isObject(data)) return 'El archivo no trae datos.';
  for (const t of OPTIONAL_TABLES) if (data[t] === undefined) data[t] = [];
  for (const t of BACKUP_TABLES) {
    const rows = data[t];
    if (!Array.isArray(rows)) return `Falta la tabla "${t}".`;
    if (rows.some(badRow)) return `La tabla "${t}" tiene registros dañados.`;
  }
  return (data.settings as unknown[]).length === 1 ? null : 'Los ajustes del respaldo están dañados.';
}

/**
 * Valida un respaldo antes de importarlo. Un archivo de otra app, de otra versión o dañado
 * se rechaza sin tocar los datos actuales.
 */
export function validateBackup(input: unknown): BackupCheck {
  let parsed = input;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch {
      return { ok: false, error: 'El archivo no es un JSON válido.' };
    }
  }
  if (!isObject(parsed) || parsed.app !== BACKUP_APP) return { ok: false, error: 'El archivo no es un respaldo de FinaMind.' };
  if (parsed.version !== BACKUP_VERSION) return { ok: false, error: `El respaldo es de la versión ${String(parsed.version)} y esta app usa la ${BACKUP_VERSION}.` };
  const error = checkData(parsed.data);
  return error ? { ok: false, error } : { ok: true, backup: parsed as unknown as Backup };
}
