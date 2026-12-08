import { computeBudget } from '../budget';
import { demoState } from '../defaults';
import { cardsScore, fixedScore, flowScore, freeScore, HEALTH_LEVELS, healthScore, levelFor, savingsScore } from '../health';
import { periodOf } from '../period';
import type { FinanceState } from '../types';
import { MONTHLY, inc, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);
const TODAY = '2026-12-31';

/** Ingreso $10,000, ahorro completo, Libre casi sin usar, sin fijos, gasto bajo. */
function perfect(): FinanceState {
  return stateWith({
    incomes: [inc({ amountCents: 1000000 })],
    transactions: [
      { id: 's', date: '2026-12-02', type: 'saving', amountCents: 200000, goalId: 'g' },
      { id: 'e', date: '2026-12-03', type: 'expense', amountCents: 10000, categoryId: 'comida' },
    ],
  });
}

describe('FM-04 semáforo de 6 niveles (RN-15)', () => {
  it('niveles por puntaje', () => {
    expect([100, 85, 84, 70, 69, 55, 54, 40, 39, 25, 24, 0].map((n) => levelFor(n).key)).toEqual([
      'dark_green',
      'dark_green',
      'light_green',
      'light_green',
      'yellow',
      'yellow',
      'orange',
      'orange',
      'light_red',
      'light_red',
      'dark_red',
      'dark_red',
    ]);
    expect(levelFor(-5).key).toBe('dark_red');
  });
  it('cada nivel tiene color, ícono y texto', () => {
    expect(HEALTH_LEVELS).toHaveLength(6);
    for (const l of HEALTH_LEVELS) expect(l.color && l.icon && l.text && l.label).toBeTruthy();
  });
  it('todo perfecto da Verde oscuro', () => {
    const h = healthScore(perfect(), DEC, TODAY);
    expect(h.score).toBe(100);
    expect(h.level.key).toBe('dark_green');
    expect(h.caps).toEqual([]);
  });
  it('un pago de tarjeta vencido limita a Rojo claro aunque todo lo demás esté perfecto', () => {
    const s = perfect();
    s.cards = [{ id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 10000000, statementBalanceCents: 100000 }];
    const h = healthScore(s, DEC, '2026-12-15');
    expect(h.score).toBeLessThanOrEqual(39);
    expect(h.level.key).toBe('light_red');
    expect(h.caps).toContain('Se te pasó el pago de una tarjeta.');
  });
  it('gastar más de lo que ganas limita a Naranja', () => {
    const s = perfect();
    s.transactions.push({ id: 'x', date: '2026-12-10', type: 'expense', amountCents: 1500000, categoryId: 'ropa', cardId: 'c' });
    const h = healthScore(s, DEC, TODAY);
    expect(h.score).toBeLessThanOrEqual(54);
    expect(h.caps).toContain('Gastas más de lo que ganas.');
  });
  it('sin cubeta de Fijos usa 50% como meta de fijos', () => {
    const s = perfect();
    s.budget.buckets = s.budget.buckets.filter((b) => b.key !== 'fixed');
    expect(healthScore(s, DEC, TODAY).components.find((c) => c.key === 'fixed')?.reason).toContain('lo ideal: 50%');
  });
  it('los pesos suman 100 y cada componente explica su razón', () => {
    const h = healthScore(demoState('2026-12-07'), periodOf('2026-12-07', { period: 'weekly', weekStartsOn: 1 }), '2026-12-07');
    expect(h.components.reduce((a, c) => a + c.weight, 0)).toBe(100);
    for (const c of h.components) expect(c.reason.length).toBeGreaterThan(0);
  });
});

describe('componentes del semáforo', () => {
  const budget = (s: FinanceState) => computeBudget(s, DEC, TODAY);

  it('ahorro: desactivado, sin espacio, sin programa y proporcional', () => {
    const off = perfect();
    off.budget.buckets = off.budget.buckets.filter((b) => b.key !== 'savings');
    expect(savingsScore(budget(off), 1)[0]).toBe(0);
    const full = perfect();
    full.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 1000000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    expect(savingsScore(budget(full), 1)).toEqual([0, 'Esta vez no alcanza para ahorrar.']);
    expect(savingsScore(budget(stateWith()), 1)[0]).toBe(1);
    expect(savingsScore(budget(perfect()), 0.5)[0]).toBe(1);
    expect(savingsScore(budget(perfect()), 1)[0]).toBe(1);
  });
  it('libre: sin presupuesto, al ritmo, adelantado y pasado', () => {
    const b = budget(perfect()); // Libre $3,000
    expect(freeScore({ ...b, free: { ...b.free, allocatedCents: 0 } }, 1)[0]).toBe(0);
    expect(freeScore({ ...b, free: { ...b.free, spentCents: 150000 } }, 0.5)[0]).toBe(1);
    expect(freeScore({ ...b, free: { ...b.free, spentCents: 300000 } }, 0.5)[0]).toBeCloseTo(0.5);
    expect(freeScore({ ...b, free: { ...b.free, spentCents: 360000 } }, 1)[0]).toBeCloseTo(0.3);
    expect(freeScore({ ...b, free: { ...b.free, spentCents: 900000 } }, 1)[0]).toBe(0);
  });
  it('fijos: sin ingreso, dentro de meta, arriba de meta y todo el ingreso', () => {
    const b = budget(perfect());
    expect(fixedScore({ ...b, incomeCents: 0 }, 50)[0]).toBe(0);
    expect(fixedScore({ ...b, fixedCommitmentsCents: 500000 }, 50)[0]).toBe(1);
    expect(fixedScore({ ...b, fixedCommitmentsCents: 750000 }, 50)[0]).toBeCloseTo(0.5);
    expect(fixedScore({ ...b, fixedCommitmentsCents: 1000000 }, 50)[0]).toBe(0);
  });
  it('tarjetas: sin tarjetas, uso bajo, uso alto y vencida', () => {
    const card = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 1000000, statementBalanceCents: 0 };
    const st = (u: number, state: 'ok' | 'overdue' = 'ok') => ({ card, utilization: u, state }) as Parameters<typeof cardsScore>[0][number];
    expect(cardsScore([])[0]).toBe(1);
    expect(cardsScore([st(0.2)])[0]).toBe(1);
    expect(cardsScore([st(0.65)])[0]).toBeCloseTo(0.5);
    expect(cardsScore([st(0.2), st(0.1, 'overdue')])).toEqual([0.5, 'Se te pasó el pago de: TDC.']);
  });
  it('flujo: sin ingreso, bajo 80% y arriba de 100%', () => {
    expect(flowScore(0, 0)[0]).toBe(1);
    expect(flowScore(100, 0)[0]).toBe(0);
    expect(flowScore(80, 100)[0]).toBeCloseTo(1);
    expect(flowScore(90, 100)[0]).toBeCloseTo(0.5);
    expect(flowScore(120, 100)[0]).toBe(0);
  });
});
