import { computeBudget, fixedCarryCap, fixedCarryIn } from '../budget';
import { cardStatusIn } from '../cards';
import { buildDashboard } from '../dashboard';
import { pendingPeriodClose } from '../period-close';
import { periodOf } from '../period';
import { autoCharges, bucketSpending, periodTotals, spendingByCategory } from '../spending';
import { monthStatement } from '../statement';
import { monthlyTrend } from '../trend';
import type { CreditCard, FinanceState, FixedExpense, MsiPlan, Transaction } from '../types';
import { inc, MONTHLY, stateWith, WEEKLY } from './helpers';

/** FM-34: un solo criterio. Sueldo semanal de $2,092.80, semana de lunes a domingo, renta de $3,500 al mes. */
const renta: FixedExpense = { id: 'renta', name: 'Renta', amountCents: 350000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-11-01' };
const card: CreditCard = { id: 'tdc', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 3000000, statementBalanceCents: 0, statementCutoff: '2026-11-20' };
const tx = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'date'>): Transaction => ({ type: 'expense', amountCents: 10000, categoryId: 'comida', ...p });
const base = (p: Partial<FinanceState> = {}): FinanceState =>
  stateWith({ settings: WEEKLY, incomes: [inc({ amountCents: 209280, frequency: 'weekly', startDate: '2026-11-06' })], fixedExpenses: [renta], ...p });
const week = (d: string) => periodOf(d, WEEKLY);

describe('FM-34 compras con tarjeta', () => {
  it('una cena con tarjeta gasta Libre el día de la compra y pagar la tarjeta no gasta nada', () => {
    const s = base({
      cards: [card],
      transactions: [
        tx({ id: 'c', date: '2026-12-08', amountCents: 150000, categoryId: 'restaurantes', cardId: 'tdc' }),
        tx({ id: 'p', date: '2026-12-09', type: 'card_payment', amountCents: 150000, cardId: 'tdc', categoryId: undefined }),
      ],
    });
    const b = computeBudget(s, week('2026-12-08'), '2026-12-09');
    expect(b.free.spentCents).toBe(150000);
    expect(b.buckets.find((x) => x.key === 'fixed')?.spentCents).toBe(0);
    // La tarjeta no aparta nada en Fijos: todo su saldo son compras que ya salieron del presupuesto.
    expect(b.fixedCommitmentsCents).toBe(80769);
  });

  it('una compra a MSI cuenta por mensualidad en Fijos, en la dona, en el estado del mes y en la tendencia', () => {
    const plan: MsiPlan = { id: 'p', cardId: 'tdc', transactionId: 'm', name: 'TV', totalCents: 1200000, months: 12, firstDue: '2027-01-10', categoryId: 'otros' };
    const s = base({ cards: [card], transactions: [tx({ id: 'm', date: '2026-11-25', amountCents: 1200000, categoryId: 'otros', cardId: 'tdc' })], msiPlans: [plan] });
    expect(bucketSpending(s, week('2026-11-25')).free).toBe(0);
    expect(bucketSpending(s, week('2027-01-10')).fixed).toBe(100000);
    expect(spendingByCategory(s, periodOf('2027-01-10', MONTHLY))).toEqual([expect.objectContaining({ categoryId: 'otros', amountCents: 100000 })]);
    expect(monthStatement(s, '2026-11-30').expenseCents).toBe(0);
    expect(monthStatement(s, '2027-01-15').expenseCents).toBe(100000);
    expect(monthlyTrend(s.transactions, '2027-01-15', 3, s).map((m) => m.expenseCents)).toEqual([0, 0, 100000]);
    // Sin planes, el movimiento cuenta completo (comportamiento por omisión).
    expect(periodTotals(s.transactions, periodOf('2026-11-25', MONTHLY)).expenseCents).toBe(1200000);
    expect(monthlyTrend(s.transactions, '2026-11-30', 1)[0].expenseCents).toBe(1200000);
  });
});

