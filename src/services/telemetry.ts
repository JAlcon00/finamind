import * as Sentry from '@sentry/react-native';
import type { ErrorEvent } from '@sentry/react-native';

/**
 * P2/P3: punto único para reportar errores. Registra en la consola, guarda los últimos en memoria y, si hay DSN,
 * los manda a Sentry (plan gratis). Nunca se mandan montos, descripciones ni nombres: solo el error y dónde pasó.
 * Sin `EXPO_PUBLIC_SENTRY_DSN` (por ejemplo en desarrollo o en las pruebas) no sale nada del teléfono.
 */
export interface ErrorContext {
  /** Dónde ocurrió, p. ej. 'startup.migrate' o 'router.boundary'. */
  where: string;
  /** Datos técnicos sin información financiera (etapa, intento, versión de esquema…). */
  extra?: Record<string, string | number | boolean>;
}

export interface ReportedError {
  at: string;
  where: string;
  message: string;
  extra?: ErrorContext['extra'];
}

const MAX_RECENT = 20;
const recent: ReportedError[] = [];

export function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(typeof error === 'string' ? error : 'Error desconocido');
}

// Cantidades ($1,234.56, 123456, 12.5) y texto entre comillas (nombres o notas que escribió el usuario).
const NUMBER = /\$?\d[\d,]*(?:\.\d+)?/g;
const QUOTED = /(["'«“])(?:(?!\1).)*?(["'»”])/g;

/** Quita del texto cualquier cantidad y lo que vaya entre comillas. */
export function scrubText(text: string): string {
  return text.replace(QUOTED, '$1…$2').replace(NUMBER, '#');
}

/**
 * Último filtro antes de enviar un evento: sin usuario, sin migas de pan, sin petición, sin contexto extra
 * desconocido y con los mensajes limpios. Se aplica también a los errores que Sentry atrapa solo.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.request;
  event.breadcrumbs = [];
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  return event;
}

let sentryOn = false;

/** Arranca Sentry solo si hay DSN. Se llama una vez al cargar este módulo. */
export function initTelemetry(dsn: string | undefined = process.env.EXPO_PUBLIC_SENTRY_DSN): boolean {
  if (!dsn || sentryOn) return sentryOn;
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_APP_ENV ?? 'development',
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  });
  sentryOn = true;
  return true;
}

initTelemetry();

export function reportError(error: unknown, context: ErrorContext): void {
  const e = toError(error);
  recent.unshift({ at: new Date().toISOString(), where: context.where, message: e.message, extra: context.extra });
  recent.length = Math.min(recent.length, MAX_RECENT);
  // console.warn y no console.error: en desarrollo error abre la pantalla roja encima de la pantalla de recuperación.
  console.warn(`[telemetry] ${context.where}: ${e.message}`, context.extra ?? '');
  if (sentryOn) Sentry.captureException(e, { tags: { where: context.where }, extra: context.extra });
}

/** Últimos errores reportados (el más nuevo primero). Útil para pruebas y para una futura pantalla de diagnóstico. */
export function recentErrors(): readonly ReportedError[] {
  return recent;
}
