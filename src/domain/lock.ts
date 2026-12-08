/** FM-22 (RF-72): reglas puras del bloqueo de la app. */

export const PIN_LENGTH = 4;
export const MAX_ATTEMPTS = 5;
export const LOCKOUT_MS = 30_000;
/** Si la app vuelve antes de este tiempo en segundo plano, no se vuelve a bloquear. */
export const LOCK_GRACE_MS = 15_000;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin) && !/^(\d)\1+$/.test(pin);
}

export function shouldLock(enabled: boolean, backgroundedAt: number | null, now: number): boolean {
  if (!enabled) return false;
  if (backgroundedAt === null) return true;
  return now - backgroundedAt >= LOCK_GRACE_MS;
}

export interface AttemptState {
  failures: number;
  lockedUntil: number | null;
}

export const NO_ATTEMPTS: AttemptState = { failures: 0, lockedUntil: null };

/** Registra un intento de código; tras MAX_ATTEMPTS fallos espera LOCKOUT_MS. */
export function registerAttempt(state: AttemptState, ok: boolean, now: number): AttemptState {
  if (ok) return NO_ATTEMPTS;
  const failures = state.failures + 1;
  return failures >= MAX_ATTEMPTS ? { failures: 0, lockedUntil: now + LOCKOUT_MS } : { failures, lockedUntil: null };
}

/** Segundos que faltan para poder intentar de nuevo (0 si ya se puede). */
export function waitSeconds(state: AttemptState, now: number): number {
  return state.lockedUntil === null ? 0 : Math.max(0, Math.ceil((state.lockedUntil - now) / 1000));
}
