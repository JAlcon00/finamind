/** FM-22 (RF-72): reglas puras del bloqueo de la app. */

/** Largos de código permitidos: 4 (rápido) o 6 dígitos (más seguro). */
export const PIN_LENGTHS = [4, 6] as const;
export type PinLength = (typeof PIN_LENGTHS)[number];
export const DEFAULT_PIN_LENGTH: PinLength = 4;

/** Intentos libres antes de la primera espera. */
export const MAX_ATTEMPTS = 5;
/** Esperas crecientes: el primer bloqueo dura 30 s y cada fallo extra sube un escalón (tope 1 h). */
export const LOCKOUT_STEPS_MS = [30_000, 60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000] as const;
export const LOCKOUT_MS = LOCKOUT_STEPS_MS[0];
/** Si la app vuelve antes de este tiempo en segundo plano, no se vuelve a bloquear. */
export const LOCK_GRACE_MS = 15_000;

export function isPinLength(n: unknown): n is PinLength {
  return PIN_LENGTHS.includes(n as PinLength);
}

export type PinProblem = 'length' | 'repeated' | 'sequence';

/** Por qué un código nuevo no sirve (null si sirve): largo, un solo dígito repetido o escalera (1234, 9876). */
export function pinProblem(pin: string, length: PinLength = DEFAULT_PIN_LENGTH): PinProblem | null {
  if (pin.length !== length || !/^\d+$/.test(pin)) return 'length';
  if (/^(\d)\1+$/.test(pin)) return 'repeated';
  const steps = new Set(Array.from(pin.slice(1), (d, i) => (Number(d) - Number(pin[i]) + 10) % 10));
  if (steps.size === 1 && (steps.has(1) || steps.has(9))) return 'sequence';
  return null;
}

export function isValidPin(pin: string, length: PinLength = DEFAULT_PIN_LENGTH): boolean {
  return pinProblem(pin, length) === null;
}

export function shouldLock(enabled: boolean, backgroundedAt: number | null, now: number): boolean {
  if (!enabled) return false;
  if (backgroundedAt === null) return true;
  return now - backgroundedAt >= LOCK_GRACE_MS;
}

/** Intentos fallidos seguidos (no se reinician al cerrar la app: se guardan en el llavero). */
export interface AttemptState {
  failures: number;
  lockedUntil: number | null;
}

export const NO_ATTEMPTS: AttemptState = { failures: 0, lockedUntil: null };

/** Cuánto se espera después de `failures` fallos seguidos (0 si todavía hay intentos libres). */
export function lockoutFor(failures: number): number {
  if (failures < MAX_ATTEMPTS) return 0;
  return LOCKOUT_STEPS_MS[Math.min(failures - MAX_ATTEMPTS, LOCKOUT_STEPS_MS.length - 1)];
}

/** Registra un intento de código. Desde el fallo número MAX_ATTEMPTS cada fallo obliga a esperar, cada vez más. */
export function registerAttempt(state: AttemptState, ok: boolean, now: number): AttemptState {
  if (ok) return NO_ATTEMPTS;
  const failures = state.failures + 1;
  const wait = lockoutFor(failures);
  return { failures, lockedUntil: wait ? now + wait : null };
}

/** Segundos que faltan para poder intentar de nuevo (0 si ya se puede). Si el reloj se atrasó, no espera más que el escalón más largo. */
export function waitSeconds(state: AttemptState, now: number): number {
  if (state.lockedUntil === null) return 0;
  const left = Math.min(state.lockedUntil - now, LOCKOUT_STEPS_MS[LOCKOUT_STEPS_MS.length - 1]);
  return Math.max(0, Math.ceil(left / 1000));
}

/** Lee los intentos guardados; si el dato está dañado, empieza sin intentos. */
export function parseAttempts(raw: string | null): AttemptState {
  if (!raw) return NO_ATTEMPTS;
  try {
    const v = JSON.parse(raw) as Partial<AttemptState>;
    const failures = Number.isInteger(v.failures) && (v.failures as number) > 0 ? (v.failures as number) : 0;
    const lockedUntil = typeof v.lockedUntil === 'number' && Number.isFinite(v.lockedUntil) ? v.lockedUntil : null;
    return { failures, lockedUntil };
  } catch {
    return NO_ATTEMPTS;
  }
}

/** Texto corto de la espera: "45 s", "5 min", "1 h". */
export function waitLabel(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const min = Math.ceil(seconds / 60);
  return min < 60 ? `${min} min` : `${Math.ceil(min / 60)} h`;
}
