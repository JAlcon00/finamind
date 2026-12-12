import { desc, isNull } from 'drizzle-orm';

import { DEFAULT_CATEGORIES } from '@/domain';

import { openMemoryDb, type MemoryDb } from '../../../../test-utils/memory-db';
import { toTransaction } from '../../mappers';
import * as s from '../../schema';
import { createFinanceRepository, type FinanceRepository } from '../finance-repository';

jest.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }));

let mem: MemoryDb;
let repo: FinanceRepository;

beforeEach(async () => {
  mem = await openMemoryDb();
  repo = createFinanceRepository(mem.db);
});
afterEach(() => mem.close());

const card = { name: 'TDC Oro', cutoffDay: 20, paymentDay: 10, creditLimitCents: 2000000, statementBalanceCents: 120000 };
const fixed = (p: Partial<{ name: string; amountCents: number; anchorDate: string }> = {}) => ({
  name: 'Renta',
  amountCents: 350000,
  categoryId: 'vivienda',
  frequency: 'monthly' as const,
  anchorDate: '2026-12-01',
  ...p,
});
/** Cuenta filas, incluidas las borradas en suave. */
const count = (table: string) => (mem.raw.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;

describe('loadState', () => {
  it('una base recién creada trae ajustes, categorías y cubetas por defecto', async () => {
    const st = await repo.loadState();
    expect(st.settings).toEqual({ period: 'monthly', weekStartsOn: 1 });
    expect(st.categories.map((c) => c.id)).toEqual(DEFAULT_CATEGORIES.map((c) => c.id));
    expect(st.budget.buckets.map((b) => b.key)).toEqual(['fixed', 'savings']);
    expect(st.budget.fixedCoversCommitments).toBe(true);
    expect(st.transactions).toEqual([]);
  });

  it('sin fila de ajustes usa el periodo mensual', async () => {
    mem.raw.exec('delete from settings');
    const st = await repo.loadState();
    expect(st.settings).toEqual({ period: 'monthly', weekStartsOn: 1 });
    expect(st.budget.fixedCoversCommitments).toBe(true);
    expect(await repo.getOnboarding()).toEqual({ done: false, step: 0 });
  });

  it('ordena movimientos del más reciente al más viejo y oculta los borrados', async () => {
    const a = await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 100, categoryId: 'comida' });
    await repo.addTransaction({ date: '2026-12-05', type: 'expense', amountCents: 200, categoryId: 'comida' });
    await repo.addTransaction({ date: '2026-11-30', type: 'income', amountCents: 300 });
    await repo.deleteTransaction(a);
    const st = await repo.loadState();
    expect(st.transactions.map((t) => t.date)).toEqual(['2026-12-05', '2026-11-30']);
  });

  it('carga logros y días sin gasto sin duplicarlos', async () => {
    await repo.unlockAchievements([{ key: 'first', unlockedAt: '2026-12-01' }]);
    await repo.unlockAchievements([{ key: 'first', unlockedAt: '2026-12-09' }]);
    await repo.unlockAchievements([]);
    await repo.markNoSpendDay('2026-12-02');
    await repo.markNoSpendDay('2026-12-02');
    const st = await repo.loadState();
    expect(st.achievements).toEqual([{ key: 'first', unlockedAt: '2026-12-01' }]);
    expect(st.noSpendDays).toEqual(['2026-12-02']);
  });
});

