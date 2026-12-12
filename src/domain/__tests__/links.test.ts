import { cardPaymentsDue, fixedCommitments } from '../budget';
import { upcomingEvents } from '../calendar';
import { cardStatus } from '../cards';
import { cardCommitments, cardPayAccount, cardPlanPaymentsCents, cardPlannedPayment, cardPlannedPending, cardUnbudgetedDebt, incomeAccount } from '../links';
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

  it('FM-34: la deuda que no salió del presupuesto entra en Fijos, hasta el pago elegido', () => {
    const s = stateWith({ cards: [{ ...tdc, fixedPayment: 'custom', fixedPaymentCents: 150000, payFromAccountId: 'a' }], accounts: [nomina] });
    expect(cardCommitments(s, DEC, '2026-12-01')).toEqual([
      { cardId: 'c', name: 'TDC', dueDate: '2026-12-10', amountCents: 150000, plannedCents: 150000, unbudgetedCents: 300000, linkedCents: 0, accountId: 'a' },
    ]);
    expect(cardPaymentsDue(s, DEC, '2026-12-01')).toBe(150000);
    // Sin saldo no hay compromiso.
    expect(cardCommitments(stateWith({ cards: [{ ...tdc, statementBalanceCents: 0 }] }), DEC, '2026-12-01')).toEqual([]);
  });

  it('FM-34: lo que compraste con la tarjeta ya gastó su cubeta y no se vuelve a apartar', () => {
    const compra = { id: 'x', date: '2026-11-15', type: 'expense' as const, amountCents: 100000, categoryId: 'comida', cardId: 'c' };
    const s = stateWith({ cards: [tdc], transactions: [compra] });
    expect(cardUnbudgetedDebt(tdc, s, '2026-12-01')).toBe(200000);
    expect(cardCommitments(s, DEC, '2026-12-01')[0]).toMatchObject({ plannedCents: 300000, unbudgetedCents: 200000, amountCents: 200000 });
    // Los pagos se aplican primero a la deuda sin presupuestar.
    const pago = { id: 'p', date: '2026-11-25', type: 'card_payment' as const, amountCents: 150000, cardId: 'c' };
    expect(cardUnbudgetedDebt(tdc, { ...s, transactions: [compra, pago] }, '2026-12-01')).toBe(50000);
    // Un pago antes del corte, después de la compra, ya pagó esa compra: lo que queda del saldo es deuda sin presupuestar.
    const pagoViejo = { ...pago, id: 'pv', date: '2026-11-18', amountCents: 100000 };
    expect(cardUnbudgetedDebt(tdc, { ...s, transactions: [compra, pagoViejo] }, '2026-12-01')).toBe(300000);
    // FM-47: si pagaste antes de la compra, ese pago solo pudo ir a la deuda vieja.
    const pagoAntes = { ...pagoViejo, date: '2026-11-10' };
    expect(cardUnbudgetedDebt(tdc, { ...s, transactions: [compra, pagoAntes] }, '2026-12-01')).toBe(200000);
    // Si todo el saldo son compras registradas, la tarjeta no aparta nada en Fijos.
    expect(cardCommitments(stateWith({ cards: [tdc], transactions: [{ ...compra, amountCents: 300000 }] }), DEC, '2026-12-01')).toEqual([]);
  });

  it('un gasto fijo cargado a la tarjeta se cobra solo y no se cuenta dos veces', () => {
    const gymNov = { ...gym, anchorDate: '2026-11-05' };
    const s = stateWith({ cards: [tdc], fixedExpenses: [gymNov] });
    // El gym del 5 de noviembre ya viene en el estado del 20 de noviembre y se aparta en Fijos por su cuenta.
    expect(cardUnbudgetedDebt(tdc, s, '2026-12-01')).toBe(240000);
    expect(fixedCommitments(s, DEC, '2026-12-01')).toBe(60000 + 240000);
    // Una mensualidad MSI que vence el 10 de diciembre ya viene en el estado del 20 de noviembre.
    const msi: FixedExpense = {
      id: 'm',
      name: 'Laptop',
      amountCents: 80000,
      categoryId: 'otros',
      frequency: 'monthly',
      anchorDate: '2026-12-10',
      endDate: '2027-02-10',
      cardId: 'c',
    };
    expect(cardUnbudgetedDebt(tdc, stateWith({ cards: [tdc], fixedExpenses: [msi] }), '2026-12-01')).toBe(220000);
    // El gasto de otra tarjeta no cuenta.
    expect(cardUnbudgetedDebt(tdc, stateWith({ cards: [tdc], fixedExpenses: [{ ...gymNov, cardId: 'otra' }] }), '2026-12-01')).toBe(300000);
    // Un gasto que empieza después del corte todavía no está en el saldo.
    expect(cardUnbudgetedDebt(tdc, stateWith({ cards: [tdc], fixedExpenses: [gym] }), '2026-12-01')).toBe(300000);
  });

  it('el mínimo limita lo que se aparta y los pagos del plan "pagar todo" ya lo cubren', () => {
    const s = stateWith({ cards: [{ ...tdc, fixedPayment: 'minimum' }] });
    expect(cardCommitments(s, DEC, '2026-12-01')[0]).toMatchObject({ plannedCents: 40000, amountCents: 40000 });
    const plan: FixedExpense = {
      id: 'pp',
      name: 'Pago TDC (1/3)',
      amountCents: 100000,
      categoryId: 'otros',
      frequency: 'monthly',
      anchorDate: '2026-12-10',
      endDate: '2026-12-10',
      cardId: 'c',
    };
    expect(cardPlanPaymentsCents(stateWith({ fixedExpenses: [plan] }), 'c', DEC)).toBe(100000);
    const withPlan = stateWith({ cards: [tdc], fixedExpenses: [plan] });
    expect(cardCommitments(withPlan, DEC, '2026-12-01')[0]).toMatchObject({ linkedCents: 100000, amountCents: 200000 });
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
