import { paycheckPlan } from '../paycheck';
import { openGoals, paycheckSavings, savingsToGoalsTxs, splitAmongGoals } from '../paycheck-goals';
import type { FinanceState, Goal, Transaction } from '../types';
import { inc, stateWith, WEEKLY } from './helpers';

/** Sueldo semanal de $2,092.80 los viernes: con 20% para ahorro, cada pago aparta $418.56. */
const sueldo = inc({ amountCents: 209280, frequency: 'weekly', startDate: '2026-11-06' });
const goal = (p: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Viaje', targetCents: 1000000, initialCents: 0, color: '#000', ...p });
const saving = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'date'>): Transaction => ({ type: 'saving', amountCents: 10000, ...p });
const base = (p: Partial<FinanceState> = {}): FinanceState => stateWith({ settings: WEEKLY, incomes: [sueldo], goals: [goal()], ...p });
const plan = (s: FinanceState, date = '2026-12-04', today = '2026-12-05') => paycheckPlan(s, date, today)!;

describe('Ahorro de tu pago a la meta', () => {
  it('pregunta si manda a la meta todo lo que el pago aparta para ahorro', () => {
    const s = base();
    expect(paycheckSavings(s, plan(s), '2026-12-05')).toMatchObject({ shareCents: 41856, sentCents: 0, pendingCents: 41856, canSend: true });
  });

  it('descuenta lo que ya guardaste desde el día del pago y deja de preguntar cuando ya está todo', () => {
    const before = saving({ id: 'a', date: '2026-12-03', amountCents: 99999, goalId: 'g' });
    const partial = base({ transactions: [before, saving({ id: 'b', date: '2026-12-04', amountCents: 10000 })] });
    expect(paycheckSavings(partial, plan(partial), '2026-12-05')).toMatchObject({ sentCents: 10000, pendingCents: 31856, canSend: true });
    const all = base({ transactions: [saving({ id: 'c', date: '2026-12-06', amountCents: 50000, goalId: 'g' })] });
    expect(paycheckSavings(all, plan(all), '2026-12-06')).toMatchObject({ pendingCents: 0, canSend: false });
  });

  it('no pregunta si aún no te pagan, si no tienes metas o si ya las cumpliste', () => {
    const s = base();
    expect(paycheckSavings(s, plan(s, '2026-12-11'), '2026-12-05').canSend).toBe(false);
    const none = base({ goals: [] });
    expect(paycheckSavings(none, plan(none), '2026-12-05').canSend).toBe(false);
    const done = base({ goals: [goal({ initialCents: 1000000 })] });
    expect(paycheckSavings(done, plan(done), '2026-12-05')).toMatchObject({ goals: [], canSend: false });
  });

  it('sin apartado de ahorro no hay nada que mandar', () => {
    const s = base();
    const p = plan(s);
    expect(paycheckSavings(s, { ...p, shares: p.shares.filter((x) => x.key !== 'savings') }, '2026-12-05').shareCents).toBe(0);
  });

  it('ordena las metas sin cumplir por la fecha límite más cercana', () => {
    const s = base({
      goals: [goal({ id: 'sin', name: 'Sin fecha' }), goal({ id: 'tarde', deadline: '2027-06-01' }), goal({ id: 'pronto', deadline: '2027-01-15' }), goal({ id: 'otra', name: 'Otra' })],
    });
    expect(openGoals(s, '2026-12-05').map((g) => g.id)).toEqual(['pronto', 'tarde', 'sin', 'otra']);
  });
});

describe('Repartir el ahorro entre metas', () => {
  it('reparte según lo que te sugiero guardar en cada una', () => {
    // Faltan 5 semanas: $1,000 → $200 por semana y $500 → $100 por semana.
    const s = base({ goals: [goal({ id: 'a', targetCents: 100000, deadline: '2027-01-08' }), goal({ id: 'b', targetCents: 50000, deadline: '2027-01-08' })] });
    expect(splitAmongGoals(s, s.goals, 30000, '2026-12-05')).toEqual([
      { goalId: 'a', amountCents: 20000 },
      { goalId: 'b', amountCents: 10000 },
    ]);
  });

  it('sin sugerencias reparte igual y lo que no cabe en una meta pasa a otra', () => {
    const s = base({ goals: [goal({ id: 'a', targetCents: 5000 }), goal({ id: 'b' }), goal({ id: 'c' })] });
    expect(splitAmongGoals(s, s.goals, 30000, '2026-12-05')).toEqual([
      { goalId: 'a', amountCents: 5000 },
      { goalId: 'b', amountCents: 10000 },
      { goalId: 'c', amountCents: 15000 },
    ]);
    // Si todas se llenan, lo demás se queda en Ahorro.
    const small = base({ goals: [goal({ id: 'a', targetCents: 1000 }), goal({ id: 'b', targetCents: 2000 })] });
    expect(splitAmongGoals(small, small.goals, 30000, '2026-12-05')).toEqual([
      { goalId: 'a', amountCents: 1000 },
      { goalId: 'b', amountCents: 2000 },
    ]);
  });

  it('arma los movimientos de ahorro para una meta o repartidos', () => {
    const s = base({ goals: [goal({ id: 'a', name: 'Viaje' }), goal({ id: 'b', name: 'Celular' })] });
    expect(savingsToGoalsTxs(s, 'a', 41856, '2026-12-05', 'cta')).toEqual([
      { date: '2026-12-05', type: 'saving', amountCents: 41856, goalId: 'a', accountId: 'cta', description: 'Ahorro de mi pago para Viaje' },
    ]);
    expect(savingsToGoalsTxs(s, 'split', 10001, '2026-12-05')).toEqual([
      { date: '2026-12-05', type: 'saving', amountCents: 5001, goalId: 'a', description: 'Ahorro de mi pago para Viaje' },
      { date: '2026-12-05', type: 'saving', amountCents: 5000, goalId: 'b', description: 'Ahorro de mi pago para Celular' },
    ]);
    expect(savingsToGoalsTxs(s, 'no-existe', 100, '2026-12-05')).toEqual([]);
    expect(savingsToGoalsTxs(s, 'a', 0, '2026-12-05')).toEqual([]);
  });
});
