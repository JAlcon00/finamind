/**
 * FM-40: préstamos (auto, personal, tienda, hipoteca) como deuda de verdad. El préstamo es dueño de su
 * mensualidad: entra solo a Pagos fijos como gasto fijo de origen 'loan', y nunca se captura aparte.
 */
import { addMonths, dateOf, dayOf, ymOf } from './dates';
import { fixedSource } from './fixed-expenses';
import { monthlyInterest } from './interest';
import { nearAmount, normalizeName } from './match';
import { sum } from './money';
import type { FixedExpense, ISODate, Loan, LoanKind } from './types';

/** Categoría donde caen las mensualidades de préstamos (cuenta en Pagos fijos). */
export const LOAN_CATEGORY_ID = 'prestamos';

/** Tope de mensualidades que se calculan (40 años). */
export const MAX_LOAN_PAYMENTS = 480;

export const LOAN_KIND_LABEL: Record<LoanKind, string> = {
  personal: 'Personal',
  auto: 'Auto',
  mortgage: 'Casa',
  store: 'Tienda',
  other: 'Otro',
};

/** Los intereses de un crédito hipotecario no pagan IVA; los de los demás préstamos sí. */
export function loanPaysVat(loan: Pick<Loan, 'kind'>): boolean {
  return loan.kind !== 'mortgage';
}

export interface LoanPayment {
  date: ISODate;
  amountCents: number;
  /** Intereses (con IVA si aplica) que se cobran en esa mensualidad. */
  interestCents: number;
  /** Lo que debes después de pagarla. */
  balanceAfterCents: number;
}

export interface LoanSchedule {
  payments: LoanPayment[];
  /** false: con esa mensualidad la deuda no baja (no cubre los intereses) o no termina en 40 años. */
  ends: boolean;
}

/** Fecha de la mensualidad `n` (0 = la próxima). */
function paymentDate(first: ISODate, n: number): ISODate {
  const ym = addMonths(ymOf(first), n);
  return dateOf(ym.year, ym.month, dayOf(first));
}

/**
 * Tabla de pagos desde la próxima mensualidad: cada mes se suman los intereses (con IVA si aplica)
 * al saldo y se resta la mensualidad. Sin tasa, la deuda baja exactamente lo que pagas.
 */
export function loanSchedule(loan: Loan): LoanSchedule {
  const payments: LoanPayment[] = [];
  let balance = Math.max(0, loan.balanceCents);
  for (let n = 0; balance > 0 && n < MAX_LOAN_PAYMENTS; n++) {
    const interestCents = monthlyInterest(balance, loan.annualRateBp ?? 0, loanPaysVat(loan));
    if (loan.paymentCents <= interestCents) return { payments, ends: false };
    const amountCents = Math.min(loan.paymentCents, balance + interestCents);
    balance = balance + interestCents - amountCents;
    payments.push({ date: paymentDate(loan.nextPaymentDate, n), amountCents, interestCents, balanceAfterCents: balance });
  }
  return { payments, ends: balance === 0 };
}

export interface LoanStatus {
  /** Lo que debes hoy, según las mensualidades que ya vencieron. */
  balanceCents: number;
  /** Mensualidades que faltan (desde hoy). */
  paymentsLeft: number;
  /** Próxima mensualidad (si queda alguna). */
  next?: LoanPayment;
  /** Último pago; sin valor si con esa mensualidad no se termina. */
  endDate?: ISODate;
  /** Intereses que faltan por pagar si pagas solo la mensualidad. */
  interestLeftCents: number;
  ends: boolean;
}

/** Cómo va el préstamo hoy: las mensualidades con fecha anterior a hoy se toman como pagadas. */
export function loanStatus(loan: Loan, today: ISODate): LoanStatus {
  const { payments, ends } = loanSchedule(loan);
  const paid = payments.filter((p) => p.date < today);
  const left = payments.filter((p) => p.date >= today);
  return {
    balanceCents: paid.length ? paid[paid.length - 1].balanceAfterCents : Math.max(0, loan.balanceCents),
    paymentsLeft: left.length,
    next: left[0],
    endDate: ends ? payments[payments.length - 1]?.date : undefined,
    interestLeftCents: sum(left.map((p) => p.interestCents)),
    ends,
  };
}

/**
 * La mensualidad del préstamo como gasto fijo (igual que un plan MSI): se aparta en Pagos fijos, sale en
 * el calendario y en "De tu pago" hasta el último pago. Si no termina, sigue sin fecha de fin.
 */
export function loanAsFixedExpense(loan: Loan): FixedExpense {
  const { payments, ends } = loanSchedule(loan);
  return {
    id: `loan:${loan.id}`,
    name: loan.name,
    amountCents: loan.paymentCents,
    categoryId: loan.categoryId,
    frequency: 'monthly',
    anchorDate: loan.nextPaymentDate,
    endDate: ends ? (payments[payments.length - 1]?.date ?? loan.nextPaymentDate) : undefined,
    source: 'loan',
  };
}

/** Palabras con las que la gente nombra un préstamo. */
const LOAN_WORDS = /\b(prestamo|credito|financiamiento|mensualidad|abono|auto|carro|coche|moto|coppel|elektra|famsa|infonavit|fovissste|fonacot|hipoteca|nomina)\b/;

/**
 * Pagos fijos que parecen préstamos (por nombre) y que conviene registrar como préstamo para saber
 * cuánto debes y cuándo terminas. Los que pagas con tarjeta no: esos son cargos a la tarjeta.
 */
export function fixedThatLookLikeLoans(list: FixedExpense[]): FixedExpense[] {
  return list.filter((fe) => fixedSource(fe) === 'expense' && !fe.cardId && LOAN_WORDS.test(normalizeName(fe.name)));
}

/**
 * Al guardar un préstamo nuevo: pago fijo que probablemente es su mensualidad (nombre parecido o el mismo
 * monto ±5%). Si se queda, la mensualidad se apartaría dos veces.
 */
export function fixedDuplicatingLoan(list: FixedExpense[], loan: Pick<Loan, 'name' | 'paymentCents'>): FixedExpense | undefined {
  const name = normalizeName(loan.name);
  return list.find((fe) => {
    if (fixedSource(fe) !== 'expense' || fe.cardId) return false;
    const other = normalizeName(fe.name);
    const named = name.length >= 3 && other.length >= 3 && (` ${other} `.includes(` ${name} `) || ` ${name} `.includes(` ${other} `));
    return named || nearAmount(fe.amountCents, loan.paymentCents);
  });
}
