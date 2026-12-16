import { router } from 'expo-router';
import { Alert, Switch, View } from 'react-native';
import { Text } from '@/components/text';

import { AccountsCard } from '@/components/accounts-card';
import { askBackupPassword, askExportChoice } from '@/features/backup/backup-password';
import { BudgetPeriodSettings } from '@/features/budget/period-settings';
import { DailyNudgeSettings } from '@/features/reminders/daily-nudge-settings';
import { Segmented } from '@/components/form';
import { Screen } from '@/components/screen';
import { SettingsGroup, SettingsRow } from '@/components/settings-row';
import { announce } from '@/services/a11y';
import { pickBackup, restoreBackup, shareBackup, unlockBackup, type PickResult } from '@/services/backup';
import { confirm } from '@/services/confirm';
import { clearPin } from '@/services/lock';
import { requestReminderPermission, syncReminders } from '@/services/reminders';
import { resetEverything } from '@/services/reset';
import { verifyIdentity } from '@/services/verify-identity';
import { useFinance } from '@/state/finance-store';
import { usePreferences, type ThemePreference } from '@/state/preferences-store';
import { tiles } from '@/theme/colors';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Automático' },
];

export default function SettingsScreen() {
  const theme = usePreferences((p) => p.theme);
  const setTheme = usePreferences((p) => p.setTheme);
  const remindersOn = usePreferences((p) => p.reminders);
  const setReminders = usePreferences((p) => p.setReminders);
  const state = useFinance((f) => f.state);
  const lockOn = usePreferences((p) => p.lock);
  const setLock = usePreferences((p) => p.setLock);
  const hideAmounts = usePreferences((p) => p.hideAmountsInReminders);
  const setHideAmounts = usePreferences((p) => p.setHideAmountsInReminders);

  // Cada ajuste se confirma antes de aplicarse; el control no cambia hasta que se acepta.
  const changeTheme = async (next: ThemePreference) => {
    if (next === theme) return;
    const label = OPTIONS.find((o) => o.value === next)?.label ?? next;
    if (await confirm({ title: '¿Cambiar la apariencia?', message: `FinaMind se verá en modo ${label}.`, confirmLabel: 'Cambiar' })) setTheme(next);
  };

  // FM-22: activar pide crear el código; desactivar pide Face ID para que nadie más lo apague.
  const toggleLock = async (on: boolean) => {
    const ok = await confirm(
      on
        ? { title: '¿Activar el bloqueo?', message: 'Crearás un código y FinaMind lo pedirá (o Face ID) al abrir.', confirmLabel: 'Activar' }
        : { title: '¿Desactivar el bloqueo?', message: 'Cualquiera con tu iPhone desbloqueado podrá ver tus finanzas.', confirmLabel: 'Desactivar', destructive: true },
    );
    if (!ok) return;
    if (on) {
      router.push('/bloqueo');
      return;
    }
    if (!(await verifyIdentity('Confirma que eres tú para desactivar el bloqueo'))) return;
    setLock(false);
    await clearPin();
  };

  const toggleReminders = async (on: boolean) => {
    const ok = await confirm(
      on
        ? {
            title: '¿Activar recordatorios?',
            message: 'Te avisaremos a las 9:00 cuando te paguen, cuando toque un pago fijo y antes de que cierre o venza tu tarjeta.',
            confirmLabel: 'Activar',
          }
        : {
            title: '¿Desactivar recordatorios?',
            message: 'Se cancelarán los avisos programados y no recibirás más hasta que los vuelvas a activar.',
            confirmLabel: 'Desactivar',
            destructive: true,
          },
    );
    if (!ok) return;
    // Al apagarlo, Inicio vuelve a programar solo lo que siga encendido (por ejemplo, el aviso para anotar).
    if (!on) {
      setReminders(false);
      return;
    }
    if (await requestReminderPermission()) setReminders(true);
    else Alert.alert('Sin permiso', 'Activa las notificaciones de FinaMind (o de Expo Go) en Configuración del iPhone.');
  };
  const mutate = useFinance((f) => f.mutate);

  const reload = useFinance((f) => f.reload);

  // S5 + S6: con el bloqueo activo, sacar o reemplazar tus datos pide Face ID o el código.
  const confirmIdentity = async (reason: string) => !lockOn || (await verifyIdentity(reason));

  const exportBackup = async () => {
    if (!(await confirmIdentity('Confirma que eres tú para exportar tus datos'))) return;
    const choice = await askExportChoice();
    if (choice.kind === 'cancel') return;
    await shareBackup(choice.kind === 'password' ? choice.password : undefined).catch((e: Error) => Alert.alert('No se pudo exportar', e.message));
  };

  // Un respaldo con contraseña se abre aquí; tres intentos y se deja de preguntar.
  const openLocked = async (res: PickResult): Promise<PickResult> => {
    if (res.status !== 'locked') return res;
    for (let attempt = 0; attempt < 3; attempt++) {
      const password = await askBackupPassword(attempt > 0);
      if (password === null) return { status: 'cancelled' };
      const opened = await unlockBackup(res.encrypted, password);
      if (opened.status !== 'wrong-password') return opened;
    }
    return { status: 'invalid', error: 'La contraseña no es correcta o el archivo está dañado.' };
  };

  const confirmImport = (backup: Extract<PickResult, { status: 'ok' }>['backup']) =>
    Alert.alert(
      'Importar respaldo',
      `Se reemplazarán todos tus datos por los del respaldo del ${backup.exportedAt.slice(0, 10)} (${backup.data.transactions.length} movimientos).`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Importar',
          style: 'destructive',
          onPress: async () => {
            if (!(await confirmIdentity('Confirma que eres tú para reemplazar tus datos'))) return;
            try {
              await restoreBackup(backup);
              await reload();
              Alert.alert('Listo', 'Tus datos se restauraron.');
            } catch (e) {
              Alert.alert('No se pudo importar', `${(e as Error).message} Tus datos actuales no cambiaron.`);
            }
          },
        },
      ],
    );

  const importBackup = async () => {
    if (!(await confirmIdentity('Confirma que eres tú para importar un respaldo'))) return;
    const picked = await pickBackup().catch((e: Error): PickResult => ({ status: 'invalid', error: e.message }));
    const res = await openLocked(picked);
    if (res.status === 'cancelled' || res.status === 'locked' || res.status === 'wrong-password') return;
    if (res.status === 'invalid') {
      Alert.alert('Respaldo rechazado', `${res.error} No se cambió nada.`);
      return;
    }
    confirmImport(res.backup);
  };

  // S7: los avisos se ven con el iPhone bloqueado; ocultar montos viene encendido.
  const toggleHideAmounts = async (on: boolean) => {
    const ok = await confirm(
      on
        ? { title: '¿Ocultar montos en avisos?', message: 'Los avisos no dirán cantidades ni cómo vas, por si alguien ve tu pantalla bloqueada.', confirmLabel: 'Ocultar' }
        : { title: '¿Mostrar montos en avisos?', message: 'Cualquiera que vea tu pantalla bloqueada podrá leer cantidades y cómo vas.', confirmLabel: 'Mostrar' },
    );
    if (!ok) return;
    setHideAmounts(on);
    const p = usePreferences.getState();
    if (p.reminders || p.dailyNudge) {
      syncReminders(state, { payments: p.reminders, daily: p.dailyNudge, nudgeHour: p.nudgeHour, hideAmounts: on }).catch(() => undefined);
    }
  };

  // FM-25: eliminar una cuenta pide confirmación; sus movimientos se conservan.
  const confirmDeleteAccount = (id: string, name: string) =>
    Alert.alert(`Eliminar ${name}`, 'La cuenta deja de aparecer en tu dashboard y al capturar. Sus movimientos se conservan.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => mutate((r) => r.deleteAccount(id)) },
    ]);

  const confirmDefaultAccount = async (id: string, name: string) => {
    if (await confirm({ title: `¿Usar ${name} por defecto?`, message: 'Será la cuenta que aparece seleccionada al capturar un movimiento.', confirmLabel: 'Usar por defecto' })) {
      await mutate((r) => r.setDefaultAccount(id));
    }
  };

  // Borrar todo: dos confirmaciones (la primera ofrece exportar antes) y Face ID si el bloqueo está activo.
  const wipeAll = async () => {
    try {
      await resetEverything();
      // El layout raíz ya protege las pestañas; además se navega explícitamente al onboarding.
      router.replace('/onboarding');
      announce('Se borraron todos tus datos. Empieza de nuevo la configuración.');
    } catch (e) {
      Alert.alert('No se pudo borrar', `${(e as Error).message} Intenta de nuevo.`);
    }
  };

  const confirmWipeFinal = async () => {
    const ok = await confirm({
      title: '¿Seguro que quieres borrar todo?',
      message: 'Esta acción no se puede deshacer. Sin un respaldo exportado, tus datos se pierden para siempre.',
      confirmLabel: 'Borrar todo',
      destructive: true,
    });
    if (!ok) return;
    if (lockOn && !(await verifyIdentity('Confirma que eres tú para borrar todos tus datos'))) return;
    await wipeAll();
  };

  const startWipe = () =>
    Alert.alert(
      'Borrar todo y empezar de cero',
      'Se borrarán tus movimientos, cuentas, tarjetas, metas, categorías, recordatorios, bloqueo y el orden del dashboard. Volverás a la configuración inicial. Te recomendamos exportar un respaldo antes.',
      [
        { text: 'Exportar respaldo primero', onPress: exportBackup },
        { text: 'Continuar sin respaldo', style: 'destructive', onPress: confirmWipeFinal },
        { text: 'Cancelar', style: 'cancel' },
      ],
    );

  const accountMenu = (id: string) => {
    const acc = state.accounts.find((a) => a.id === id);
    if (!acc) return;
    Alert.alert(acc.name, undefined, [
      ...(acc.type === 'debit' ? [{ text: 'Personalizar tarjeta', onPress: () => router.push({ pathname: '/personalizar', params: { kind: 'account', id } }) }] : []),
      ...(state.accounts.length > 1 ? [{ text: 'Mover dinero a otra cuenta', onPress: () => router.push({ pathname: '/movimiento', params: { kind: 'transfer', from: id } }) }] : []),
      { text: 'Corregir saldo', onPress: () => router.push({ pathname: '/cuenta-saldo', params: { id } }) },
      { text: 'Usar por defecto', onPress: () => confirmDefaultAccount(id, acc.name) },
      { text: 'Eliminar', style: 'destructive', onPress: () => confirmDeleteAccount(id, acc.name) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  return (
    <Screen title="Ajustes">
      <SettingsGroup title="Apariencia">
        <View className="p-3">
          <Segmented options={OPTIONS} value={theme} onChange={changeTheme} />
        </View>
      </SettingsGroup>
      <SettingsGroup title="Avisos y seguridad">
        <SettingsRow
          icon="bell.badge.fill"
          tint={tiles.red}
          label="Recordatorios"
          detail="Días de pago, pagos fijos y fechas de tu tarjeta, a las 9:00"
          accessory={<Switch value={remindersOn} onValueChange={toggleReminders} accessibilityLabel="Recordatorios de pagos" />}
        />
        <DailyNudgeSettings />
        <SettingsRow
          icon="eye.slash"
          tint={tiles.blue}
          label="Ocultar montos en avisos"
          detail="Los avisos no dicen cantidades ni cómo vas"
          accessory={<Switch value={hideAmounts} onValueChange={toggleHideAmounts} accessibilityLabel="Ocultar montos en avisos" />}
        />
        <SettingsRow
          icon="faceid"
          tint={tiles.green}
          label="Bloqueo"
          detail="Face ID o código de 4 dígitos al abrir"
          accessory={<Switch value={lockOn} onValueChange={toggleLock} accessibilityLabel="Bloqueo con Face ID o código" />}
          last
        />
      </SettingsGroup>
      <AccountsCard state={state} onPressAccount={accountMenu} />
      <BudgetPeriodSettings />
      <SettingsGroup title="Tu dinero">
        <SettingsRow icon="building.columns.fill" tint={tiles.blue} label="Nueva cuenta" onPress={() => router.push('/cuenta-nueva')} />
        <SettingsRow icon="banknote.fill" tint={tiles.teal} label="Ingresos" detail="Cuánto te pagan y dónde te deposita" onPress={() => router.push('/ingresos')} />
        <SettingsRow icon="wallet.pass.fill" tint={tiles.green} label="Cartera" detail="Tus tarjetas de crédito y débito" onPress={() => router.push('/cartera')} />
        <SettingsRow icon="creditcard.fill" tint={tiles.orange} label="Nueva tarjeta de crédito" onPress={() => router.push('/tarjeta-nueva')} />
        <SettingsRow icon="car.fill" tint={tiles.blue} label="Préstamos" detail="Auto, personal, de tienda o de casa" onPress={() => router.push('/prestamos')} />
        <SettingsRow
          icon="square.grid.2x2.fill"
          tint={tiles.purple}
          label="Categorías y apartados"
          detail="Cómo divides tu dinero y en qué gastas"
          onPress={() => router.push('/categorias')}
          last
        />
      </SettingsGroup>
      <SettingsGroup title="Ayuda">
        <SettingsRow icon="book.fill" tint={tiles.teal} label="¿Qué significa?" detail="Las palabras de dinero, explicadas fácil" onPress={() => router.push('/glosario')} last />
      </SettingsGroup>
      <SettingsGroup title="Legal" footer="Las cifras de FinaMind son aproximadas: salen de lo que tú anotas y no descuentan impuestos del SAT.">
        <SettingsRow icon="doc.text.fill" tint={tiles.blue} label="Términos y condiciones" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terminos' } })} />
        <SettingsRow
          icon="hand.raised.fill"
          tint={tiles.green}
          label="Aviso de privacidad"
          detail="Qué guarda la app y qué nunca sale de tu teléfono"
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacidad' } })}
          last
        />
      </SettingsGroup>
      <SettingsGroup title="Respaldo" footer="Tus datos solo viven en este teléfono. Exporta un respaldo de vez en cuando, ponle contraseña y guárdalo en Archivos o iCloud Drive.">
        <SettingsRow icon="square.and.arrow.up" tint={tiles.blue} label="Exportar respaldo" onPress={exportBackup} />
        <SettingsRow icon="square.and.arrow.down" tint={tiles.teal} label="Importar respaldo" onPress={importBackup} last />
      </SettingsGroup>
      <SettingsGroup title="Zona de peligro" footer="Deja FinaMind como recién instalada. Exporta un respaldo antes si quieres conservar algo.">
        <SettingsRow icon="trash.fill" tint={tiles.red} label="Borrar todo y empezar de cero" hint="Pide confirmación antes de borrar" onPress={startWipe} destructive last />
      </SettingsGroup>
      <Text className="pb-4 text-center text-[13px] text-ink2 dark:text-ink2-dark">FinaMind 1.0.0 · tus datos viven solo en este teléfono.</Text>
    </Screen>
  );
}
