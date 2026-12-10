import {
  BACKUP_KDF_ITERATIONS,
  BACKUP_TABLES,
  backupPasswordProblem,
  cellProblem,
  encryptedAAD,
  makeBackup,
  makeEncryptedBackup,
  readBackupFile,
  validateBackup,
  type BackupRow,
  type BackupSchema,
  type BackupTable,
  type ColumnSpec,
  type EncryptedPayload,
} from '../backup';

const emptyData = () => Object.fromEntries(BACKUP_TABLES.map((t) => [t, t === 'settings' ? [{ id: 1 }] : []])) as unknown as Record<BackupTable, BackupRow[]>;

const col = (type: ColumnSpec['type'], extra: Partial<ColumnSpec> = {}): ColumnSpec => ({ type, nullable: false, hasDefault: false, ...extra });

/** Esquema chico para las pruebas; el real sale de SQLite (src/data/backup-repository.test.ts). */
const SCHEMA = {
  ...Object.fromEntries(BACKUP_TABLES.map((t) => [t, {}])),
  settings: { id: col('integer', { hasDefault: true }), onboardingDone: col('boolean', { hasDefault: true }) },
  transactions: {
    id: col('string'),
    amountCents: col('integer'),
    date: col('string', { date: true }),
    type: col('string', { enum: ['expense', 'income'] }),
    description: col('string', { nullable: true }),
  },
  goals: { id: col('string'), targetCents: col('integer') },
  cards: { id: col('string'), minPaymentCents: col('integer', { nullable: true }) },
  payoffPlans: { id: col('string'), installments: col('json') },
} as unknown as BackupSchema;

const tx = (p: Record<string, unknown> = {}) => ({ id: 'x', amountCents: 80000, date: '2026-12-08', type: 'expense', description: null, ...p });

describe('FM-21 respaldo (RF-71)', () => {
  it('un respaldo exportado se valida al importarlo (objeto o texto)', () => {
    const data = emptyData();
    data.transactions = [tx()];
    const b = makeBackup(data, '2026-12-08T00:00:00Z');
    expect(validateBackup(b, SCHEMA)).toEqual({ ok: true, backup: b });
    expect(validateBackup(JSON.stringify(b), SCHEMA).ok).toBe(true);
  });
  it.each([
    ['no{json', 'no es un JSON válido'],
    [JSON.stringify([1, 2]), 'no es un respaldo de FinaMind'],
    [JSON.stringify({ app: 'otra' }), 'no es un respaldo de FinaMind'],
    [JSON.stringify({ app: 'finamind', version: 2 }), 'versión 2'],
    [JSON.stringify({ app: 'finamind', version: 1 }), 'no trae datos'],
    [JSON.stringify({ app: 'finamind', version: 1, data: { settings: [] } }), 'Falta la tabla "buckets"'],
  ])('rechaza %s', (txt, msg) => {
    const r = validateBackup(txt, SCHEMA);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });
  it('rechaza montos con decimales, filas que no son objetos y ajustes dañados', () => {
    const decimals = emptyData();
    decimals.goals = [{ id: 'g', targetCents: 10.5 }];
    expect(validateBackup(makeBackup(decimals, ''), SCHEMA)).toMatchObject({
      ok: false,
      error: 'La tabla "goals" tiene registros dañados (registro 1: el dato "targetCents" tiene un valor que no corresponde).',
    });
    const notObj = emptyData();
    notObj.cards = ['x' as unknown as BackupRow];
    expect(validateBackup(makeBackup(notObj, ''), SCHEMA)).toMatchObject({ ok: false, error: expect.stringContaining('no es un registro') });
    const noSettings = emptyData();
    noSettings.settings = [];
    expect(validateBackup(makeBackup(noSettings, ''), SCHEMA)).toMatchObject({ ok: false, error: 'Los ajustes del respaldo están dañados.' });
    const nullCents = emptyData();
    nullCents.cards = [{ id: 'c', minPaymentCents: null }];
    expect(validateBackup(makeBackup(nullCents, ''), SCHEMA).ok).toBe(true);
  });
});

