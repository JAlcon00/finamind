/**
 * El gym ($530) se cobra solo a la tarjeta y lo que capturaste en «¿Cuánto debes hoy?» ($6,000) ya lo trae.
 * El cargo cobrado hasta ese día no se suma otra vez: ni al saldo de la tarjeta ni a Pagos fijos.
 */
import { computeBudget, fixedCommitments } from '../budget';
import { balanceIncludesUntil, cardStatusIn, inCapturedBalance } from '../cards';
import { cardCommitments, cardUnbudgetedDebt } from '../links';
import { cardDebt } from '../payoff';
import { periodOf } from '../period';
import { autoChargeKey } from '../spending';
import type { CreditCard, FixedExpense, Transaction } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const TODAY = '2026-12-10';
const DEC = periodOf(TODAY, MONTHLY);
/** Corte el 20 y pago el 10. Se capturó hoy: «debes hoy» $6,000. */
const card: CreditCard = {
  id: 'c',
  name: 'BBVA',
  cutoffDay: 20,
  paymentDay: 10,
  creditLimitCents: 5000000,
  statementBalanceCents: 600000,
  statementCutoff: '2026-11-20',
  balanceAsOf: TODAY,
};
const gym = (anchorDate: string): FixedExpense => ({ id: 'gym', name: 'Gym', amountCents: 53000, categoryId: 'salud', frequency: 'monthly', anchorDate, cardId: 'c', source: 'expense' });
const base = (fe: FixedExpense, p: Parameters<typeof stateWith>[0] = {}) => stateWith({ incomes: [inc({ amountCents: 4000000 })], cards: [card], fixedExpenses: [fe], ...p });

describe('saldo capturado que ya trae el cargo del gym', () => {
  it('el gym cobrado el 5, antes de capturar, ya viene en los $6,000', () => {
    const st = base(gym('2026-11-05'));
    const s = cardStatusIn(card, st, TODAY);
    expect(s.statementCents).toBe(600000);
    expect(s.pendingToPayCents).toBe(600000);
    expect(s.currentPeriodChargesCents).toBe(0);
    expect(s.utilization).toBeCloseTo(600000 / 5000000);
  });

  it('el gym cobrado hoy, el mismo día que capturaste, también viene en el saldo', () => {
    const s = cardStatusIn(card, base(gym(TODAY)), TODAY);
    expect(s.currentPeriodChargesCents).toBe(0);
  });

  it('Pagos fijos aparta $6,000 en total: $530 del gym y $5,470 del resto de la tarjeta', () => {
    const st = base(gym('2026-12-05'));
    expect(cardUnbudgetedDebt(card, st, TODAY)).toBe(547000);
    expect(cardCommitments(st, DEC, TODAY)[0].amountCents).toBe(547000);
    expect(fixedCommitments(st, DEC, TODAY)).toBe(600000);
    // El gym sí gasta Pagos fijos una vez en diciembre.
    expect(computeBudget(st, DEC, TODAY).buckets.find((b) => b.key === 'fixed')?.spentCents).toBe(53000);
  });

  it('lo que debes en total no pasa de $6,000', () => {
    expect(cardDebt(card, base(gym('2026-12-05')), TODAY).totalCents).toBe(600000);
  });

  it('el gym del siguiente mes sí es un cargo nuevo y entra al corte que sigue', () => {
    const st = base(gym('2026-12-05'));
    const jan = cardStatusIn(card, st, '2027-01-08');
    // Corte del 20 de diciembre: $6,000 capturados; el gym del 5 de diciembre no se suma.
    expect(jan.statementCents).toBe(600000);
    expect(jan.currentPeriodChargesCents).toBe(53000);
    const feb = cardStatusIn(card, st, '2027-01-25');
    expect(feb.statementCents).toBe(653000);
  });

  it('un cargo posterior a la captura sí se suma', () => {
    const s = cardStatusIn(card, base(gym('2026-12-15')), '2026-12-16');
    expect(s.currentPeriodChargesCents).toBe(53000);
  });

  it('si anotaste a mano el cargo del gym que ya venía en el saldo, tampoco se suma', () => {
    const manual: Transaction = { id: 't', date: '2026-12-05', type: 'expense', amountCents: 53000, cardId: 'c', categoryId: 'salud', autoChargeKey: autoChargeKey('gym', '2026-12-05') };
    const st = base(gym('2026-12-05'), { transactions: [manual] });
    expect(cardStatusIn(card, st, TODAY).currentPeriodChargesCents).toBe(0);
    expect(fixedCommitments(st, DEC, TODAY)).toBe(600000);
    // Una compra cualquiera con la tarjeta después de capturar sí cuenta.
    const cafe: Transaction = { id: 'k', date: TODAY, type: 'expense', amountCents: 9000, cardId: 'c', categoryId: 'comida' };
    expect(cardStatusIn(card, { ...st, transactions: [manual, cafe] }, TODAY).currentPeriodChargesCents).toBe(9000);
  });

  it('sin día de captura vale el corte del saldo (datos de antes y estado de cuenta actualizado)', () => {
    const legacy: CreditCard = { ...card, balanceAsOf: undefined };
    expect(balanceIncludesUntil(legacy)).toBe('2026-11-20');
    expect(cardStatusIn(legacy, base(gym('2026-12-05'), { cards: [legacy] }), TODAY).currentPeriodChargesCents).toBe(53000);
    expect(inCapturedBalance({ ...legacy, statementCutoff: undefined }, { date: '2026-01-01', installment: false })).toBe(false);
  });

  it('las mensualidades MSI siguen entrando por su fecha límite', () => {
    expect(inCapturedBalance(card, { date: '2026-12-05', installment: true })).toBe(false);
  });
});