describe('movimientos y MSI', () => {
  it('editar reemplaza todos los campos; los opcionales ausentes quedan vacíos', async () => {
    const id = await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 100, categoryId: 'comida', description: 'Súper', isRefund: true });
    await repo.updateTransaction(id, { date: '2026-12-02', type: 'expense', amountCents: 150, categoryId: 'ropa' });
    const [t] = (await repo.loadState()).transactions;
    expect(t).toMatchObject({ id, date: '2026-12-02', amountCents: 150, categoryId: 'ropa', description: undefined, isRefund: false });
  });

  it('borrar un movimiento a MSI borra su plan y deshacer revive ambos', async () => {
    const cardId = await repo.addCard(card);
    const tx = await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 1200000, categoryId: 'otros', cardId });
    await repo.setMsiForTransaction(tx, { cardId, name: 'Pantalla', totalCents: 1200000, months: 12, firstDue: '2027-01-10', categoryId: 'otros' });
    expect((await repo.loadState()).msiPlans).toHaveLength(1);

    // Cada lectura del reloj avanza 1 ms: el borrado no puede depender de que dos `now()` coincidan.
    let ms = Date.parse('2026-12-01T00:00:00.000Z');
    const iso = Date.prototype.toISOString;
    const clock = jest.spyOn(Date.prototype, 'toISOString').mockImplementation(() => iso.call(new Date(ms++)));
    await repo.deleteTransaction(tx);
    clock.mockRestore();
    let st = await repo.loadState();
    expect(st.transactions).toEqual([]);
    expect(st.msiPlans).toEqual([]);

    await repo.restoreTransaction(tx);
    st = await repo.loadState();
    expect(st.transactions.map((t) => t.id)).toEqual([tx]);
    expect(st.msiPlans).toHaveLength(1);
  });

  it('deshacer no revive un plan MSI que se quitó antes del borrado', async () => {
    const cardId = await repo.addCard(card);
    const tx = await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 6000, categoryId: 'otros', cardId });
    await repo.setMsiForTransaction(tx, { cardId, name: 'Tenis', totalCents: 6000, months: 3, firstDue: '2027-01-10', categoryId: 'otros' });
    await repo.setMsiForTransaction(tx, null);
    // Fuerza un instante distinto entre el borrado del plan y el del movimiento.
    mem.raw.exec(`update msi_plans set deleted_at = '2000-01-01T00:00:00.000Z'`);
    await repo.deleteTransaction(tx);
    await repo.restoreTransaction(tx);
    const st = await repo.loadState();
    expect(st.transactions).toHaveLength(1);
    expect(st.msiPlans).toEqual([]);
  });

  it('deshacer algo que no está borrado o no existe no hace nada', async () => {
    const tx = await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 100, categoryId: 'comida' });
    await repo.restoreTransaction(tx);
    await repo.restoreTransaction('no-existe');
    expect((await repo.loadState()).transactions).toHaveLength(1);
  });

  it('un movimiento tiene a lo más un plan MSI vigente', async () => {
    const cardId = await repo.addCard(card);
    const tx = await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 6000, categoryId: 'otros', cardId });
    const plan = { cardId, name: 'Tenis', totalCents: 6000, months: 3, firstDue: '2027-01-10', categoryId: 'otros' };
    await repo.setMsiForTransaction(tx, plan);
    await repo.setMsiForTransaction(tx, { ...plan, months: 6 });
    const st = await repo.loadState();
    expect(st.msiPlans.map((p) => p.months)).toEqual([6]);
    expect(count('msi_plans')).toBe(2);
  });
});

describe('traspasos entre cuentas', () => {
  const nomina = { name: 'BanBajío', type: 'debit' as const, initialBalanceCents: 0 };
  const nu = { name: 'Nu', type: 'debit' as const, initialBalanceCents: 0 };

  it('un ingreso que pasas a otra cuenta guarda el traspaso ligado; editarlo no lo duplica', async () => {
    const a = await repo.addAccount(nomina);
    const b = await repo.addAccount(nu);
    const income = { date: '2026-12-15', type: 'income' as const, amountCents: 1500000, accountId: a };
    const tx = await repo.addTransaction(income);
    await repo.setForwardForTransaction(tx, { date: '2026-12-15', type: 'transfer', amountCents: 1500000, accountId: a, toAccountId: b });
    await repo.setForwardForTransaction(tx, { date: '2026-12-15', type: 'transfer', amountCents: 1600000, accountId: a, toAccountId: b });
    const st = await repo.loadState();
    const transfers = st.transactions.filter((t) => t.type === 'transfer');
    expect(transfers).toEqual([expect.objectContaining({ amountCents: 1600000, accountId: a, toAccountId: b, fromTxId: tx })]);

    await repo.setForwardForTransaction(tx, null);
    expect((await repo.loadState()).transactions.filter((t) => t.type === 'transfer')).toEqual([]);
    // Quitarlo cuando ya no hay nada no falla.
    await repo.setForwardForTransaction(tx, null);
  });

  it('borrar el ingreso borra su traspaso y deshacer revive los dos', async () => {
    const a = await repo.addAccount(nomina);
    const b = await repo.addAccount(nu);
    const tx = await repo.addTransaction({ date: '2026-12-15', type: 'income', amountCents: 1500000, accountId: a });
    await repo.setForwardForTransaction(tx, { date: '2026-12-15', type: 'transfer', amountCents: 1500000, accountId: a, toAccountId: b });
    await repo.deleteTransaction(tx);
    expect((await repo.loadState()).transactions).toEqual([]);
    await repo.restoreTransaction(tx);
    expect((await repo.loadState()).transactions.map((t) => t.type).sort()).toEqual(['income', 'transfer']);
  });

  it('guarda la cuenta a la que pasas un ingreso fijo', async () => {
    const a = await repo.addAccount(nomina);
    const b = await repo.addAccount(nu);
    const id = await repo.addIncome({ name: 'Sueldo', amountCents: 1500000, frequency: 'semimonthly', startDate: '2026-12-15', payDays: [15, 31], active: true, accountId: a });
    await repo.setIncomeForward(id, b);
    expect((await repo.loadState()).incomes[0]).toMatchObject({ accountId: a, forwardToAccountId: b });
    await repo.setIncomeForward(id, null);
    expect((await repo.loadState()).incomes[0].forwardToAccountId).toBeUndefined();
  });
});

