/**
 * FM-40: préstamos como deuda. El préstamo es dueño de su mensualidad: se aparta sola en Pagos fijos,
 * se planea junto con las tarjetas y un pago fijo que la repite se detecta.
 */
import { BACKUP_TABLES, validateBackup, type BackupSchema } from '../backup';
import { fixedCommitments } from '../budget';
import { monthlyInterest } from '../interest';
import { LOAN_KIND_LABEL, MAX_LOAN_PAYMENTS, fixedDuplicatingLoan, fixedThatLookLikeLoans, loanAsFixedExpense, loanPaysVat, loanSchedule, loanStatus } from '../loans';
import { allFixedExpenses } from '../msi';
import { loanDebtId, payoffAdviceForLoan, payoffAvailablePerMonth, payoffDebts, payoffPlanForCard } from '../payoff';
import { periodOf } from '../period';
import type { CreditCard, FixedExpense, Loan } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const LOOSE_SCHEMA = Object.fromEntries(BACKUP_TABLES.map((t) => [t, {}])) as unknown as BackupSchema;

const TODAY = '2026-12-09';
const auto: Loan = {
  id: 'a',
  name: 'Crédito del auto',
  kind: 'auto',
  balanceCents: 1000000,
  balanceDate: TODAY,
  paymentCents: 300000,
  nextPaymentDate: '2026-12-15',
  categoryId: 'prestamos',
};
const fe = (p: Partial<FixedExpense>): FixedExpense => ({
  id: 'f',
  name: 'Renta',
  amountCents: 350000,
  categoryId: 'vivienda',
  frequency: 'monthly',
  anchorDate: '2026-12-01',
  ...p,
});

describe('tabla de pagos de un préstamo', () => {
  it('sin tasa, la deuda baja lo que pagas; el último pago es lo que falta', () => {
    const s = loanSchedule(auto);
    expect(s.ends).toBe(true);
    expect(s.payments.map((p) => [p.date, p.amountCents, p.balanceAfterCents])).toEqual([
      ['2026-12-15', 300000, 700000],
      ['2027-01-15', 300000, 400000],
      ['2027-02-15', 300000, 100000],
      ['2027-03-15', 100000, 0],
    ]);
  });

  it('con tasa cobra intereses con IVA; la hipoteca sin IVA', () => {
    expect(monthlyInterest(1000000, 1200)).toBe(11600);
    expect(monthlyInterest(1000000, 1200, false)).toBe(10000);
    expect(loanSchedule({ ...auto, annualRateBp: 1200 }).payments[0]).toMatchObject({ interestCents: 11600, balanceAfterCents: 711600 });
    expect(loanSchedule({ ...auto, kind: 'mortgage', annualRateBp: 1200 }).payments[0].interestCents).toBe(10000);
    expect(loanPaysVat({ kind: 'store' })).toBe(true);
    expect(LOAN_KIND_LABEL.mortgage).toBe('Casa');
  });

  it('si la mensualidad no cubre los intereses, no termina', () => {
    const s = loanSchedule({ ...auto, paymentCents: 5000, annualRateBp: 1200 });
    expect(s).toEqual({ payments: [], ends: false });
    const lento = loanSchedule({ ...auto, paymentCents: 11610, annualRateBp: 1200 });
    expect(lento.ends).toBe(false);
    expect(lento.payments).toHaveLength(MAX_LOAN_PAYMENTS);
  });

  it('cómo va hoy: lo que ya venció se toma como pagado', () => {
    expect(loanStatus(auto, TODAY)).toEqual({
      balanceCents: 1000000,
      paymentsLeft: 4,
      next: { date: '2026-12-15', amountCents: 300000, interestCents: 0, balanceAfterCents: 700000 },
      endDate: '2027-03-15',
      interestLeftCents: 0,
      ends: true,
    });
    const enero = loanStatus({ ...auto, annualRateBp: 1200 }, '2027-01-20');
    expect(enero.paymentsLeft).toBe(2);
    expect(enero.next?.date).toBe('2027-02-15');
    expect(enero.interestLeftCents).toBeGreaterThan(0);
    expect(loanStatus({ ...auto, balanceCents: -5 }, TODAY)).toMatchObject({ balanceCents: 0, paymentsLeft: 0, endDate: undefined, ends: true });
  });
});

describe('la mensualidad entra sola a Pagos fijos', () => {
  it('como gasto fijo de origen préstamo, hasta el último pago', () => {
    expect(loanAsFixedExpense(auto)).toEqual({
      id: 'loan:a',
      name: 'Crédito del auto',
      amountCents: 300000,
      categoryId: 'prestamos',
      frequency: 'monthly',
      anchorDate: '2026-12-15',
      endDate: '2027-03-15',
      source: 'loan',
    });
    expect(loanAsFixedExpense({ ...auto, paymentCents: 1, annualRateBp: 1200 }).endDate).toBeUndefined();
    expect(loanAsFixedExpense({ ...auto, balanceCents: 0 }).endDate).toBe('2026-12-15');
  });

  it('se suma a los compromisos del mes una sola vez', () => {
    const dec = periodOf('2026-12-01', MONTHLY);
    const sin = stateWith({ incomes: [inc({ amountCents: 2000000 })] });
    const con = { ...sin, loans: [auto] };
    expect(allFixedExpenses({ fixedExpenses: [], msiPlans: [] })).toEqual([]);
    expect(fixedCommitments(con, dec, TODAY) - fixedCommitments(sin, dec, TODAY)).toBe(300000);
  });
});

