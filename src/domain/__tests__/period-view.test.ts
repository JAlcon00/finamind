/** Filtro del Inicio: ver solo lo del mes, la quincena o la semana, sin mezclar. */
import { buildDashboard } from '../dashboard';
import { periodOf } from '../period';
import { viewAs } from '../period-switch';
import type { FinanceState } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const TODAY = '2026-12-09';

const base = (p: Partial<FinanceState> = {}) =>
  stateWith({
    settings: { ...MONTHLY, startDay: 20 },
    incomes: [inc({ amountCents: 2400000, frequency: 'monthly', startDate: '2026-11-20' })],
    budget: {
      fixedCoversCommitments: true,
      buckets: [
        { key: 'fixed', label: 'Pagos fijos', pct: 50, amountCents: 1200000, priority: 1, enabled: true },
        { key: 'savings', label: 'Ahorro', pct: 10, priority: 2, enabled: true },
      ],
    },
    goals: [
      { id: 'a', name: 'Viaje', targetCents: 1000000, initialCents: 0, color: '#000', contributionCents: 240000 },
      { id: 'b', name: 'Sola', targetCents: 1000000, initialCents: 0, color: '#000' },
    ],
    ...p,
  });

describe('ver el presupuesto por mes, quincena o semana', () => {
  it('si ya presupuestas así, no cambia nada', () => {
    const s = base();
    expect(viewAs(s, 'monthly')).toBe(s);
  });

  it('por quincena convierte apartados en pesos y aportaciones; las quincenas siguen tu día de corte', () => {
    const v = viewAs(base(), 'semimonthly');
    expect(v.settings).toEqual({ period: 'semimonthly', weekStartsOn: 1, startDay: 5 });
    expect(v.budget.buckets[0].amountCents).toBe(600000);
    expect(v.budget.buckets[1]).toEqual(base().budget.buckets[1]);
    expect(v.goals[0].contributionCents).toBe(120000);
    expect(v.goals[1]).toEqual(base().goals[1]);
    // Del 5 al 19 de diciembre: la mitad del mes que empieza el 20 de noviembre.
    expect(periodOf(TODAY, v.settings)).toEqual({ start: '2026-12-05', end: '2026-12-19' });
  });

  it('por semana todo el Inicio cuenta solo la semana', () => {
    const v = viewAs(base(), 'weekly');
    expect(v.settings.startDay).toBe(20);
    const week = periodOf(TODAY, v.settings);
    expect(week).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    const d = buildDashboard(v, week, TODAY);
    expect(d.period).toBe('weekly');
    expect(d.range).toEqual(week);
    // $24,000 al mes son $5,538 a la semana (× 12 ÷ 52), no el sueldo del mes completo.
    expect(d.incomeCents).toBe(Math.round((2400000 * 12) / 52));
  });

  it('sin día de corte, se queda sin día de corte', () => {
    expect(viewAs(base({ settings: MONTHLY }), 'semimonthly').settings.startDay).toBeUndefined();
  });
});