describe('transacciones: o se guarda todo o nada', () => {
  it('cierre de periodo guarda el cierre y la aportación juntos', async () => {
    const close = { periodStart: '2026-11-01', periodEnd: '2026-11-30', leftoverCents: 5000, destination: 'savings' as const };
    await repo.closePeriod(close, { date: '2026-11-30', type: 'saving', amountCents: 5000 });
    await repo.closePeriod({ ...close, periodStart: '2026-10-01', periodEnd: '2026-10-31', destination: 'free' }, null);
    const st = await repo.loadState();
    expect(st.periodCloses).toHaveLength(2);
    expect(st.transactions.map((t) => t.type)).toEqual(['saving']);
  });

  it('si el cierre falla, la aportación tampoco se guarda', async () => {
    const bad = { periodStart: '2026-11-01', periodEnd: '2026-11-30', leftoverCents: 5000, destination: 'savings' as const, goalId: 'meta-que-no-existe' };
    await expect(repo.closePeriod(bad, { date: '2026-11-30', type: 'saving', amountCents: 5000 })).rejects.toThrow();
    expect(count('transactions')).toBe(0);
    expect(count('period_closes')).toBe(0);
  });

  it('si un paso de "pagar todo" falla, el plan anterior sigue vigente', async () => {
    const cardId = await repo.addCard(card);
    await repo.acceptPayoffPlan(cardId, 100000, [{ ...fixed({ name: 'Pago 1', amountCents: 100000 }), cardId, source: 'payoff' }]);
    const before = await repo.loadState();
    await expect(repo.acceptPayoffPlan(cardId, 50000, [{ ...fixed(), categoryId: 'categoria-que-no-existe', cardId }])).rejects.toThrow();
    const after = await repo.loadState();
    expect(after.fixedExpenses).toEqual(before.fixedExpenses);
    expect(mem.raw.prepare(`select status from payoff_plans`).all()).toEqual([{ status: 'accepted' }]);
  });

  it('aceptar otro plan "pagar todo" cancela el anterior y quita sus pagos', async () => {
    const cardId = await repo.addCard(card);
    await repo.acceptPayoffPlan(cardId, 100000, [
      { ...fixed({ name: 'Pago 1', amountCents: 50000 }), cardId },
      { ...fixed({ name: 'Pago 2', amountCents: 50000, anchorDate: '2027-01-01' }), cardId },
    ]);
    await repo.acceptPayoffPlan(cardId, 100000, [{ ...fixed({ name: 'Pago único', amountCents: 100000 }), cardId, endDate: '2026-12-01' }]);
    const st = await repo.loadState();
    expect(st.fixedExpenses.map((f) => [f.name, f.source])).toEqual([['Pago único', 'payoff']]);
    expect(mem.raw.prepare(`select status from payoff_plans order by status`).all()).toEqual([{ status: 'accepted' }, { status: 'cancelled' }]);
  });

  it('un préstamo que reemplaza un pago fijo lo quita en la misma transacción', async () => {
    const feId = await repo.addFixedExpense(fixed({ name: 'Mensualidad auto', amountCents: 800000 }));
    const loan = {
      name: 'Auto',
      kind: 'auto' as const,
      balanceCents: 15000000,
      balanceDate: '2026-12-01',
      paymentCents: 800000,
      nextPaymentDate: '2026-12-15',
      categoryId: 'prestamos',
    };
    const id = await repo.saveLoan(loan, feId);
    let st = await repo.loadState();
    expect(st.loans.map((l) => l.id)).toEqual([id]);
    expect(st.fixedExpenses).toEqual([]);

    await repo.saveLoan({ ...loan, id, balanceCents: 14000000, annualRateBp: 1500 });
    st = await repo.loadState();
    expect(st.loans).toEqual([expect.objectContaining({ id, balanceCents: 14000000, annualRateBp: 1500 })]);

    await repo.deleteLoan(id);
    expect((await repo.loadState()).loans).toEqual([]);
  });

  it('un préstamo con categoría inexistente no borra el pago fijo', async () => {
    const feId = await repo.addFixedExpense(fixed());
    const loan = { name: 'Auto', kind: 'auto' as const, balanceCents: 1, balanceDate: '2026-12-01', paymentCents: 1, nextPaymentDate: '2026-12-15', categoryId: 'nada' };
    await expect(repo.saveLoan(loan, feId)).rejects.toThrow();
    expect((await repo.loadState()).fixedExpenses).toHaveLength(1);
  });
});

