/**
 * Esquema SQLite (Drizzle). Montos en centavos enteros (R-04), UUID como id y
 * borrado suave con `deleted_at` (RNF-08). Fechas de negocio: 'YYYY-MM-DD'.
 * Para cambiarlo: edita este archivo y corre `npm run db:generate`.
 */
import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  deletedAt: text('deleted_at'),
};

/** Una sola fila (id = 1) con la configuración general. */
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  budgetPeriod: text('budget_period', { enum: ['weekly', 'semimonthly', 'monthly'] })
    .notNull()
    .default('monthly'),
  weekStartsOn: integer('week_starts_on').notNull().default(1),
  /** Día del mes en que empieza el periodo mensual o quincenal (corte de nómina). */
  periodStartDay: integer('period_start_day').notNull().default(1),
  fixedCoversCommitments: integer('fixed_covers_commitments', { mode: 'boolean' }).notNull().default(true),
  onboardingDone: integer('onboarding_done', { mode: 'boolean' }).notNull().default(false),
  /** Paso donde se quedó el onboarding, para retomarlo (RF-01). */
  onboardingStep: integer('onboarding_step').notNull().default(0),
});

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['fixed', 'variable'] }).notNull(),
  color: text('color').notNull(),
  icon: text('icon').notNull(),
  hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
  /** Cubeta extra a la que se carga (RF-32). */
  bucketKey: text('bucket_key'),
  sortOrder: integer('sort_order').notNull().default(0),
  ...timestamps,
});

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: ['cash', 'debit', 'bank', 'other'] }).notNull(),
  initialBalanceCents: integer('initial_balance_cents').notNull().default(0),
  icon: text('icon'),
  color: text('color'),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  /** Tarjeta física de débito: últimos 4, etiqueta, red y diseño. */
  last4: text('last4'),
  label: text('label'),
  network: text('network', { enum: ['visa', 'mastercard', 'amex', 'carnet', 'other'] }),
  design: text('design'),
  ...timestamps,
});

export const incomes = sqliteTable('incomes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  amountCents: integer('amount_cents').notNull(),
  /** JSON con los cambios de monto, p. ej. [{"from":"2027-01-15","amountCents":250000}]. */
  amountChanges: text('amount_changes', { mode: 'json' }).$type<{ from: string; amountCents: number }[]>(),
  frequency: text('frequency', { enum: ['weekly', 'biweekly', 'semimonthly', 'monthly', 'annual', 'once'] }).notNull(),
  startDate: text('start_date').notNull(),
  /** JSON con los días de pago quincenal, p. ej. [15,31]. */
  payDays: text('pay_days', { mode: 'json' }).$type<number[]>(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  /** Cuenta donde se deposita cada pago. */
  accountId: text('account_id').references(() => accounts.id),
  /** Cuenta a la que pasas cada pago en cuanto llega (traspaso entre tus cuentas). */
  forwardToAccountId: text('forward_to_account_id').references(() => accounts.id),
  ...timestamps,
});

export const cards = sqliteTable('cards', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  last4: text('last4'),
  cutoffDay: integer('cutoff_day').notNull(),
  paymentDay: integer('payment_day').notNull(),
  creditLimitCents: integer('credit_limit_cents').notNull().default(0),
  statementBalanceCents: integer('statement_balance_cents').notNull().default(0),
  /** Corte al que corresponde el saldo capturado ('YYYY-MM-DD'). */
  statementCutoff: text('statement_cutoff'),
  /** Día en que se capturó el saldo ('YYYY-MM-DD'): los cargos de pagos fijos hasta ese día ya vienen en él. */
  balanceAsOf: text('balance_as_of'),
  minPaymentCents: integer('min_payment_cents'),
  /** Tasa de interés anual sin IVA en puntos base (65.5% = 6550). */
  annualRateBp: integer('annual_rate_bp'),
  /** Apariencia de la tarjeta física: etiqueta, red y diseño. */
  label: text('label'),
  network: text('network', { enum: ['visa', 'mastercard', 'amex', 'carnet', 'other'] }),
  design: text('design'),
  /** Cuánto se aparta en Fijos: sin intereses, mínimo o monto elegido. */
  fixedPayment: text('fixed_payment', { enum: ['no_interest', 'minimum', 'custom'] })
    .notNull()
    .default('no_interest'),
  fixedPaymentCents: integer('fixed_payment_cents'),
  /** Cuenta desde la que se paga. */
  payFromAccountId: text('pay_from_account_id').references(() => accounts.id),
  ...timestamps,
});

