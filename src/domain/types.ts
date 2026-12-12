/**
 * Modelo del dominio de FinaMind.
 * - Fechas: 'YYYY-MM-DD' (fecha local, sin zona horaria).
 * - Montos: centavos enteros (R-04). Nunca se guardan decimales.
 * Este módulo no importa React, Expo ni SQLite (RNF-09).
 */
import type { CardNetwork } from './card-design';

export type ISODate = string;
/** Monto en centavos enteros de MXN. */
export type Cents = number;

/** Periodo de presupuesto que el usuario elige en el onboarding (RF-02). */
export type BudgetPeriod = 'weekly' | 'semimonthly' | 'monthly';

/** 0 = domingo … 6 = sábado. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface PeriodSettings {
  period: BudgetPeriod;
  /** Día en que empieza la semana (presupuesto semanal y vista de la semana). */
  weekStartsOn: Weekday;
  /**
   * Mensual y quincenal: día del mes en que empieza tu periodo (p. ej. tu corte de nómina). Mensual: 1 a 28
   * (el 5 = del 5 al 4 del mes siguiente). Quincenal: 1 a 13, y la otra quincena empieza 15 días después
   * (el 1 = del 1 al 15 y del 16 a fin de mes). Sin valor = 1.
   */
  startDay?: number;
}

export interface DateRange {
  start: ISODate;
  end: ISODate; // inclusivo
}

/** Frecuencia de un ingreso fijo (RF-11). Catorcenal = 'biweekly'. */
export type IncomeFrequency = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'annual' | 'once';

/** Cambio de lo que te pagan (p. ej. un aumento): desde `from` cada pago vale `amountCents`. */
export interface IncomeAmountChange {
  from: ISODate;
  amountCents: Cents;
}

export interface Income {
  id: string;
  name: string;
  amountCents: Cents; // monto de cada pago antes de cualquier cambio
  /** Cambios de monto ordenados por fecha. Los pagos anteriores a cada cambio conservan el monto de antes. */
  amountChanges?: IncomeAmountChange[];
  frequency: IncomeFrequency;
  /** Primer pago: ancla para semanal, catorcenal, mensual, anual y único. */
  startDate: ISODate;
  /** Solo quincenal: días del mes en que pagan. 31 = último día del mes. */
  payDays?: number[];
  active: boolean;
  /** Cuenta (efectivo, débito o banco) donde se deposita cada pago. */
  accountId?: string;
  /**
   * Cuenta a la que pasas el dinero en cuanto te llega (p. ej. te pagan en la cuenta de nómina y lo
   * mandas todo a otra donde administras). Al anotar el pago se propone anotar también ese traspaso.
   */
  forwardToAccountId?: string;
}

export type CategoryKind = 'fixed' | 'variable';

export interface Category {
  id: string;
  name: string;
  /** fixed → cubeta Fijos; variable → cubeta Libre. */
  kind: CategoryKind;
  color: string;
  /** Nombre de SF Symbol. */
  icon: string;
  hidden?: boolean;
  /** Cubeta extra a la que se carga (p. ej. 'deudas'). Sin valor: Fijos o Libre según `kind` (RF-32). */
  bucketKey?: string;
}

/**
 * De dónde sale un gasto fijo. Un pago que viene de una deuda (MSI, plan "pagar todo", préstamo) es
 * de esa deuda: no se edita ni se captura aparte, para no contarlo dos veces.
 */
export type FixedSource = 'expense' | 'msi' | 'payoff' | 'loan';

/** Frecuencia de un gasto fijo (RF-23). */
export type FixedFrequency = 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'annual';

export interface FixedExpense {
  id: string;
  name: string;
  amountCents: Cents; // monto de cada pago real
  categoryId: string;
  frequency: FixedFrequency;
  /** Fecha de un pago real; los siguientes se calculan desde aquí. */
  anchorDate: ISODate;
  /** Tarjeta con la que se paga (si aplica). */
  cardId?: string;
  /** Último pago (p. ej. MSI vigente). Sin valor = indefinido. */
  endDate?: ISODate;
  /** De dónde sale. Sin valor (datos viejos) se deduce con `fixedSource`. */
  source?: FixedSource;
}

