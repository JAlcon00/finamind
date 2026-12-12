import { BACKUP_TABLES, makeBackup, validateBackup, type BackupRow, type BackupTable } from '@/domain';

import { backupSchema } from './backup-repository';

describe('S6: reglas del respaldo sacadas del esquema de SQLite', () => {
  const schema = backupSchema();

  it('cubre todas las tablas con tipos, requeridos, listas cerradas y fechas', () => {
    expect(Object.keys(schema).sort()).toEqual([...BACKUP_TABLES].sort());
    expect(schema.transactions.amountCents).toEqual({ type: 'integer', nullable: false, hasDefault: false });
    expect(schema.transactions.type.enum).toContain('expense');
    expect(schema.transactions.date.date).toBe(true);
    expect(schema.transactions.description.nullable).toBe(true);
    expect(schema.settings.onboardingDone).toMatchObject({ type: 'boolean', hasDefault: true });
    expect(schema.payoffPlans.installments.type).toBe('json');
  });

  it('acepta un respaldo real y rechaza uno con un movimiento dañado', () => {
    const data = Object.fromEntries(BACKUP_TABLES.map((t) => [t, []])) as unknown as Record<BackupTable, BackupRow[]>;
    data.settings = [{ id: 1, budgetPeriod: 'monthly', weekStartsOn: 1, periodStartDay: 1, fixedCoversCommitments: true, onboardingDone: true, onboardingStep: 0 }];
    data.transactions = [
      { id: 't1', date: '2026-12-01', type: 'expense', amountCents: 5000, description: 'Tacos', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', deletedAt: null },
    ];
    // Columnas que el movimiento no trae: se completan con su valor por defecto o quedan vacías si se permite.
    const ok = validateBackup(makeBackup(data, ''), schema);
    expect(ok.ok).toBe(true);
    data.transactions[0].amountCents = '5000';
    expect(validateBackup(makeBackup(data, ''), schema).ok).toBe(false);
  });
});
