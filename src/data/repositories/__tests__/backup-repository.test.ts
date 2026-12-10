import { makeBackup, validateBackup } from '@/domain';

import { openMemoryDb, type MemoryDb } from '../../../../test-utils/memory-db';
import { backupSchema, exportData, importData, wipeData } from '../../backup-repository';
import { createFinanceRepository, type FinanceRepository } from '../finance-repository';

jest.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }));

let mem: MemoryDb;
let repo: FinanceRepository;

beforeEach(async () => {
  mem = await openMemoryDb();
  repo = createFinanceRepository(mem.db);
});
afterEach(() => mem.close());

/** Llena la base con un poco de todo, incluido un movimiento borrado. */
async function fill(r: FinanceRepository) {
  const acc = await r.addAccount({ name: 'Débito', type: 'debit', initialBalanceCents: 500000, isDefault: true });
  const cardId = await r.addCard({ name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 2000000, statementBalanceCents: 120000 });
  await r.addIncome({ name: 'Sueldo', amountCents: 1000000, frequency: 'semimonthly', startDate: '2026-01-15', payDays: [15, 31], active: true, accountId: acc });
  const tx = await r.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 600000, categoryId: 'otros', cardId });
  await r.setMsiForTransaction(tx, { cardId, name: 'Pantalla', totalCents: 600000, months: 6, firstDue: '2027-01-10', categoryId: 'otros' });
  const gone = await r.addTransaction({ date: '2026-12-02', type: 'expense', amountCents: 100, categoryId: 'comida' });
  await r.deleteTransaction(gone);
  await r.acceptPayoffPlan(cardId, 120000, [{ name: 'Pago', amountCents: 120000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-12-10', cardId }]);
  await r.unlockAchievements([{ key: 'first', unlockedAt: '2026-12-01' }]);
  await r.markNoSpendDay('2026-12-03');
}

describe('respaldo', () => {
  it('exportar e importar en otra base deja el mismo estado, con borrados incluidos', async () => {
    await fill(repo);
    const data = await exportData(mem.db);
    expect(data.transactions).toHaveLength(2);

    const checked = validateBackup(JSON.parse(JSON.stringify(makeBackup(data, '2026-12-10T00:00:00.000Z'))), backupSchema());
    if (!checked.ok) throw new Error(checked.error);

    const other = await openMemoryDb({ seed: false });
    try {
      await importData(other.db, checked.backup);
      expect(await createFinanceRepository(other.db).loadState()).toEqual(await repo.loadState());
      expect(await exportData(other.db)).toEqual(data);
    } finally {
      other.close();
    }
  });

  it('si una fila del respaldo falla, los datos actuales quedan intactos', async () => {
    await fill(repo);
    const before = await exportData(mem.db);
    const data = structuredClone(before);
    data.transactions.push({ ...data.transactions[0], id: 'mala', categoryId: 'categoria-que-no-existe' });
    await expect(importData(mem.db, makeBackup(data, ''))).rejects.toThrow();
    expect(await exportData(mem.db)).toEqual(before);
  });

  it('importa en bloques cuando hay muchas filas', async () => {
    const data = await exportData(mem.db);
    data.noSpendDays = Array.from({ length: 120 }, (_, i) => ({ date: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String(Math.floor(i / 12) + 1).padStart(2, '0')}` }));
    await importData(mem.db, makeBackup(data, ''));
    expect((await repo.loadState()).noSpendDays).toHaveLength(120);
  });

  it('borrar todo deja todas las tablas vacías', async () => {
    await fill(repo);
    wipeData(mem.db);
    const data = await exportData(mem.db);
    expect(Object.values(data).every((rows) => rows.length === 0)).toBe(true);
  });
});