describe('metas', () => {
  it('retirar de una meta anota el retiro y guarda la aportación elegida', async () => {
    const goalId = await repo.addGoal({ name: 'Viaje', targetCents: 1000000, initialCents: 0, color: '#22c55e', contributionCents: 50000 });
    await repo.withdrawFromGoal(goalId, 20000, '2026-12-05', undefined, null);
    const st = await repo.loadState();
    expect(st.transactions).toEqual([expect.objectContaining({ type: 'goal_withdrawal', amountCents: 20000, goalId })]);
    expect(st.goals[0].contributionCents).toBeUndefined();
    await repo.deleteGoal(goalId);
    expect((await repo.loadState()).goals).toEqual([]);
  });

  it('FM-45: guarda el rendimiento, lo cambia sumando lo ganado y lo quita', async () => {
    const goalId = await repo.addGoal({ name: 'Cajita', targetCents: 1000000, initialCents: 100000, color: '#000', annualRateBp: 1300, yieldSince: '2026-12-01' });
    const noRate = await repo.addGoal({ name: 'Sin', targetCents: 1, initialCents: 0, color: '#000', yieldSince: '2026-12-01' });
    let st = await repo.loadState();
    expect(st.goals.find((g) => g.id === goalId)).toMatchObject({ annualRateBp: 1300, yieldSince: '2026-12-01' });
    expect(st.goals.find((g) => g.id === noRate)?.yieldSince).toBeUndefined();
    await repo.setGoalYield(goalId, 625, '2026-12-10', 320);
    st = await repo.loadState();
    expect(st.goals.find((g) => g.id === goalId)).toMatchObject({ initialCents: 100320, annualRateBp: 625, yieldSince: '2026-12-10' });
    await repo.setGoalYield(goalId, null, '2026-12-11', -5);
    const off = (await repo.loadState()).goals.find((g) => g.id === goalId);
    expect(off).toMatchObject({ initialCents: 100320 });
    expect(off?.annualRateBp).toBeUndefined();
    await repo.setGoalYield('no-existe', 625, '2026-12-10', 1);
  });
});

describe('cuentas', () => {
  it('solo una cuenta queda como predeterminada', async () => {
    const a = await repo.addAccount({ name: 'Débito', type: 'debit', initialBalanceCents: 0, isDefault: true });
    const b = await repo.addAccount({ name: 'Efectivo', type: 'cash', initialBalanceCents: 0, isDefault: true });
    const c = await repo.addAccount({ name: 'Banco', type: 'bank', initialBalanceCents: 0 });
    const defaults = async () => (await repo.loadState()).accounts.filter((x) => x.isDefault).map((x) => x.id);
    expect(await defaults()).toEqual([b]);
    await repo.setDefaultAccount(a);
    expect(await defaults()).toEqual([a]);
    await repo.deleteAccount(a);
    expect(await defaults()).toEqual([]);
    expect((await repo.loadState()).accounts.map((x) => x.id)).toEqual([b, c]);
  });

  it('editar la apariencia solo cambia lo que viene; undefined explícito la borra', async () => {
    const id = await repo.addAccount({ name: 'Débito', type: 'debit', initialBalanceCents: 0, label: 'Nómina', last4: '1234' });
    await repo.updateAccount(id, { name: 'Débito BBVA', last4: undefined });
    const [acc] = (await repo.loadState()).accounts;
    expect(acc).toMatchObject({ name: 'Débito BBVA', label: 'Nómina', last4: undefined });
  });
});

