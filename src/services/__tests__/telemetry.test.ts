import * as Sentry from '@sentry/react-native';
import type { ErrorEvent } from '@sentry/react-native';
import { initTelemetry, recentErrors, reportError, scrubEvent, scrubText, toError } from '../telemetry';

jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn() }));

describe('telemetría', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.clearAllMocks());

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

  it('sin DSN no arranca Sentry ni envía nada', () => {
    expect(initTelemetry('')).toBe(false);
    reportError(new Error('x'), { where: 'a' });
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('con DSN arranca una sola vez, sin datos personales, y envía el error con dónde pasó', () => {
    expect(initTelemetry('https://clave@o1.ingest.sentry.io/1')).toBe(true);
    expect(initTelemetry('https://otra@o1.ingest.sentry.io/2')).toBe(true);
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({ sendDefaultPii: false, maxBreadcrumbs: 0, attachScreenshot: false, attachViewHierarchy: false, beforeSend: scrubEvent }),
    );
    const e = new Error('falla');
    reportError(e, { where: 'startup.migrate', extra: { attempt: 2 } });
    expect(Sentry.captureException).toHaveBeenCalledWith(e, { tags: { where: 'startup.migrate' }, extra: { attempt: 2 } });
  });

  it('quita cantidades y texto entre comillas', () => {
    expect(scrubText('No alcanza: $1,234.56 de 2000 en "Súper Walmart"')).toBe('No alcanza: # de # en "…"');
    expect(scrubText("Meta «Viaje a Cancún» y 'Netflix' 12.5")).toBe("Meta «…» y '…' #");
  });

  it('limpia el evento antes de enviarlo', () => {
    const event = {
      type: undefined,
      message: 'Gasto de $500',
      user: { id: 'x' },
      request: { url: 'y' },
      breadcrumbs: [{ message: 'tocó "Renta"' }],
      exception: { values: [{ value: 'Monto 300 inválido' }, {}] },
    } as unknown as ErrorEvent;
    const out = scrubEvent(event);
    expect(out.user).toBeUndefined();
    expect(out.request).toBeUndefined();
    expect(out.breadcrumbs).toEqual([]);
    expect(out.message).toBe('Gasto de #');
    expect(out.exception?.values?.[0].value).toBe('Monto # inválido');
    expect(scrubEvent({ type: undefined } as ErrorEvent).message).toBeUndefined();
  });
});
