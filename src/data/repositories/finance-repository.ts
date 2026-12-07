import { and, desc, eq, isNull } from 'drizzle-orm';
import { randomUUID } from 'expo-crypto';

import type { FinanceState, Transaction } from '@/domain';

import type { DB } from '../db';
import { toAccount, toBucket, toCard, toCategory, toFixedExpense, toGoal, toIncome, toPeriodSettings, toTransaction } from '../mappers';
import * as s from '../schema';

const now = () => new Date().toISOString();

/**
 * Repositorio: la única puerta entre la app y SQLite (RNF-09).
 * Cuando llegue la nube, aquí se agrega la sincronización sin tocar el dominio.
 */
export function createFinanceRepository(db: DB) {
  return {
    /** Carga todo lo que necesita el motor de cálculo. */
    async loadState(): Promise<FinanceState> {
      const [cfg] = await db.select().from(s.settings).where(eq(s.settings.id, 1));
      const [cats, accs, incs, crds, fixed, gls, txs, bkts] = await Promise.all([
        db.select().from(s.categories).where(isNull(s.categories.deletedAt)).orderBy(s.categories.sortOrder),
        db.select().from(s.accounts).where(isNull(s.accounts.deletedAt)),
        db.select().from(s.incomes).where(isNull(s.incomes.deletedAt)),
        db.select().from(s.cards).where(isNull(s.cards.deletedAt)),
        db.select().from(s.fixedExpenses).where(isNull(s.fixedExpenses.deletedAt)),
        db.select().from(s.goals).where(isNull(s.goals.deletedAt)),
        db.select().from(s.transactions).where(isNull(s.transactions.deletedAt)).orderBy(desc(s.transactions.date)),
        db.select().from(s.buckets),
      ]);
      return {
        settings: cfg ? toPeriodSettings(cfg) : { period: 'monthly', weekStartsOn: 1 },
        categories: cats.map(toCategory),
        accounts: accs.map(toAccount),
        incomes: incs.map(toIncome),
        cards: crds.map(toCard),
        fixedExpenses: fixed.map(toFixedExpense),
        goals: gls.map(toGoal),
        transactions: txs.map(toTransaction),
        budget: { buckets: bkts.map(toBucket), fixedCoversCommitments: cfg?.fixedCoversCommitments ?? true },
      };
    },

    async addTransaction(tx: Omit<Transaction, 'id'>): Promise<string> {
      const id = randomUUID();
      await db.insert(s.transactions).values({ ...tx, id, isRefund: tx.isRefund ?? false });
      return id;
    },

    async updateTransaction(id: string, patch: Partial<Omit<Transaction, 'id'>>): Promise<void> {
      await db.update(s.transactions).set({ ...patch, updatedAt: now() }).where(eq(s.transactions.id, id));
    },

    /** Borrado suave: el movimiento deja de contar pero se conserva (RNF-08). */
    async deleteTransaction(id: string): Promise<void> {
      await db
        .update(s.transactions)
        .set({ deletedAt: now(), updatedAt: now() })
        .where(and(eq(s.transactions.id, id), isNull(s.transactions.deletedAt)));
    },

    async getOnboarding() {
      const [cfg] = await db.select({ done: s.settings.onboardingDone, step: s.settings.onboardingStep }).from(s.settings).where(eq(s.settings.id, 1));
      return cfg ?? { done: false, step: 0 };
    },
  };
}

export type FinanceRepository = ReturnType<typeof createFinanceRepository>;
