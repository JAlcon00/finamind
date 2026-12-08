import { averageVariableSpending, cardDebt, payoffAsFixedExpenses, payoffAvailablePerMonth, payoffPlanForCard, simulatePayoff, type PayoffDebt } from '../payoff';
import type { CreditCard } from '../types';
import { MONTHLY, WEEKLY, inc, stateWith } from './helpers';

const card: CreditCard = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 5000000, statementBalanceCents: 720000, minPaymentCents: 100000 };

describe('FM-15 pagar todo lo que debo (RN-09)', () => {
  const debt = (p: Partial<PayoffDebt> = {}): PayoffDebt => ({ cardId: 'c', balanceCents: 720000, annualRateBp: 0, minPaymentCents: 100000, firstDue: '2026-12-10', ...p });
  it('deuda de $7,200 con $9,000 disponibles: un solo pago', () => {
    const p = simulatePayoff([debt()], 900000);
    expect(p.schedules[0].installments).toEqual([{ date: '2026-12-10', amountCents: 720000, interestCents: 0 }]);
  });
  it('deuda de $20,000 con $4,000 al mes y sin tasa: 5 pagos de $4,000 con fechas', () => {
    const p = simulatePayoff([debt({ balanceCents: 2000000 })], 400000);
    expect(p.schedules[0].installments.map((i) => i.amountCents)).toEqual([400000, 400000, 400000, 400000, 400000]);
    expect(p.schedules[0].installments.map((i) => i.date)).toEqual(['2026-12-10', '2027-01-10', '2027-02-10', '2027-03-10', '2027-04-10']);
  });
  it('nunca menos que el mínimo; si no alcanza para los mínimos lo avisa', () => {
    const p = simulatePayoff([debt({ balanceCents: 250000 })], 50000);
    expect(p.schedules[0].installments.map((i) => i.amountCents)).toEqual([100000, 100000, 50000]);
    expect(p.shortCents).toBe(50000);
  });
  it('sin deuda no hay plan; sin disponible ni mínimo no es posible', () => {
    expect(simulatePayoff([debt({ balanceCents: 0 })], 1)).toMatchObject({ feasible: true });
    expect(simulatePayoff([debt({ balanceCents: 1000, minPaymentCents: 0 })], 0)).toMatchObject({ feasible: false });
  });
  it('deuda total = saldo + cargos del periodo + MSI pendientes', () => {
    const s = stateWith({
      cards: [card],
      msiPlans: [{ id: 'm', cardId: 'c', name: 'Laptop', totalCents: 300000, months: 3, firstDue: '2027-01-10', categoryId: 'otros' }],
      transactions: [{ id: '1', date: '2026-11-25', type: 'expense', amountCents: 50000, cardId: 'c', categoryId: 'comida' }],
    });
    expect(cardDebt(card, s, '2026-12-01')).toEqual({ statusCents: 720000, chargesCents: 50000, msiCents: 300000, totalCents: 1070000 });
  });
  it('disponible = ingreso − fijos − metas − promedio variable (o Libre sin historial), en meses', () => {
    const s = stateWith({
      settings: MONTHLY,
      incomes: [inc({ amountCents: 3000000 })],
      fixedExpenses: [{ id: 'f', name: 'Renta', amountCents: 1000000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }],
      goals: [
        { id: 'g', name: 'Viaje', targetCents: 1200000, initialCents: 0, deadline: '2027-12-01', color: '#000' },
        { id: 'h', name: 'Sin fecha', targetCents: 1200000, initialCents: 0, color: '#000' },
      ],
    });
    // Sin historial: Libre asignado = 30,000 − 15,000 − 6,000 = 9,000
    expect(averageVariableSpending(s, '2026-12-07')).toBeNull();
    expect(payoffAvailablePerMonth(s, '2026-12-07')).toBe(3000000 - 1000000 - 100000 - 900000);
    s.transactions = [
      { id: '1', date: '2026-11-05', type: 'expense', amountCents: 400000, categoryId: 'comida' },
      { id: '2', date: '2026-10-05', type: 'expense', amountCents: 600000, categoryId: 'comida' },
    ];
    expect(averageVariableSpending(s, '2026-12-07')).toBe(500000);
    expect(payoffAvailablePerMonth(s, '2026-12-07')).toBe(3000000 - 1000000 - 100000 - 500000);
  });
  it('en periodo semanal el disponible se convierte a mes y nunca es negativo', () => {
    const s = stateWith({ settings: WEEKLY, incomes: [inc({ amountCents: 120000, frequency: 'weekly' })], budget: { buckets: [], fixedCoversCommitments: true } });
    expect(payoffAvailablePerMonth(s, '2026-12-07')).toBe(Math.floor(((120000 - 120000) * 52) / 12));
    s.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 9000000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    expect(payoffAvailablePerMonth(s, '2026-12-07')).toBe(0);
  });
  it('plan de la tarjeta y su conversión a gastos fijos', () => {
    const s = stateWith({ settings: MONTHLY, cards: [card], incomes: [inc({ amountCents: 1000000 })] });
    const p = payoffPlanForCard(card, s, '2026-12-15'); // ya venció el 10: el primer pago es el 10 de enero
    expect(p.installments[0].date).toBe('2027-01-10');
    const fes = payoffAsFixedExpenses(p, card, 'otros');
    expect(fes[0]).toMatchObject({ cardId: 'c', anchorDate: '2027-01-10', endDate: '2027-01-10', name: `Pago TDC (1/${p.installments.length})` });
    expect(payoffPlanForCard(card, s, '2026-12-05').installments[0].date).toBe('2026-12-10');
    expect(payoffPlanForCard({ ...card, minPaymentCents: undefined }, s, '2026-12-05').feasible).toBe(true);
  });
});
