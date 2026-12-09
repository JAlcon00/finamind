import * as Notifications from 'expo-notifications';

import { formatMXN, nudgePlan, parseISO, reminders, todayISO, upcomingEvents, type FinanceState, type ISODate } from '@/domain';

/** iOS permite 64 notificaciones programadas; se dejan algunas libres. */
const MAX_SCHEDULED = 60;
const HOUR = 9;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function requestReminderPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

export interface ReminderOptions {
  /** FM-18: días de pago, pagos fijos y fechas de tarjeta. */
  payments: boolean;
  /** FM-43: aviso diario para anotar. */
  daily: boolean;
  /** Hora del aviso diario (0-23). */
  nudgeHour: number;
}

interface Pending {
  date: ISODate;
  hour: number;
  title: string;
  body: string;
}

function atHour(date: ISODate, hour: number): Date {
  const at = parseISO(date);
  at.setHours(hour, 0, 0, 0);
  return at;
}

/**
 * FM-18 + FM-43: reprograma todos los avisos locales con los datos actuales. Se llama cada vez
 * que cambian tus datos, así que si anotas hoy, el aviso de hoy se cancela solo.
 */
export async function syncReminders(state: FinanceState, opts: ReminderOptions): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const today = todayISO();
  const now = new Date();
  // Los avisos para anotar van primero: son pocos (máximo ~8) y no deben quedarse fuera por el tope de iOS.
  const nudges: Pending[] = opts.daily ? nudgePlan(state, today).map((n) => ({ ...n, hour: opts.nudgeHour })) : [];
  const payments: Pending[] = opts.payments ? reminders(upcomingEvents(state, today, 60), today, formatMXN).map((r) => ({ ...r, hour: HOUR })) : [];
  const list = [...nudges, ...payments]
    .map((r) => ({ ...r, at: atHour(r.date, r.hour) }))
    .filter((r) => r.at > now)
    .slice(0, MAX_SCHEDULED);
  for (const r of list) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
    });
  }
  return list.length;
}

export async function clearReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
