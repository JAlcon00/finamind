import { router } from 'expo-router';
import { Alert, Switch, Text, View } from 'react-native';

import { AccountsCard } from '@/components/accounts-card';
import { Segmented } from '@/components/form';
import { Screen } from '@/components/screen';
import { SettingsGroup, SettingsRow } from '@/components/settings-row';
import { pickBackup, restoreBackup, shareBackup } from '@/services/backup';
import { authenticateBiometric, biometricLabel, clearPin } from '@/services/lock';
import { clearReminders, requestReminderPermission } from '@/services/reminders';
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

  // FM-22: activar pide crear el código; desactivar pide Face ID para que nadie más lo apague.
  const toggleLock = async (on: boolean) => {
    if (on) {
      router.push('/bloqueo');
      return;
    }
    const bio = await biometricLabel().catch(() => null);
    if (bio && !(await authenticateBiometric().catch(() => false))) return;
    setLock(false);
    await clearPin();
  };

  const toggleReminders = async (on: boolean) => {
    if (!on) {
      setReminders(false);
      await clearReminders();
      return;
    }
    if (await requestReminderPermission()) setReminders(true);
    else Alert.alert('Sin permiso', 'Activa las notificaciones de FinaMind (o de Expo Go) en Configuración del iPhone.');
  };
  const mutate = useFinance((f) => f.mutate);

  const reload = useFinance((f) => f.reload);

  const exportBackup = () => shareBackup().catch((e: Error) => Alert.alert('No se pudo exportar', e.message));

  const importBackup = async () => {
    const res = await pickBackup().catch((e: Error) => ({ status: 'invalid' as const, error: e.message }));
    if (res.status === 'cancelled') return;
    if (res.status === 'invalid') {
      Alert.alert('Respaldo rechazado', `${res.error} No se cambió nada.`);
      return;
    }
    const { backup } = res;
    Alert.alert(
      'Importar respaldo',
      `Se reemplazarán todos tus datos por los del respaldo del ${backup.exportedAt.slice(0, 10)} (${backup.data.transactions.length} movimientos).`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Importar',
          style: 'destructive',
          onPress: async () => {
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
  };

  // FM-25: eliminar una cuenta pide confirmación; sus movimientos se conservan.
  const confirmDeleteAccount = (id: string, name: string) =>
    Alert.alert(`Eliminar ${name}`, 'La cuenta deja de aparecer en tu dashboard y al capturar. Sus movimientos se conservan.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => mutate((r) => r.deleteAccount(id)) },
    ]);

  const accountMenu = (id: string) => {
    const acc = state.accounts.find((a) => a.id === id);
    if (!acc) return;
    Alert.alert(acc.name, undefined, [
      { text: 'Usar por defecto', onPress: () => mutate((r) => r.setDefaultAccount(id)) },
      { text: 'Eliminar', style: 'destructive', onPress: () => confirmDeleteAccount(id, acc.name) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  return (
    <Screen title="Ajustes">
      <SettingsGroup title="Apariencia">
        <View className="p-3">
          <Segmented options={OPTIONS} value={theme} onChange={setTheme} />
        </View>
      </SettingsGroup>
      <SettingsGroup title="Avisos y seguridad">
        <SettingsRow
          icon="bell.badge.fill"
          tint={tiles.red}
          label="Recordatorios"
          detail="Pagos, gastos fijos, corte y fecha límite, a las 9:00"
          accessory={<Switch value={remindersOn} onValueChange={toggleReminders} accessibilityLabel="Recordatorios de pagos" />}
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
      <SettingsGroup title="Tu dinero">
        <SettingsRow icon="building.columns.fill" tint={tiles.blue} label="Nueva cuenta" onPress={() => router.push('/cuenta-nueva')} />
        <SettingsRow icon="creditcard.fill" tint={tiles.orange} label="Nueva tarjeta" onPress={() => router.push('/tarjeta-nueva')} />
        <SettingsRow
          icon="square.grid.2x2.fill"
          tint={tiles.purple}
          label="Categorías y cubetas"
          detail="Ordena, crea y ajusta porcentajes"
          onPress={() => router.push('/categorias')}
          last
        />
      </SettingsGroup>
      <SettingsGroup title="Respaldo" footer="Tus datos solo viven en este teléfono. Exporta un respaldo de vez en cuando y guárdalo en Archivos o iCloud Drive.">
        <SettingsRow icon="square.and.arrow.up" tint={tiles.blue} label="Exportar respaldo" onPress={exportBackup} />
        <SettingsRow icon="square.and.arrow.down" tint={tiles.teal} label="Importar respaldo" onPress={importBackup} last />
      </SettingsGroup>
      <Text className="pb-4 text-center text-[13px] text-ink2 dark:text-ink2-dark">FinaMind 1.0.0 · tus datos viven solo en este teléfono.</Text>
    </Screen>
  );
}
