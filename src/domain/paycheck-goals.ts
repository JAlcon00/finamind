import { inRange } from './dates';
import { goalProgress } from './goals';
import { sum } from './money';
import type { PaycheckPlan } from './paycheck';
import type { FinanceState, Goal, ISODate, Transaction } from './types';

/**
 * Del ahorro sugerido a la meta: cuando "De tu pago" te dice cuánto apartar para Ahorro, la app te
 * pregunta si ese dinero va directo a una meta. Así la meta se va llenando con cada pago y el ahorro
 * no queda por un lado y las metas por otro.
 */

export interface PaycheckSavings {
  /** Lo que este pago aparta para Ahorro. */
  shareCents: number;
  /** Lo que ya guardaste (en metas o en Ahorro sin meta) desde el día del pago hasta antes del siguiente. */
  sentCents: number;
  /** Lo que falta por mandar de este pago. */
  pendingCents: number;
  /** Metas que todavía no se cumplen, la de fecha más cercana primero. */
  goals: Goal[];
  /** Se puede preguntar: ya te pagaron, falta algo por mandar y tienes al menos una meta sin cumplir. */
  canSend: boolean;
}

/** Metas sin cumplir; primero las que tienen fecha límite (la más cercana) y luego las demás en su orden. */
export function openGoals(state: FinanceState, today: ISODate): Goal[] {
  const open = state.goals.filter((g) => goalProgress(state, g, today).remainingCents > 0);
  const key = (g: Goal) => g.deadline ?? '9999-12-31';
  return open.map((g, i) => ({ g, i })).sort((a, b) => key(a.g).localeCompare(key(b.g)) || a.i - b.i).map((x) => x.g);
}

/** Cuánto del ahorro de este pago falta mandar y a qué metas se puede mandar. */
export function paycheckSavings(state: FinanceState, plan: PaycheckPlan, today: ISODate): PaycheckSavings {
  const shareCents = plan.shares.find((s) => s.key === 'savings')?.amountCents ?? 0;
  const sentCents = sum(
    state.transactions.filter((t) => t.type === 'saving' && inRange(t.date, plan.payday.date, plan.until)).map((t) => t.amountCents),
  );
  const pendingCents = Math.max(0, shareCents - sentCents);
  const goals = openGoals(state, today);
  const canSend = plan.payday.date <= today && pendingCents > 0 && goals.length > 0;
  return { shareCents, sentCents, pendingCents, goals, canSend };
}

/** Peso de cada meta al repartir: lo que te sugiero guardar por periodo; sin sugerencia, todas pesan igual. */
function weights(state: FinanceState, goals: Goal[], today: ISODate): number[] {
  const suggested = goals.map((g) => goalProgress(state, g, today).suggestedPerPeriodCents ?? 0);
  return sum(suggested) > 0 ? suggested : goals.map(() => 1);
}

/**
 * Reparte `amountCents` entre las metas en proporción a su peso, sin pasarse de lo que le falta a
 * cada una. Lo que sobra porque una meta se llenó pasa a la siguiente que aún tenga espacio; si
 * todas se llenan, lo que quede no se asigna (se queda en Ahorro).
 */
export function splitAmongGoals(state: FinanceState, goals: Goal[], amountCents: number, today: ISODate): { goalId: string; amountCents: number }[] {
  const w = weights(state, goals, today);
  const total = sum(w);
  const room = goals.map((g) => goalProgress(state, g, today).remainingCents);
  let left = amountCents;
  const out = goals.map((g, i) => {
    const want = i === goals.length - 1 ? left : Math.round((amountCents * w[i]) / total);
    const amount = Math.min(want, room[i], left);
    left -= amount;
    room[i] -= amount;
    return { goalId: g.id, amountCents: amount };
  });
  for (let i = 0; i < out.length && left > 0; i++) {
    const extra = Math.min(room[i], left);
    out[i].amountCents += extra;
    left -= extra;
  }
  return out.filter((x) => x.amountCents > 0);
}

/** Movimientos de ahorro para mandar el ahorro de tu pago a una meta o repartido entre todas ('split'). */
export function savingsToGoalsTxs(
  state: FinanceState,
  target: string,
  amountCents: number,
  today: ISODate,
  accountId?: string,
): Omit<Transaction, 'id'>[] {
  const goals = openGoals(state, today);
  const parts = target === 'split' ? splitAmongGoals(state, goals, amountCents, today) : [{ goalId: target, amountCents }];
  return parts.flatMap((p) => {
    const g = state.goals.find((x) => x.id === p.goalId);
    if (!g || p.amountCents <= 0) return [];
    return [
      {
        date: today,
        type: 'saving' as const,
        amountCents: p.amountCents,
        goalId: g.id,
        ...(accountId ? { accountId } : {}),
        description: `Ahorro de mi pago para ${g.name}`,
      },
    ];
  });
}
