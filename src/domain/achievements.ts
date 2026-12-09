import { accountBalances } from './accounts';
import { computeBudget } from './budget';
import { cardStatusIn } from './cards';
import { addDays } from './dates';
import { fixedReserveForPeriod } from './fixed-expenses';
import { goalProgress, goalSaved, savedInRange } from './goals';
import { healthScore } from './health';
import { loanStatus } from './loans';
import { allFixedExpenses, msiRemaining } from './msi';
import { formatMXN, sum } from './money';
import { periodOf, shiftPeriod } from './period';
import { periodTotals } from './spending';
import type { DateRange, FinanceState, Goal, ISODate, Transaction } from './types';

/**
 * FM-41: logros y medallas. Premian terminar periodos con buena salud ("¿Cómo vas?"), ahorrar y llegar a
 * las metas, salir de deudas y el hábito de anotar. Muchos vienen en escalera (Bronce → Esmeralda) sobre
 * la misma medida. Un logro ganado se guarda con su fecha y no se pierde aunque después bajes.
 */

/** Nivel de la medalla, de la más fácil a la más difícil. */
export type MedalTier = 'bronze' | 'silver' | 'gold' | 'emerald';
export const TIER_LABEL: Record<MedalTier, string> = { bronze: 'Bronce', silver: 'Plata', gold: 'Oro', emerald: 'Esmeralda' };
/** Puntos que da cada medalla. */
export const TIER_POINTS: Record<MedalTier, number> = { bronze: 10, silver: 25, gold: 50, emerald: 100 };

export type AchievementGroup = 'health' | 'goals' | 'debts' | 'habits';
export const GROUP_LABEL: Record<AchievementGroup, string> = { health: '¿Cómo vas?', goals: 'Ahorro y metas', debts: 'Deudas y tarjetas', habits: 'Hábitos' };
export const GROUP_ORDER: readonly AchievementGroup[] = ['health', 'goals', 'debts', 'habits'];

/** Lo que se mide. Varios logros comparten medida con distinta meta. */
export type AchievementMetric =
  | 'goodStreak'
  | 'excellentStreak'
  | 'comebacks'
  | 'withinPlanStreak'
  | 'positiveFlowStreak'
  | 'save20Streak'
  | 'goalsCreated'
  | 'savings'
  | 'totalSavedCents'
  | 'halfGoals'
  | 'goalsDone'
  | 'goalsEarly'
  | 'savingStreak'
  | 'leftoversSaved'
  | 'cushionMonths'
  | 'cardsOnTimeStreak'
  | 'cardsPaidStreak'
  | 'cardsLowUseStreak'
  | 'msiDone'
  | 'loansDone'
  | 'debtFree'
  | 'movements'
  | 'dayStreak';

export interface AchievementDef {
  key: string;
  group: AchievementGroup;
  tier: MedalTier;
  title: string;
  /** Qué hay que hacer para ganarlo, en palabras de todos los días. */
  how: string;
  /** Nombre de SF Symbol (la UI lo traduce con `toIconName`). */
  icon: string;
  metric: AchievementMetric;
  /** Cuánto hay que juntar de `metric`. */
  target: number;
}

export const GOOD_SCORE = 70; // "Vas bien" o mejor
export const EXCELLENT_SCORE = 85; // "Excelente"
export const CAREFUL_SCORE = 55; // "Con cuidado" o peor = abajo de esto
/** "Ahorrador en serio": guardar al menos este % de lo que ganaste en el periodo. */
export const SAVE_RATE_PCT = 20;
/** Uso de la línea de crédito que se considera sano. */
export const LOW_USE = 0.3;
/** Periodos hacia atrás que se revisan para la racha de ahorro (un año en semanas). */
export const HISTORY_LIMIT = 52;
/**
 * Periodos hacia atrás que se califican completos (¿Cómo vas?, tarjetas…). Es lo caro: basta con uno más
 * que la racha más larga de esas medidas (12), porque lo ganado se guarda y no se vuelve a calcular.
 */
