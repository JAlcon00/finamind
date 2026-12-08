import { computeBudget, fixedCommitments } from '../budget';
import { cardStatus, cardStatusIn } from '../cards';
import { fixedReserveForPeriod, isOneTimePayment } from '../fixed-expenses';
import { periodIncome } from '../income';
import { cardLinkedMonthlyCents } from '../links';
import { cardDebt, payoffAsFixedExpenses, payoffPlanForCard } from '../payoff';
import { periodOf } from '../period';
import type { CreditCard, FinanceState, FixedExpense, MsiPlan } from '../types';
import { inc, stateWith, WEEKLY } from './helpers';

/** FM-33: casos de la auditoría con sueldo semanal de $2,092.80. */
const card: CreditCard = {
  id: 'tdc',
  name: 'TDC',
  cutoffDay: 20,
  paymentDay: 10,
  creditLimitCents: 3000000,
  statementBalanceCents: 600000,
  statementCutoff: '2026-11-20',
  minPaymentCents: 50000,
};
const tv: MsiPlan = { id: 'p', cardId: 'tdc', transactionId: 'm', name: 'TV', totalCents: 1200000, months: 12, firstDue: '2027-01-10', categoryId: 'otros' };
const tvTx = { id: 'm', date: '2026-11-25', type: 'expense' as const, amountCents: 1200000, categoryId: 'otros', cardId: 'tdc' };

const base = (p: Partial<FinanceState> = {}): FinanceState =>
  stateWith({ settings: WEEKLY, incomes: [inc({ amountCents: 209280, frequency: 'weekly', startDate: '2026-11-06' })], cards: [card], ...p });

describe('FM-33 MSI en el estado de cuenta', () => {
  const s = base({ transactions: [tvTx], msiPlans: [tv] });

  it('la compra a MSI no se cobra completa al pasar el corte: solo su mensualidad', () => {
    // Corte del 20 de diciembre: $6,000 capturados; la primera mensualidad ($1,000) vence el 10 de enero.
    expect(cardStatusIn(card, s, '2026-12-22').statementCents).toBe(700000);
    // Sin planes (comportamiento anterior) se arrastraba el total.
    expect(cardStatus(card, s.transactions, '2026-12-22').statementCents).toBe(1800000);
  });

  it('no aparece como cargo del periodo, pero sí ocupa línea como MSI pendiente', () => {
    const st = cardStatusIn(card, s, '2026-12-08');
    expect(st.currentPeriodChargesCents).toBe(0);
    expect(st.msiPendingCents).toBe(1200000);
    expect(st.utilization).toBeCloseTo(1800000 / 3000000);
  });

  it('"pagar todo" no la cuenta dos veces', () => {
    expect(cardDebt(card, s, '2026-12-08')).toEqual({ statusCents: 600000, chargesCents: 0, msiCents: 1200000, totalCents: 1800000 });
    // Después del corte de diciembre la primera mensualidad ya está en el saldo y sale de MSI pendientes.
    expect(cardDebt(card, s, '2026-12-22').totalCents).toBe(1800000);
  });

  it('un plan de otra tarjeta o sin movimiento no afecta', () => {
    const other = base({ transactions: [tvTx], msiPlans: [{ ...tv, cardId: 'otra', transactionId: undefined }] });
    expect(cardStatusIn(card, other, '2026-12-08').msiPendingCents).toBe(0);
    expect(cardStatusIn(card, other, '2026-12-08').currentPeriodChargesCents).toBe(1200000);
  });
});

describe('FM-33 pagos únicos y fechas de inicio', () => {
  const once: FixedExpense = {
    id: 'u',
    name: 'Pago TDC (1/2)',
    amountCents: 556881,
    categoryId: 'otros',
    frequency: 'monthly',
    anchorDate: '2026-12-10',
    endDate: '2026-12-10',
    cardId: 'tdc',
  };

  it('un pago único se aparta completo en su semana y en ninguna otra', () => {
    expect(isOneTimePayment(once)).toBe(true);
    expect(fixedReserveForPeriod([once], periodOf('2026-12-08', WEEKLY), WEEKLY)).toBe(556881);
    expect(fixedReserveForPeriod([once], periodOf('2026-12-15', WEEKLY), WEEKLY)).toBe(0);
    expect(fixedReserveForPeriod([once], periodOf('2026-12-01', WEEKLY), WEEKLY)).toBe(0);
  });

  it('al aceptar "pagar todo", la semana del primer pago aparta el pago completo', () => {
    const s = base();
    const plan = payoffPlanForCard(card, s, '2026-12-08');
    const accepted = { ...s, fixedExpenses: payoffAsFixedExpenses(plan, card, 'otros').map((f, i) => ({ ...f, id: `pp${i}` })) };
    const week = periodOf('2026-12-08', WEEKLY);
    expect(fixedCommitments(accepted, week, '2026-12-08')).toBeGreaterThanOrEqual(plan.installments[0].amountCents);
  });

  it('un gasto ligado que aún no empieza no se resta del pago de la tarjeta', () => {
    const later: FixedExpense = { id: 'g', name: 'Gym', amountCents: 50000, categoryId: 'otros', frequency: 'monthly', anchorDate: '2027-02-01', cardId: 'tdc' };
    const s = base({ fixedExpenses: [later] });
    expect(cardLinkedMonthlyCents(s, 'tdc', periodOf('2026-12-08', WEEKLY))).toBe(0);
    expect(cardLinkedMonthlyCents(s, 'tdc', periodOf('2027-02-02', WEEKLY))).toBe(50000);
  });
});

describe('FM-33 ingresos', () => {
  it('un ingreso que empieza después del periodo todavía no cuenta', () => {
    const r = periodOf('2026-12-08', WEEKLY);
    expect(periodIncome([inc({ startDate: '2027-01-01' })], [], r, WEEKLY).total).toBe(0);
  });

  it('un cobro de un ingreso borrado o pausado cuenta como variable', () => {
    const r = periodOf('2026-12-08', WEEKLY);
    const tx = { id: 't', date: '2026-12-08', type: 'income' as const, amountCents: 209280, incomeId: 'borrado' };
    expect(periodIncome([], [tx], r, WEEKLY).variable).toBe(209280);
    const paused = inc({ id: 'borrado', active: false });
    expect(periodIncome([paused], [tx], r, WEEKLY).variable).toBe(209280);
    expect(periodIncome([inc({ id: 'borrado' })], [tx], r, WEEKLY).variable).toBe(0);
  });
});

describe('FM-33 avisos', () => {
  it('Fijos no aparece como recortado de sí mismo', () => {
    const s = base();
    const b = computeBudget(s, periodOf('2026-12-08', WEEKLY), '2026-12-08');
    const msg = b.warnings.find((w) => w.startsWith('Tus compromisos fijos'));
    expect(msg).toContain('Se recortó de: Ahorro.');
    expect(msg).not.toContain('Fijos, ');
  });
});
