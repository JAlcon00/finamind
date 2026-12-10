/**
 * FM-43: racha de días anotando y recordatorios diarios al estilo Duolingo.
 *
 * Un día "cuenta" si anotaste al menos un movimiento con esa fecha o tocaste "Hoy no gasté nada".
 * Los avisos solo insisten cuando no has anotado y tu "¿Cómo vas?" está en "Con cuidado" o peor
 * (decisión de Jesús, 2026-12-09): a quien va bien no se le molesta.
 */
import { addDays, daysBetween } from './dates';
import { healthScore, type HealthLevel } from './health';
import { periodOf, thisPeriod } from './period';
import type { FinanceState, ISODate } from './types';

/** Desde "Con cuidado" (55-69) hacia abajo se insiste. */
export const NUDGE_MAX_SCORE = 70;
/** Días seguidos sin anotar con aviso diario; después baja a uno cada `NUDGE_SPACING` días. */
export const NUDGE_DAILY_DAYS = 3;
export const NUDGE_SPACING = 3;
/** Después de estos días sin anotar ya no se avisa (hasta que vuelvas a abrir la app y anotes). */
export const NUDGE_STOP_AFTER = 14;
/** Desde esta racha el aviso habla de "tu racha está en peligro". */
export const STREAK_AT_RISK_MIN = 3;

/** Días distintos en los que anotaste algo (o marcaste que no gastaste), hasta hoy, ordenados. */
export function loggedDays(state: Pick<FinanceState, 'transactions' | 'noSpendDays'>, today?: ISODate): ISODate[] {
  const all = new Set<ISODate>([...state.transactions.map((t) => t.date), ...state.noSpendDays]);
  return [...all].filter((d) => !today || d <= today).sort();
}

/** Días seguidos que terminan en `day` (0 si ese día no cuenta). */
function streakEndingOn(days: ISODate[], day: ISODate): number {
  const set = new Set(days);
  let n = 0;
  for (let d = day; set.has(d); d = addDays(d, -1)) n++;
  return n;
}

export interface DayStreak {
  /** Días seguidos que siguen vivos: terminan hoy, o ayer si hoy aún no anotas. */
  current: number;
  /** ¿Ya anotaste algo hoy? */
  loggedToday: boolean;
  /** Último día que anotaste (undefined si nunca). */
  lastDay?: ISODate;
}

export function dayStreak(state: Pick<FinanceState, 'transactions' | 'noSpendDays'>, today: ISODate): DayStreak {
  const days = loggedDays(state, today);
  const lastDay = days[days.length - 1];
  const loggedToday = lastDay === today;
  const current = loggedToday ? streakEndingOn(days, today) : streakEndingOn(days, addDays(today, -1));
  return { current, loggedToday, lastDay };
}

/** ¿El "¿Cómo vas?" de hoy pide insistir? */
export function shouldInsist(level: Pick<HealthLevel, 'min'>): boolean {
  return level.min < NUDGE_MAX_SCORE;
}

export interface Nudge {
  date: ISODate;
  title: string;
  body: string;
}

/**
 * Texto según cuántos días llevas sin anotar en ese momento.
 * `levelText` vacío = no decir cómo vas (S7: el aviso se ve con el iPhone bloqueado).
 */
export function nudgeText(gap: number, streak: number, levelText: string, periodWord: string): { title: string; body: string } {
  const quick = 'Anotar toma 10 segundos. Si no gastaste, toca «Hoy no gasté nada».';
  if (gap <= 1) {
    if (streak >= STREAK_AT_RISK_MIN) {
      return { title: `🔥 Tu racha de ${streak} días está en peligro`, body: `Se pierde hoy a medianoche. ${quick}` };
    }
    const how = levelText ? `${periodWord[0].toUpperCase()}${periodWord.slice(1)} vas «${levelText}». ` : '';
    return { title: '¿Ya anotaste tus gastos de hoy?', body: `${how}${quick}` };
  }
  if (gap === 2) {
    if (streak >= STREAK_AT_RISK_MIN) {
      return { title: `Se acabó tu racha de ${streak} días`, body: 'Empieza otra hoy: anota aunque sea un gasto.' };
    }
    return { title: 'Ayer no anotaste nada', body: `Ponte al día ahora para saber cuánto te queda. ${quick}` };
  }
  if (gap === 3) return { title: '¿Todo bien?', body: 'Llevas 3 días sin anotar. Ponerte al día toma un minuto.' };
  return { title: 'Tus cuentas te esperan', body: `Llevas ${gap} días sin anotar. Anota lo que recuerdes y vuelve a saber cuánto te queda.` };
}

/** ¿Toca aviso cuando llevas `gap` días sin anotar? Diario los primeros días, luego espaciado, luego nada. */
export function nudgeDue(gap: number): boolean {
  if (gap < 1 || gap > NUDGE_STOP_AFTER) return false;
  if (gap <= NUDGE_DAILY_DAYS) return true;
  return (gap - NUDGE_DAILY_DAYS) % NUDGE_SPACING === 0;
}

/**
 * Avisos a programar desde hoy, suponiendo que no vuelves a anotar (cada vez que anotas se
 * vuelven a calcular). Vacío si ese día ya anotaste o si tus finanzas van bien.
 * Con `hideStatus` el texto no dice cómo vas (S7).
 */
export function nudgePlan(state: FinanceState, today: ISODate, hideStatus = false): Nudge[] {
  const level = healthScore(state, periodOf(today, state.settings), today).level;
  if (!shouldInsist(level)) return [];
  const { lastDay } = dayStreak(state, today);
  // Si nunca has anotado, se cuenta como si lo hubieras hecho ayer: el primer aviso es el amable.
  const from = lastDay ?? addDays(today, -1);
  const days = loggedDays(state, today);
  const streak = streakEndingOn(days, from);
  const periodWord = thisPeriod(state.settings.period);
  const out: Nudge[] = [];
  for (let k = 0; k <= NUDGE_STOP_AFTER; k++) {
    const date = addDays(today, k);
    const gap = daysBetween(from, date);
    if (!nudgeDue(gap)) continue;
    out.push({ date, ...nudgeText(gap, streak, hideStatus ? '' : level.text, periodWord) });
  }
  return out;
}