export const RECORD_WINDOW = 13;

type Def = Omit<AchievementDef, 'group'>;
const group = (g: AchievementGroup, defs: Def[]): AchievementDef[] => defs.map((d) => ({ ...d, group: g }));
const PERIODS_GOOD = 'periodos seguidos en "Vas bien" o mejor';
const NOT_OVER = 'sin pasarte de lo que tenías para gastar';

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  ...group('health', [
    { key: 'good_1', tier: 'bronze', title: 'Buen comienzo', how: 'Termina un periodo en "Vas bien" o mejor.', icon: 'star.fill', metric: 'goodStreak', target: 1 },
    { key: 'good_3', tier: 'silver', title: 'Racha verde', how: `Termina 3 ${PERIODS_GOOD}.`, icon: 'flame.fill', metric: 'goodStreak', target: 3 },
    { key: 'good_6', tier: 'gold', title: 'Imparable', how: `Termina 6 ${PERIODS_GOOD}.`, icon: 'bolt.fill', metric: 'goodStreak', target: 6 },
    { key: 'good_12', tier: 'emerald', title: 'Leyenda verde', how: `Termina 12 ${PERIODS_GOOD}.`, icon: 'leaf.fill', metric: 'goodStreak', target: 12 },
    { key: 'excellent_1', tier: 'silver', title: 'Excelente', how: 'Termina un periodo en "Excelente".', icon: 'checkmark.seal.fill', metric: 'excellentStreak', target: 1 },
    { key: 'excellent_3', tier: 'gold', title: 'Maestro del dinero', how: 'Termina 3 periodos seguidos en "Excelente".', icon: 'crown.fill', metric: 'excellentStreak', target: 3 },
    { key: 'excellent_6', tier: 'emerald', title: 'Intocable', how: 'Termina 6 periodos seguidos en "Excelente".', icon: 'sparkles', metric: 'excellentStreak', target: 6 },
    {
      key: 'comeback',
      tier: 'silver',
      title: 'De regreso',
      how: 'Pasa de "Con cuidado" o peor a "Vas bien" de un periodo al siguiente.',
      icon: 'chart.line.uptrend.xyaxis',
      metric: 'comebacks',
      target: 1,
    },
    { key: 'plan_1', tier: 'bronze', title: 'Dentro del plan', how: `Termina un periodo ${NOT_OVER}.`, icon: 'checkmark.circle.fill', metric: 'withinPlanStreak', target: 1 },
    { key: 'plan_4', tier: 'silver', title: 'Disciplina', how: `Pasa 4 periodos seguidos ${NOT_OVER}.`, icon: 'target', metric: 'withinPlanStreak', target: 4 },
    { key: 'plan_12', tier: 'gold', title: 'Control total', how: `Pasa 12 periodos seguidos ${NOT_OVER}.`, icon: 'scope', metric: 'withinPlanStreak', target: 12 },
    {
      key: 'flow_3',
      tier: 'bronze',
      title: 'Te sobra',
      how: 'Gasta menos de lo que ganas 3 periodos seguidos.',
      icon: 'arrow.up.circle.fill',
      metric: 'positiveFlowStreak',
      target: 3,
    },
    {
      key: 'flow_12',
      tier: 'gold',
      title: 'Siempre en positivo',
      how: 'Gasta menos de lo que ganas 12 periodos seguidos.',
      icon: 'plus.circle.fill',
      metric: 'positiveFlowStreak',
      target: 12,
    },
    {
      key: 'save20_1',
      tier: 'silver',
      title: 'Ahorrador en serio',
      how: `Guarda en tus metas al menos ${SAVE_RATE_PCT}% de lo que ganaste en un periodo.`,
      icon: 'percent',
      metric: 'save20Streak',
      target: 1,
    },
    {
      key: 'save20_3',
      tier: 'gold',
      title: 'Hábito de oro',
      how: `Guarda al menos ${SAVE_RATE_PCT}% de lo que ganas 3 periodos seguidos.`,
      icon: 'medal.fill',
      metric: 'save20Streak',
      target: 3,
    },
  ]),
  ...group('goals', [
    { key: 'goal_created', tier: 'bronze', title: 'Soñar en grande', how: 'Crea tu primera meta.', icon: 'flag.fill', metric: 'goalsCreated', target: 1 },
    { key: 'first_saving', tier: 'bronze', title: 'Primer guardadito', how: 'Guarda dinero en una meta por primera vez.', icon: 'banknote.fill', metric: 'savings', target: 1 },
    {
      key: 'saved_1k',
      tier: 'bronze',
      title: 'Mil pesos guardados',
      how: 'Junta $1,000 en tus metas.',
      icon: 'dollarsign.circle.fill',
      metric: 'totalSavedCents',
      target: 100_000,
    },
    {
      key: 'saved_10k',
      tier: 'silver',
      title: 'Diez mil guardados',
      how: 'Junta $10,000 en tus metas.',
      icon: 'dollarsign.circle.fill',
      metric: 'totalSavedCents',
      target: 1_000_000,
    },
    {
      key: 'saved_50k',
      tier: 'gold',
      title: 'Cincuenta mil guardados',
      how: 'Junta $50,000 en tus metas.',
      icon: 'dollarsign.circle.fill',
      metric: 'totalSavedCents',
      target: 5_000_000,
    },
    {
      key: 'saved_100k',
      tier: 'emerald',
      title: 'Cien mil guardados',
      how: 'Junta $100,000 en tus metas.',
      icon: 'dollarsign.circle.fill',
      metric: 'totalSavedCents',
      target: 10_000_000,
    },
    { key: 'goal_half', tier: 'bronze', title: 'A la mitad', how: 'Lleva una meta al 50%.', icon: 'flag.fill', metric: 'halfGoals', target: 1 },
    { key: 'goal_done_1', tier: 'gold', title: '¡Lo lograste!', how: 'Cumple una meta.', icon: 'flag.checkered', metric: 'goalsDone', target: 1 },
    { key: 'goal_early', tier: 'gold', title: 'Antes de tiempo', how: 'Cumple una meta antes de su fecha límite.', icon: 'alarm.fill', metric: 'goalsEarly', target: 1 },
    { key: 'goal_done_3', tier: 'gold', title: 'Coleccionista de metas', how: 'Cumple 3 metas.', icon: 'trophy.fill', metric: 'goalsDone', target: 3 },
    { key: 'goal_done_5', tier: 'emerald', title: 'Cumple sueños', how: 'Cumple 5 metas.', icon: 'trophy.fill', metric: 'goalsDone', target: 5 },
    { key: 'saving_4', tier: 'silver', title: 'Constancia', how: 'Guarda en tus metas 4 periodos seguidos.', icon: 'calendar', metric: 'savingStreak', target: 4 },
    { key: 'saving_12', tier: 'gold', title: 'Ahorro en automático', how: 'Guarda en tus metas 12 periodos seguidos.', icon: 'calendar', metric: 'savingStreak', target: 12 },
    { key: 'saving_26', tier: 'emerald', title: 'Inquebrantable', how: 'Guarda en tus metas 26 periodos seguidos.', icon: 'calendar', metric: 'savingStreak', target: 26 },
    {
      key: 'leftover_1',
      tier: 'bronze',
      title: 'Nada se desperdicia',
      how: 'Manda lo que te sobró al ahorro cuando termine un periodo.',
      icon: 'arrow.down.circle.fill',
      metric: 'leftoversSaved',
      target: 1,
    },
    {
      key: 'leftover_5',
      tier: 'silver',
      title: 'Cazador de sobrantes',
      how: 'Manda lo que te sobró al ahorro 5 veces.',
      icon: 'arrow.down.circle.fill',
      metric: 'leftoversSaved',
      target: 5,
    },
    {
      key: 'cushion_1',
      tier: 'silver',
      title: 'Colchón de un mes',
      how: 'Junta, entre tus metas y tus cuentas, lo de un mes de pagos fijos (tu fondo de emergencia).',
      icon: 'shield.fill',
      metric: 'cushionMonths',
      target: 1,
    },
    { key: 'cushion_3', tier: 'gold', title: 'Colchón de 3 meses', how: 'Junta lo de 3 meses de pagos fijos.', icon: 'shield.fill', metric: 'cushionMonths', target: 3 },
    { key: 'cushion_6', tier: 'emerald', title: 'A prueba de imprevistos', how: 'Junta lo de 6 meses de pagos fijos.', icon: 'shield.fill', metric: 'cushionMonths', target: 6 },
  ]),
  ...group('debts', [
    {
      key: 'cards_ontime_3',
      tier: 'silver',
      title: 'Tarjetas al día',
      how: 'Pasa 3 periodos seguidos sin que se te pase un pago de tarjeta.',
      icon: 'creditcard.fill',
      metric: 'cardsOnTimeStreak',
      target: 3,
    },
    {
      key: 'cards_ontime_6',
      tier: 'gold',
      title: 'Pagador puntual',
      how: 'Pasa 6 periodos seguidos sin que se te pase un pago de tarjeta.',
      icon: 'creditcard.fill',
      metric: 'cardsOnTimeStreak',
      target: 6,
    },
    {
      key: 'cards_ontime_12',
      tier: 'emerald',
      title: 'Historial impecable',
      how: 'Pasa 12 periodos seguidos sin que se te pase un pago de tarjeta.',
      icon: 'creditcard.fill',
      metric: 'cardsOnTimeStreak',
      target: 12,
    },
    {
      key: 'cards_paid_1',
      tier: 'silver',
      title: 'Tarjetas en ceros',
      how: 'Termina un periodo sin nada pendiente por pagar en tus tarjetas.',
      icon: 'checkmark.seal.fill',
      metric: 'cardsPaidStreak',
      target: 1,
    },
    {
      key: 'cards_paid_3',
      tier: 'gold',
      title: 'Cero intereses',
      how: 'Termina 3 periodos seguidos sin nada pendiente en tus tarjetas.',
      icon: 'checkmark.seal.fill',
      metric: 'cardsPaidStreak',
      target: 3,
    },
    {
      key: 'low_use_1',
      tier: 'bronze',
      title: 'Uso responsable',
      how: 'Termina un periodo usando 30% o menos del límite de tus tarjetas.',
      icon: 'gauge.with.dots.needle.33percent',
      metric: 'cardsLowUseStreak',
      target: 1,
    },
    {
      key: 'low_use_6',
      tier: 'gold',
      title: 'Crédito sano',
      how: 'Usa 30% o menos del límite de tus tarjetas 6 periodos seguidos.',
      icon: 'gauge.with.dots.needle.33percent',
      metric: 'cardsLowUseStreak',
      target: 6,
    },
    {
      key: 'msi_done',
      tier: 'silver',
      title: 'Adiós meses sin intereses',
      how: 'Termina de pagar una compra a meses sin intereses.',
      icon: 'cart.fill',
      metric: 'msiDone',
      target: 1,
    },
    { key: 'loan_done', tier: 'gold', title: 'Préstamo terminado', how: 'Termina de pagar un préstamo.', icon: 'building.columns.fill', metric: 'loansDone', target: 1 },
    {
      key: 'debt_free',
      tier: 'emerald',
      title: 'Libre de deudas',
      how: 'Termina de pagar tus préstamos y meses sin intereses y deja tus tarjetas en ceros.',
      icon: 'party.popper.fill',
      metric: 'debtFree',
      target: 1,
    },
  ]),
  ...group('habits', [
    { key: 'moves_1', tier: 'bronze', title: 'Primer registro', how: 'Anota tu primer movimiento.', icon: 'pencil', metric: 'movements', target: 1 },
    { key: 'moves_50', tier: 'bronze', title: 'Buen hábito', how: 'Anota 50 movimientos.', icon: 'list.bullet.rectangle', metric: 'movements', target: 50 },
    { key: 'moves_250', tier: 'silver', title: 'Anotador experto', how: 'Anota 250 movimientos.', icon: 'list.bullet.rectangle', metric: 'movements', target: 250 },
    { key: 'moves_1000', tier: 'gold', title: 'Nada se escapa', how: 'Anota 1,000 movimientos.', icon: 'list.bullet.rectangle', metric: 'movements', target: 1000 },
    { key: 'days_7', tier: 'bronze', title: 'Una semana anotando', how: 'Anota algo 7 días seguidos.', icon: 'calendar', metric: 'dayStreak', target: 7 },
    { key: 'days_30', tier: 'silver', title: 'Un mes anotando', how: 'Anota algo 30 días seguidos.', icon: 'calendar', metric: 'dayStreak', target: 30 },
    { key: 'days_100', tier: 'gold', title: 'Cien días anotando', how: 'Anota algo 100 días seguidos.', icon: 'calendar', metric: 'dayStreak', target: 100 },
  ]),
];

