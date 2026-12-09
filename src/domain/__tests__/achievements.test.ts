import {
  ACHIEVEMENTS,
  achievementCounts,
  closedPeriods,
  cushionMonths,
  evaluateAchievements,
  goalReachedOn,
  HISTORY_LIMIT,
  longestDayStreak,
  longestStreak,
  periodRecord,
  progressText,
  TIER_POINTS,
  TOTAL_POINTS,
  unlockMessage,
  type AchievementStatus,
} from '../achievements';
import { periodOf } from '../period';
import type { CreditCard, FinanceState, Goal, Loan, MsiPlan, Transaction } from '../types';
import { MONTHLY, WEEKLY, inc, stateWith } from './helpers';

const TODAY = '2026-12-10';
const goal = (p: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Viaje', targetCents: 1000000, initialCents: 0, color: '#000', ...p });
const save = (id: string, date: string, amountCents: number, goalId = 'g'): Transaction => ({ id, date, type: 'saving', amountCents, goalId });
const spend = (id: string, date: string, amountCents: number): Transaction => ({ id, date, type: 'expense', amountCents, categoryId: 'comida' });
const card = (p: Partial<CreditCard> = {}): CreditCard => ({ id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 10000000, statementBalanceCents: 0, ...p });

/** Ingreso $10,000 al mes; cada mes guarda $2,000 y gasta $100: todo perfecto. */
function goodMonths(months: string[]): FinanceState {
  return stateWith({
    incomes: [inc({ amountCents: 1000000 })],
    goals: [goal({ targetCents: 100000000 })],
    transactions: months.flatMap((m, i) => [save(`s${i}`, `${m}-02`, 200000), spend(`e${i}`, `${m}-03`, 10000)]),
  });
}

describe('FM-41 catálogo', () => {
  it('tiene 51 logros con claves únicas, en 4 grupos y con puntos por medalla', () => {
    expect(ACHIEVEMENTS).toHaveLength(51);
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(51);
    expect(new Set(ACHIEVEMENTS.map((a) => a.group))).toEqual(new Set(['health', 'goals', 'debts', 'habits']));
    expect(TOTAL_POINTS).toBe(ACHIEVEMENTS.reduce((a, d) => a + TIER_POINTS[d.tier], 0));
    for (const a of ACHIEVEMENTS) expect(a.title && a.how && a.icon && a.target > 0).toBeTruthy();
  });
});

describe('FM-41 ayudantes', () => {
  it('racha más larga; null cuenta como "no"', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak([true, true, false, true, null, true, true, true])).toBe(3);
  });
  it('días seguidos anotando', () => {
    expect(longestDayStreak([])).toBe(0);
    expect(longestDayStreak([{ date: '2026-12-01' }])).toBe(1);
    expect(longestDayStreak([{ date: '2026-12-01' }, { date: '2026-12-02' }, { date: '2026-12-02' }, { date: '2026-12-05' }, { date: '2026-11-30' }])).toBe(3);
  });
  it('periodos cerrados: desde el primer movimiento y como máximo un año', () => {
    expect(closedPeriods(stateWith(), TODAY)).toEqual([]);
    const s = stateWith({ transactions: [spend('a', '2026-09-15', 100)] });
    expect(closedPeriods(s, TODAY).map((r) => r.start)).toEqual(['2026-09-01', '2026-10-01', '2026-11-01']);
    const old = stateWith({ settings: WEEKLY, transactions: [spend('a', '2020-01-01', 100)] });
    expect(closedPeriods(old, TODAY)).toHaveLength(HISTORY_LIMIT);
  });
  it('día en que se cumplió una meta', () => {
    const g = goal({ targetCents: 1000 });
    const txs = [
      save('b', '2026-03-01', 600),
      save('a', '2026-01-01', 600),
      { id: 'w', date: '2026-02-01', type: 'goal_withdrawal', amountCents: 500, goalId: 'g' } as Transaction,
    ];
    // ene: 600, feb: 100, mar: 700 → nunca llega.
    expect(goalReachedOn(g, txs)).toBeNull();
    expect(goalReachedOn(g, [...txs, save('c', '2026-04-01', 300), save('x', '2026-01-05', 9999, 'otra')])).toBe('2026-04-01');
    expect(goalReachedOn(goal({ targetCents: 0 }), txs)).toBeNull();
    expect(goalReachedOn(goal({ targetCents: 100, initialCents: 100 }), txs)).toBeNull();
  });
});

