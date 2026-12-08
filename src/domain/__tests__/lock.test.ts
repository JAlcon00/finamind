import { isValidPin, LOCK_GRACE_MS, LOCKOUT_MS, MAX_ATTEMPTS, NO_ATTEMPTS, registerAttempt, shouldLock, waitSeconds } from '../lock';

describe('bloqueo (FM-22)', () => {
  it('valida códigos de 4 dígitos que no sean repetidos', () => {
    expect(isValidPin('2580')).toBe(true);
    expect(isValidPin('1111')).toBe(false);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
  });

  it('bloquea al abrir y tras el tiempo de gracia en segundo plano', () => {
    expect(shouldLock(false, null, 0)).toBe(false);
    expect(shouldLock(true, null, 0)).toBe(true);
    expect(shouldLock(true, 1000, 1000 + LOCK_GRACE_MS - 1)).toBe(false);
    expect(shouldLock(true, 1000, 1000 + LOCK_GRACE_MS)).toBe(true);
  });

  it('espera 30 s después de 5 códigos incorrectos', () => {
    let s = NO_ATTEMPTS;
    for (let i = 1; i < MAX_ATTEMPTS; i++) s = registerAttempt(s, false, 0);
    expect(s).toEqual({ failures: MAX_ATTEMPTS - 1, lockedUntil: null });
    expect(waitSeconds(s, 0)).toBe(0);
    s = registerAttempt(s, false, 0);
    expect(s.lockedUntil).toBe(LOCKOUT_MS);
    expect(waitSeconds(s, 1)).toBe(30);
    expect(waitSeconds(s, LOCKOUT_MS + 5)).toBe(0);
    expect(registerAttempt(s, true, 0)).toEqual(NO_ATTEMPTS);
  });
});