describe('ingresos, gastos fijos y tarjetas', () => {
  it('un aumento conserva el monto anterior en pagos viejos', async () => {
    const id = await repo.addIncome({ name: 'Sueldo', amountCents: 1000000, frequency: 'semimonthly', startDate: '2026-01-15', payDays: [15, 31], active: true });
    await repo.changeIncomeAmount(id, '2027-01-01', 1200000);
    await repo.changeIncomeAmount('no-existe', '2027-01-01', 1);
    let [inc] = (await repo.loadState()).incomes;
    expect(inc.amountChanges).toEqual([{ from: '2027-01-01', amountCents: 1200000 }]);
    expect(inc.payDays).toEqual([15, 31]);

    const acc = await repo.addAccount({ name: 'Banco', type: 'bank', initialBalanceCents: 0 });
    await repo.setIncomeAccount(id, acc);
    [inc] = (await repo.loadState()).incomes;
    expect(inc.accountId).toBe(acc);
    await repo.deleteIncome(id);
    expect((await repo.loadState()).incomes).toEqual([]);
  });

  it('gasto fijo con tarjeta y su borrado', async () => {
    const cardId = await repo.addCard(card);
    const id = await repo.addFixedExpense(fixed());
    await repo.setFixedExpenseCard(id, cardId);
    expect((await repo.loadState()).fixedExpenses[0]).toMatchObject({ cardId, source: 'expense' });
    await repo.deleteFixedExpense(id);
    expect((await repo.loadState()).fixedExpenses).toEqual([]);
  });

  it('editar tarjeta: un vínculo vacío se quita y lo ausente no cambia', async () => {
    const acc = await repo.addAccount({ name: 'Banco', type: 'bank', initialBalanceCents: 0 });
    const id = await repo.addCard({ ...card, payFromAccountId: acc, minPaymentCents: 30000, label: 'Oro' });
    await repo.updateCard(id, { payFromAccountId: undefined, statementBalanceCents: 90000 });
    const [c] = (await repo.loadState()).cards;
    expect(c).toMatchObject({ statementBalanceCents: 90000, payFromAccountId: undefined, minPaymentCents: 30000, label: 'Oro' });
    await repo.deleteCard(id);
    expect((await repo.loadState()).cards).toEqual([]);
  });
});

describe('categorías, cubetas y ajustes', () => {
  it('una categoría nueva va al final y se puede reordenar', async () => {
    const id = await repo.addCategory({ name: 'Mascotas', kind: 'variable', color: '#000', icon: 'pawprint.fill' });
    let ids = (await repo.loadState()).categories.map((c) => c.id);
    expect(ids.at(-1)).toBe(id);
    await repo.reorderCategories([id, ...ids.filter((x) => x !== id)]);
    ids = (await repo.loadState()).categories.map((c) => c.id);
    expect(ids[0]).toBe(id);
  });

  it('cubeta extra: guardar, ligar categoría y quitarla', async () => {
    const { buckets } = (await repo.loadState()).budget;
    await repo.saveBuckets([...buckets, { key: 'deudas', label: 'Deudas', pct: 10, priority: 3, enabled: true }], false);
    await repo.updateCategory('otros', { bucketKey: 'deudas' });
    let st = await repo.loadState();
    expect(st.budget.buckets.map((b) => b.key)).toEqual(['fixed', 'savings', 'deudas']);
    expect(st.budget.fixedCoversCommitments).toBe(false);
    expect(st.categories.find((c) => c.id === 'otros')?.bucketKey).toBe('deudas');

    await repo.updateCategory('otros', { hidden: true });
    expect((await repo.loadState()).categories.find((c) => c.id === 'otros')).toMatchObject({ hidden: true, bucketKey: 'deudas' });

    await repo.removeBucket('deudas');
    st = await repo.loadState();
    expect(st.budget.buckets.map((b) => b.key)).toEqual(['fixed', 'savings']);
    expect(st.categories.find((c) => c.id === 'otros')?.bucketKey).toBeUndefined();
  });

  it('quitar la cubeta de una categoría con texto vacío', async () => {
    await repo.updateCategory('otros', { bucketKey: 'deudas' });
    await repo.updateCategory('otros', { bucketKey: '' });
    expect((await repo.loadState()).categories.find((c) => c.id === 'otros')?.bucketKey).toBeUndefined();
  });

  it('periodo y onboarding', async () => {
    await repo.setPeriod('weekly', 0);
    expect((await repo.loadState()).settings).toEqual({ period: 'weekly', weekStartsOn: 0 });
    await repo.setOnboarding({ done: false, step: 3 });
    expect(await repo.getOnboarding()).toEqual({ done: false, step: 3 });
    await repo.setOnboarding({ done: true, step: 7 });
    expect(await repo.getOnboarding()).toEqual({ done: true, step: 7 });
  });
});