describe('FM-34 cargos automáticos con tarjeta', () => {
  const gym: FixedExpense = { id: 'g', name: 'Gym', amountCents: 50000, categoryId: 'salud', frequency: 'monthly', anchorDate: '2026-11-25', cardId: 'tdc' };
  const msiVigente: FixedExpense = {
    id: 'v',
    name: 'Laptop',
    amountCents: 80000,
    categoryId: 'otros',
    frequency: 'monthly',
    anchorDate: '2026-12-10',
    endDate: '2027-02-10',
    cardId: 'tdc',
  };
  const s = base({ cards: [card], fixedExpenses: [renta, gym, msiVigente] });

  it('se cobran solos: gastan Fijos en su fecha y entran al saldo de la tarjeta', () => {
    expect(autoCharges(s, periodOf('2026-12-01', MONTHLY)).map((c) => [c.date, c.amountCents, c.installment])).toEqual([
      ['2026-12-25', 50000, false],
      ['2026-12-10', 80000, true],
    ]);
    expect(bucketSpending(s, week('2026-12-25')).fixed).toBe(50000);
    // 8 de diciembre: el gym del 25 de noviembre va en el siguiente estado; la mensualidad del 10 de diciembre ya estaba en el del 20 de noviembre.
    const dec = cardStatusIn(card, s, '2026-12-08');
    expect(dec.currentPeriodChargesCents).toBe(50000);
    expect(dec.msiPendingCents).toBe(160000);
    // 22 de diciembre: el saldo arrastrado suma el gym del 25/11 y la mensualidad del 10/01.
    expect(cardStatusIn(card, s, '2026-12-22').statementCents).toBe(130000);
    // Otra tarjeta no ve estos cargos.
    expect(cardStatusIn({ ...card, id: 'otra' }, s, '2026-12-22').statementCents).toBe(0);
  });
});

describe('FM-34 Fijos acumulable', () => {
  // Movimiento del 1/12 para marcar desde cuándo se usa la app.
  const start = tx({ id: 's', date: '2026-12-01', amountCents: 0 });

  it('lo que no usa Fijos se guarda para la semana de la renta, hasta un pago completo de cada gasto fijo', () => {
    const s = base({ transactions: [start] });
    expect(fixedCarryCap(s, week('2026-12-08'))).toBe(350000);
    // Fijos aparta $1,046.40 (50%) por semana y no gasta nada: se acumula.
    expect(fixedCarryIn(s, week('2026-12-08'))).toBe(104640);
    expect(fixedCarryIn(s, week('2026-12-15'))).toBe(209280);
    expect(fixedCarryIn(s, week('2026-12-29'))).toBe(350000);
    const b = computeBudget(s, week('2026-12-15'), '2026-12-15');
    expect(b.buckets.find((x) => x.key === 'fixed')).toMatchObject({ allocatedCents: 104640 + 209280, carryInCents: 209280 });
    // Lo que pasa del tope vuelve como sobrante al cerrar.
    expect(computeBudget(s, week('2026-12-29'), '2027-01-04').fixedExcessCents).toBe(104640);
  });

  it('la semana de la renta usa lo acumulado; si no alcanza, lo que falta sale de Libre', () => {
    const s = base({ transactions: [start, tx({ id: 'r', date: '2026-12-15', amountCents: 350000, categoryId: 'vivienda' })] });
    const b = computeBudget(s, week('2026-12-15'), '2026-12-20');
    // Disponible en Fijos: $2,092.80 acumulados + $1,046.40 de la semana = $3,139.20; faltan $360.80.
    expect(b.fixedOverCents).toBe(36080);
    expect(b.freeAvailableCents).toBe(62784 - 36080);
    expect(b.warnings).toContain('Tus pagos fijos costaron $360.80 más de lo que apartaste; lo tomé de “Para gastar”.');
    expect(buildDashboard(s, week('2026-12-15'), '2026-12-20').freeAvailableCents).toBe(62784 - 36080);
    // La semana siguiente empieza sin apartado.
    expect(fixedCarryIn(s, week('2026-12-22'))).toBe(0);
    // El cierre ya no ofrece un sobrante que no existe.
    expect(pendingPeriodClose(s, '2026-12-22')).toEqual({ range: week('2026-12-15'), leftoverCents: 62784 - 36080 });
  });

  it('sin movimientos, con Fijos desactivado o antes de usar la app no hay apartado', () => {
    expect(fixedCarryIn(base(), week('2026-12-15'))).toBe(0);
    const off = base({ transactions: [start], budget: { buckets: [{ key: 'savings', label: 'Ahorro', pct: 20, priority: 1, enabled: true }], fixedCoversCommitments: true } });
    expect(fixedCarryIn(off, week('2026-12-15'))).toBe(0);
    expect(computeBudget(off, week('2026-12-15'), '2026-12-15').fixedExcessCents).toBe(0);
    expect(fixedCarryIn(base({ transactions: [tx({ id: 'x', date: '2026-12-16' }), start] }), week('2026-12-01'))).toBe(0);
  });

  it('reutiliza lo ya calculado para el mismo estado', () => {
    const s = base({ transactions: [tx({ id: 'b', date: '2026-12-03' }), start] });
    const first = fixedCarryIn(s, week('2026-12-22'));
    expect(fixedCarryIn(s, week('2026-12-15'))).toBeLessThanOrEqual(first);
    expect(fixedCarryIn(s, week('2026-12-22'))).toBe(first);
    expect(fixedCarryIn(s, week('2026-12-29'))).toBeGreaterThanOrEqual(first);
  });
});
