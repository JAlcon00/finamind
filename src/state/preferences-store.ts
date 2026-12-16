import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_LAYOUT, type DashboardLayout } from '@/domain';

/** FM-43: 8:00 pm, cuando ya pasó casi todo el gasto del día. */
export const DEFAULT_NUDGE_HOUR = 20;

export type ThemePreference = 'light' | 'dark' | 'system';

/** Presupuesto por mes: qué muestra "Puedes gastar" en el Inicio, lo del mes o tu parte de esta semana. */
export type SpendView = 'month' | 'week';

interface PreferencesState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  /** FM-18: recordatorios locales de pagos. */
  reminders: boolean;
  setReminders: (on: boolean) => void;
  /** FM-43: aviso diario para anotar (solo si no anotaste y vas "Con cuidado" o peor). */
  dailyNudge: boolean;
  setDailyNudge: (on: boolean) => void;
  /** FM-43: hora del aviso diario (0-23). */
  nudgeHour: number;
  setNudgeHour: (hour: number) => void;
  /** S7: los avisos no muestran montos ni "cómo vas" (se ven con el iPhone bloqueado). */
  hideAmountsInReminders: boolean;
  setHideAmountsInReminders: (on: boolean) => void;
  /** FM-22: pedir Face ID o código al abrir. */
  lock: boolean;
  setLock: (on: boolean) => void;
  /** FM-19 + FM-28: orden, tamaños y widgets ocultos del dashboard (se guarda en SQLite). */
  dashboard: DashboardLayout;
  setDashboard: (layout: DashboardLayout) => void;
  /** Versión de los Términos y del Aviso de privacidad que aceptó (LEGAL_VERSION) y cuándo; nulo = aún no. */
  legalAccepted: { version: string; at: string } | null;
  acceptLegal: (version: string) => void;
  spendView: SpendView;
  setSpendView: (view: SpendView) => void;
  /** FM-54: sugerencias de «Completa tu perfil» que tocaste «Ahora no». */
  profileDismissed: string[];
  dismissProfileTask: (task: string) => void;
}

/** Preferencias de la app guardadas en el teléfono (RF-73). */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      reminders: false,
      setReminders: (reminders) => set({ reminders }),
      dailyNudge: false,
      setDailyNudge: (dailyNudge) => set({ dailyNudge }),
      nudgeHour: DEFAULT_NUDGE_HOUR,
      setNudgeHour: (nudgeHour) => set({ nudgeHour }),
      hideAmountsInReminders: true,
      setHideAmountsInReminders: (hideAmountsInReminders) => set({ hideAmountsInReminders }),
      lock: false,
      setLock: (lock) => set({ lock }),
      dashboard: DEFAULT_LAYOUT,
      setDashboard: (dashboard) => set({ dashboard }),
      legalAccepted: null,
      acceptLegal: (version) => set({ legalAccepted: { version, at: new Date().toISOString() } }),
      spendView: 'month',
      setSpendView: (spendView) => set({ spendView }),
      profileDismissed: [],
      dismissProfileTask: (task) => set((p) => ({ profileDismissed: [...(p.profileDismissed ?? []), task] })),
    }),
    { name: 'finamind-preferences', storage: createJSONStorage(() => Storage) },
  ),
);