describe('P6: carga rápida de movimientos', () => {
  it('da lo mismo que leer con Drizzle', async () => {
    const acc = await repo.addAccount({ name: 'Débito', type: 'debit', initialBalanceCents: 0 });
    const cardId = await repo.addCard(card);
    const goalId = await repo.addGoal({ name: 'Viaje', targetCents: 1, initialCents: 0, color: '#000' });
    const incomeId = await repo.addIncome({ name: 'Sueldo', amountCents: 1, frequency: 'monthly', startDate: '2026-01-01', active: true });
    await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 100, categoryId: 'comida', accountId: acc, description: 'Súper', isRefund: true });
    await repo.addTransaction({ date: '2026-12-01', type: 'expense', amountCents: 200, categoryId: 'otros', cardId, autoChargeKey: 'msi:1' });
    await repo.addTransaction({ date: '2026-12-03', type: 'income', amountCents: 300, incomeId, accountId: acc });
    await repo.addTransaction({ date: '2026-12-02', type: 'saving', amountCents: 400, goalId });
    const rows = await mem.db.select().from(s.transactions).where(isNull(s.transactions.deletedAt)).orderBy(desc(s.transactions.date), desc(s.transactions.createdAt));
    expect((await repo.loadState()).transactions).toEqual(rows.map(toTransaction));
    // Cada columna del esquema (salvo las de control) debe tener su campo en el movimiento cargado.
    const fields = Object.keys(s.transactions).filter((k) => !['createdAt', 'updatedAt', 'deletedAt', 'enableRLS'].includes(k));
    const [first] = (await repo.loadState()).transactions;
    expect(Object.keys(first).sort()).toEqual(fields.sort());
  });
});

describe('periodo del presupuesto', () => {
  it('cambiar a semana guarda los montos convertidos junto con el periodo', async () => {
    const goalId = await repo.addGoal({ name: 'Viaje', targetCents: 1000000, initialCents: 0, color: '#000', contributionCents: 52000 });
    const st = await repo.loadState();
    expect(st.settings.period).toBe('monthly');
    const buckets = st.budget.buckets.map((b) => (b.key === 'fixed' ? { ...b, amountCents: 50000 } : b));
    await repo.switchPeriod('weekly', 1, { buckets, goals: [{ id: goalId, contributionCents: 12000 }] });
    const after = await repo.loadState();
    expect(after.settings).toEqual({ period: 'weekly', weekStartsOn: 1 });
    expect(after.budget.buckets.find((b) => b.key === 'fixed')?.amountCents).toBe(50000);
    expect(after.goals[0].contributionCents).toBe(12000);
  });
});

describe('corte del periodo y corregir el sueldo', () => {
  it('guarda el día de la semana y el día del mes en que empieza el periodo', async () => {
    await repo.setPeriodStart(5, 5);
    expect((await repo.loadState()).settings).toEqual({ period: 'monthly', weekStartsOn: 5, startDay: 5 });
    await repo.setPeriodStart(1, 1);
    expect((await repo.loadState()).settings).toEqual({ period: 'monthly', weekStartsOn: 1 });
  });

  it('corrige monto, frecuencia y fecha del sueldo y borra sus cambios de monto', async () => {
    const id = await repo.addIncome({ name: 'Sueldo', amountCents: 1400000, frequency: 'monthly', startDate: '2026-12-12', active: true });
    await repo.changeIncomeAmount(id, '2027-01-12', 1500000);
    await repo.updateIncomeSchedule(id, { amountCents: 323077, frequency: 'weekly', startDate: '2026-12-18', payDays: undefined, amountChanges: [] });
    const [i] = (await repo.loadState()).incomes;
    expect(i).toMatchObject({ amountCents: 323077, frequency: 'weekly', startDate: '2026-12-18' });
    expect(i.amountChanges).toBeUndefined();
    expect(i.payDays).toBeUndefined();
  });
});