/** Tipo de préstamo: el de casa (hipoteca) no paga IVA sobre sus intereses. */
export type LoanKind = 'personal' | 'auto' | 'mortgage' | 'store' | 'other';

/** FM-40: préstamo con mensualidad fija (auto, personal, tienda, casa). */
export interface Loan {
  id: string;
  name: string;
  kind: LoanKind;
  /** Lo que debes a la fecha `balanceDate`, antes de la próxima mensualidad. */
  balanceCents: Cents;
  balanceDate: ISODate;
  /** Mensualidad. */
  paymentCents: Cents;
  /** Tasa de interés anual sin IVA en puntos base. Sin valor = desconocida (se calcula sin intereses). */
  annualRateBp?: number;
  /** Fecha de la próxima mensualidad; las siguientes, el mismo día de cada mes. */
  nextPaymentDate: ISODate;
  /** Categoría de la mensualidad (por omisión, Préstamos, que cuenta en Pagos fijos). */
  categoryId: string;
  /** Cuenta desde la que se paga. */
  payFromAccountId?: string;
}

export type AccountType = 'cash' | 'debit' | 'bank' | 'other';

/** Apariencia de una tarjeta física (crédito o débito). Todo opcional. */
export interface CardLook {
  /** Etiqueta corta del usuario, p. ej. "Nómina". */
  label?: string;
  last4?: string;
  network?: CardNetwork;
  /** Clave de `CARD_DESIGNS`; sin ella se elige una estable por id. */
  design?: string;
}

export interface Account extends CardLook {
  id: string;
  name: string;
  type: AccountType;
  initialBalanceCents: Cents;
  /** Cuenta que se propone al capturar un movimiento (RF-20). */
  isDefault?: boolean;
}

export interface CreditCard extends CardLook {
  id: string;
  name: string;
  cutoffDay: number;
  paymentDay: number;
  creditLimitCents: Cents;
  /** Saldo del último estado de cuenta (lo registra el usuario). */
  statementBalanceCents: Cents;
  /**
   * Corte al que corresponde `statementBalanceCents`. Si pasa otro corte sin actualizarlo, el saldo
   * se arrastra con los cargos y pagos registrados después. Sin valor = el último corte.
   */
  statementCutoff?: ISODate;
  /**
   * Día en que se capturó el saldo. «¿Cuánto debes hoy?» ya trae los cargos automáticos de pagos fijos
   * (gym, plataformas) cobrados hasta ese día: no se suman otra vez. Sin valor = `statementCutoff`.
   */
  balanceAsOf?: ISODate;
  minPaymentCents?: Cents;
  /** Tasa de interés anual sin IVA en puntos base (65.5% = 6550). Sin valor = desconocida. */
  annualRateBp?: number;
  /** Cuánto se aparta en Fijos para pagarla. Sin valor = 'no_interest'. */
  fixedPayment?: CardFixedPayment;
  /** Monto elegido cuando `fixedPayment` es 'custom'. */
  fixedPaymentCents?: Cents;
  /** Cuenta de débito, banco o efectivo desde la que se paga. */
  payFromAccountId?: string;
}

/**
 * Pago de tarjeta que entra en Fijos:
 * - no_interest: el saldo del estado de cuenta (pago para no generar intereses).
 * - minimum: el pago mínimo.
 * - custom: un monto que elige el usuario.
 */
export type CardFixedPayment = 'no_interest' | 'minimum' | 'custom';

/** Compra a meses sin intereses (RF-43). */
export interface MsiPlan {
  id: string;
  cardId: string;
  /** Movimiento de la compra (cuenta completa en su categoría el día de la compra). */
  transactionId?: string;
  name: string;
  totalCents: Cents;
  months: number;
  /** Fecha límite de pago de la primera mensualidad (siguiente corte, RN-08). */
  firstDue: ISODate;
  categoryId: string;
}

