import { reminders, upcomingEvents } from '../calendar';
import { formatRatePct, parseRatePct } from '../money';
import { monthlyInterest, payoffAsFixedExpenses, payoffAvailablePerMonth, payoffDebts, payoffPlanForCard, simulatePayoff } from '../payoff';
import type { CreditCard, FinanceState, FixedExpense } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const oro: CreditCard = {
  id: 'oro',
  name: 'Oro',
  cutoffDay: 20,
  paymentDay: 10,
  creditLimitCents: 5000000,
  statementBalanceCents: 2000000,
  minPaymentCents: 100000,
  annualRateBp: 7000,
};
const azul: CreditCard = {
  id: 'azul',
  name: 'Azul',
  cutoffDay: 5,
  paymentDay: 25,
  creditLimitCents: 3000000,
  statementBalanceCents: 1000000,
  minPaymentCents: 50000,
  annualRateBp: 4000,
};
const base = (p: Partial<FinanceState> = {}) =>
  stateWith({ settings: MONTHLY, incomes: [inc({ amountCents: 1500000 })], budget: { buckets: [], fixedCoversCommitments: true }, ...p });

describe('FM-36 tasa de interés', () => {
  it('captura y muestra la tasa anual', () => {
    expect(parseRatePct('65.5')).toBe(6550);
    expect(parseRatePct('65,5 %')).toBe(6550);
    expect(parseRatePct('abc')).toBeNull();
    expect(parseRatePct('1000')).toBeNull();
    expect(formatRatePct(6550)).toBe('65.5%');
  });
  it('interés mensual con IVA: $10,000 al 60% anual = $580', () => {
    expect(monthlyInterest(1000000, 6000)).toBe(58000);
  });
});

describe('FM-36 "pagar todo" con intereses y un solo disponible', () => {
  it('cobra intereses sobre lo que queda y los suma al plan', () => {
    const sim = simulatePayoff([{ cardId: 'oro', balanceCents: 2000000, annualRateBp: 7000, minPaymentCents: 100000, firstDue: '2026-12-10' }], 500000);
    const s = sim.schedules[0];
    expect(s.installments[0]).toEqual({ date: '2026-12-10', amountCents: 500000, interestCents: 0 });
    // Segundo mes: $15,000 × 70% ÷ 12 × 1.16 = $1,015 de intereses.
    expect(s.installments[1].interestCents).toBe(101500);
    expect(s.interestCents).toBeGreaterThan(101500);
    expect(s.installments.length).toBe(5);
    expect(sim.feasible).toBe(true);
  });

  it('si lo que alcanza no cubre los intereses, el plan no es viable', () => {
    const sim = simulatePayoff([{ cardId: 'oro', balanceCents: 10000000, annualRateBp: 9000, minPaymentCents: 0, firstDue: '2026-12-10' }], 50000);
    expect(sim.feasible).toBe(false);
  });

  it('dos tarjetas comparten el disponible: mínimos a las dos y lo demás a la de tasa más alta', () => {
    const s = base({ cards: [oro, azul] });
    const debts = payoffDebts(s, '2026-12-01');
    expect(debts.map((d) => [d.cardId, d.balanceCents])).toEqual([
      ['oro', 2000000],
      ['azul', 1000000],
    ]);
    const sim = simulatePayoff(debts, 600000);
    const [o, a] = sim.schedules;
    expect(o.installments[0].amountCents).toBe(550000);
    expect(a.installments[0].amountCents).toBe(50000);
    const plan = payoffPlanForCard(oro, s, '2026-12-01');
    expect(plan.sharedWith).toEqual(['Azul']);
    expect(plan.missingRate).toBe(false);
    const sinDatos = { ...oro, annualRateBp: undefined, minPaymentCents: undefined };
    expect(payoffPlanForCard(sinDatos, base({ cards: [sinDatos] }), '2026-12-01').missingRate).toBe(true);
    // Una tarjeta sin deuda no tiene pagos.
    expect(payoffPlanForCard({ ...oro, id: 'nueva' }, s, '2026-12-01')).toMatchObject({ debtCents: 0, installments: [] });
  });

  it('a igual tasa va primero la de menor saldo', () => {
    const sim = simulatePayoff(
      [
        { cardId: 'a', balanceCents: 500000, annualRateBp: 5000, minPaymentCents: 0, firstDue: '2026-12-10' },
        { cardId: 'b', balanceCents: 100000, annualRateBp: 5000, minPaymentCents: 0, firstDue: '2026-12-10' },
      ],
      200000,
    );
    expect(sim.schedules[1].installments[0].amountCents).toBe(100000);
    // Sin mínimo y sin dinero sobrante, la otra no recibe pago ese mes.
    const tight = simulatePayoff(
      [
        { cardId: 'a', balanceCents: 500000, annualRateBp: 0, minPaymentCents: 0, firstDue: '2026-12-10' },
        { cardId: 'b', balanceCents: 500000, annualRateBp: 1000, minPaymentCents: 0, firstDue: '2026-12-10' },
      ],
      500000,
    );
    expect(tight.schedules[0].installments[0].date).toBe('2027-01-10');
    expect(tight.schedules[1].installments).toHaveLength(1);
  });

  it('aceptar el plan no reduce el disponible al recalcular', () => {
    const s = base({ cards: [oro] });
    const before = payoffAvailablePerMonth(s, '2026-12-01');
    const plan = payoffPlanForCard(oro, s, '2026-12-01');
    const accepted: FixedExpense[] = payoffAsFixedExpenses(plan, oro, 'otros').map((f, i) => ({ ...f, id: `p${i}` }));
    const after = { ...s, fixedExpenses: accepted };
    expect(payoffAvailablePerMonth(after, '2026-12-01')).toBe(before);
    expect(payoffPlanForCard(oro, after, '2026-12-01').installments.length).toBe(plan.installments.length);
  });
});

describe('FM-36 calendario sin duplicados', () => {
  it('un gasto cargado a la tarjeta es cargo automático y los pagos del plan no se repiten', () => {
    const gym: FixedExpense = { id: 'g', name: 'Gym', amountCents: 50000, categoryId: 'salud', frequency: 'monthly', anchorDate: '2026-12-05', cardId: 'oro' };
    const luz: FixedExpense = { id: 'l', name: 'Luz', amountCents: 60000, categoryId: 'servicios', frequency: 'monthly', anchorDate: '2026-12-12' };
    const plan: FixedExpense = {
      id: 'p',
      name: 'Pago Oro (1/3)',
      amountCents: 500000,
      categoryId: 'otros',
      frequency: 'monthly',
      anchorDate: '2026-12-10',
      endDate: '2026-12-10',
      cardId: 'oro',
    };
    const sinTarjeta: FixedExpense = { ...gym, id: 'x', name: 'Recargas', cardId: 'borrada' };
    const s = base({ cards: [oro], fixedExpenses: [gym, luz, plan, sinTarjeta] });
    const ev = upcomingEvents(s, '2026-12-01', 15).filter((e) => e.kind !== 'income' && e.kind !== 'card_cutoff');
    expect(reminders(ev, '2026-12-01', (c) => `MXN ${c / 100}`)[0].body).toBe('Gym · Oro: MXN 500. Se cobra solo, no lo registres.');
    expect(ev.map((e) => [e.date, e.kind, e.title])).toEqual([
      ['2026-12-05', 'card_charge', 'Gym · Oro'],
      ['2026-12-05', 'card_charge', 'Recargas · tu tarjeta'],
      ['2026-12-10', 'card_due', 'Último día para pagar Oro'],
      ['2026-12-12', 'fixed', 'Luz'],
    ]);
  });
});
