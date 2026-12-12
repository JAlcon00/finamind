import { wipeData } from '@/data/backup-repository';
import { db } from '@/data/db';
import { seedDatabase } from '@/data/seed';
import { DEFAULT_LAYOUT } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { useLock } from '@/state/lock-store';
import { DEFAULT_NUDGE_HOUR, usePreferences } from '@/state/preferences-store';
import { useToast } from '@/state/toast-store';

import { clearPin } from './lock';
import { clearReminders } from './reminders';

/**
 * Borra todos los datos locales y deja la app como recién instalada:
 * SQLite (movimientos, cuentas, tarjetas, metas, ajustes…), preferencias (tema, dashboard, recordatorios, bloqueo),
 * notificaciones programadas y el código de bloqueo del llavero.
 * Al recargar, `onboarding.done` queda en falso y el layout raíz manda al onboarding.
 */
export async function resetEverything(): Promise<void> {
  wipeData(db);
  await seedDatabase(db);
  // Lo que no es SQLite puede fallar sin dejar datos financieros: se intenta todo y se sigue.
  await Promise.allSettled([clearReminders(), clearPin()]);
  usePreferences.setState({ theme: 'system', reminders: false, dailyNudge: false, nudgeHour: DEFAULT_NUDGE_HOUR, hideAmountsInReminders: true, lock: false, dashboard: DEFAULT_LAYOUT, legalAccepted: null, spendView: 'month' });
  useLock.setState({ locked: false, backgroundedAt: null });
  useToast.getState().dismiss();
  await useFinance.getState().reload();
}
