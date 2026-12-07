import '@/global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { db } from '@/data/db';
import { seedDatabase } from '@/data/seed';
import { useFinance } from '@/state/finance-store';
import { usePalette, useThemeSync } from '@/theme/use-theme-sync';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useThemeSync();
  const { colorScheme } = useColorScheme();
  const colors = usePalette();
  const { success, error } = useMigrations(db, migrations);
  const reload = useFinance((f) => f.reload);
  const loaded = useFinance((f) => f.loaded);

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
      <NativeTabs tintColor={colors.tint}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="movimientos">
          <NativeTabs.Trigger.Label>Movimientos</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="list.bullet.rectangle" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="metas">
          <NativeTabs.Trigger.Label>Metas</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'flag', selected: 'flag.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="ajustes">
          <NativeTabs.Trigger.Label>Ajustes</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} />
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  );
}
