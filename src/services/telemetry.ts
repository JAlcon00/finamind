/**
 * P3: punto único para reportar errores. Por ahora solo los registra en la consola y guarda los últimos en memoria;
 * el frente D conecta aquí Sentry (plan gratis). Nunca se mandan montos, descripciones ni nombres: solo el error y dónde pasó.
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

export function reportError(error: unknown, context: ErrorContext): void {
  const e = toError(error);
  recent.unshift({ at: new Date().toISOString(), where: context.where, message: e.message, extra: context.extra });
  recent.length = Math.min(recent.length, MAX_RECENT);
  // console.warn y no console.error: en desarrollo error abre la pantalla roja encima de la pantalla de recuperación.
  console.warn(`[telemetry] ${context.where}: ${e.message}`, context.extra ?? '');
}

/** Últimos errores reportados (el más nuevo primero). Útil para pruebas y para una futura pantalla de diagnóstico. */
export function recentErrors(): readonly ReportedError[] {
  return recent;
}
