import { buildDashboard, bucketSpending, cardStatus, lastCutoffOn, msiAsFixedExpense, monthlyTrend, periodOf, periodTotals } from '..';
import type { CreditCard, FixedExpense } from '../types';
import { MONTHLY, inc, stateWith } from './helpers';

// Caso de Jesús (dic 2026): gym, iCloud y Wim con Mercado Pago y una compra a meses en la misma tarjeta.
const today = '2026-12-12';
const mp: CreditCard = {
  id: 'mp',
  name: 'Mercado pago',
  cutoffDay: 5,
  paymentDay: 25,
  creditLimitCents: 5_000_000,
  statementBalanceCents: 300_000,
  statementCutoff: lastCutoffOn(5, today),
  balanceAsOf: today,
};
const fixed = (id: string, name: string, amountCents: number, anchorDate: string): FixedExpense => ({
  id,
  name,
  amountCents,
  categoryId: 'servicios',
  frequency: 'monthly',
  anchorDate,
  cardId: 'mp',
  source: 'expense',
});
const firstDue = cardStatus(mp, [], today).paymentDue; // 25 de diciembre
const tele: FixedExpense = { id: 'tele', ...msiAsFixedExpense('Tele', 50_000, 6, firstDue, 'otros', 'mp') };
const state = stateWith({
  settings: MONTHLY,
  incomes: [inc({ amountCents: 3_000_000 })],
  cards: [mp],
  fixedExpenses: [fixed('gym', 'Gym', 53_000, '2026-12-03'), fixed('icloud', 'iCloud', 17_900, '2026-12-20'), fixed('wim', 'Wim', 30_000, '2026-12-28'), tele],
});
const month = periodOf(today, MONTHLY);

describe('FM-50: un cargo que todavía no llega no es gasto', () => {
  it('el 12 solo cuenta el gym del 3; iCloud (20), la tele (25) y Wim (28) aún no', () => {
    expect(periodTotals(state.transactions, month, state, today).expenseCents).toBe(53_000);
    expect(bucketSpending(state, month, today).fixed).toBe(53_000);
  });

  it('el Inicio dice «Gastaste» y Pagos fijos con lo que ya se cobró', () => {
    const d = buildDashboard(state, month, today);
    expect(d.totals.expenseCents).toBe(53_000);
    expect(d.budget.buckets.find((b) => b.key === 'fixed')?.spentCents).toBe(53_000);
  });

  it('al terminar el mes ya cuentan todos: 530 + 179 + 500 + 300', () => {
    const d = buildDashboard(state, month, '2026-12-31');
    expect(d.totals.expenseCents).toBe(150_900);
  });

  it('sin fecha de hoy (meses pasados, cierres) cuenta el mes completo', () => {
    expect(periodTotals(state.transactions, month, state).expenseCents).toBe(150_900);
    expect(bucketSpending(state, month).fixed).toBe(150_900);
  });

  it('la tendencia del mes en curso tampoco cuenta lo que no ha llegado', () => {
    const trend = monthlyTrend(state.transactions, today, 2, state);
    expect(trend[1].expenseCents).toBe(53_000);
  });

  it('un día antes del inicio del mes no cuenta nada', () => {
    expect(periodTotals(state.transactions, month, state, '2026-11-30').expenseCents).toBe(0);
  });
});