export const TOTAL_POINTS = sum(ACHIEVEMENTS.map((a) => TIER_POINTS[a.tier]));

// ---------- Historial de periodos ----------

/** Cómo terminó un periodo ya cerrado. */
export interface PeriodRecord {
  range: DateRange;
  score: number;
  /** No gastó más de lo que tenía para gastar (y sí tenía algo). */
  withinPlan: boolean;
  /** Gastó menos de lo que ganó (y ganó algo). */
  positiveFlow: boolean;
  /** Guardó en metas al menos `SAVE_RATE_PCT`% de lo que ganó. */
  savedRate: boolean;
  /** Las siguientes son null si no tiene tarjetas. */
  cardsOnTime: boolean | null;
  cardsPaid: boolean | null;
  cardsLowUse: boolean | null;
}

/** Primer día con movimientos: antes de eso no hay periodos que revisar. */
function firstUse(txs: Transaction[]): ISODate | null {
  return txs.reduce<ISODate | null>((min, t) => (min === null || t.date < min ? t.date : min), null);
}

/** Periodos ya terminados desde que usas la app (máximo `HISTORY_LIMIT`), del más viejo al más nuevo. */
export function closedPeriods(state: FinanceState, today: ISODate): DateRange[] {
  const first = firstUse(state.transactions);
  if (!first) return [];
  const out: DateRange[] = [];
  let r = shiftPeriod(periodOf(today, state.settings), -1, state.settings);
  while (r.end >= first && out.length < HISTORY_LIMIT) {
    out.unshift(r);
    r = shiftPeriod(r, -1, state.settings);
  }
  return out;
}

