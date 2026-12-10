import { parseISO } from './dates';
import type { ISODate } from './types';

/** P6: un aviso listo para programar. */
export interface PlannedNotification {
  at: Date;
  title: string;
  body: string;
}

export interface NotificationSource {
  date: ISODate;
  title: string;
  body: string;
}

function atHour(date: ISODate, hour: number): Date {
  const at = parseISO(date);
  at.setHours(hour, 0, 0, 0);
  return at;
}

/**
 * Junta los avisos para anotar y los de pagos en el orden de prioridad (primero los de anotar,
 * que son pocos y no deben quedarse fuera por el tope de iOS), quita los que ya pasaron y corta en `max`.
 */
export function planNotifications(groups: { items: NotificationSource[]; hour: number }[], now: Date, max: number): PlannedNotification[] {
  return groups
    .flatMap((g) => g.items.map((r) => ({ at: atHour(r.date, g.hour), title: r.title, body: r.body })))
    .filter((r) => r.at > now)
    .slice(0, max);
}

/** Huella de la lista: si no cambió, no hace falta cancelar y volver a programar todo. */
export function notificationsKey(list: PlannedNotification[]): string {
  return list.map((n) => `${n.at.getTime()}|${n.title}|${n.body}`).join('\n');
}
