import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps, type NativeStackNavigationOptions } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LEGAL_VERSION } from '@/features/legal/documents';
import { useAchievementWatcher } from '@/features/achievements/use-achievements';
import { LockScreen } from '@/features/lock/lock-screen';
import { PrivacyCover } from '@/features/lock/privacy-cover';
import { useAppLock } from '@/features/lock/use-app-lock';
import { RecoveryScreen, startupMessage } from '@/features/startup/recovery-screen';
import { useStartup } from '@/features/startup/use-startup';
import { clearReminders, syncReminders } from '@/services/reminders';
import { useAndroidScreenPrivacy } from '@/services/screen-privacy';
import { reportError } from '@/services/telemetry';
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

SplashScreen.preventAutoHideAsync();

/** P3: si una pantalla truena, en vez de cerrarse la app muestra cómo seguir y cómo sacar una copia de los datos. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, { where: 'router.boundary' });
    SplashScreen.hideAsync().catch(() => undefined);
  }, [error]);
  return (
    <RecoveryScreen
      title="Algo salió mal"
      message="Esta pantalla tuvo un problema. Tus datos no se borraron. Puedes volver a intentar o guardar una copia de tus datos por si acaso."
      detail={error.message}
      onRetry={() => {
        retry().catch(() => undefined);
      }}
    />
  );
}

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
  colors: { ...DefaultTheme.colors, primary: palette.light.link, background: palette.light.canvas, card: palette.light.card, text: palette.light.ink, border: palette.light.line },
};
const navDark = {
  ...DarkTheme,
  fonts: navFonts,
  colors: { ...DarkTheme.colors, primary: palette.dark.link, background: palette.dark.canvas, card: palette.dark.card, text: palette.dark.ink, border: palette.dark.line },
};

export default function RootLayout() {
  useThemeSync();
  useAndroidScreenPrivacy();
  const { colorScheme } = useColorScheme();
  // P2: migraciones (con copia previa), datos iniciales y carga, con salida si algo falla.
  const startup = useStartup();
  // Si la fuente no carga, la app sigue con la del sistema en vez de quedarse en la pantalla de inicio.
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const fontsReady = fontsLoaded || fontError != null;
  const loaded = useFinance((f) => f.loaded);
  const onboardingDone = useFinance((f) => f.onboarding.done);
  const state = useFinance((f) => f.state);
  const remindersOn = usePreferences((p) => p.reminders);
  const dailyNudge = usePreferences((p) => p.dailyNudge);
  const nudgeHour = usePreferences((p) => p.nudgeHour);
  const hydrated = usePreferencesHydrated();
  // Términos y Aviso de privacidad: se aceptan en el onboarding; si cambian, se piden una vez más al abrir.
  const legalOk = usePreferences((p) => p.legalAccepted?.version === LEGAL_VERSION);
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

  const startupDone = startup.status !== 'loading';
  useEffect(() => {
    if (startupDone && fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [startupDone, fontsReady]);

  if (startup.status === 'error') {
    return <RecoveryScreen title="No pudimos abrir tus datos" message={startupMessage(startup.stage)} detail={startup.message} onRetry={startup.retry} />;
  }
  if (!loaded || !hydrated || !fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? navDark : navLight}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, headerBackTitle: 'Atrás' }}>
          {/* RF-01: sin terminar el onboarding no se puede entrar al resto de la app.
              Cada bloque dice a dónde ir si está cerrado. Sin eso, al abrir la app Expo Router cae en la
              primera pantalla abierta por orden alfabético (el glosario durante el onboarding). */}
          <Stack.Protected guard={!onboardingDone} redirectTo={legalOk ? '(tabs)' : 'terminos-nuevos'}>
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={onboardingDone && !legalOk} redirectTo={onboardingDone ? '(tabs)' : 'onboarding'}>
            <Stack.Screen name="terminos-nuevos" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={onboardingDone && legalOk} redirectTo={onboardingDone ? 'terminos-nuevos' : 'onboarding'}>
            <Stack.Screen name="(tabs)" />
            {/* S1: con la app bloqueada se cierran las hojas abiertas y ningún enlace finamind:// puede abrirlas. */}
            <Stack.Protected guard={!locked}>
              <Stack.Screen name="movimiento" options={{ ...modal, title: 'Movimiento' }} />
              <Stack.Screen name="completar" options={{ ...modal, title: 'Completa tu perfil' }} />
              <Stack.Screen name="meta-nueva" options={{ ...modal, title: 'Nueva meta' }} />
              <Stack.Screen name="meta/[id]" options={{ ...modal, title: 'Meta' }} />
              <Stack.Screen name="cuenta-nueva" options={{ ...modal, title: 'Nueva cuenta' }} />
              <Stack.Screen name="cuenta-saldo" options={{ ...modal, title: 'Saldo de la cuenta' }} />
              <Stack.Screen name="tarjeta-nueva" options={{ ...modal, title: 'Nueva tarjeta' }} />
              <Stack.Screen name="tarjeta/[id]" options={{ ...modal, title: 'Tarjeta' }} />
              <Stack.Screen name="ingresos" options={{ ...modal, title: 'Ingresos' }} />
              <Stack.Screen name="ingreso-cambio" options={{ ...modal, title: 'Me cambió el sueldo' }} />
              <Stack.Screen name="ingreso-editar" options={{ ...modal, title: 'Corregir sueldo' }} />
              <Stack.Screen name="cartera" options={{ ...modal, title: 'Cartera' }} />
              <Stack.Screen name="personalizar" options={{ ...modal, title: 'Personalizar tarjeta' }} />
              <Stack.Screen name="pagar-todo/[cardId]" options={{ ...modal, title: 'Plan para dejar de deber' }} />
              <Stack.Screen name="reparto" options={{ ...modal, title: 'De tu pago' }} />
              <Stack.Screen name="calendario" options={{ ...modal, title: 'Próximos pagos' }} />
              <Stack.Screen name="cierre" options={{ ...modal, title: 'Te sobró dinero' }} />
              <Stack.Screen name="categorias" options={{ ...modal, title: 'Categorías y apartados' }} />
              <Stack.Screen name="bloqueo" options={{ ...modal, title: 'Bloqueo' }} />
              <Stack.Screen name="logros" options={{ ...modal, title: 'Mis logros' }} />
            </Stack.Protected>
          </Stack.Protected>
          {/* Pagos fijos (en Completa tu perfil) abre Préstamos, y la ayuda abre el glosario: existen antes de terminarlo. */}
          <Stack.Protected guard={!locked}>
            <Stack.Screen name="prestamos" options={{ ...modal, title: 'Préstamos' }} />
            <Stack.Screen name="prestamo" options={{ ...modal, title: 'Préstamo' }} />
            <Stack.Screen name="glosario" options={{ ...modal, title: '¿Qué significa?' }} />
          </Stack.Protected>
          {/* Se pueden leer desde el onboarding, antes de aceptar. No muestran datos del usuario. */}
          <Stack.Screen name="legal/[doc]" options={{ ...modal, title: 'Legal' }} />
        </Stack>
        <UndoToast />
        {locked ? <LockScreen /> : null}
        <PrivacyCover />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