function cardFlags(state: FinanceState, day: ISODate) {
  if (!state.cards.length) return { cardsOnTime: null, cardsPaid: null, cardsLowUse: null };
  const st = state.cards.map((c) => cardStatusIn(c, state, day));
  return {
    cardsOnTime: st.every((s) => s.state !== 'overdue'),
    cardsPaid: st.every((s) => s.pendingToPayCents <= 0),
    cardsLowUse: st.every((s) => s.utilization <= LOW_USE),
  };
}

export function periodRecord(state: FinanceState, range: DateRange): PeriodRecord {
  const b = computeBudget(state, range, range.end);
  const totals = periodTotals(state.transactions, range, state);
  const income = Math.max(totals.incomeCents, b.incomeCents);
  return {
    range,
    score: healthScore(state, range, range.end).score,
    withinPlan: b.free.allocatedCents > 0 && b.freeAvailableCents >= 0,
    positiveFlow: income > 0 && totals.expenseCents < income,
    savedRate: income > 0 && savedInRange(state.transactions, range) * 100 >= income * SAVE_RATE_PCT,
    ...cardFlags(state, range.end),
  };
}

/** Racha más larga de `true` seguidos (null cuenta como "no"). */
export function longestStreak(flags: (boolean | null)[]): number {
  let best = 0;
  let run = 0;
  for (const f of flags) {
    run = f === true ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Racha más larga de días seguidos con al menos un movimiento. */
export function longestDayStreak(txs: Pick<Transaction, 'date'>[]): number {
  const days = [...new Set(txs.map((t) => t.date))].sort();
  return longestStreak(days.map((d, i) => i > 0 && addDays(days[i - 1], 1) === d)) + (days.length ? 1 : 0);
}

/**
 * Día en que lo guardado en la meta llegó al objetivo (null si nunca llegó o si ya estaba
 * completa al crearla).
 */
export function goalReachedOn(goal: Goal, txs: Transaction[]): ISODate | null {
  if (goal.targetCents <= 0 || goal.initialCents >= goal.targetCents) return null;
  const mine = txs.filter((t) => t.goalId === goal.id && (t.type === 'saving' || t.type === 'goal_withdrawal')).sort((a, b) => a.date.localeCompare(b.date));
  let saved = goal.initialCents;
  for (const t of mine) {
    saved += t.type === 'saving' ? t.amountCents : -t.amountCents;
    if (saved >= goal.targetCents) return t.date;
  }
  return null;
}

// ---------- Medidas ----------

export type AchievementCounts = Record<AchievementMetric, number>;

function historyCounts(records: PeriodRecord[]) {
  const scores = records.map((r) => r.score);
  return {
    goodStreak: longestStreak(scores.map((s) => s >= GOOD_SCORE)),
    excellentStreak: longestStreak(scores.map((s) => s >= EXCELLENT_SCORE)),
    comebacks: scores.filter((s, i) => i > 0 && scores[i - 1] < CAREFUL_SCORE && s >= GOOD_SCORE).length,
    withinPlanStreak: longestStreak(records.map((r) => r.withinPlan)),
    positiveFlowStreak: longestStreak(records.map((r) => r.positiveFlow)),
    save20Streak: longestStreak(records.map((r) => r.savedRate)),
    cardsOnTimeStreak: longestStreak(records.map((r) => r.cardsOnTime)),
    cardsPaidStreak: longestStreak(records.map((r) => r.cardsPaid)),
    cardsLowUseStreak: longestStreak(records.map((r) => r.cardsLowUse)),
  };
}

const savedInGoals = (state: FinanceState) => sum(state.goals.map((g) => Math.max(0, goalSaved(g, state.transactions))));

/** Meses de pagos fijos que cubre lo que tienes en metas y cuentas (0 si no tienes pagos fijos). */
export function cushionMonths(state: FinanceState, today: ISODate): number {
  const monthly = { period: 'monthly' as const, weekStartsOn: state.settings.weekStartsOn };
  const fixedPerMonth = fixedReserveForPeriod(allFixedExpenses(state), periodOf(today, monthly), monthly);
  if (fixedPerMonth <= 0) return 0;
  const inAccounts = sum(accountBalances(state.accounts, state.transactions).map((a) => Math.max(0, a.balanceCents)));
  return (savedInGoals(state) + inAccounts) / fixedPerMonth;
}

function goalCounts(state: FinanceState, today: ISODate, periods: DateRange[]) {
  const progress = state.goals.map((g) => ({ g, pct: goalProgress(state, g, today).pct, reached: goalReachedOn(g, state.transactions) }));
  const done = progress.filter((x) => x.pct >= 1 || x.reached !== null);
  // La racha de ahorro también cuenta el periodo en curso si ya guardaste en él.
  const saved = [...periods, periodOf(today, state.settings)].map((r) => savedInRange(state.transactions, r) > 0);
  return {
    goalsCreated: state.goals.length,
    savings: state.transactions.filter((t) => t.type === 'saving' && t.goalId).length,
    totalSavedCents: savedInGoals(state),
    halfGoals: progress.filter((x) => x.pct >= 0.5 || x.reached !== null).length,
    goalsDone: done.length,
    goalsEarly: progress.filter((x) => x.reached !== null && x.g.deadline !== undefined && x.reached <= x.g.deadline).length,
    savingStreak: longestStreak(saved),
    leftoversSaved: state.periodCloses.filter((c) => c.destination === 'savings').length,
    cushionMonths: cushionMonths(state, today),
  };
}

function debtCounts(state: FinanceState, today: ISODate, last: PeriodRecord | undefined) {
  const msiDone = state.msiPlans.filter((p) => msiRemaining(p, today).count === 0).length;
  const loansDone = state.loans.filter((l) => loanStatus(l, today).paymentsLeft === 0).length;
  const hadDebt = state.msiPlans.length + state.loans.length + state.cards.length > 0;
  // Las tarjetas se revisan al cierre del último periodo (si tiene tarjetas y aún no cierra ninguno, no cuenta).
  const cardsClear = state.cards.length === 0 || last?.cardsPaid === true;
  const free = hadDebt && msiDone === state.msiPlans.length && loansDone === state.loans.length && cardsClear;
  return { msiDone, loansDone, debtFree: free ? 1 : 0 };
}

/** Cuánto llevas de cada medida según tus datos de hoy. */
export function achievementCounts(state: FinanceState, today: ISODate): AchievementCounts {
  const periods = closedPeriods(state, today);
  const records = periods.slice(-RECORD_WINDOW).map((r) => periodRecord(state, r));
  return {
    ...historyCounts(records),
    ...goalCounts(state, today, periods),
    ...debtCounts(state, today, records[records.length - 1]),
    movements: state.transactions.length,
    dayStreak: longestDayStreak([...state.transactions, ...state.noSpendDays.map((date) => ({ date }))]),
  };
}

// ---------- Resultado ----------

export interface AchievementStatus {
  def: AchievementDef;
  unlocked: boolean;
  unlockedAt?: ISODate;
  /** Lo que llevas, de 0 a `def.target`. */
  current: number;
}

export interface AchievementsResult {
  list: AchievementStatus[];
  /** Ganados con tus datos de hoy que todavía no estaban guardados: hay que guardarlos y festejar. */
  newlyUnlocked: AchievementDef[];
  unlockedCount: number;
  points: number;
}

/** Junta lo guardado con lo que dicen tus datos de hoy. Lo guardado nunca se pierde. */
export function evaluateAchievements(state: FinanceState, today: ISODate): AchievementsResult {
  const counts = achievementCounts(state, today);
  const savedAt = new Map(state.achievements.map((u) => [u.key, u.unlockedAt]));
  const newlyUnlocked: AchievementDef[] = [];
  const list = ACHIEVEMENTS.map((def) => {
    const at = savedAt.get(def.key);
    const earned = counts[def.metric] >= def.target;
    if (earned && !at) newlyUnlocked.push(def);
    const unlocked = Boolean(at) || earned;
    return { def, unlocked, unlockedAt: at ?? (earned ? today : undefined), current: unlocked ? def.target : Math.min(counts[def.metric], def.target) };
  });
  const won = list.filter((s) => s.unlocked);
  return { list, newlyUnlocked, unlockedCount: won.length, points: sum(won.map((s) => TIER_POINTS[s.def.tier])) };
}

/** Avance en palabras: "4 de 6", "$650 de $1,000" o "0.4 de 1 mes". */
export function progressText(s: AchievementStatus): string {
  const { metric, target } = s.def;
  if (metric === 'totalSavedCents') return `${formatMXN(s.current)} de ${formatMXN(target)}`;
  if (metric === 'cushionMonths') return `${(Math.floor(s.current * 10) / 10).toString()} de ${target} ${target === 1 ? 'mes' : 'meses'}`;
  return `${Math.floor(s.current)} de ${target}`;
}

/** Texto del aviso al ganar uno o varios logros. */
export function unlockMessage(defs: AchievementDef[]): string {
  if (defs.length === 1) return `¡Ganaste un logro! ${defs[0].title} (${TIER_LABEL[defs[0].tier]}, +${TIER_POINTS[defs[0].tier]} puntos)`;
  return `¡Ganaste ${defs.length} logros! +${sum(defs.map((d) => TIER_POINTS[d.tier]))} puntos`;
}
