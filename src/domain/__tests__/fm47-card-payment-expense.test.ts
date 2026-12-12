/**
 * FM-47: el pago de tarjeta cuenta como gasto solo por la parte que cubre deuda que nunca anotaste
 * como compra (de antes de usar la app, intereses, comisiones). Lo que paga compras anotadas no se
 * vuelve a contar.
 */
import { computeBudget } from '../budget';
import { cardCommitments, cardUnbudgetedDebt } from '../links';
import { periodOf } from '../period';
import { bucketSpending, cardDebtLedger, cardPaymentDebtById, periodTotals } from '../spending';
import { monthStatement } from '../statement';
import type { CreditCard, Transaction } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);
const JAN = periodOf('2027-01-01', MONTHLY);
// Capturó hoy (12 dic) «¿Cuánto debes hoy?» = $8,000; su último corte fue el 20 de noviembre.
const nu: CreditCard = {
  id: 'c',
  name: 'Nu',
  cutoffDay: 20,
  paymentDay: 10,
  creditLimitCents: 5000000,
  statementBalanceCents: 800000,
  statementCutoff: '2026-11-20',
  balanceAsOf: '2026-12-12',
};
const pago = (id: string, date: string, amountCents: number): Transaction => ({ id, date, type: 'card_payment', amountCents, cardId: 'c' });
const compra = (id: string, date: string, amountCents: number): Transaction => ({ id, date, type: 'expense', amountCents, categoryId: 'comida', cardId: 'c' });
const base = (transactions: Transaction[], card = nu) => stateWith({ incomes: [inc({ amountCents: 2000000 })], cards: [card], transactions });

describe('FM-47: pago de tarjeta como gasto', () => {
  it('pagar la deuda de antes de la app es gasto de Pagos fijos', () => {
    const s = base([pago('p1', '2026-12-15', 800000)]);
    expect(periodTotals(s.transactions, DEC, s).expenseCents).toBe(800000);
    expect(bucketSpending(s, DEC).fixed).toBe(800000);
    expect(cardUnbudgetedDebt(nu, s, '2026-12-16')).toBe(0);
  });

  it('pagar compras que ya anotaste no es gasto otra vez', () => {
    const s = base([compra('x', '2026-12-13', 300000), pago('p1', '2026-12-15', 800000), pago('p2', '2027-01-08', 300000)]);
    // Diciembre: $3,000 de la compra + $8,000 de la deuda vieja. Enero: el pago de la compra no suma.
    expect(periodTotals(s.transactions, DEC, s).expenseCents).toBe(300000 + 800000);
    expect(periodTotals(s.transactions, JAN, s).expenseCents).toBe(0);
  });

  it('un pago mayor a la deuda vieja solo cuenta como gasto hasta esa deuda', () => {
    const s = base([compra('x', '2026-12-13', 300000), pago('p1', '2026-12-15', 1100000)]);
    const [p] = cardDebtLedger(nu, s, '2026-12-16').payments;
    expect(p.debtCents).toBe(800000);
    expect(cardPaymentDebtById(s, '2026-12-16').get('p1')).toBe(800000);
    // Dos pagos el mismo día se reparten en orden fijo.
    const dos = base([pago('b', '2026-12-15', 500000), pago('a', '2026-12-15', 500000)]);
    expect(cardDebtLedger(nu, dos, '2026-12-16').payments.map((x) => [x.txId, x.debtCents])).toEqual([
      ['a', 500000],
      ['b', 300000],
    ]);
    expect(periodTotals(s.transactions, DEC, s).expenseCents).toBe(1100000);
  });

  it('al guardar el siguiente estado de cuenta, el pago de la deuda vieja no se vuelve a apartar', () => {
    // Pagó los $8,000, compró $3,000 y el estado del 20 de diciembre dice $3,000.
    const enero: CreditCard = { ...nu, statementBalanceCents: 300000, statementCutoff: '2026-12-20', balanceAsOf: '2026-12-20' };
    const s = base([pago('p1', '2026-12-15', 800000), compra('x', '2026-12-16', 300000)], enero);
    expect(cardDebtLedger(enero, s, '2026-12-22').payments[0].debtCents).toBe(800000);
    expect(cardUnbudgetedDebt(enero, s, '2026-12-22')).toBe(0);
    // La tarjeta no pide nada en Pagos fijos: los $3,000 son la compra que ya gastó su cubeta.
    expect(cardCommitments(s, JAN, '2026-12-22')).toEqual([]);
  });

  it('los intereses que cobra el banco sí son gasto cuando los pagas', () => {
    // Estado del 20 de diciembre: $3,000 de compras anotadas + $200 de intereses.
    const enero: CreditCard = { ...nu, statementBalanceCents: 320000, statementCutoff: '2026-12-20', balanceAsOf: '2026-12-20' };
    const s = base([pago('p1', '2026-12-15', 800000), compra('x', '2026-12-16', 300000), pago('p2', '2027-01-08', 320000)], enero);
    expect(cardUnbudgetedDebt(enero, s, '2026-12-22')).toBe(20000);
    expect(periodTotals(s.transactions, JAN, s).expenseCents).toBe(20000);
  });

  it('después de pagar, Pagos fijos sigue apartando lo que ese pago gastó', () => {
    const s = base([pago('p1', '2026-12-08', 800000)], { ...nu, balanceAsOf: '2026-12-01' });
    const before = computeBudget(base([], { ...nu, balanceAsOf: '2026-12-01' }), DEC, '2026-12-05');
    const after = computeBudget(s, DEC, '2026-12-09');
    const fixed = (b: typeof after) => b.buckets.find((x) => x.key === 'fixed');
    expect(fixed(before)?.spentCents).toBe(0);
    expect(fixed(after)?.spentCents).toBe(800000);
    // Lo apartado para la tarjeta no desaparece al pagarla.
    expect(fixed(after)?.allocatedCents).toBe(fixed(before)?.allocatedCents);
  });

  it('el estado del mes cuenta la deuda de tarjeta que falta pagar', () => {
    const s = base([], { ...nu, statementCutoff: '2026-11-20', balanceAsOf: '2026-12-01' });
    const st = monthStatement(s, '2026-12-05', '2026-12-05');
    expect(st.pendingExpenseCents).toBe(800000);
    const paid = base([pago('p1', '2026-12-08', 800000)], { ...nu, balanceAsOf: '2026-12-01' });
    const st2 = monthStatement(paid, '2026-12-09', '2026-12-09');
    expect(st2.expenseCents).toBe(800000);
    expect(st2.pendingExpenseCents).toBe(0);
    // El último día del mes ya no queda nada por venir.
    expect(monthStatement(s, '2026-12-31', '2026-12-31').pendingExpenseCents).toBe(0);
  });
});
