import { achievementCounts } from '../achievements';
import { healthScore } from '../health';
import { periodOf } from '../period';
import { dayStreak, loggedDays, nudgeDue, nudgePlan, nudgeText, shouldInsist } from '../streak';
import type { FinanceState, Transaction } from '../types';
import { MONTHLY, SEMI, inc, stateWith } from './helpers';

const exp = (date: string, id = date): Transaction => ({ id, date, type: 'expense', amountCents: 1000, categoryId: 'comida' });
const TODAY = '2026-12-20';

/** Gasta más de lo que gana: "¿Cómo vas?" en rojo. */
function struggling(p: Partial<FinanceState> = {}): FinanceState {
  return stateWith({ incomes: [inc({ amountCents: 100000 })], ...p, transactions: [{ id: 'big', date: '2026-12-02', type: 'expense', amountCents: 500000, categoryId: 'comida' }, ...(p.transactions ?? [])] });
}

/** Ahorro completo y casi sin gastar: "Excelente". */
function thriving(p: Partial<FinanceState> = {}): FinanceState {
  return stateWith({
    incomes: [inc({ amountCents: 1000000 })],
    ...p,
    transactions: [{ id: 's', date: '2026-12-01', type: 'saving', amountCents: 200000, goalId: 'g' }, ...(p.transactions ?? [])],
  });
}

describe('FM-43 racha de días anotando', () => {
  it('cuenta movimientos y días sin gasto, sin repetir ni contar el futuro', () => {
    const s = stateWith({ transactions: [exp('2026-12-19', 'a'), exp('2026-12-19', 'b'), exp('2026-12-25')], noSpendDays: ['2026-12-18'] });
    expect(loggedDays(s, TODAY)).toEqual(['2026-12-18', '2026-12-19']);
    expect(loggedDays(s)).toHaveLength(3);
  });

  it('la racha sigue viva si anotaste ayer y aún no hoy', () => {
    const s = stateWith({ transactions: [exp('2026-12-17'), exp('2026-12-19')], noSpendDays: ['2026-12-18'] });
    expect(dayStreak(s, TODAY)).toEqual({ current: 3, loggedToday: false, lastDay: '2026-12-19' });
    expect(dayStreak(stateWith({ ...s, noSpendDays: ['2026-12-18', TODAY] }), TODAY)).toEqual({ current: 4, loggedToday: true, lastDay: TODAY });
  });

  it('el logro "días seguidos anotando" también cuenta los días sin gasto', () => {
    const s = stateWith({ transactions: [exp('2026-12-17'), exp('2026-12-19')], noSpendDays: ['2026-12-18'] });
    expect(achievementCounts(s, TODAY).dayStreak).toBe(3);
  });

  it('se rompe si faltó un día, y vale 0 sin datos', () => {
    expect(dayStreak(stateWith({ transactions: [exp('2026-12-17')] }), TODAY).current).toBe(0);
    expect(dayStreak(stateWith(), TODAY)).toEqual({ current: 0, loggedToday: false, lastDay: undefined });
  });
});

describe('FM-43 cuándo insistir', () => {
  it('solo de "Con cuidado" hacia abajo', () => {
    expect(shouldInsist({ min: 85 })).toBe(false);
    expect(shouldInsist({ min: 70 })).toBe(false);
    expect(shouldInsist({ min: 55 })).toBe(true);
    expect(shouldInsist({ min: 0 })).toBe(true);
  });

  it('diario 3 días, luego cada 3 días, y nada después de 2 semanas', () => {
    const due = Array.from({ length: 17 }, (_, g) => g).filter(nudgeDue);
    expect(due).toEqual([1, 2, 3, 6, 9, 12]);
  });

  it('el tono cambia con los días y con la racha', () => {
    expect(nudgeText(1, 5, 'En riesgo', 'esta quincena').title).toBe('🔥 Tu racha de 5 días está en peligro');
    expect(nudgeText(1, 1, 'En riesgo', 'esta quincena').body).toMatch(/^Esta quincena vas «En riesgo»\./);
    expect(nudgeText(2, 5, '', '').title).toBe('Se acabó tu racha de 5 días');
    expect(nudgeText(2, 0, '', '').title).toBe('Ayer no anotaste nada');
    expect(nudgeText(3, 0, '', '').title).toBe('¿Todo bien?');
    expect(nudgeText(9, 0, '', '').body).toMatch(/Llevas 9 días sin anotar/);
  });
});

describe('FM-43 plan de avisos', () => {
  it('a quien va bien no se le avisa aunque no anote', () => {
    const s = thriving();
    expect(shouldInsist(healthScore(s, periodOf(TODAY, MONTHLY), TODAY).level)).toBe(false);
    expect(nudgePlan(s, TODAY)).toEqual([]);
  });

  it('si va mal y no anotó hoy: hoy, mañana, pasado, y luego espaciado', () => {
    const s = struggling({ transactions: [exp('2026-12-17'), exp('2026-12-18'), exp('2026-12-19')] });
    const plan = nudgePlan(s, TODAY);
    expect(plan.map((n) => n.date)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-25', '2026-12-28', '2026-12-31']);
    expect(plan[0].title).toBe('🔥 Tu racha de 3 días está en peligro');
    expect(plan[1].title).toBe('Se acabó tu racha de 3 días');
  });

  it('si ya anotó hoy, el primer aviso es mañana', () => {
    const plan = nudgePlan(struggling({ transactions: [exp(TODAY)] }), TODAY);
    expect(plan[0].date).toBe('2026-12-21');
  });

  it('quien nunca ha anotado recibe primero el aviso amable', () => {
    const s = stateWith({ settings: SEMI });
    const plan = nudgePlan(s, TODAY);
    expect(plan[0]).toEqual({ date: TODAY, title: '¿Ya anotaste tus gastos de hoy?', body: expect.stringMatching(/^Esta quincena vas/) });
  });

  it('S7: con montos ocultos el aviso no dice cómo vas', () => {
    const plan = nudgePlan(stateWith({ settings: SEMI }), TODAY, true);
    expect(plan[0].body).toMatch(/^Anotar toma 10 segundos/);
    expect(plan.every((n) => !n.body.includes('vas «'))).toBe(true);
  });
});
