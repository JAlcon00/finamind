import { accountBalance, accountBalances } from '../accounts';
import { crossedLevel, goalProgress, goalsFitInSavings, maxWithdrawal, progressLevel, savedInRange, withdrawalImpact, WITHDRAWAL_WARNING } from '../goals';
import type { Goal } from '../types';
import { MONTHLY, WEEKLY, stateWith } from './helpers';

const goal = (p: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Fondo', targetCents: 6000000, initialCents: 0, color: '#000', ...p });

describe('FM-12 metas (RN-10)', () => {
  it('$60,000 con $10,000 ahorrados y 25 semanas restantes sugiere $2,000 por semana', () => {
    const s = stateWith({ settings: WEEKLY, goals: [goal({ initialCents: 1000000, deadline: '2027-05-31' })] });
    const p = goalProgress(s, s.goals[0], '2026-12-07');
    expect(p.periodsLeft).toBe(25);
    expect(p.suggestedPerPeriodCents).toBe(200000);
    expect(p.level).toBe(0);
  });
  it('suma aportaciones, resta retiros y redondea la sugerencia hacia arriba', () => {
    const s = stateWith({
      settings: MONTHLY,
      goals: [goal({ targetCents: 1200000, deadline: '2027-05-01' })],
      transactions: [
        { id: '1', date: '2026-12-01', type: 'saving', amountCents: 300000, goalId: 'g' },
        { id: '2', date: '2026-12-02', type: 'goal_withdrawal', amountCents: 100000, goalId: 'g' },
        { id: '3', date: '2026-12-02', type: 'saving', amountCents: 999, goalId: 'otra' },
        { id: '4', date: '2026-12-03', type: 'expense', amountCents: 5000, categoryId: 'comida' },
      ],
    });
    const p = goalProgress(s, s.goals[0], '2026-12-07');
    expect(p.savedCents).toBe(200000);
    expect(p.suggestedPerPeriodCents).toBe(200000);
    expect(savedInRange(s.transactions, { start: '2026-12-01', end: '2026-12-31' })).toBe(200999);
  });
  it('sin fecha límite o ya cumplida no hay sugerencia; meta en 0 no divide entre 0', () => {
    const s = stateWith();
    expect(goalProgress(s, goal(), '2026-12-07').suggestedPerPeriodCents).toBeNull();
    const done = goalProgress(s, goal({ initialCents: 7000000, deadline: '2027-01-01' }), '2026-12-07');
    expect(done).toMatchObject({ pct: 1, level: 4, remainingCents: 0, suggestedPerPeriodCents: null });
    expect(goalProgress(s, goal({ targetCents: 0 }), '2026-12-07').pct).toBe(0);
  });
  it('la barra sube de nivel al cruzar 25, 50, 75 y 100%', () => {
    expect([0, 0.24, 0.25, 0.5, 0.74, 0.75, 1].map(progressLevel)).toEqual([0, 0, 1, 2, 2, 3, 4]);
    expect(crossedLevel(0.2, 0.3)).toBe(1);
    expect(crossedLevel(0.3, 0.4)).toBeNull();
    expect(crossedLevel(0.6, 1)).toBe(4);
  });
  it('avisa si las aportaciones sugeridas no caben en Ahorro', () => {
    const s = stateWith({
      settings: MONTHLY,
      goals: [goal({ targetCents: 1200000, deadline: '2027-05-01' }), goal({ id: 'h', targetCents: 500000, deadline: '2027-01-01' }), goal({ id: 'k' })],
    });
    expect(goalsFitInSavings(s, 600000, '2026-12-07')).toEqual({ neededCents: 240000 + 500000, availableCents: 600000, missingCents: 140000 });
    expect(goalsFitInSavings(s, 900000, '2026-12-07').missingCents).toBe(0);
  });
});

describe('FM-11 saldos por cuenta (RN-13)', () => {
  const debito = { id: 'd', name: 'Débito', type: 'debit' as const, initialBalanceCents: 500000 };
  it('$5,000 en Débito y un gasto de $800 deja $4,200', () => {
    expect(accountBalance(debito, [{ id: '1', date: '2026-12-01', type: 'expense', amountCents: 80000, accountId: 'd' }])).toBe(420000);
  });
  it('ingresos suman, pagos de tarjeta restan, devoluciones suman y cargos con tarjeta no mueven la cuenta', () => {
    const [r] = accountBalances(
      [debito],
      [
        { id: '1', date: '2026-12-01', type: 'income', amountCents: 100000, accountId: 'd' },
        { id: '2', date: '2026-12-01', type: 'card_payment', amountCents: 50000, accountId: 'd', cardId: 'c' },
        { id: '3', date: '2026-12-01', type: 'expense', amountCents: 20000, accountId: 'd', isRefund: true },
        { id: '4', date: '2026-12-01', type: 'expense', amountCents: 70000, accountId: 'd', cardId: 'c' },
        { id: '5', date: '2026-12-01', type: 'saving', amountCents: 10000, accountId: 'd', goalId: 'g' },
        { id: '6', date: '2026-12-01', type: 'expense', amountCents: 10000, accountId: 'otra' },
      ],
    );
    // FM-35: la aportación a la meta sale de la cuenta.
    expect(r.balanceCents).toBe(500000 + 100000 - 50000 + 20000 - 10000);
  });
});

describe('FM-17 retiro de meta (RN-11)', () => {
  const s = stateWith({ settings: MONTHLY, goals: [goal({ targetCents: 6000000, initialCents: 2000000, deadline: '2027-04-01' })] });
  it('retirar $5,000 del fondo baja el avance y ofrece recalcular la aportación', () => {
    const r = withdrawalImpact(s, s.goals[0], 500000, '2026-12-07');
    expect(r).toEqual({ keepCents: 1000000, recalculatedCents: 1125000, pctBefore: 2000000 / 6000000, pctAfter: 1500000 / 6000000 });
    expect(WITHDRAWAL_WARNING).toBe('Sacar dinero de tu meta es tu decisión, pero tardarás más en lograrla');
    expect(maxWithdrawal(s, s.goals[0])).toBe(2000000);
  });
  it('si decide mantener, la aportación fija se respeta mientras falte dinero', () => {
    const kept = { ...s.goals[0], contributionCents: 1000000 };
    expect(goalProgress(s, kept, '2026-12-07').suggestedPerPeriodCents).toBe(1000000);
    expect(goalProgress(s, { ...kept, initialCents: 6000000 }, '2026-12-07').suggestedPerPeriodCents).toBeNull();
    expect(maxWithdrawal(stateWith({ transactions: [{ id: '1', date: '2026-12-01', type: 'goal_withdrawal', amountCents: 5, goalId: 'g' }] }), goal())).toBe(0);
  });
});
