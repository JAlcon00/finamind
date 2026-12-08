import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_LAYOUT, type DashboardLayout } from '@/domain';

export type ThemePreference = 'light' | 'dark' | 'system';

interface PreferencesState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  /** FM-18: recordatorios locales de pagos. */
  reminders: boolean;
  setReminders: (on: boolean) => void;
  /** FM-22: pedir Face ID o código al abrir. */
  lock: boolean;
  setLock: (on: boolean) => void;
  /** FM-19 + FM-28: orden, tamaños y widgets ocultos del dashboard (se guarda en SQLite). */
  dashboard: DashboardLayout;
  setDashboard: (layout: DashboardLayout) => void;
}

/** Preferencias de la app guardadas en el teléfono (RF-73). */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      reminders: false,
      setReminders: (reminders) => set({ reminders }),
      lock: false,
      setLock: (lock) => set({ lock }),
      dashboard: DEFAULT_LAYOUT,
      setDashboard: (dashboard) => set({ dashboard }),
    }),
    { name: 'finamind-preferences', storage: createJSONStorage(() => Storage) },
  ),
);
