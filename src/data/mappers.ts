/**
 * Conversión entre filas de SQLite y tipos del dominio.
 * Funciones puras: se prueban sin base de datos.
 */
import type { Account, BucketConfig, Loan, MsiPlan, PeriodClose, Category, CreditCard, FixedExpense, Goal, Income, PeriodSettings, Transaction, Weekday } from '@/domain';
import { bucketLabel } from '@/domain';

import type * as s from './schema';

type Row<T extends { $inferSelect: unknown }> = T['$inferSelect'];

/** Quita null para respetar los campos opcionales del dominio. */
function opt<T>(v: T | null | undefined): T | undefined {
  return v ?? undefined;
}

export const toCategory = (r: Row<typeof s.categories>): Category => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  color: r.color,
  icon: r.icon,
  hidden: r.hidden,
  bucketKey: opt(r.bucketKey),
});

export const toAccount = (r: Row<typeof s.accounts>): Account => ({
  id: r.id,
  name: r.name,
  type: r.type,
  initialBalanceCents: r.initialBalanceCents,
  isDefault: r.isDefault,
  label: opt(r.label),
  last4: opt(r.last4),
  network: opt(r.network),
  design: opt(r.design),
});

export const toIncome = (r: Row<typeof s.incomes>): Income => ({
  id: r.id,
  name: r.name,
  amountCents: r.amountCents,
  amountChanges: r.amountChanges?.length ? r.amountChanges : undefined,
  frequency: r.frequency,
  startDate: r.startDate,
  payDays: opt(r.payDays),
  active: r.active,
  accountId: opt(r.accountId),
  forwardToAccountId: opt(r.forwardToAccountId),
});

export const toCard = (r: Row<typeof s.cards>): CreditCard => ({
  id: r.id,
  name: r.name,
  cutoffDay: r.cutoffDay,
  paymentDay: r.paymentDay,
  creditLimitCents: r.creditLimitCents,
  statementBalanceCents: r.statementBalanceCents,
  statementCutoff: opt(r.statementCutoff),
  balanceAsOf: opt(r.balanceAsOf),
  minPaymentCents: opt(r.minPaymentCents),
  annualRateBp: opt(r.annualRateBp),
  label: opt(r.label),
  last4: opt(r.last4),
  network: opt(r.network),
  design: opt(r.design),
  fixedPayment: r.fixedPayment,
  fixedPaymentCents: opt(r.fixedPaymentCents),
  payFromAccountId: opt(r.payFromAccountId),
});

export const toFixedExpense = (r: Row<typeof s.fixedExpenses>): FixedExpense => ({
  id: r.id,
  name: r.name,
  amountCents: r.amountCents,
  categoryId: r.categoryId,
  frequency: r.frequency,
  anchorDate: r.anchorDate,
  cardId: opt(r.cardId),
  endDate: opt(r.endDate),
  source: opt(r.source),
});

export const toLoan = (r: Row<typeof s.loans>): Loan => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  balanceCents: r.balanceCents,
  balanceDate: r.balanceDate,
  paymentCents: r.paymentCents,
  annualRateBp: opt(r.annualRateBp),
  nextPaymentDate: r.nextPaymentDate,
  categoryId: r.categoryId,
  payFromAccountId: opt(r.payFromAccountId),
});

export const toGoal = (r: Row<typeof s.goals>): Goal => ({
  id: r.id,
  name: r.name,
  targetCents: r.targetCents,
  initialCents: r.initialCents,
  deadline: opt(r.deadline),
  color: r.color,
  contributionCents: opt(r.contributionCents),
  annualRateBp: opt(r.annualRateBp),
  yieldSince: opt(r.yieldSince),
});

export const toTransaction = (r: Row<typeof s.transactions>): Transaction => ({
  id: r.id,
  date: r.date,
  type: r.type,
  amountCents: r.amountCents,
  description: opt(r.description),
  categoryId: opt(r.categoryId),
  accountId: opt(r.accountId),
  cardId: opt(r.cardId),
  incomeId: opt(r.incomeId),
  goalId: opt(r.goalId),
  isRefund: r.isRefund,
  autoChargeKey: opt(r.autoChargeKey),
  toAccountId: opt(r.toAccountId),
  fromTxId: opt(r.fromTxId),
});

export const toBucket = (r: Row<typeof s.buckets>): BucketConfig => ({
  key: r.key,
  label: bucketLabel(r.key, r.label),
  pct: r.pct,
  amountCents: opt(r.amountCents),
  priority: r.priority,
  enabled: r.enabled,
});

export const toPeriodSettings = (r: Row<typeof s.settings>): PeriodSettings => ({
  period: r.budgetPeriod,
  weekStartsOn: (r.weekStartsOn % 7) as Weekday,
  // El 1 es el inicio de siempre: no se guarda en el estado para no cambiar nada a quien no lo movió.
  ...(r.periodStartDay > 1 ? { startDay: r.periodStartDay } : {}),
});

export const toMsiPlan = (r: Row<typeof s.msiPlans>): MsiPlan => ({
  id: r.id,
  cardId: r.cardId,
  transactionId: opt(r.transactionId),
  name: r.name,
  totalCents: r.totalCents,
  months: r.months,
  firstDue: r.firstDue,
  categoryId: r.categoryId,
});

export const toPeriodClose = (r: Row<typeof s.periodCloses>): PeriodClose => ({
  id: r.id,
  periodStart: r.periodStart,
  periodEnd: r.periodEnd,
  leftoverCents: r.leftoverCents,
  destination: r.destination,
  goalId: opt(r.goalId),
});
