/**
 * Editar las condiciones de la tarjeta y volver a capturar «¿Cuánto debes hoy?»: lo registrado hasta
 * ese día ya viene en el saldo, así que no se cuenta otra vez (ni compras ni pagos).
 */
import { cardConditionsPatch, cardStatusIn } from '../cards';
import { cardUnbudgetedDebt } from '../links';
import type { CreditCard, Transaction } from '../types';
import { stateWith } from './helpers';

const TODAY = '2026-12-12';
const card: CreditCard = {
  id: 'c',
  name: 'Nu',
  cutoffDay: 20,
  paymentDay: 10,
  creditLimitCents: 1000000,
  statementBalanceCents: 300000,
  statementCutoff: '2026-11-20',
  balanceAsOf: '2026-11-20',
};
const tx = (id: string, date: string, amountCents: number, type: Transaction['type'] = 'expense'): Transaction =>
  ({ id, date, amountCents, type, cardId: 'c', categoryId: 'super', note: '' }) as Transaction;
const txs = [tx('a', '2026-11-25', 50000), tx('p', '2026-12-01', 300000, 'card_payment')];

describe('cardConditionsPatch', () => {
  it('solo cambia lo que editaste', () => {
    expect(cardConditionsPatch(card, { creditLimitCents: 1000000, cutoffDay: 20, paymentDay: 10 }, TODAY)).toEqual({});
    expect(cardConditionsPatch(card, { creditLimitCents: 2000000, cutoffDay: 5, paymentDay: 25 }, TODAY)).toEqual({
      creditLimitCents: 2000000,
      cutoffDay: 5,
      paymentDay: 25,
    });
  });

  it('el saldo de hoy queda capturado hoy, con el corte del nuevo día de corte', () => {
    expect(cardConditionsPatch(card, { creditLimitCents: 1000000, cutoffDay: 5, paymentDay: 25, owedTodayCents: 120000 }, TODAY)).toMatchObject({
      statementBalanceCents: 120000,
      statementCutoff: '2026-12-05',
      balanceAsOf: TODAY,
    });
  });
});

describe('volver a capturar lo que debes hoy', () => {
  const edited: CreditCard = { ...card, ...cardConditionsPatch(card, { creditLimitCents: 1000000, cutoffDay: 20, paymentDay: 10, owedTodayCents: 80000 }, TODAY) };
  const st = stateWith({ cards: [edited], transactions: txs });

  it('antes de recapturar, la app suma la compra y resta el pago', () => {
    const s = cardStatusIn(card, stateWith({ cards: [card], transactions: txs }), TODAY);
    expect(s.pendingToPayCents).toBe(0);
    expect(s.currentPeriodChargesCents).toBe(50000);
  });

  // Se capturó el 12, después de la fecha límite del 10: el estado del corte de noviembre ya se pagó y lo que
  // marca el banco son compras del ciclo en curso (van al corte del 20), no un saldo vencido.
  it('lo registrado antes de hoy ya viene en lo que capturaste', () => {
    const s = cardStatusIn(edited, st, TODAY);
    expect(s.pendingToPayCents).toBe(0);
    expect(s.state).toBe('paid');
    expect(s.currentPeriodChargesCents).toBe(80000);
  });

  it('lo que anotes después sí se suma o se resta', () => {
    const later = stateWith({ cards: [edited], transactions: [...txs, tx('b', '2026-12-15', 20000), tx('q', '2026-12-16', 30000, 'card_payment')] });
    const s = cardStatusIn(edited, later, '2026-12-18');
    expect(s.pendingToPayCents).toBe(0);
    expect(s.currentPeriodChargesCents).toBe(70000);
    expect(cardStatusIn(edited, later, '2026-12-22').statementCents).toBe(70000);
  });

  it('capturado antes de la fecha límite sí es lo que hay que pagar', () => {
    const early: CreditCard = { ...card, ...cardConditionsPatch(card, { creditLimitCents: 1000000, cutoffDay: 20, paymentDay: 10, owedTodayCents: 80000 }, '2026-12-05') };
    const s = cardStatusIn(early, stateWith({ cards: [early] }), '2026-12-05');
    expect(s.pendingToPayCents).toBe(80000);
    expect(s.currentPeriodChargesCents).toBe(0);
  });

  it('al siguiente corte parte de lo capturado, sin volver a contar lo de antes', () => {
    const later = stateWith({ cards: [edited], transactions: [...txs, tx('b', '2026-12-15', 20000)] });
    expect(cardStatusIn(edited, later, '2026-12-22').statementCents).toBe(100000);
  });

  it('un pago de antes de la captura no se resta otra vez de la deuda sin presupuestar', () => {
    expect(cardUnbudgetedDebt(edited, st, TODAY)).toBe(cardUnbudgetedDebt(edited, stateWith({ cards: [edited] }), TODAY));
  });
});

describe('captura después del corte con el corte del saldo viejo', () => {
  // Datos guardados con el corte de noviembre pero capturados el 24 de diciembre (corte del 20).
  const old: CreditCard = { ...card, statementCutoff: '2026-11-20', balanceAsOf: '2026-12-24', statementBalanceCents: 90000 };
  it('lo anotado antes de la captura no se suma otra vez', () => {
    const st = stateWith({ cards: [old], transactions: [tx('a', '2026-12-22', 10000), tx('b', '2026-12-26', 7000)] });
    const s = cardStatusIn(old, st, '2026-12-27');
    expect(s.statementCents).toBe(90000);
    expect(s.currentPeriodChargesCents).toBe(7000);
  });
});
