import '@/global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { db } from '@/data/db';
import { seedDatabase } from '@/data/seed';
import { useFinance } from '@/state/finance-store';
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
        <Text className="text-base text-red-600">No se pudo preparar la base de datos: {error.message}</Text>
      </View>
    );
  }
  if (!loaded) return null;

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
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