describe('FM-41 ¿Cómo vas? por periodo', () => {
  it('tres meses perfectos: rachas en Vas bien, Excelente, dentro del plan, te sobra y 20% guardado', () => {
    const c = achievementCounts(goodMonths(['2026-09', '2026-10', '2026-11']), TODAY);
    expect(c).toMatchObject({ goodStreak: 3, excellentStreak: 3, withinPlanStreak: 3, positiveFlowStreak: 3, save20Streak: 3, comebacks: 0, cardsOnTimeStreak: 0 });
  });
  it('De regreso: de un mes malo a uno bueno', () => {
    const s = goodMonths(['2026-09', '2026-10', '2026-11']);
    s.transactions.push(spend('mucho', '2026-10-20', 1500000));
    const c = achievementCounts(s, TODAY);
    expect(c.comebacks).toBe(1);
    expect(c.goodStreak).toBe(1);
  });
  it('sin ingreso no cuenta como "te sobra" ni como 20% guardado', () => {
    const r = periodRecord(stateWith({ transactions: [spend('a', '2026-11-03', 100)] }), periodOf('2026-11-01', MONTHLY));
    expect(r).toMatchObject({ positiveFlow: false, savedRate: false, withinPlan: false, cardsOnTime: null });
  });
  it('tarjetas: al día, en ceros y con poco uso', () => {
    const s = goodMonths(['2026-09', '2026-10', '2026-11']);
    s.cards = [card()];
    const ok = periodRecord(s, periodOf('2026-11-01', MONTHLY));
    expect(ok).toMatchObject({ cardsOnTime: true, cardsPaid: true, cardsLowUse: true });
    s.cards = [card({ cutoffDay: 5, paymentDay: 25, statementBalanceCents: 9000000, creditLimitCents: 10000000 })];
    const bad = periodRecord(s, periodOf('2026-11-01', MONTHLY));
    expect(bad).toMatchObject({ cardsOnTime: false, cardsPaid: false, cardsLowUse: false });
  });
});

