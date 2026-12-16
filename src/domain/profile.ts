import { fixedSource } from './fixed-expenses';
import type { FinanceState } from './types';

/**
 * FM-54: lo que el onboarding ya no pregunta y se completa después desde el Inicio, una cosa a la vez.
 * Orden: lo que más cambia tus cifras primero (tarjetas y pagos fijos), luego cuentas y metas.
 */
export type ProfileTask = 'cards' | 'fixed' | 'accounts' | 'goals';

export const PROFILE_TASKS: ProfileTask[] = ['cards', 'fixed', 'accounts', 'goals'];

/** Una tarea está hecha cuando ya hay datos de ese tipo (una sola cuenta es la que crea el onboarding). */
export function isProfileTaskDone(task: ProfileTask, state: Pick<FinanceState, 'cards' | 'fixedExpenses' | 'accounts' | 'goals'>): boolean {
  if (task === 'cards') return state.cards.length > 0;
  if (task === 'fixed') return state.fixedExpenses.some((f) => fixedSource(f) === 'expense');
  if (task === 'accounts') return state.accounts.length > 1;
  return state.goals.length > 0;
}

/** La siguiente tarea que falta y no descartaste, o null si ya no hay nada que sugerir. */
export function nextProfileTask(state: Pick<FinanceState, 'cards' | 'fixedExpenses' | 'accounts' | 'goals'>, dismissed: readonly string[]): ProfileTask | null {
  return PROFILE_TASKS.find((t) => !dismissed.includes(t) && !isProfileTaskDone(t, state)) ?? null;
}
