import '@/global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { db } from '@/data/db';
import { LockScreen } from '@/features/lock/lock-screen';
import { useAppLock } from '@/features/lock/use-app-lock';
import { seedDatabase } from '@/data/seed';
import { syncReminders } from '@/services/reminders';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';
import { usePreferencesHydrated } from '@/state/use-hydrated';
import { useThemeSync } from '@/theme/use-theme-sync';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

const modal = { presentation: 'modal', headerShown: true } as const;

export default function RootLayout() {
  useThemeSync();
  const { colorScheme } = useColorScheme();
  const { success, error } = useMigrations(db, migrations);
  const reload = useFinance((f) => f.reload);
  const loaded = useFinance((f) => f.loaded);
  const onboardingDone = useFinance((f) => f.onboarding.done);
  const state = useFinance((f) => f.state);
  const remindersOn = usePreferences((p) => p.reminders);
  const hydrated = usePreferencesHydrated();
  const showLock = useAppLock();

  // FM-18: cada cambio en los datos reprograma los recordatorios.
  useEffect(() => {
    if (loaded && onboardingDone && remindersOn) syncReminders(state).catch(() => undefined);
  }, [loaded, onboardingDone, remindersOn, state]);

  useEffect(() => {
    if (!success) return;
    seedDatabase(db)
      .then(reload)
      .finally(() => SplashScreen.hideAsync());
  }, [success, reload]);

  useEffect(() => {
    if (error) SplashScreen.hideAsync();
  }, [error]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-white p-6 dark:bg-black">
        <Text className="text-base text-red-700 dark:text-red-400">No se pudo preparar la base de datos: {error.message}</Text>
      </View>
    );
  }
  if (!loaded || !hydrated) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, headerBackTitle: 'Atrás' }}>
        {/* RF-01: sin terminar el onboarding no se puede entrar al resto de la app. */}
        <Stack.Protected guard={!onboardingDone}>
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={onboardingDone}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="movimiento" options={{ ...modal, title: 'Movimiento' }} />
          <Stack.Screen name="meta-nueva" options={{ ...modal, title: 'Nueva meta' }} />
          <Stack.Screen name="meta/[id]" options={{ ...modal, title: 'Meta' }} />
          <Stack.Screen name="cuenta-nueva" options={{ ...modal, title: 'Nueva cuenta' }} />
          <Stack.Screen name="tarjeta-nueva" options={{ ...modal, title: 'Nueva tarjeta' }} />
          <Stack.Screen name="tarjeta/[id]" options={{ ...modal, title: 'Tarjeta' }} />
          <Stack.Screen name="pagar-todo/[cardId]" options={{ ...modal, title: 'Pagar todo' }} />
          <Stack.Screen name="calendario" options={{ ...modal, title: 'Próximos pagos' }} />
          <Stack.Screen name="cierre" options={{ ...modal, title: 'Cierre de periodo' }} />
          <Stack.Screen name="categorias" options={{ ...modal, title: 'Categorías y cubetas' }} />
          <Stack.Screen name="bloqueo" options={{ ...modal, title: 'Bloqueo' }} />
          <Stack.Screen name="dashboard-orden" options={{ ...modal, title: 'Personalizar dashboard' }} />
        </Stack.Protected>
      </Stack>
      {showLock && onboardingDone ? <LockScreen /> : null}
    </ThemeProvider>
  );
}