describe('S6: validación por columna de archivos dañados', () => {
  it.each([
    ['texto en vez de número', { amountCents: '800' }, '"amountCents" tiene un valor'],
    ['número gigante', { amountCents: 2 ** 60 }, '"amountCents" tiene un valor'],
    ['fecha mal escrita', { date: '08/12/2026' }, '"date" tiene un valor'],
    ['mes 13', { date: '2026-13-01' }, '"date" tiene un valor'],
    ['tipo que no existe', { type: 'robo' }, '"type" tiene un valor'],
    ['requerido vacío', { id: null }, '"id" viene vacío'],
    ['requerido que falta', { amountCents: undefined }, '"amountCents" falta'],
    ['número en un texto', { description: 5 }, '"description" tiene un valor'],
  ])('rechaza un movimiento con %s', (_, patch, msg) => {
    const data = emptyData();
    data.transactions = [tx(), tx(patch)];
    const r = validateBackup(makeBackup(data, ''), SCHEMA);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(`registro 2: el dato ${msg}`);
  });
  it('rechaza verdadero/falso y JSON con otro tipo', () => {
    const bool = emptyData();
    bool.settings = [{ id: 1, onboardingDone: 'sí' }];
    expect(validateBackup(makeBackup(bool, ''), SCHEMA).ok).toBe(false);
    const json = emptyData();
    json.payoffPlans = [{ id: 'p', installments: 'nada' }];
    expect(validateBackup(makeBackup(json, ''), SCHEMA).ok).toBe(false);
    json.payoffPlans = [{ id: 'p', installments: [] }];
    expect(validateBackup(makeBackup(json, ''), SCHEMA).ok).toBe(true);
  });
  it('una columna con valor por defecto puede faltar (respaldos viejos), pero no venir vacía', () => {
    const spec = col('boolean', { hasDefault: true });
    expect(cellProblem(undefined, spec)).toBeNull();
    expect(cellProblem(null, spec)).toBe('viene vacío');
    expect(cellProblem(undefined, col('string', { nullable: true }))).toBeNull();
    expect(cellProblem('2026-02-30', col('string'))).toBeNull();
  });
});

describe('S5: respaldo con contraseña', () => {
  const payload: EncryptedPayload = { kdf: 'pbkdf2-sha256', iterations: BACKUP_KDF_ITERATIONS, salt: 'c2FsdA==', iv: 'aXY=', data: 'ZGF0YQ==' };
  const file = (p: Record<string, unknown> = {}, top: Record<string, unknown> = {}) => JSON.stringify({ ...makeEncryptedBackup(payload, '2026-12-10'), ...top, encrypted: { ...payload, ...p } });

  it('reconoce un respaldo con contraseña y deja pasar el normal', () => {
    expect(readBackupFile(file())).toEqual({ kind: 'encrypted', backup: makeEncryptedBackup(payload, '2026-12-10') });
    expect(readBackupFile('{"app":"finamind"}')).toEqual({ kind: 'plain', text: '{"app":"finamind"}' });
    expect(readBackupFile('no json')).toEqual({ kind: 'plain', text: 'no json' });
    expect(readBackupFile('[1]')).toEqual({ kind: 'plain', text: '[1]' });
  });
  it.each([
    [file({}, { app: 'otra' }), 'no es un respaldo de FinaMind'],
    [file({}, { version: 9 }), 'versión 9'],
    [file({ kdf: 'md5' }), 'dañado'],
    [file({ iterations: 0 }), 'dañado'],
    [file({ iterations: 1e9 }), 'dañado'],
    [file({ iterations: 1.5 }), 'dañado'],
    [file({ salt: 'no es base64!' }), 'dañado'],
    [file({ data: 5 }), 'dañado'],
    [JSON.stringify({ app: 'finamind', version: 1, encrypted: 'x' }), 'dañado'],
  ])('rechaza un sobre dañado %#', (txt, msg) => {
    const r = readBackupFile(txt);
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') expect(r.error).toContain(msg);
  });
  it('los datos autenticados amarran vueltas y sal', () => {
    expect(encryptedAAD(payload)).toBe(`finamind:1:pbkdf2-sha256:${BACKUP_KDF_ITERATIONS}:c2FsdA==`);
  });
  it('la contraseña necesita 8 caracteres y repetirse igual', () => {
    // Textos armados aquí para que los escáneres de secretos no los confundan con contraseñas reales.
    const short = 'a'.repeat(5);
    const long = 'b'.repeat(9);
    expect(backupPasswordProblem(short, short)).toMatch('al menos 8');
    expect(backupPasswordProblem(long, `${long}c`)).toMatch('no son iguales');
    expect(backupPasswordProblem(long, long)).toBeNull();
  });
});