describe('pagos fijos que repiten un préstamo', () => {
  it('sugiere cambiar a préstamo los pagos fijos que por nombre lo parecen', () => {
    const list = [
      fe({ id: '1', name: 'Coppel' }),
      fe({ id: '2', name: 'Préstamo de nómina' }),
      fe({ id: '3', name: 'Renta' }),
      fe({ id: '4', name: 'Mensualidad moto', cardId: 'c' }),
      fe({ id: '5', name: 'Crédito', source: 'loan' }),
    ];
    expect(fixedThatLookLikeLoans(list).map((f) => f.id)).toEqual(['1', '2']);
  });

  it('al dar de alta un préstamo encuentra el pago fijo que es su mensualidad', () => {
    expect(fixedDuplicatingLoan([fe({ name: 'Auto' })], { name: 'Crédito del auto', paymentCents: 1 })?.name).toBe('Auto');
    expect(fixedDuplicatingLoan([fe({ name: 'Crédito del auto' })], { name: 'auto', paymentCents: 1 })?.name).toBe('Crédito del auto');
    expect(fixedDuplicatingLoan([fe({ name: 'Mensualidad', amountCents: 301000 })], { name: 'X', paymentCents: 300000 })?.name).toBe('Mensualidad');
    expect(fixedDuplicatingLoan([fe({ name: 'Auto', cardId: 'c' })], { name: 'Auto', paymentCents: 1 })).toBeUndefined();
    expect(fixedDuplicatingLoan([fe({ name: 'Auto', source: 'msi' })], { name: 'Auto', paymentCents: 1 })).toBeUndefined();
    expect(fixedDuplicatingLoan([fe({ name: 'Renta' })], { name: 'Auto', paymentCents: 1 })).toBeUndefined();
  });
});

describe('plan para pagar todo con tarjetas y préstamos', () => {
  const tdc: CreditCard = {
    id: 'c',
    name: 'TDC',
    cutoffDay: 20,
    paymentDay: 10,
    creditLimitCents: 5000000,
    statementBalanceCents: 200000,
    statementCutoff: '2026-11-20',
    annualRateBp: 6000,
  };
  const base = stateWith({ incomes: [inc({ amountCents: 3000000 })], cards: [tdc] });

  it('el préstamo entra con su saldo, su tasa y su mensualidad como mínimo', () => {
    const debts = payoffDebts({ ...base, loans: [{ ...auto, annualRateBp: 1500 }] }, TODAY);
    expect(debts.map((d) => d.id)).toEqual(['c', loanDebtId('a')]);
    expect(debts[1]).toEqual({ id: 'loan:a', balanceCents: 1000000, annualRateBp: 1500, minPaymentCents: 300000, firstDue: '2026-12-15', vat: true });
    const sinFin = payoffDebts({ ...base, cards: [], loans: [{ ...auto, paymentCents: 1, annualRateBp: 1200 }] }, TODAY);
    expect(sinFin[0]).toMatchObject({ firstDue: TODAY, annualRateBp: 1200 });
    expect(payoffDebts({ ...base, cards: [], loans: [{ ...auto, kind: 'other' }] }, TODAY)[0].annualRateBp).toBe(0);
  });

  it('la mensualidad del préstamo no se resta dos veces de lo que te alcanza', () => {
    const conPrestamo = { ...base, loans: [auto] };
    // El disponible no baja por la mensualidad: el plan la paga como mínimo del préstamo.
    expect(payoffAvailablePerMonth(conPrestamo, TODAY)).toBeGreaterThanOrEqual(payoffAvailablePerMonth(base, TODAY));
  });

  it('el plan de la tarjeta dice con qué préstamo comparte el dinero', () => {
    expect(payoffPlanForCard(tdc, { ...base, loans: [auto] }, TODAY).sharedWith).toEqual(['Crédito del auto']);
  });

  it('consejo para el préstamo: abonar lo que sobra lo termina antes', () => {
    const caro = { ...auto, annualRateBp: 3000, balanceCents: 3000000, paymentCents: 200000 };
    const a = payoffAdviceForLoan(caro, { ...base, cards: [], loans: [caro] }, TODAY);
    expect(a.feasible).toBe(true);
    expect(a.monthsSaved).toBeGreaterThan(0);
    expect(a.savedInterestCents).toBeGreaterThan(0);
    expect(a.extraFirstCents).toBeGreaterThan(0);
  });

  it('sin deuda o si no termina, no hay consejo', () => {
    const pagado = { ...auto, balanceCents: 0 };
    expect(payoffAdviceForLoan(pagado, { ...base, loans: [pagado] }, TODAY)).toMatchObject({ installments: [], monthsSaved: 0, extraFirstCents: 0, savedInterestCents: 0 });
    const eterno = { ...auto, paymentCents: 1, annualRateBp: 1200 };
    expect(payoffAdviceForLoan(eterno, { ...base, cards: [], loans: [eterno] }, TODAY).monthsSaved).toBe(0);
  });
});

describe('respaldo', () => {
  it('un respaldo de antes de los préstamos se importa con la tabla vacía', () => {
    const data = {
      settings: [{ id: 1 }],
      buckets: [],
      categories: [],
      accounts: [],
      incomes: [],
      cards: [],
      goals: [],
      transactions: [],
      fixedExpenses: [],
      msiPlans: [],
      periodCloses: [],
      payoffPlans: [],
    };
    const r = validateBackup({ app: 'finamind', version: 1, exportedAt: '', data }, LOOSE_SCHEMA);
    expect(r.ok && r.backup.data.loans).toEqual([]);
  });
});
