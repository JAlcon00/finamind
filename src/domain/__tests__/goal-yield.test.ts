import { contributionWithYield, dailyEarning, goalEarned, goalRateBp, growthFactor, MAX_GOAL_RATE_BP, parseGoalRate, yearEarning } from '../goal-yield';
import { goalProgress, maxWithdrawal, withdrawalImpact } from '../goals';
import type { Goal, Transaction } from '../types';
import { MONTHLY, WEEKLY, stateWith } from './helpers';

const goal = (p: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Cajita', targetCents: 6000000, initialCents: 0, color: '#000', ...p });
const saving = (date: string, amountCents: number, goalId = 'g'): Transaction => ({ id: date + amountCents, date, type: 'saving', amountCents, goalId });

describe('FM-45 rendimiento de metas: interés compuesto diario', () => {
  it('$10,000 al 6.25% anual ganan $644.89 en un año (no $625: los intereses también ganan)', () => {
    expect(yearEarning(1000000, 625)).toBe(64489);
    expect(yearEarning(1000000, 1300)).toBe(138802);
    expect(yearEarning(-5, 1300)).toBe(0);
  });
  it('lo que gana en un día es saldo × tasa ÷ 365', () => {
    expect(dailyEarning(1000000, 625)).toBeCloseTo(171.23, 2);
    expect(dailyEarning(-100, 625)).toBe(0);
    expect(growthFactor(625, 0)).toBe(1);
    expect(growthFactor(625, -3)).toBe(1);
  });
  it('sin tasa o sin fecha de inicio no gana nada', () => {
    const txs = [saving('2026-01-01', 100000)];
    expect(goalEarned(goal(), txs, '2026-12-31')).toBe(0);
    expect(goalEarned(goal({ annualRateBp: 625 }), txs, '2026-12-31')).toBe(0);
    expect(goalEarned(goal({ annualRateBp: 0, yieldSince: '2026-01-01' }), txs, '2026-12-31')).toBe(0);
    expect(goalRateBp(goal({ annualRateBp: -5 }))).toBe(0);
  });
  it('lo inicial gana desde que se activó; cada depósito desde su fecha; lo sacado deja de ganar', () => {
    const g = goal({ annualRateBp: 1300, initialCents: 1000000, yieldSince: '2026-01-01' });
    // Un año completo sobre lo inicial.
    expect(goalEarned(g, [], '2027-01-01')).toBe(138802);
    const txs: Transaction[] = [
      saving('2025-06-01', 1000000), // antes de activar: gana desde el 1 de enero
      saving('2026-07-02', 500000),
      { id: 'w', date: '2026-07-02', type: 'goal_withdrawal', amountCents: 500000, goalId: 'g' },
      saving('2027-02-01', 999999), // futuro: aún no cuenta
      saving('2026-01-01', 999999, 'otra'),
      { id: 'e', date: '2026-03-01', type: 'expense', amountCents: 1, goalId: 'g' },
    ];
    expect(goalEarned(g, txs, '2027-01-01')).toBe(138802 * 2);
  });
  it('si sacó más de lo que había (error de datos) no muestra intereses negativos', () => {
    const g = goal({ annualRateBp: 1300, yieldSince: '2026-01-01' });
    expect(goalEarned(g, [{ id: 'w', date: '2026-01-01', type: 'goal_withdrawal', amountCents: 1000, goalId: 'g' }], '2026-12-31')).toBe(0);
  });
  it('aportación con rendimiento es menor que sin él y se redondea hacia arriba', () => {
    expect(contributionWithYield(0, 1200000, 0, 365, 12)).toBe(100000);
    const withYield = contributionWithYield(0, 1200000, 1300, 365, 12);
    expect(withYield).toBeLessThan(100000);
    expect(withYield).toBe(94151);
    // Si lo que ya hay alcanza con los intereses, no hace falta guardar más.
    expect(contributionWithYield(1000000, 1050000, 1300, 365, 12)).toBe(0);
    // Saldo negativo cuenta como 0; con 0 días la tasa por periodo es 0 y se reparte parejo.
    expect(contributionWithYield(-500, 1200, 1300, 0, 0)).toBe(1200);
  });
  it('lee el porcentaje como lo escribe la persona', () => {
    expect(parseGoalRate('6.25')).toBe(625);
    expect(parseGoalRate(' 13 % ')).toBe(1300);
    expect(parseGoalRate('6,5')).toBe(650);
    expect(parseGoalRate('0')).toBeNull();
    expect(parseGoalRate('abc')).toBeNull();
    expect(parseGoalRate('6.255')).toBeNull();
    expect(parseGoalRate(String(MAX_GOAL_RATE_BP / 100 + 1))).toBeNull();
  });
});

describe('FM-45 metas con rendimiento', () => {
  it('el avance incluye lo ganado y la sugerencia baja; dice cuánto pone el rendimiento', () => {
    const base = { targetCents: 1200000, deadline: '2027-12-01' };
    const s = stateWith({ settings: MONTHLY, goals: [goal(base), goal({ ...base, id: 'y', annualRateBp: 1300, yieldSince: '2026-12-01' })] });
    const plain = goalProgress(s, s.goals[0], '2026-12-01');
    const rich = goalProgress(s, s.goals[1], '2026-12-01');
    expect(plain).toMatchObject({ rateBp: 0, earnedCents: 0, dailyEarningCents: 0, yieldHelpCents: 0, suggestedPerPeriodCents: 100000, reachesWithYield: false });
    expect(rich.rateBp).toBe(1300);
    expect(rich.suggestedPerPeriodCents).toBe(94151);
    expect(rich.yieldHelpCents).toBe(1200000 - 94151 * 12);
  });
  it('lo ganado cuenta en lo ahorrado y en lo que se puede sacar', () => {
    const g = goal({ targetCents: 10000000, initialCents: 1000000, annualRateBp: 1300, yieldSince: '2026-01-01', deadline: '2027-06-01' });
    const s = stateWith({ settings: WEEKLY, goals: [g] });
    const p = goalProgress(s, g, '2027-01-01');
    expect(p.earnedCents).toBe(138802);
    expect(p.savedCents).toBe(1138802);
    expect(p.dailyEarningCents).toBeCloseTo((1138802 * 0.13) / 365, 5);
    expect(maxWithdrawal(s, g, '2027-01-01')).toBe(1138802);
    expect(maxWithdrawal(s, g)).toBe(1000000);
    expect(withdrawalImpact(s, g, 138802, '2027-01-01').pctAfter).toBeLessThan(p.pct);
  });
  it('si con lo que ya hay y los intereses llega solo, avisa y no sugiere guardar', () => {
    const g = goal({ targetCents: 1050000, initialCents: 1000000, annualRateBp: 1300, yieldSince: '2026-12-01', deadline: '2027-12-01' });
    const p = goalProgress(stateWith({ settings: MONTHLY, goals: [g] }), g, '2026-12-01');
    expect(p).toMatchObject({ reachesWithYield: true, suggestedPerPeriodCents: null, yieldHelpCents: 50000 });
  });
});
