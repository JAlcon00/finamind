import {
  DEFAULT_PIN_LENGTH,
  isPinLength,
  isValidPin,
  LOCK_GRACE_MS,
  LOCKOUT_MS,
  LOCKOUT_STEPS_MS,
  lockoutFor,
  MAX_ATTEMPTS,
  NO_ATTEMPTS,
  parseAttempts,
  pinProblem,
  registerAttempt,
  shouldLock,
  waitLabel,
  waitSeconds,
  type AttemptState,
} from '../lock';

const fail = (s: AttemptState, n: number, now = 0) => {
  for (let i = 0; i < n; i++) s = registerAttempt(s, false, now);
  return s;
};

describe('bloqueo (FM-22)', () => {
  it('valida códigos de 4 dígitos que no sean repetidos ni escalera', () => {
    expect(DEFAULT_PIN_LENGTH).toBe(4);
    expect(isValidPin('2580')).toBe(true);
    expect(pinProblem('1111')).toBe('repeated');
    expect(pinProblem('123')).toBe('length');
    expect(pinProblem('12a4')).toBe('length');
    expect(pinProblem('1234')).toBe('sequence');
    expect(pinProblem('4321')).toBe('sequence');
    expect(pinProblem('8901')).toBe('sequence');
    expect(pinProblem('1357')).toBeNull();
  });

  it('acepta códigos de 6 dígitos (S8)', () => {
    expect(isPinLength(4)).toBe(true);
    expect(isPinLength(6)).toBe(true);
    expect(isPinLength(5)).toBe(false);
    expect(isPinLength('6')).toBe(false);
    expect(isValidPin('258046', 6)).toBe(true);
    expect(isValidPin('2580', 6)).toBe(false);
    expect(pinProblem('123456', 6)).toBe('sequence');
    expect(pinProblem('000000', 6)).toBe('repeated');
  });

  it('bloquea al abrir y tras el tiempo de gracia en segundo plano', () => {
    expect(shouldLock(false, null, 0)).toBe(false);
    expect(shouldLock(true, null, 0)).toBe(true);
    expect(shouldLock(true, 1000, 1000 + LOCK_GRACE_MS - 1)).toBe(false);
    expect(shouldLock(true, 1000, 1000 + LOCK_GRACE_MS)).toBe(true);
  });

  it('espera 30 s después de 5 códigos incorrectos', () => {
    let s = fail(NO_ATTEMPTS, MAX_ATTEMPTS - 1);
    expect(s).toEqual({ failures: MAX_ATTEMPTS - 1, lockedUntil: null });
    expect(waitSeconds(s, 0)).toBe(0);
    s = registerAttempt(s, false, 0);
    expect(s.lockedUntil).toBe(LOCKOUT_MS);
    expect(waitSeconds(s, 1)).toBe(30);
    expect(waitSeconds(s, LOCKOUT_MS + 5)).toBe(0);
    expect(registerAttempt(s, true, 0)).toEqual(NO_ATTEMPTS);
  });

  it('cada fallo extra espera más, hasta 1 h (S3)', () => {
    expect(lockoutFor(0)).toBe(0);
    expect(lockoutFor(MAX_ATTEMPTS)).toBe(30_000);
    expect(lockoutFor(MAX_ATTEMPTS + 1)).toBe(60_000);
    expect(lockoutFor(MAX_ATTEMPTS + 2)).toBe(300_000);
    expect(lockoutFor(MAX_ATTEMPTS + 50)).toBe(3_600_000);
    const s = fail(NO_ATTEMPTS, MAX_ATTEMPTS + 2, 1000);
    expect(s).toEqual({ failures: MAX_ATTEMPTS + 2, lockedUntil: 1000 + 300_000 });
  });

  it('si el reloj se atrasa, la espera no pasa del escalón más largo', () => {
    const max = LOCKOUT_STEPS_MS[LOCKOUT_STEPS_MS.length - 1];
    expect(waitSeconds({ failures: 9, lockedUntil: 10 * max }, 0)).toBe(max / 1000);
  });

  it('lee los intentos guardados y descarta datos dañados', () => {
    expect(parseAttempts(null)).toEqual(NO_ATTEMPTS);
    expect(parseAttempts('{')).toEqual(NO_ATTEMPTS);
    expect(parseAttempts(JSON.stringify({ failures: 6, lockedUntil: 99 }))).toEqual({ failures: 6, lockedUntil: 99 });
    expect(parseAttempts(JSON.stringify({ failures: -1, lockedUntil: 'x' }))).toEqual(NO_ATTEMPTS);
    expect(parseAttempts(JSON.stringify({ failures: 1.5 }))).toEqual(NO_ATTEMPTS);
  });

  it('escribe la espera en palabras cortas', () => {
    expect(waitLabel(45)).toBe('45 s');
    expect(waitLabel(61)).toBe('2 min');
    expect(waitLabel(3600)).toBe('1 h');
  });
});