export const fixedExpenses = sqliteTable('fixed_expenses', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  amountCents: integer('amount_cents').notNull(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id),
  frequency: text('frequency', { enum: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'] }).notNull(),
  anchorDate: text('anchor_date').notNull(),
  cardId: text('card_id').references(() => cards.id),
  endDate: text('end_date'),
  /** De dónde sale: gasto, MSI, plan "pagar todo" o préstamo. Nulo = datos viejos (se deduce). */
  source: text('source', { enum: ['expense', 'msi', 'payoff', 'loan'] }),
  ...timestamps,
});

/** FM-40: préstamos con mensualidad fija. Su mensualidad se aparta sola en Pagos fijos. */
export const loans = sqliteTable('loans', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['personal', 'auto', 'mortgage', 'store', 'other'] })
    .notNull()
    .default('personal'),
  balanceCents: integer('balance_cents').notNull(),
  balanceDate: text('balance_date').notNull(),
  paymentCents: integer('payment_cents').notNull(),
  /** Tasa de interés anual sin IVA en puntos base. */
  annualRateBp: integer('annual_rate_bp'),
  nextPaymentDate: text('next_payment_date').notNull(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id),
  payFromAccountId: text('pay_from_account_id').references(() => accounts.id),
  ...timestamps,
});

export const goals = sqliteTable('goals', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  targetCents: integer('target_cents').notNull(),
  initialCents: integer('initial_cents').notNull().default(0),
  deadline: text('deadline'),
  color: text('color').notNull(),
  /** Aportación fija que el usuario decidió mantener tras un retiro (RN-11). */
  contributionCents: integer('contribution_cents'),
  /** FM-45: rendimiento anual en puntos base y desde cuándo cuenta. */
  annualRateBp: integer('annual_rate_bp'),
  yieldSince: text('yield_since'),
  ...timestamps,
});

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    type: text('type', { enum: ['expense', 'income', 'saving', 'goal_withdrawal', 'card_payment', 'transfer'] }).notNull(),
    amountCents: integer('amount_cents').notNull(),
    description: text('description'),
    categoryId: text('category_id').references(() => categories.id),
    accountId: text('account_id').references(() => accounts.id),
    cardId: text('card_id').references(() => cards.id),
    incomeId: text('income_id').references(() => incomes.id),
    goalId: text('goal_id').references(() => goals.id),
    isRefund: integer('is_refund', { mode: 'boolean' }).notNull().default(false),
    /** Cargo automático que este gasto registra a mano (`<origen>@<fecha>`): ese cargo ya no cuenta solo. */
    autoChargeKey: text('auto_charge_key'),
    /** Traspaso: cuenta a la que llega el dinero (`account_id` es de donde sale). */
    toAccountId: text('to_account_id').references(() => accounts.id),
    /** Traspaso creado al anotar un ingreso: se borra y edita junto con ese ingreso. */
    fromTxId: text('from_tx_id'),
    ...timestamps,
  },
  (t) => [index('transactions_date_idx').on(t.date), index('transactions_card_idx').on(t.cardId)],
);

/** Compras a meses sin intereses (RF-43, RN-08). */
export const msiPlans = sqliteTable('msi_plans', {
  id: text('id').primaryKey(),
  cardId: text('card_id')
    .notNull()
    .references(() => cards.id),
  transactionId: text('transaction_id').references(() => transactions.id),
  name: text('name').notNull(),
  totalCents: integer('total_cents').notNull(),
  months: integer('months').notNull(),
  firstDue: text('first_due').notNull(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id),
  ...timestamps,
});

/** Cubetas con % y prioridad. Libre no se guarda: siempre es el residual. */
export const buckets = sqliteTable('buckets', {
  key: text('key').primaryKey(),
  label: text('label').notNull(),
  pct: integer('pct').notNull(),
  /** Monto fijo por periodo en centavos; si existe, manda sobre el %. */
  amountCents: integer('amount_cents'),
  priority: integer('priority').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
});

/** Cierre de periodo: a dónde fue el sobrante de Libre (RN-12). */
export const periodCloses = sqliteTable('period_closes', {
  id: text('id').primaryKey(),
  periodStart: text('period_start').notNull(),
  periodEnd: text('period_end').notNull(),
  leftoverCents: integer('leftover_cents').notNull(),
  destination: text('destination', { enum: ['savings', 'free'] }).notNull(),
  goalId: text('goal_id').references(() => goals.id),
  ...timestamps,
});

/** Plan "pagar todo lo que debo" (RN-09). */
export const payoffPlans = sqliteTable('payoff_plans', {
  id: text('id').primaryKey(),
  cardId: text('card_id')
    .notNull()
    .references(() => cards.id),
  totalCents: integer('total_cents').notNull(),
  installments: text('installments_json', { mode: 'json' }).$type<{ date: string; amountCents: number; fixedExpenseId?: string }[]>().notNull(),
  status: text('status', { enum: ['proposed', 'accepted', 'done', 'cancelled'] })
    .notNull()
    .default('proposed'),
  ...timestamps,
});

/** FM-41: logros ganados. Uno por clave; nunca se borra (lo ganado no se pierde). */
export const achievements = sqliteTable('achievements', {
  key: text('key').primaryKey(),
  unlockedAt: text('unlocked_at').notNull(),
  createdAt: timestamps.createdAt,
});

/** FM-43: días en que marcaste "Hoy no gasté nada". Uno por fecha. */
export const noSpendDays = sqliteTable('no_spend_days', {
  date: text('date').primaryKey(),
  createdAt: timestamps.createdAt,
});
