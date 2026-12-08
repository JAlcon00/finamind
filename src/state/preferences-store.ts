import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemePreference = 'light' | 'dark' | 'system';

interface PreferencesState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  /** FM-18: recordatorios locales de pagos. */
  reminders: boolean;
  setReminders: (on: boolean) => void;
}

/** Preferencias de la app guardadas en el teléfono (RF-73). */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      reminders: false,
      setReminders: (reminders) => set({ reminders }),
    }),
    { name: 'finamind-preferences', storage: createJSONStorage(() => Storage) },
  ),
);
