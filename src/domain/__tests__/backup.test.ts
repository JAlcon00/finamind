import { BACKUP_TABLES, makeBackup, validateBackup, type BackupRow, type BackupTable } from '../backup';

const emptyData = () => Object.fromEntries(BACKUP_TABLES.map((t) => [t, t === 'settings' ? [{ id: 1 }] : []])) as unknown as Record<BackupTable, BackupRow[]>;

describe('FM-21 respaldo (RF-71)', () => {
  it('un respaldo exportado se valida al importarlo (objeto o texto)', () => {
    const data = emptyData();
    data.transactions = [{ id: 'x', amountCents: 80000 }];
    const b = makeBackup(data, '2026-12-08T00:00:00Z');
    expect(validateBackup(b)).toEqual({ ok: true, backup: b });
    expect(validateBackup(JSON.stringify(b)).ok).toBe(true);
  });
  it.each([
    ['no{json', 'no es un JSON válido'],
    [JSON.stringify([1, 2]), 'no es un respaldo de FinaMind'],
    [JSON.stringify({ app: 'otra' }), 'no es un respaldo de FinaMind'],
    [JSON.stringify({ app: 'finamind', version: 2 }), 'versión 2'],
    [JSON.stringify({ app: 'finamind', version: 1 }), 'no trae datos'],
    [JSON.stringify({ app: 'finamind', version: 1, data: { settings: [] } }), 'Falta la tabla "buckets"'],
  ])('rechaza %s', (txt, msg) => {
    const r = validateBackup(txt);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });
  it('rechaza montos con decimales, filas que no son objetos y ajustes dañados', () => {
    const decimals = emptyData();
    decimals.goals = [{ id: 'g', targetCents: 10.5 }];
    expect(validateBackup(makeBackup(decimals, ''))).toMatchObject({ ok: false, error: 'La tabla "goals" tiene registros dañados.' });
    const notObj = emptyData();
    notObj.cards = ['x' as unknown as BackupRow];
    expect(validateBackup(makeBackup(notObj, '')).ok).toBe(false);
    const noSettings = emptyData();
    noSettings.settings = [];
    expect(validateBackup(makeBackup(noSettings, ''))).toMatchObject({ ok: false, error: 'Los ajustes del respaldo están dañados.' });
    const nullCents = emptyData();
    nullCents.cards = [{ id: 'c', minPaymentCents: null }];
    expect(validateBackup(makeBackup(nullCents, '')).ok).toBe(true);
  });
});
