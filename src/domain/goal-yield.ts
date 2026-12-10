import { daysBetween } from './dates';
import { parseRatePct } from './money';
import type { Goal, ISODate, Transaction } from './types';

/**
 * FM-45: rendimiento de una meta (p. ej. una "cajita" que paga intereses diarios).
 * La tasa es anual y se reparte entre 365 días; cada día se gana sobre lo que ya había,
 * incluidos los intereses de días anteriores (interés compuesto diario).
 */
export const DAYS_PER_YEAR = 365;

/** Tasa más alta que aceptamos (100% anual): arriba de eso casi seguro es un error o un fraude. */
export const MAX_GOAL_RATE_BP = 10000;

/** Tasa anual de la meta en puntos base, o 0 si no tiene rendimiento. */
export function goalRateBp(goal: Goal): number {
  return goal.annualRateBp && goal.annualRateBp > 0 ? goal.annualRateBp : 0;
}

/** Tasa de un día (decimal). */
export function dailyRate(annualRateBp: number): number {
  return annualRateBp / 10000 / DAYS_PER_YEAR;
}

/** Cuánto crece $1 en `days` días con interés compuesto diario. */
export function growthFactor(annualRateBp: number, days: number): number {
  return days > 0 ? (1 + dailyRate(annualRateBp)) ** days : 1;
}

/**
 * Intereses ganados (aprox.) hasta `today`. Lo inicial y lo guardado ganan desde su fecha
 * (nunca antes de `yieldSince`); lo que se sacó deja de ganar desde que salió.
 * El interés compuesto es lineal en cada depósito, así que se suma pieza por pieza.
 */
export function goalEarned(goal: Goal, txs: Transaction[], today: ISODate): number {
  const rate = goalRateBp(goal);
  if (!rate || !goal.yieldSince) return 0;
  const since = goal.yieldSince;
  const earnedOn = (cents: number, from: ISODate) => cents * (growthFactor(rate, daysBetween(from > since ? from : since, today)) - 1);
  let earned = earnedOn(goal.initialCents, since);
  for (const t of txs) {
    if (t.goalId !== goal.id || t.date > today) continue;
    if (t.type === 'saving') earned += earnedOn(t.amountCents, t.date);
    else if (t.type === 'goal_withdrawal') earned -= earnedOn(t.amountCents, t.date);
  }
  return Math.max(0, Math.round(earned));
}

/** Lo que gana hoy en un día, en centavos con decimales (puede ser menos de 1 centavo). */
export function dailyEarning(balanceCents: number, annualRateBp: number): number {
  return Math.max(0, balanceCents) * dailyRate(annualRateBp);
}

/** Cuánto ganaría en un año sin guardar ni sacar nada. */
export function yearEarning(balanceCents: number, annualRateBp: number): number {
  return Math.round(Math.max(0, balanceCents) * (growthFactor(annualRateBp, DAYS_PER_YEAR) - 1));
}

/**
 * Aportación por periodo para llegar a `targetCents` en `days` días repartidos en `periods`
 * aportaciones iguales al final de cada periodo, con lo que ya hay creciendo con la tasa.
 * Sin tasa es (objetivo − ahorrado) ÷ periodos. 0 si el rendimiento solo ya alcanza.
 */
export function contributionWithYield(balanceCents: number, targetCents: number, annualRateBp: number, days: number, periods: number): number {
  const n = Math.max(1, periods);
  const missing = targetCents - Math.max(0, balanceCents) * growthFactor(annualRateBp, days);
  if (missing <= 0) return 0;
  if (!annualRateBp) return Math.ceil(missing / n);
  // Tasa por periodo equivalente a la diaria.
  const i = growthFactor(annualRateBp, Math.max(0, days) / n) - 1;
  return i > 0 ? Math.ceil((missing * i) / ((1 + i) ** n - 1)) : Math.ceil(missing / n);
}

/** Tasa de meta escrita por la persona ("6.25", "13 %") en puntos base; null si no es válida o pasa del 100%. */
export function parseGoalRate(text: string): number | null {
  const bp = parseRatePct(text);
  return bp !== null && bp > 0 && bp <= MAX_GOAL_RATE_BP ? bp : null;
}
