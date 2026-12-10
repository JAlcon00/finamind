import '@/global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type NativeStackNavigationOptions } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { db } from '@/data/db';
import { useAchievementWatcher } from '@/features/achievements/use-achievements';
import { LockScreen } from '@/features/lock/lock-screen';
import { PrivacyCover } from '@/features/lock/privacy-cover';
import { useAppLock } from '@/features/lock/use-app-lock';
import { seedDatabase } from '@/data/seed';
import { clearReminders, syncReminders } from '@/services/reminders';
import { useAndroidScreenPrivacy } from '@/services/screen-privacy';
import { useToday } from '@/hooks/use-today';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';
import { usePreferencesHydrated } from '@/state/use-hydrated';
import { palette } from '@/theme/colors';
import { FONT_FAMILY } from '@/theme/font-weight';
import { appFonts } from '@/theme/fonts';
import { useThemeSync } from '@/theme/use-theme-sync';
import { SheetTitle } from '@/components/sheet-title';
import { UndoToast } from '@/components/undo-toast';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

// Hojas modales de iOS (pageSheet): se cierran deslizando hacia abajo y llevan la rayita en el título.
// No usar 'formSheet': con un campo autoFocus (Movimiento, Nueva meta) la hoja desaparece al abrir el teclado.
const modal: NativeStackNavigationOptions = {
  presentation: 'modal',
  headerShown: true,
  gestureEnabled: true,
  headerTitle: ({ children }) => <SheetTitle>{children}</SheetTitle>,
};

// Encabezados, botones de regreso y fondos de navegación con la misma fuente y roles que el resto de la app.
const navFonts = {
  regular: { fontFamily: FONT_FAMILY.regular, fontWeight: 'normal' as const },
  medium: { fontFamily: FONT_FAMILY.medium, fontWeight: 'normal' as const },
  bold: { fontFamily: FONT_FAMILY.semibold, fontWeight: 'normal' as const },
  heavy: { fontFamily: FONT_FAMILY.extrabold, fontWeight: 'normal' as const },
};
const navLight = {
  ...DefaultTheme,
  fonts: navFonts,
  colors: { ...DefaultTheme.colors, primary: palette.light.brand, background: palette.light.canvas, card: palette.light.card, text: palette.light.ink, border: palette.light.line },
};
const navDark = {
  ...DarkTheme,
  fonts: navFonts,
  colors: { ...DarkTheme.colors, primary: palette.dark.brand, background: palette.dark.canvas, card: palette.dark.card, text: palette.dark.ink, border: palette.dark.line },
};

export default function RootLayout() {
  useThemeSync();
  useAndroidScreenPrivacy();
  const { colorScheme } = useColorScheme();
  const { success, error } = useMigrations(db, migrations);
  // Si la fuente no carga, la app sigue con la del sistema en vez de quedarse en la pantalla de inicio.
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const fontsReady = fontsLoaded || fontError != null;
  const reload = useFinance((f) => f.reload);
  const loaded = useFinance((f) => f.loaded);
  const onboardingDone = useFinance((f) => f.onboarding.done);
  const state = useFinance((f) => f.state);
  const remindersOn = usePreferences((p) => p.reminders);
  const dailyNudge = usePreferences((p) => p.dailyNudge);
  const nudgeHour = usePreferences((p) => p.nudgeHour);
  const hydrated = usePreferencesHydrated();
  const showLock = useAppLock();
  const locked = showLock && onboardingDone;
  // FM-41: guarda y festeja los logros nuevos (no durante el onboarding).
  useAchievementWatcher(loaded && onboardingDone);

  // FM-18 + FM-43: cada cambio en los datos (o al volver a la app otro día) reprograma los avisos.
  const day = useToday();
  useEffect(() => {
    if (!loaded || !onboardingDone) return;
    if (!remindersOn && !dailyNudge) {
      clearReminders().catch(() => undefined);
      return;
    }
    syncReminders(state, { payments: remindersOn, daily: dailyNudge, nudgeHour }).catch(() => undefined);
  }, [loaded, onboardingDone, remindersOn, dailyNudge, nudgeHour, state, day]);

  useEffect(() => {
    if (!success || !fontsReady) return;
    seedDatabase(db)
      .then(reload)
      .finally(() => SplashScreen.hideAsync());
  }, [success, fontsReady, reload]);

  useEffect(() => {
    if (error) SplashScreen.hideAsync();
  }, [error]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas p-6 dark:bg-canvas-dark">
        <Text className="text-base text-danger dark:text-danger-dark">No se pudo preparar la base de datos: {error.message}</Text>
      </View>
    );
  }
  if (!loaded || !hydrated || !fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? navDark : navLight}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, headerBackTitle: 'Atrás' }}>
          {/* RF-01: sin terminar el onboarding no se puede entrar al resto de la app. */}
          <Stack.Protected guard={!onboardingDone}>
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={onboardingDone}>
            <Stack.Screen name="(tabs)" />
            {/* S1: con la app bloqueada se cierran las hojas abiertas y ningún enlace finamind:// puede abrirlas. */}
            <Stack.Protected guard={!locked}>
              <Stack.Screen name="movimiento" options={{ ...modal, title: 'Movimiento' }} />
              <Stack.Screen name="meta-nueva" options={{ ...modal, title: 'Nueva meta' }} />
              <Stack.Screen name="meta/[id]" options={{ ...modal, title: 'Meta' }} />
              <Stack.Screen name="cuenta-nueva" options={{ ...modal, title: 'Nueva cuenta' }} />
              <Stack.Screen name="tarjeta-nueva" options={{ ...modal, title: 'Nueva tarjeta' }} />
              <Stack.Screen name="tarjeta/[id]" options={{ ...modal, title: 'Tarjeta' }} />
              <Stack.Screen name="ingresos" options={{ ...modal, title: 'Ingresos' }} />
              <Stack.Screen name="ingreso-cambio" options={{ ...modal, title: 'Me cambió el sueldo' }} />
              <Stack.Screen name="prestamos" options={{ ...modal, title: 'Préstamos' }} />
              <Stack.Screen name="prestamo" options={{ ...modal, title: 'Préstamo' }} />
              <Stack.Screen name="cartera" options={{ ...modal, title: 'Cartera' }} />
              <Stack.Screen name="personalizar" options={{ ...modal, title: 'Personalizar tarjeta' }} />
              <Stack.Screen name="pagar-todo/[cardId]" options={{ ...modal, title: 'Plan para dejar de deber' }} />
              <Stack.Screen name="reparto" options={{ ...modal, title: 'De tu pago' }} />
              <Stack.Screen name="calendario" options={{ ...modal, title: 'Próximos pagos' }} />
              <Stack.Screen name="cierre" options={{ ...modal, title: 'Te sobró dinero' }} />
              <Stack.Screen name="categorias" options={{ ...modal, title: 'Categorías y apartados' }} />
              <Stack.Screen name="bloqueo" options={{ ...modal, title: 'Bloqueo' }} />
              <Stack.Screen name="glosario" options={{ ...modal, title: '¿Qué significa?' }} />
              <Stack.Screen name="logros" options={{ ...modal, title: 'Mis logros' }} />
            </Stack.Protected>
          </Stack.Protected>
        </Stack>
        <UndoToast />
        {locked ? <LockScreen /> : null}
        <PrivacyCover />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
