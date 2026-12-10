import { recentErrors, reportError, toError } from '../telemetry';

describe('telemetría (stub)', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('guarda el error con dónde pasó, el más nuevo primero', () => {
    reportError(new Error('uno'), { where: 'a' });
    reportError('dos', { where: 'b', extra: { attempt: 1 } });
    expect(recentErrors()[0]).toMatchObject({ where: 'b', message: 'dos', extra: { attempt: 1 } });
    expect(recentErrors()[1]).toMatchObject({ where: 'a', message: 'uno' });
  });

  it('no guarda más de 20', () => {
    for (let i = 0; i < 30; i++) reportError(new Error(String(i)), { where: 'x' });
    expect(recentErrors()).toHaveLength(20);
    expect(recentErrors()[0].message).toBe('29');
  });

  it('convierte cualquier cosa en Error', () => {
    expect(toError(42).message).toBe('Error desconocido');
    const e = new Error('x');
    expect(toError(e)).toBe(e);
  });
});
