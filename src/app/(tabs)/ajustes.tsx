import { Pressable, Text, View } from 'react-native';

import { Card, CardTitle, Screen } from '@/components/screen';
import { usePreferences, type ThemePreference } from '@/state/preferences-store';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Automático' },
];

export default function SettingsScreen() {
  const theme = usePreferences((p) => p.theme);
  const setTheme = usePreferences((p) => p.setTheme);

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
        <CardTitle>Acerca de</CardTitle>
        <Text className="text-sm text-slate-600 dark:text-slate-300">FinaMind 1.0.0 · tus datos viven solo en este teléfono.</Text>
      </Card>
    </Screen>
  );
}
