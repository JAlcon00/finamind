import { computeBudget, type BudgetResult } from './budget';
import { cardStatusIn, type CardStatus } from './cards';
import { clamp01, formatMXN } from './money';
import { elapsedFraction } from './period';
import { periodTotals } from './spending';
import type { DateRange, FinanceState, ISODate } from './types';

/** RN-15: pesos de cada componente (suman 100). */
export const HEALTH_WEIGHTS = { savings: 25, free: 25, fixed: 20, cards: 20, flow: 10 } as const;
export type HealthComponentKey = keyof typeof HEALTH_WEIGHTS;

export type HealthLevelKey = 'dark_green' | 'light_green' | 'yellow' | 'orange' | 'light_red' | 'dark_red';

export interface HealthLevel {
  key: HealthLevelKey;
  min: number;
  label: string;
  /** Texto corto para lector de pantalla y chip. */
  text: string;
  color: string;
  /** SF Symbol: el semáforo nunca depende solo del color (RNF-06). */
  icon: string;
}

/** RN-15: niveles de mayor a menor. */
export const HEALTH_LEVELS: readonly HealthLevel[] = [
  { key: 'dark_green', min: 85, label: 'Verde oscuro', text: 'Excelente', color: '#15803d', icon: 'checkmark.seal.fill' },
  { key: 'light_green', min: 70, label: 'Verde claro', text: 'Vas bien', color: '#4ade80', icon: 'checkmark.circle.fill' },
  { key: 'yellow', min: 55, label: 'Amarillo', text: 'Con cuidado', color: '#facc15', icon: 'exclamationmark.circle.fill' },
  { key: 'orange', min: 40, label: 'Naranja', text: 'En riesgo', color: '#fb923c', icon: 'exclamationmark.triangle.fill' },
  { key: 'light_red', min: 25, label: 'Rojo claro', text: 'Con problemas', color: '#f87171', icon: 'xmark.octagon' },
  { key: 'dark_red', min: 0, label: 'Rojo oscuro', text: 'Crítico', color: '#b91c1c', icon: 'xmark.octagon.fill' },
];

/** Topes de RN-15. */
export const CAP_OVERDUE_CARD = 39; // máximo Rojo claro
export const CAP_SPENDING_OVER_INCOME = 54; // máximo Naranja

export function levelFor(score: number): HealthLevel {
  return HEALTH_LEVELS.find((l) => score >= l.min) ?? HEALTH_LEVELS[HEALTH_LEVELS.length - 1];
}

export interface HealthComponent {
  key: HealthComponentKey;
  weight: number;
  /** 0 a 1. */
  score: number;
  points: number;
  reason: string;
}

export interface HealthResult {
  score: number;
  level: HealthLevel;
  components: HealthComponent[];
  caps: string[];
}

/** Ahorro: lo aportado contra lo esperado a esta altura del periodo. */
export function savingsScore(b: BudgetResult, elapsed: number): [number, string] {
  const sav = b.buckets.find((x) => x.key === 'savings');
  if (!sav) return [0, 'Apagaste el apartado de Ahorro.'];
  const expected = sav.allocatedCents * elapsed;
  if (expected <= 0) return [sav.targetCents > 0 ? 0 : 1, sav.targetCents > 0 ? 'Esta vez no alcanza para ahorrar.' : 'Aún no apartas nada para ahorrar.'];
  return [clamp01(sav.spentCents / expected), `Ahorro: llevas ${formatMXN(sav.spentCents)} de ${formatMXN(sav.allocatedCents)}.`];
}

/** Libre: usar más rápido de lo que avanza el periodo baja la calificación; pasarse de 100% la hunde. */
export function freeScore(b: BudgetResult, elapsed: number): [number, string] {
  const { allocatedCents, spentCents } = b.free;
  if (allocatedCents <= 0) return [0, 'Tus pagos fijos y tu ahorro se llevan todo lo que ganas: no queda nada para gastar.'];
  const used = spentCents / allocatedCents;
  const reason = `Para gastar: ya usaste ${Math.round(used * 100)}% (${formatMXN(spentCents)} de ${formatMXN(allocatedCents)}).`;
  if (used <= elapsed) return [1, reason];
  if (used <= 1) return [1 - (0.5 * (used - elapsed)) / Math.max(1 - elapsed, 1e-6), reason];
  return [clamp01(0.5 - (used - 1)), reason];
}

