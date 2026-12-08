import { router } from 'expo-router';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import { AccountsCard } from '@/components/accounts-card';
import { PrimaryButton } from '@/components/form';
import { Card, CardTitle, Screen } from '@/components/screen';
import { pickBackup, restoreBackup, shareBackup } from '@/services/backup';
import { authenticateBiometric, biometricLabel, clearPin } from '@/services/lock';
import { clearReminders, requestReminderPermission } from '@/services/reminders';
import { useFinance } from '@/state/finance-store';
import { usePreferences, type ThemePreference } from '@/state/preferences-store';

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
    Alert.alert('Importar respaldo', `Se reemplazarán todos tus datos por los del respaldo del ${backup.exportedAt.slice(0, 10)} (${backup.data.transactions.length} movimientos).`, [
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
    ]);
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
      <Card>
        <CardTitle>Apariencia</CardTitle>
        <View className="flex-row rounded-xl bg-slate-100 p-1 dark:bg-slate-800" accessibilityRole="radiogroup">
          {OPTIONS.map((o) => {
            const selected = theme === o.value;
            return (
              <Pressable
                key={o.value}
                onPress={() => setTheme(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                className={`flex-1 items-center rounded-lg py-2 ${selected ? 'bg-white dark:bg-slate-600' : ''}`}>
                <Text className={`text-sm ${selected ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-300'}`}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      <Card>
        <CardTitle>Recordatorios</CardTitle>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 pr-3 text-sm text-slate-700 dark:text-slate-200">Días de pago, gastos fijos, un día antes del corte y la fecha límite de tus tarjetas, a las 9:00.</Text>
          <Switch value={remindersOn} onValueChange={toggleReminders} accessibilityLabel="Recordatorios de pagos" />
        </View>
      </Card>
      <Card>
        <CardTitle>Bloqueo</CardTitle>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 pr-3 text-sm text-slate-700 dark:text-slate-200">Pedir Face ID o un código de 4 dígitos al abrir FinaMind.</Text>
          <Switch value={lockOn} onValueChange={toggleLock} accessibilityLabel="Bloqueo con Face ID o código" />
        </View>
      </Card>
      <AccountsCard state={state} onPressAccount={accountMenu} />
      <PrimaryButton label="Nueva cuenta" tone="plain" onPress={() => router.push('/cuenta-nueva')} />
      <PrimaryButton label="Nueva tarjeta" tone="plain" onPress={() => router.push('/tarjeta-nueva')} />
      <PrimaryButton label="Categorías y cubetas" tone="plain" onPress={() => router.push('/categorias')} />
      <Card className="gap-3">
        <CardTitle>Respaldo</CardTitle>
        <Text className="text-sm text-slate-600 dark:text-slate-300">Tus datos solo viven en este teléfono. Exporta un respaldo de vez en cuando y guárdalo en Archivos o iCloud Drive.</Text>
        <PrimaryButton label="Exportar respaldo" tone="plain" onPress={exportBackup} />
        <PrimaryButton label="Importar respaldo" tone="plain" onPress={importBackup} />
      </Card>
      <Card>
        <CardTitle>Acerca de</CardTitle>
        <Text className="text-sm text-slate-600 dark:text-slate-300">FinaMind 1.0.0 · tus datos viven solo en este teléfono.</Text>
      </Card>
    </Screen>
  );
}
