import { convertPerPeriod } from './period';
import type { BucketConfig, BudgetPeriod, FinanceState } from './types';

/**
 * Cambiar el periodo del presupuesto (mes, quincena o semana) sin cambiar lo que decidiste: los
 * apartados en pesos y las aportaciones a metas que elegiste son "por periodo", así que se convierten
 * ($500 a la semana pasan a $2,167 al mes). Los % y lo demás no cambian.
 */
export interface PeriodSwitch {
  buckets: BucketConfig[];
  /** Solo las metas con aportación elegida a mano (las demás se calculan solas). */
  goals: { id: string; contributionCents: number }[];
}

export function periodSwitch(state: FinanceState, to: BudgetPeriod): PeriodSwitch {
  const from = state.settings.period;
  const buckets = state.budget.buckets.map((b) => (b.amountCents === undefined ? b : { ...b, amountCents: convertPerPeriod(b.amountCents, from, to) }));
  const goals = state.goals
    .filter((g) => g.contributionCents !== undefined)
    .map((g) => ({ id: g.id, contributionCents: convertPerPeriod(g.contributionCents as number, from, to) }));
  return { buckets, goals };
}

/**
 * Presupuesto por mes por defecto (dic 2026): quien eligió semana o quincena en el onboarding lo
 * eligió por cada cuánto le pagan, no para presupuestar así. Se pasa a mes una sola vez; después,
 * lo que elijas en Ajustes se respeta.
 */
export const DEFAULT_PERIOD: BudgetPeriod = 'monthly';

/** Día en que empieza el periodo al verlo de otra forma: el mes que empieza el 20 tiene quincenas del 5 y del 20. */
function viewStartDay(startDay: number | undefined, to: BudgetPeriod): number | undefined {
  if (startDay === undefined || to !== 'semimonthly') return startDay;
  return ((startDay - 1) % 15) + 1;
}

/**
 * Filtro del Inicio: ver solo la planeación del mes, de la quincena o de la semana, sin cambiar tus
 * ajustes. Es tu presupuesto contado por ese periodo (lo que te entra, tus pagos fijos y tus apartados
 * de ese periodo), así nada del mes se mezcla con lo de la semana.
 */
export function viewAs(state: FinanceState, period: BudgetPeriod): FinanceState {
  if (state.settings.period === period) return state;
  const { buckets, goals } = periodSwitch(state, period);
  const contribution = new Map(goals.map((g) => [g.id, g.contributionCents]));
  return {
    ...state,
    settings: { ...state.settings, period, startDay: viewStartDay(state.settings.startDay, period) },
    budget: { ...state.budget, buckets },
    goals: state.goals.map((g) => (contribution.has(g.id) ? { ...g, contributionCents: contribution.get(g.id) } : g)),
  };
}
