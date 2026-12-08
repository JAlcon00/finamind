import * as Notifications from 'expo-notifications';

import { formatMXN, parseISO, reminders, todayISO, upcomingEvents, type FinanceState } from '@/domain';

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

/** FM-18: reprograma todos los recordatorios locales a las 9:00 con los datos actuales. */
export async function syncReminders(state: FinanceState): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  const list = reminders(upcomingEvents(state, todayISO(), 60), todayISO(), formatMXN)
    .map((r) => {
      const at = parseISO(r.date);
      at.setHours(HOUR, 0, 0, 0);
      return { ...r, at };
    })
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