describe('FM-41 ahorro y metas', () => {
  it('metas creadas, guardados, total, a la mitad, cumplidas y antes de tiempo', () => {
    const s = stateWith({
      goals: [
        goal({ id: 'a', targetCents: 1000, deadline: '2026-12-31' }),
        goal({ id: 'b', targetCents: 1000, deadline: '2026-01-01' }),
        goal({ id: 'c', targetCents: 1000 }),
        goal({ id: 'd', targetCents: 1000, initialCents: 1000 }),
        goal({ id: 'e', targetCents: 1000 }),
      ],
      transactions: [save('1', '2026-06-01', 1000, 'a'), save('2', '2026-06-01', 1000, 'b'), save('3', '2026-06-01', 1000, 'c'), save('4', '2026-06-01', 500, 'e')],
      periodCloses: [
        { id: 'x', periodStart: '2026-06-01', periodEnd: '2026-06-30', leftoverCents: 100, destination: 'savings' },
        { id: 'y', periodStart: '2026-07-01', periodEnd: '2026-07-31', leftoverCents: 100, destination: 'free' },
      ],
    });
    const c = achievementCounts(s, TODAY);
    expect(c).toMatchObject({ goalsCreated: 5, savings: 4, totalSavedCents: 4500, halfGoals: 5, goalsDone: 4, goalsEarly: 1, leftoversSaved: 1 });
  });
  it('racha de ahorro cuenta el periodo en curso', () => {
    const s = goodMonths(['2026-10', '2026-11', '2026-12']);
    expect(achievementCounts(s, TODAY).savingStreak).toBe(3);
  });
  it('colchón: metas y cuentas contra un mes de pagos fijos', () => {
    const s = stateWith({
      accounts: [
        { id: 'deb', name: 'Débito', type: 'debit', initialBalanceCents: 300000 },
        { id: 'neg', name: 'Otra', type: 'bank', initialBalanceCents: -500000 },
      ],
      goals: [goal()],
      transactions: [{ ...save('a', '2026-11-01', 100000), accountId: 'deb' }],
      fixedExpenses: [{ id: 'r', name: 'Renta', amountCents: 200000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-05' }],
    });
    // Débito 3000 − 1000 que pasó a la meta = 2000; meta 1000; la cuenta negativa no resta. 3000 / 2000 = 1.5.
    expect(cushionMonths(s, TODAY)).toBe(1.5);
    expect(cushionMonths(stateWith(), TODAY)).toBe(0);
  });
});

describe('FM-41 deudas', () => {
  const msi = (firstDue: string): MsiPlan => ({ id: firstDue, cardId: 'c', name: 'Tele', totalCents: 300000, months: 3, firstDue, categoryId: 'hogar' });
  const loan = (nextPaymentDate: string): Loan => ({
    id: nextPaymentDate,
    name: 'Auto',
    kind: 'auto',
    balanceCents: 300000,
    balanceDate: '2026-01-01',
    paymentCents: 300000,
    nextPaymentDate,
    categoryId: 'prestamos',
  });

  it('sin deudas registradas no hay "Libre de deudas"', () => {
    expect(achievementCounts(stateWith(), TODAY)).toMatchObject({ msiDone: 0, loansDone: 0, debtFree: 0, movements: 0, dayStreak: 0 });
  });
  it('MSI y préstamo terminados, sin tarjetas: Libre de deudas', () => {
    const c = achievementCounts(stateWith({ msiPlans: [msi('2026-01-10')], loans: [loan('2026-02-01')] }), TODAY);
    expect(c).toMatchObject({ msiDone: 1, loansDone: 1, debtFree: 1 });
  });
  it('con algo pendiente no cuenta', () => {
    const c = achievementCounts(stateWith({ msiPlans: [msi('2026-01-10'), msi('2026-12-20')], loans: [loan('2027-01-01')] }), TODAY);
    expect(c).toMatchObject({ msiDone: 1, loansDone: 0, debtFree: 0 });
  });
  it('con tarjetas cuenta si el último periodo cerró en ceros', () => {
    const s = goodMonths(['2026-11']);
    s.cards = [card()];
    expect(achievementCounts(s, TODAY).debtFree).toBe(1);
    s.cards = [card({ statementBalanceCents: 100 })];
    expect(achievementCounts(s, TODAY).debtFree).toBe(0);
    // Tiene tarjeta pero ningún periodo cerrado todavía.
    expect(achievementCounts(stateWith({ cards: [card()] }), TODAY).debtFree).toBe(0);
  });
});

describe('FM-41 resultado', () => {
  it('gana los que cumple, guarda los nuevos y nunca quita los ya guardados', () => {
    const s = goodMonths(['2026-11']);
    s.achievements = [
      { key: 'days_100', unlockedAt: '2026-01-01' },
      { key: 'moves_1', unlockedAt: '2026-11-02' },
    ];
    const r = evaluateAchievements(s, TODAY);
    const by = (k: string) => r.list.find((x) => x.def.key === k)!;
    expect(by('days_100')).toMatchObject({ unlocked: true, unlockedAt: '2026-01-01', current: 100 });
    expect(by('moves_1')).toMatchObject({ unlocked: true, unlockedAt: '2026-11-02' });
    expect(by('good_1')).toMatchObject({ unlocked: true, unlockedAt: TODAY });
    expect(by('good_3')).toMatchObject({ unlocked: false, current: 1 });
    expect(r.newlyUnlocked.map((d) => d.key)).toContain('good_1');
    expect(r.newlyUnlocked.map((d) => d.key)).not.toContain('moves_1');
    expect(r.unlockedCount).toBe(r.list.filter((x) => x.unlocked).length);
    expect(r.points).toBeGreaterThan(0);
  });
  it('avance en palabras', () => {
    const st = (key: string, current: number) => ({ def: ACHIEVEMENTS.find((a) => a.key === key)!, unlocked: false, current }) as AchievementStatus;
    expect(progressText(st('good_6', 4))).toBe('4 de 6');
    expect(progressText(st('saved_1k', 65000))).toMatch(/650.* de .*1,000/);
    expect(progressText(st('cushion_1', 0.47))).toBe('0.4 de 1 mes');
    expect(progressText(st('cushion_3', 2))).toBe('2 de 3 meses');
  });
  it('aviso al ganar uno o varios', () => {
    const [a, b] = ACHIEVEMENTS;
    expect(unlockMessage([a])).toBe('¡Ganaste un logro! Buen comienzo (Bronce, +10 puntos)');
    expect(unlockMessage([a, b])).toBe('¡Ganaste 2 logros! +35 puntos');
  });
});
