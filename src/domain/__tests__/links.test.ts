import { cardPaymentsDue, fixedCommitments } from '../budget';
import { upcomingEvents } from '../calendar';
import { cardStatus } from '../cards';
import { cardCommitments, cardLinkedMonthlyCents, cardPayAccount, cardPlannedPayment, cardPlannedPending, incomeAccount } from '../links';
import { periodOf } from '../period';
import type { Account, CreditCard, FixedExpense } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const nomina: Account = { id: 'a', name: 'Nómina', type: 'debit', initialBalanceCents: 0 };
const tdc: CreditCard = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 5000000, statementBalanceCents: 300000, minPaymentCents: 40000 };
const gym: FixedExpense = { id: 'g', name: 'Gym', amountCents: 60000, categoryId: 'salud', frequency: 'monthly', anchorDate: '2026-12-05', cardId: 'c' };
const DEC = periodOf('2026-12-01', MONTHLY);

describe('Ingresos ligados a una cuenta', () => {
  it('devuelve la cuenta donde se deposita si existe', () => {
    expect(incomeAccount(inc({ accountId: 'a' }), [nomina])).toBe(nomina);
    expect(incomeAccount(inc(), [nomina])).toBeUndefined();
    // Cuenta borrada: el vínculo deja de aplicar.
    expect(incomeAccount(inc({ accountId: 'x' }), [nomina])).toBeUndefined();
  });
});

describe('Tarjetas de crédito como gasto fijo', () => {
  it('pago sin intereses, mínimo o monto elegido, nunca más que el saldo', () => {
    expect(cardPlannedPayment(tdc)).toBe(300000);
    expect(cardPlannedPayment({ ...tdc, fixedPayment: 'no_interest' })).toBe(300000);
    expect(cardPlannedPayment({ ...tdc, fixedPayment: 'minimum' })).toBe(40000);
    expect(cardPlannedPayment({ ...tdc, fixedPayment: 'minimum', minPaymentCents: undefined })).toBe(300000);
    expect(cardPlannedPayment({ ...tdc, fixedPayment: 'custom', fixedPaymentCents: 100000 })).toBe(100000);
    expect(cardPlannedPayment({ ...tdc, fixedPayment: 'custom', fixedPaymentCents: 900000 })).toBe(300000);
    expect(cardPlannedPayment({ ...tdc, fixedPayment: 'custom' })).toBe(300000);
    expect(cardPlannedPayment({ ...tdc, statementBalanceCents: -5 })).toBe(0);
  });

  it('lo que falta del pago planeado descuenta lo pagado desde el corte', () => {
    expect(cardPlannedPending({ ...tdc, fixedPayment: 'minimum' }, { paidSinceCutoffCents: 10000, statementCents: 300000 })).toBe(30000);
    expect(cardPlannedPending({ ...tdc, fixedPayment: 'minimum' }, { paidSinceCutoffCents: 50000, statementCents: 300000 })).toBe(0);
  });

  it('cuenta desde la que se paga', () => {
    expect(cardPayAccount({ ...tdc, payFromAccountId: 'a' }, [nomina])).toBe(nomina);
    expect(cardPayAccount(tdc, [nomina])).toBeUndefined();
  });

  it('el pago que vence en el periodo entra en Fijos con el monto elegido', () => {
    const s = stateWith({ cards: [{ ...tdc, fixedPayment: 'custom', fixedPaymentCents: 150000, payFromAccountId: 'a' }], accounts: [nomina] });
    expect(cardCommitments(s, DEC, '2026-12-01')).toEqual([
      { cardId: 'c', name: 'TDC', dueDate: '2026-12-10', amountCents: 150000, plannedCents: 150000, linkedCents: 0, accountId: 'a' },
    ]);
    expect(cardPaymentsDue(s, DEC, '2026-12-01')).toBe(150000);
    // Sin saldo no hay compromiso.
    expect(cardCommitments(stateWith({ cards: [{ ...tdc, statementBalanceCents: 0 }] }), DEC, '2026-12-01')).toEqual([]);
  });

  it('un gasto fijo pagado con la tarjeta no se cuenta dos veces', () => {
    const s = stateWith({ cards: [tdc], fixedExpenses: [gym, { ...gym, id: 'r', name: 'Recargas', amountCents: 30000, frequency: 'bimonthly' }] });
    expect(cardLinkedMonthlyCents(s, 'c', DEC)).toBe(75000);
    const [c] = cardCommitments(s, DEC, '2026-12-01');
    expect(c).toMatchObject({ plannedCents: 300000, linkedCents: 75000, amountCents: 225000 });
    // Gym $600 + recargas $150 de reserva + $2,250 del resto de la tarjeta = $3,000, no $3,750.
    expect(fixedCommitments(s, DEC, '2026-12-01')).toBe(300000);
  });

  it('si los gastos ligados superan el pago planeado, la tarjeta no aparta nada extra', () => {
    const s = stateWith({ cards: [{ ...tdc, fixedPayment: 'minimum' }], fixedExpenses: [gym] });
    expect(cardCommitments(s, DEC, '2026-12-01')[0]).toMatchObject({ plannedCents: 40000, linkedCents: 40000, amountCents: 0 });
  });

  it('el calendario avisa el pago planeado', () => {
    const s = stateWith({ cards: [{ ...tdc, fixedPayment: 'minimum' }] });
    expect(cardStatus(s.cards[0], [], '2026-12-01').paymentDue).toBe('2026-12-10');
    expect(upcomingEvents(s, '2026-12-01', 15).find((e) => e.kind === 'card_due')?.amountCents).toBe(40000);
    const paid = stateWith({
      cards: [{ ...tdc, fixedPayment: 'minimum' }],
      transactions: [{ id: 't', date: '2026-11-25', type: 'card_payment', amountCents: 40000, cardId: 'c' }],
    });
    // Ya cubrió el mínimo: se avisa lo que resta del saldo.
    expect(upcomingEvents(paid, '2026-12-01', 15).find((e) => e.kind === 'card_due')?.amountCents).toBe(260000);
  });
});
