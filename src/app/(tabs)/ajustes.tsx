import { router } from 'expo-router';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import { AccountsCard } from '@/components/accounts-card';
import { PrimaryButton } from '@/components/form';
import { Card, CardTitle, Screen } from '@/components/screen';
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

  const accountMenu = (id: string) => {
    const acc = state.accounts.find((a) => a.id === id);
    if (!acc) return;
    Alert.alert(acc.name, undefined, [
      { text: 'Usar por defecto', onPress: () => mutate((r) => r.setDefaultAccount(id)) },
      { text: 'Eliminar', style: 'destructive', onPress: () => mutate((r) => r.deleteAccount(id)) },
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
      <AccountsCard state={state} onPressAccount={accountMenu} />
      <PrimaryButton label="Nueva cuenta" tone="plain" onPress={() => router.push('/cuenta-nueva')} />
      <PrimaryButton label="Nueva tarjeta" tone="plain" onPress={() => router.push('/tarjeta-nueva')} />
      <Card>
        <CardTitle>Acerca de</CardTitle>
        <Text className="text-sm text-slate-600 dark:text-slate-300">FinaMind 1.0.0 · tus datos viven solo en este teléfono.</Text>
      </Card>
    </Screen>
  );
}