/** Fijos: proporción del ingreso comprometida contra el % elegido. */
export function fixedScore(b: BudgetResult, fixedPct: number): [number, string] {
  if (b.incomeCents <= 0) return [0, 'Aún no registras lo que ganas.'];
  const r = b.fixedCommitmentsCents / b.incomeCents;
  const t = fixedPct / 100;
  const reason = `Tus pagos fijos se llevan ${Math.round(r * 100)}% de lo que ganas (lo ideal: ${fixedPct}% o menos).`;
  if (r <= t) return [1, reason];
  return [clamp01(1 - (r - t) / Math.max(1 - t, 1e-6)), reason];
}

function oneCardScore(s: CardStatus): number {
  if (s.state === 'overdue') return 0;
  if (s.utilization <= 0.3) return 1;
  return clamp01(1 - (s.utilization - 0.3) / 0.7);
}

/** Tarjetas: pago vencido = 0; uso de línea arriba de 30% baja la calificación. */
export function cardsScore(statuses: CardStatus[]): [number, string] {
  if (!statuses.length) return [1, 'No tienes tarjetas de crédito registradas.'];
  const avg = statuses.reduce((a, s) => a + oneCardScore(s), 0) / statuses.length;
  const overdue = statuses.filter((s) => s.state === 'overdue').map((s) => s.card.name);
  return [avg, overdue.length ? `Se te pasó el pago de: ${overdue.join(', ')}.` : 'Tus tarjetas van al día.'];
}

/** Flujo: gastar hasta 80% del ingreso = 1; 100% o más = 0. */
export function flowScore(expenseCents: number, incomeCents: number): [number, string] {
  if (incomeCents <= 0) return [expenseCents > 0 ? 0 : 1, expenseCents > 0 ? 'Registraste gastos pero no lo que ganas.' : 'Aún no registras nada.'];
  const ratio = expenseCents / incomeCents;
  return [clamp01((1 - ratio) / 0.2), `Gastas ${Math.round(ratio * 100)}% de lo que ganas.`];
}

/** RN-15: semáforo de 0 a 100 con 6 niveles y topes. */
export function healthScore(state: FinanceState, range: DateRange, today: ISODate): HealthResult {
  const b = computeBudget(state, range, today);
  const elapsed = elapsedFraction(range, today);
  const statuses = state.cards.map((c) => cardStatusIn(c, state, today));
  const totals = periodTotals(state.transactions, range, state, today);
  const income = Math.max(totals.incomeCents, b.incomeCents);
  // Si Fijos se capturó en pesos, su meta es el % equivalente sobre el ingreso del periodo.
  const fixedPct = Math.round(b.buckets.find((x) => x.key === 'fixed')?.pct ?? 50);

  const raw: [HealthComponentKey, [number, string]][] = [
    ['savings', savingsScore(b, elapsed)],
    ['free', freeScore(b, elapsed)],
    ['fixed', fixedScore(b, fixedPct)],
    ['cards', cardsScore(statuses)],
    ['flow', flowScore(totals.expenseCents, income)],
  ];
  const components = raw.map(([key, [score, reason]]) => ({ key, weight: HEALTH_WEIGHTS[key], score, points: score * HEALTH_WEIGHTS[key], reason }));

  let score = Math.round(components.reduce((a, c) => a + c.points, 0));
  const caps: string[] = [];
  if (statuses.some((s) => s.state === 'overdue')) {
    score = Math.min(score, CAP_OVERDUE_CARD);
    caps.push('Se te pasó el pago de una tarjeta.');
  }
  if (totals.expenseCents > income) {
    score = Math.min(score, CAP_SPENDING_OVER_INCOME);
    caps.push('Gastas más de lo que ganas.');
  }
  return { score, level: levelFor(score), components, caps };
}
