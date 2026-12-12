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
