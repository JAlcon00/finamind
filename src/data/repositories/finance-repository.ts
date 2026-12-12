import { and, eq, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'expo-crypto';

import type {
  Account,
  BucketConfig,
  CardLook,
  BudgetPeriod,
  Category,
  CreditCard,
  MsiPlan,
  PeriodClose,
  PeriodSwitch,
  FinanceState,
  FixedExpense,
  Goal,
  Income,
  ISODate,
  Loan,
  Transaction,
  UnlockedAchievement,
  Weekday,
} from '@/domain';

import { withAmountChange } from '@/domain';
import type { DB } from '../db';
import { toAccount, toBucket, toCard, toCategory, toFixedExpense, toGoal, toIncome, toLoan, toMsiPlan, toPeriodClose, toPeriodSettings } from '../mappers';
import * as s from '../schema';

const now = () => new Date().toISOString();
const softDelete = () => ({ deletedAt: now(), updatedAt: now() });

/** Apariencia de tarjeta como columnas: lo que no viene se guarda como null. */
const lookRow = (l: CardLook) => ({ label: l.label ?? null, last4: l.last4 ?? null, network: l.network ?? null, design: l.design ?? null });

/** En una edición, solo las llaves presentes; `undefined` explícito borra el valor. */
/** Vínculos opcionales de una tarjeta: undefined no cambia nada, un valor vacío lo quita. */
const linkPatch = (c: Partial<CreditCard>) =>
  Object.fromEntries(
    (['fixedPaymentCents', 'payFromAccountId', 'statementCutoff', 'balanceAsOf', 'minPaymentCents', 'annualRateBp'] as const).filter((k) => k in c).map((k) => [k, c[k] ?? null]),
  );
const lookPatch = (l: CardLook) => Object.fromEntries((['label', 'last4', 'network', 'design'] as const).filter((k) => k in l).map((k) => [k, l[k] ?? null]));

/**
 * P6: movimientos sin pasar por el mapeo fila por fila de Drizzle, que es lo más lento de `loadState`
 * cuando hay años de datos (11 mil movimientos sin JIT, como en Hermes: ~100 ms → ~18 ms).
 * Se piden como arreglos (sin crear un objeto por fila en SQLite) y se arma el movimiento aquí.
 * Si agregas una columna a `transactions`, agrégala aquí; la prueba "da lo mismo que leer con Drizzle" lo vigila.
 */
const SELECT_TRANSACTIONS = sql`select id, date, type, amount_cents, description, category_id, account_id, card_id,
  income_id, goal_id, is_refund, auto_charge_key, to_account_id, from_tx_id
  from transactions where deleted_at is null order by date desc, created_at desc`;

const opt = <T>(v: T | null): T | undefined => (v === null ? undefined : v);

function valuesToTransaction(r: unknown[]): Transaction {
  return {
    id: r[0] as string,
    date: r[1] as string,
    type: r[2] as Transaction['type'],
    amountCents: r[3] as number,
    description: opt(r[4] as string | null),
    categoryId: opt(r[5] as string | null),
    accountId: opt(r[6] as string | null),
    cardId: opt(r[7] as string | null),
    incomeId: opt(r[8] as string | null),
    goalId: opt(r[9] as string | null),
    isRefund: Boolean(r[10]),
    autoChargeKey: opt(r[11] as string | null),
    toAccountId: opt(r[12] as string | null),
    fromTxId: opt(r[13] as string | null),
  };
}

/** Columnas de un movimiento al editarlo: los opcionales ausentes quedan en null. */
const txPatch = (tx: Omit<Transaction, 'id'>) => ({
  date: tx.date,
  type: tx.type,
  amountCents: tx.amountCents,
  description: tx.description ?? null,
  categoryId: tx.categoryId ?? null,
  accountId: tx.accountId ?? null,
  cardId: tx.cardId ?? null,
  incomeId: tx.incomeId ?? null,
  goalId: tx.goalId ?? null,
  isRefund: tx.isRefund ?? false,
  autoChargeKey: tx.autoChargeKey ?? null,
  toAccountId: tx.toAccountId ?? null,
  fromTxId: tx.fromTxId ?? null,
  updatedAt: now(),
});

export interface OnboardingStatus {
  done: boolean;
  step: number;
}

/**
 * Repositorio: la única puerta entre la app y SQLite (RNF-09).
 * Cuando llegue la nube, aquí se agrega la sincronización sin tocar el dominio.
 */
/**
 * Transacciones: el callback de `db.transaction` siempre es síncrono y cada consulta termina en
 * `.run()`, `.get()` o `.all()`. Con expo-sqlite, Drizzle hace COMMIT en cuanto el callback regresa,
 * así que un callback async dejaría las escrituras fuera de la transacción.
 */
export function createFinanceRepository(db: DB) {
  return {
    /** Carga todo lo que necesita el motor de cálculo. */
    async loadState(): Promise<FinanceState> {
      const [cfg] = await db.select().from(s.settings).where(eq(s.settings.id, 1));
      const [cats, accs, incs, crds, fixed, gls, txs, bkts, msi, closes, lns, achs, noSpend] = await Promise.all([
        db.select().from(s.categories).where(isNull(s.categories.deletedAt)).orderBy(s.categories.sortOrder),
        db.select().from(s.accounts).where(isNull(s.accounts.deletedAt)).orderBy(s.accounts.createdAt),
        db.select().from(s.incomes).where(isNull(s.incomes.deletedAt)),
        db.select().from(s.cards).where(isNull(s.cards.deletedAt)),
        db.select().from(s.fixedExpenses).where(isNull(s.fixedExpenses.deletedAt)),
        db.select().from(s.goals).where(isNull(s.goals.deletedAt)).orderBy(s.goals.createdAt),
        db.values(SELECT_TRANSACTIONS),
        db.select().from(s.buckets),
        db.select().from(s.msiPlans).where(isNull(s.msiPlans.deletedAt)),
        db.select().from(s.periodCloses).where(isNull(s.periodCloses.deletedAt)),
        db.select().from(s.loans).where(isNull(s.loans.deletedAt)).orderBy(s.loans.createdAt),
        db.select().from(s.achievements),
        db.select().from(s.noSpendDays),
      ]);
      return {
        settings: cfg ? toPeriodSettings(cfg) : { period: 'monthly', weekStartsOn: 1 },
        categories: cats.map(toCategory),
        accounts: accs.map(toAccount),
        incomes: incs.map(toIncome),
        cards: crds.map(toCard),
        msiPlans: msi.map(toMsiPlan),
        loans: lns.map(toLoan),
        fixedExpenses: fixed.map(toFixedExpense),
        goals: gls.map(toGoal),
        transactions: txs.map(valuesToTransaction),
        budget: { buckets: bkts.map(toBucket), fixedCoversCommitments: cfg?.fixedCoversCommitments ?? true },
        periodCloses: closes.map(toPeriodClose),
        achievements: achs.map((a) => ({ key: a.key, unlockedAt: a.unlockedAt })),
        noSpendDays: noSpend.map((d) => d.date),
      };
    },

    // ---------- Logros (FM-41) ----------

    /** Guarda logros recién ganados. Si ya existía, se queda la fecha original. */
    async unlockAchievements(list: UnlockedAchievement[]): Promise<void> {
      if (!list.length) return;
      await db.insert(s.achievements).values(list).onConflictDoNothing();
    },

    // ---------- Racha (FM-43) ----------

    /** Marca que ese día no gastaste nada: cuenta para tu racha de días anotando. */
    async markNoSpendDay(date: ISODate): Promise<void> {
      await db.insert(s.noSpendDays).values({ date }).onConflictDoNothing();
    },

    // ---------- Movimientos ----------

    async addTransaction(tx: Omit<Transaction, 'id'>): Promise<string> {
      const id = randomUUID();
      await db.insert(s.transactions).values({ ...tx, id, isRefund: tx.isRefund ?? false });
      return id;
    },

    /** Reemplaza los campos del movimiento (los opcionales ausentes quedan en null). */
    async updateTransaction(id: string, tx: Omit<Transaction, 'id'>): Promise<void> {
      await db
        .update(s.transactions)
        .set(txPatch(tx))
        .where(eq(s.transactions.id, id));
    },

    /**
     * Guarda el traspaso que acompaña a un ingreso (o lo quita si `transfer` es null). Un ingreso tiene a lo
     * más un traspaso ligado: si ya existía, se actualiza con el monto, la fecha y las cuentas nuevas.
     */
    async setForwardForTransaction(incomeTxId: string, transfer: Omit<Transaction, 'id' | 'fromTxId'> | null): Promise<void> {
      const live = and(eq(s.transactions.fromTxId, incomeTxId), isNull(s.transactions.deletedAt));
      const current = await db.select({ id: s.transactions.id }).from(s.transactions).where(live).get();
      if (!transfer) {
        if (current) await db.update(s.transactions).set(softDelete()).where(eq(s.transactions.id, current.id));
        return;
      }
      const row = { ...transfer, fromTxId: incomeTxId };
      if (current) await db.update(s.transactions).set(txPatch(row)).where(eq(s.transactions.id, current.id));
      else await db.insert(s.transactions).values({ ...row, id: randomUUID(), isRefund: false });
    },

    /** Borrado suave: el movimiento deja de contar pero se conserva (RNF-08). Si era a MSI, el plan también se borra. */
    async deleteTransaction(id: string): Promise<void> {
      // Una sola marca de tiempo para los dos: "Deshacer" reconoce el plan por esa fecha exacta.
      const deleted = softDelete();
      db.transaction((t) => {
        t.update(s.transactions)
          .set(deleted)
          .where(and(eq(s.transactions.id, id), isNull(s.transactions.deletedAt)))
          .run();
        t.update(s.msiPlans)
          .set(deleted)
          .where(and(eq(s.msiPlans.transactionId, id), isNull(s.msiPlans.deletedAt)))
          .run();
        // El traspaso que se creó con un ingreso se va con él.
        t.update(s.transactions)
          .set(deleted)
          .where(and(eq(s.transactions.fromTxId, id), isNull(s.transactions.deletedAt)))
          .run();
      });
    },

    /** FM-27: "Deshacer" de un borrado: revive el movimiento y el plan MSI que se borraron con él. */
    async restoreTransaction(id: string): Promise<void> {
      db.transaction((t) => {
        const row = t.select({ deletedAt: s.transactions.deletedAt }).from(s.transactions).where(eq(s.transactions.id, id)).get();
        if (!row?.deletedAt) return;
        t.update(s.transactions).set({ deletedAt: null, updatedAt: now() }).where(eq(s.transactions.id, id)).run();
        t.update(s.msiPlans)
          .set({ deletedAt: null, updatedAt: now() })
          .where(and(eq(s.msiPlans.transactionId, id), eq(s.msiPlans.deletedAt, row.deletedAt)))
          .run();
        t.update(s.transactions)
          .set({ deletedAt: null, updatedAt: now() })
          .where(and(eq(s.transactions.fromTxId, id), eq(s.transactions.deletedAt, row.deletedAt)))
          .run();
      });
    },

    /**
     * FM-14: guarda el plan MSI de una compra con tarjeta (o lo quita si `plan` es null).
     * Un movimiento tiene a lo más un plan vigente.
     */
    async setMsiForTransaction(transactionId: string, plan: Omit<MsiPlan, 'id' | 'transactionId'> | null): Promise<void> {
      db.transaction((t) => {
        t.update(s.msiPlans)
          .set(softDelete())
          .where(and(eq(s.msiPlans.transactionId, transactionId), isNull(s.msiPlans.deletedAt)))
          .run();
        if (plan)
          t.insert(s.msiPlans)
            .values({ ...plan, id: randomUUID(), transactionId })
            .run();
      });
    },

    /** FM-16: registra el cierre y, si va a Ahorro, la aportación del sobrante. */
    async closePeriod(close: Omit<PeriodClose, 'id'>, savingTx: Omit<Transaction, 'id'> | null): Promise<void> {
      db.transaction((t) => {
        if (savingTx)
          t.insert(s.transactions)
            .values({ ...savingTx, id: randomUUID(), isRefund: false })
            .run();
        t.insert(s.periodCloses)
          .values({ ...close, id: randomUUID(), goalId: close.goalId ?? null })
          .run();
      });
    },

    // ---------- Metas ----------

    async addGoal(goal: Omit<Goal, 'id'>): Promise<string> {
      const id = randomUUID();
      await db.insert(s.goals).values({
        ...goal,
        id,
        deadline: goal.deadline ?? null,
        contributionCents: goal.contributionCents ?? null,
        annualRateBp: goal.annualRateBp ?? null,
        yieldSince: goal.annualRateBp ? (goal.yieldSince ?? null) : null,
      });
      return id;
    },

    /**
     * FM-45: activar, cambiar o quitar el rendimiento de una meta. Al cambiar la tasa, lo ganado
     * hasta hoy se guarda como parte de lo inicial y la tasa nueva cuenta desde `since`.
     */
    async setGoalYield(goalId: string, annualRateBp: number | null, since: string, earnedSoFarCents: number): Promise<void> {
      const [row] = await db.select({ initialCents: s.goals.initialCents }).from(s.goals).where(eq(s.goals.id, goalId));
      if (!row) return;
      await db
        .update(s.goals)
        .set({
          initialCents: row.initialCents + Math.max(0, earnedSoFarCents),
          annualRateBp: annualRateBp && annualRateBp > 0 ? annualRateBp : null,
          yieldSince: annualRateBp && annualRateBp > 0 ? since : null,
          updatedAt: now(),
        })
        .where(eq(s.goals.id, goalId));
    },

    /** FM-17: retiro (RN-11) y si se mantiene la aportación o se recalcula. */
    async withdrawFromGoal(goalId: string, amountCents: number, date: string, accountId: string | undefined, keepContributionCents: number | null): Promise<void> {
      db.transaction((t) => {
        t.insert(s.transactions)
          .values({ id: randomUUID(), date, type: 'goal_withdrawal', amountCents, goalId, accountId: accountId ?? null, description: 'Retiro de meta', isRefund: false })
          .run();
        t.update(s.goals).set({ contributionCents: keepContributionCents, updatedAt: now() }).where(eq(s.goals.id, goalId)).run();
      });
    },

    async deleteGoal(id: string): Promise<void> {
      await db.update(s.goals).set(softDelete()).where(eq(s.goals.id, id));
    },

    // ---------- Cuentas ----------

    async addAccount(account: Omit<Account, 'id'>): Promise<string> {
      const id = randomUUID();
      db.transaction((t) => {
        if (account.isDefault) t.update(s.accounts).set({ isDefault: false }).run();
        t.insert(s.accounts)
          .values({ ...account, ...lookRow(account), id, isDefault: account.isDefault ?? false })
          .run();
      });
      return id;
    },

    /** Cambia nombre o apariencia de la cuenta (tarjeta de débito). */
    async updateAccount(id: string, patch: Partial<Pick<Account, 'name' | 'label' | 'last4' | 'network' | 'design' | 'initialBalanceCents'>>): Promise<void> {
      await db
        .update(s.accounts)
        .set({ ...patch, ...lookPatch(patch), updatedAt: now() })
        .where(eq(s.accounts.id, id));
    },

    async setDefaultAccount(id: string): Promise<void> {
      db.transaction((t) => {
        t.update(s.accounts).set({ isDefault: false }).run();
        t.update(s.accounts).set({ isDefault: true, updatedAt: now() }).where(eq(s.accounts.id, id)).run();
      });
    },

    async deleteAccount(id: string): Promise<void> {
      await db
        .update(s.accounts)
        .set({ ...softDelete(), isDefault: false })
        .where(eq(s.accounts.id, id));
    },

    // ---------- Ingresos, gastos fijos y tarjetas ----------

    async addIncome(income: Omit<Income, 'id'>): Promise<string> {
      const id = randomUUID();
      await db.insert(s.incomes).values({ ...income, id, payDays: income.payDays ?? null, accountId: income.accountId ?? null });
      return id;
    },

    /** Cambia la cuenta donde se deposita un ingreso (null = ninguna). */
    async setIncomeAccount(id: string, accountId: string | null): Promise<void> {
      await db.update(s.incomes).set({ accountId, updatedAt: now() }).where(eq(s.incomes.id, id));
    },

    /** Cuenta a la que pasas el ingreso en cuanto llega (null = se queda donde cae). */
    async setIncomeForward(id: string, forwardToAccountId: string | null): Promise<void> {
      await db.update(s.incomes).set({ forwardToAccountId, updatedAt: now() }).where(eq(s.incomes.id, id));
    },

    /**
     * Cambia lo que te pagan desde `from` (p. ej. un aumento). Los pagos anteriores conservan
     * el monto de antes; presupuesto, ¿Cómo vas?, plan para dejar de deber y logros usan el nuevo desde esa fecha.
     */
    async changeIncomeAmount(id: string, from: string, amountCents: number): Promise<void> {
      const [row] = await db.select().from(s.incomes).where(eq(s.incomes.id, id));
      if (!row) return;
      const next = withAmountChange(toIncome(row), from, amountCents);
      await db
        .update(s.incomes)
        .set({ amountCents: next.amountCents, amountChanges: next.amountChanges?.length ? next.amountChanges : null, updatedAt: now() })
        .where(eq(s.incomes.id, id));
    },

    async deleteIncome(id: string): Promise<void> {
      await db.update(s.incomes).set(softDelete()).where(eq(s.incomes.id, id));
    },

    async addFixedExpense(fe: Omit<FixedExpense, 'id'>): Promise<string> {
      const id = randomUUID();
      await db.insert(s.fixedExpenses).values({ ...fe, id, cardId: fe.cardId ?? null, endDate: fe.endDate ?? null, source: fe.source ?? 'expense' });
      return id;
    },

    /** Forma de pago de un gasto fijo: tarjeta de crédito o null (cuenta/efectivo). */
    async setFixedExpenseCard(id: string, cardId: string | null): Promise<void> {
      await db.update(s.fixedExpenses).set({ cardId, updatedAt: now() }).where(eq(s.fixedExpenses.id, id));
    },

    async deleteFixedExpense(id: string): Promise<void> {
      await db.update(s.fixedExpenses).set(softDelete()).where(eq(s.fixedExpenses.id, id));
    },

    // ---------- Préstamos (FM-40) ----------

    /**
     * Guarda un préstamo. Si `replacesFixedId` viene, ese pago fijo era la mensualidad capturada aparte:
     * se quita en la misma transacción para que la mensualidad no se aparte dos veces.
     */
    async saveLoan(loan: Omit<Loan, 'id'> & { id?: string }, replacesFixedId?: string): Promise<string> {
      const id = loan.id ?? randomUUID();
      const row = {
        name: loan.name,
        kind: loan.kind,
        balanceCents: loan.balanceCents,
        balanceDate: loan.balanceDate,
        paymentCents: loan.paymentCents,
        annualRateBp: loan.annualRateBp ?? null,
        nextPaymentDate: loan.nextPaymentDate,
        categoryId: loan.categoryId,
        payFromAccountId: loan.payFromAccountId ?? null,
      };
      db.transaction((t) => {
        if (loan.id)
          t.update(s.loans)
            .set({ ...row, updatedAt: now() })
            .where(eq(s.loans.id, id))
            .run();
        else
          t.insert(s.loans)
            .values({ ...row, id })
            .run();
        if (replacesFixedId) t.update(s.fixedExpenses).set(softDelete()).where(eq(s.fixedExpenses.id, replacesFixedId)).run();
      });
      return id;
    },

    async deleteLoan(id: string): Promise<void> {
      await db.update(s.loans).set(softDelete()).where(eq(s.loans.id, id));
    },

    async addCard(card: Omit<CreditCard, 'id'>): Promise<string> {
      const id = randomUUID();
      await db.insert(s.cards).values({
        ...card,
        ...lookRow(card),
        id,
        minPaymentCents: card.minPaymentCents ?? null,
        annualRateBp: card.annualRateBp ?? null,
        fixedPaymentCents: card.fixedPaymentCents ?? null,
        payFromAccountId: card.payFromAccountId ?? null,
        statementCutoff: card.statementCutoff ?? null,
        balanceAsOf: card.balanceAsOf ?? null,
      });
      return id;
    },

    async deleteCard(id: string): Promise<void> {
      await db.update(s.cards).set(softDelete()).where(eq(s.cards.id, id));
    },

    /**
     * FM-15: acepta el plan "pagar todo". Cada pago queda como gasto fijo de la tarjeta;
     * un plan anterior de la misma tarjeta se cancela y sus pagos se quitan.
     */
    async acceptPayoffPlan(cardId: string, totalCents: number, payments: Omit<FixedExpense, 'id'>[]): Promise<void> {
      db.transaction((t) => {
        const previous = t
          .select()
          .from(s.payoffPlans)
          .where(and(eq(s.payoffPlans.cardId, cardId), eq(s.payoffPlans.status, 'accepted'), isNull(s.payoffPlans.deletedAt)))
          .all();
        for (const p of previous) {
          for (const i of p.installments) if (i.fixedExpenseId) t.update(s.fixedExpenses).set(softDelete()).where(eq(s.fixedExpenses.id, i.fixedExpenseId)).run();
          t.update(s.payoffPlans).set({ status: 'cancelled', updatedAt: now() }).where(eq(s.payoffPlans.id, p.id)).run();
        }
        const installments = [];
        for (const fe of payments) {
          const fixedExpenseId = randomUUID();
          t.insert(s.fixedExpenses)
            .values({ ...fe, id: fixedExpenseId, cardId: fe.cardId ?? null, endDate: fe.endDate ?? null, source: fe.source ?? 'payoff' })
            .run();
          installments.push({ date: fe.anchorDate, amountCents: fe.amountCents, fixedExpenseId });
        }
        t.insert(s.payoffPlans).values({ id: randomUUID(), cardId, totalCents, installments, status: 'accepted' }).run();
      });
    },

    async updateCard(id: string, patch: Partial<Omit<CreditCard, 'id'>>): Promise<void> {
      await db
        .update(s.cards)
        .set({ ...patch, ...lookPatch(patch), ...linkPatch(patch), updatedAt: now() })
        .where(eq(s.cards.id, id));
    },

    // ---------- Categorías (FM-20) ----------

    async addCategory(c: Omit<Category, 'id'>): Promise<string> {
      const id = randomUUID();
      const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${s.categories.sortOrder}), 0)` }).from(s.categories);
      await db.insert(s.categories).values({ ...c, id, hidden: c.hidden ?? false, bucketKey: c.bucketKey ?? null, sortOrder: max + 1 });
      return id;
    },

    /** Ocultar no borra: la categoría deja de aparecer en la captura pero su historial se conserva. */
    async updateCategory(id: string, patch: Partial<Omit<Category, 'id'>>): Promise<void> {
      await db
        .update(s.categories)
        .set({ ...patch, bucketKey: patch.bucketKey === undefined ? undefined : patch.bucketKey || null, updatedAt: now() })
        .where(eq(s.categories.id, id));
    },

    /** FM-27: guarda el orden de las categorías tal como quedó al arrastrarlas. */
    async reorderCategories(ids: string[]): Promise<void> {
      db.transaction((t) => {
        for (const [i, id] of ids.entries()) t.update(s.categories).set({ sortOrder: i, updatedAt: now() }).where(eq(s.categories.id, id)).run();
      });
    },

    // ---------- Cubetas y ajustes ----------

    /** Quita una cubeta extra; sus categorías vuelven a Fijos o Libre. */
    async removeBucket(key: string): Promise<void> {
      db.transaction((t) => {
        t.delete(s.buckets).where(eq(s.buckets.key, key)).run();
        t.update(s.categories).set({ bucketKey: null }).where(eq(s.categories.bucketKey, key)).run();
      });
    },

    async saveBuckets(buckets: BucketConfig[], fixedCoversCommitments: boolean): Promise<void> {
      db.transaction((t) => {
        for (const b of buckets) {
          t.insert(s.buckets)
            .values({ ...b, amountCents: b.amountCents ?? null })
            .onConflictDoUpdate({ target: s.buckets.key, set: { label: b.label, pct: b.pct, amountCents: b.amountCents ?? null, priority: b.priority, enabled: b.enabled } })
            .run();
        }
        t.update(s.settings).set({ fixedCoversCommitments }).where(eq(s.settings.id, 1)).run();
      });
    },

    async setPeriod(period: BudgetPeriod, weekStartsOn: Weekday): Promise<void> {
      await db.update(s.settings).set({ budgetPeriod: period, weekStartsOn }).where(eq(s.settings.id, 1));
    },

    /** Cuándo empieza tu semana y, en mensual o quincenal, qué día del mes empieza tu periodo. */
    async setPeriodStart(weekStartsOn: Weekday, startDay: number): Promise<void> {
      await db.update(s.settings).set({ weekStartsOn, periodStartDay: startDay }).where(eq(s.settings.id, 1));
    },

    /** Corrige un ingreso: monto de cada pago, cada cuánto y cuándo te pagan (withIncomeSchedule). */
    async updateIncomeSchedule(id: string, next: Pick<Income, 'amountCents' | 'frequency' | 'startDate' | 'payDays' | 'amountChanges'>): Promise<void> {
      await db
        .update(s.incomes)
        .set({ amountCents: next.amountCents, frequency: next.frequency, startDate: next.startDate, payDays: next.payDays ?? null, amountChanges: null, updatedAt: now() })
        .where(eq(s.incomes.id, id));
    },

    /** Cambia el periodo del presupuesto y guarda los montos ya convertidos (periodSwitch) en una sola transacción. */
    async switchPeriod(period: BudgetPeriod, weekStartsOn: Weekday, change: PeriodSwitch): Promise<void> {
      db.transaction((t) => {
        for (const b of change.buckets) t.update(s.buckets).set({ amountCents: b.amountCents ?? null }).where(eq(s.buckets.key, b.key)).run();
        for (const g of change.goals) t.update(s.goals).set({ contributionCents: g.contributionCents, updatedAt: now() }).where(eq(s.goals.id, g.id)).run();
        t.update(s.settings).set({ budgetPeriod: period, weekStartsOn }).where(eq(s.settings.id, 1)).run();
      });
    },

    async getOnboarding(): Promise<OnboardingStatus> {
      const [cfg] = await db.select({ done: s.settings.onboardingDone, step: s.settings.onboardingStep }).from(s.settings).where(eq(s.settings.id, 1));
      return cfg ?? { done: false, step: 0 };
    },

    /** Guarda el paso para retomar el onboarding si la app se cierra (RF-01). */
    async setOnboarding(status: OnboardingStatus): Promise<void> {
      await db.update(s.settings).set({ onboardingDone: status.done, onboardingStep: status.step }).where(eq(s.settings.id, 1));
    },
  };
}

export type FinanceRepository = ReturnType<typeof createFinanceRepository>;