/** transfer: pasar dinero entre tus cuentas (sale de `accountId`, entra a `toAccountId`). No es gasto ni ingreso. */
export type TxType = 'expense' | 'income' | 'saving' | 'goal_withdrawal' | 'card_payment' | 'transfer';

export interface Transaction {
  id: string;
  date: ISODate;
  type: TxType;
  /** Siempre positivo; el signo lo dan `type` e `isRefund`. */
  amountCents: Cents;
  description?: string;
  categoryId?: string;
  accountId?: string;
  /** expense: cargo con esta tarjeta. card_payment: tarjeta que se paga. */
  cardId?: string;
  /** income ligado a un ingreso fijo. Sin valor = ingreso variable (RN-03). */
  incomeId?: string;
  goalId?: string;
  /** Devolución o reembolso: resta al gasto de su categoría (RN-14). */
  isRefund?: boolean;
  /**
   * Cargo automático que este movimiento registra a mano (`autoChargeKey`). Ese cargo deja de
   * sumarse solo: así el gym que se cobra a la tarjeta y que también anotaste cuenta una sola vez.
   */
  autoChargeKey?: string;
  /** transfer: cuenta a la que llega el dinero (`accountId` es de donde sale). */
  toAccountId?: string;
  /** transfer: ingreso que se pasó a otra cuenta al llegar. Se borra y se edita junto con él. */
  fromTxId?: string;
}

export interface Goal {
  id: string;
  name: string;
  targetCents: Cents;
  /** Monto que ya tenía ahorrado al crear la meta (RF-50). */
  initialCents: Cents;
  deadline?: ISODate;
  color: string;
  /** Aportación por periodo que el usuario decidió mantener (RN-11). Sin valor = se calcula con RN-10. */
  contributionCents?: Cents;
  /** FM-45: rendimiento anual en puntos base (625 = 6.25%). Sin valor = no genera intereses. */
  annualRateBp?: number;
  /** FM-45: desde qué día cuenta el rendimiento (al crear la meta o al activarlo). */
  yieldSince?: ISODate;
}

/** Cierre de periodo: a dónde fue el sobrante de Libre (RN-12). */
export interface PeriodClose {
  id: string;
  periodStart: ISODate;
  periodEnd: ISODate;
  leftoverCents: Cents;
  destination: 'savings' | 'free';
  goalId?: string;
}

export type BucketKey = 'fixed' | 'savings' | (string & {});

export interface BucketConfig {
  key: BucketKey;
  label: string;
  pct: number; // 0-100
  /**
   * Monto fijo por periodo en centavos. Si existe, manda sobre `pct` y el % se calcula
   * contra el ingreso del periodo (p. ej. "mis fijos suman $12,000").
   */
  amountCents?: Cents;
  /** 1 = se atiende primero. */
  priority: number;
  enabled: boolean;
}

export interface BudgetSettings {
  /** Cubetas con %; Libre no aparece porque siempre es el residual (RF-31). */
  buckets: BucketConfig[];
  /** RN-05: si los compromisos superan el % de Fijos, Fijos toma el monto real. */
  fixedCoversCommitments: boolean;
}

/** FM-41: logro ganado y guardado (no se pierde aunque después bajes). */
export interface UnlockedAchievement {
  key: string;
  unlockedAt: ISODate;
}

export interface FinanceState {
  settings: PeriodSettings;
  incomes: Income[];
  categories: Category[];
  fixedExpenses: FixedExpense[];
  accounts: Account[];
  cards: CreditCard[];
  msiPlans: MsiPlan[];
  /** FM-40. */
  loans: Loan[];
  transactions: Transaction[];
  goals: Goal[];
  budget: BudgetSettings;
  periodCloses: PeriodClose[];
  /** FM-41. */
  achievements: UnlockedAchievement[];
  /** FM-43: días que marcaste "Hoy no gasté nada" (cuentan para la racha). */
  noSpendDays: ISODate[];
}
