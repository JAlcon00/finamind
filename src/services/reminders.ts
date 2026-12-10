import * as Notifications from 'expo-notifications';

import { formatMXN, nudgePlan, reminders, todayISO, upcomingEvents, type FinanceState } from '@/domain';
import { notificationsKey, planNotifications, type PlannedNotification } from '@/domain/notifications';
import { usePreferences } from '@/state/preferences-store';

/** iOS permite 64 notificaciones programadas; se dejan algunas libres. */
const MAX_SCHEDULED = 60;
const HOUR = 9;
/** P6: varios guardados seguidos (p. ej. importar o capturar rápido) se juntan en una sola reprogramación. */
export const SYNC_DEBOUNCE_MS = 800;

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
  /** S7: sin montos ni "cómo vas" en la pantalla bloqueada. Por omisión, lo que diga Ajustes. */
  hideAmounts?: boolean;
}

function plan(state: FinanceState, opts: ReminderOptions): PlannedNotification[] {
  const today = todayISO();
  const hide = opts.hideAmounts ?? usePreferences.getState().hideAmountsInReminders;
  return planNotifications(
    [
      { items: opts.daily ? nudgePlan(state, today, hide) : [], hour: opts.nudgeHour },
      { items: opts.payments ? reminders(upcomingEvents(state, today, 60), today, hide ? null : formatMXN) : [], hour: HOUR },
    ],
    new Date(),
    MAX_SCHEDULED,
  );
}

/** Huella de lo último que se programó. `null` = no se sabe (al abrir la app o si algo falló). */
let lastKey: string | null = null;

async function apply(state: FinanceState, opts: ReminderOptions): Promise<number> {
  const list = plan(state, opts);
  const key = notificationsKey(list);
  if (key === lastKey) return list.length;
  lastKey = null;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of list) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
    });
  }
  lastKey = key;
  return list.length;
}

interface Waiter {
  resolve: (n: number) => void;
  reject: (e: unknown) => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let latest: { state: FinanceState; opts: ReminderOptions } | null = null;
let waiters: Waiter[] = [];
/** Las reprogramaciones van una detrás de otra para que dos no se mezclen. */
let queue: Promise<unknown> = Promise.resolve();

function flush(): void {
  timer = null;
  const args = latest;
  const ws = waiters;
  latest = null;
  waiters = [];
  if (!args) return;
  queue = queue
    .then(() => apply(args.state, args.opts))
    .then(
      (n) => ws.forEach((w) => w.resolve(n)),
      (e) => ws.forEach((w) => w.reject(e)),
    );
}

/**
 * FM-18 + FM-43 + P6: reprograma los avisos locales con los datos actuales. Se llama cada vez
 * que cambian tus datos (así, si anotas hoy, el aviso de hoy se cancela solo), pero espera un
 * momento a que dejen de llegar cambios y solo toca las notificaciones si la lista cambió.
 */
export function syncReminders(state: FinanceState, opts: ReminderOptions): Promise<number> {
  latest = { state, opts };
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, SYNC_DEBOUNCE_MS);
  return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
}

export async function clearReminders(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  latest = null;
  waiters.splice(0).forEach((w) => w.resolve(0));
  await queue.catch(() => undefined);
  lastKey = null;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
