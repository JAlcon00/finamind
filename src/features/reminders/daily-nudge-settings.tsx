import { Alert, Switch, View } from 'react-native';

import { Segmented } from '@/components/form';
import { SettingsRow } from '@/components/settings-row';
import { Text } from '@/components/text';
import { confirm } from '@/services/confirm';
import { requestReminderPermission } from '@/services/reminders';
import { usePreferences } from '@/state/preferences-store';
import { tiles } from '@/theme/colors';

const HOURS = [
  { value: '13', label: '1 pm' },
  { value: '18', label: '6 pm' },
  { value: '20', label: '8 pm' },
  { value: '22', label: '10 pm' },
];

/**
 * FM-43: aviso diario para anotar, al estilo Duolingo. Solo suena si ese día no has anotado nada
 * y tu "¿Cómo vas?" está en "Con cuidado" o peor.
 */
export function DailyNudgeSettings() {
  const on = usePreferences((p) => p.dailyNudge);
  const setOn = usePreferences((p) => p.setDailyNudge);
  const hour = usePreferences((p) => p.nudgeHour);
  const setHour = usePreferences((p) => p.setNudgeHour);

  const toggle = async (next: boolean) => {
    const ok = await confirm(
      next
        ? {
            title: '¿Quieres que te recordemos anotar?',
            message:
              'Si un día no anotas nada y tus cuentas van «Con cuidado» o peor, te mandaremos un aviso. Si dejas de anotar, te avisaremos menos seguido y después de 2 semanas ya no.',
            confirmLabel: 'Sí, recuérdame',
          }
        : { title: '¿Dejar de recordarte anotar?', message: 'Ya no recibirás avisos para anotar tus gastos.', confirmLabel: 'Dejar de recordar', destructive: true },
    );
    if (!ok) return;
    if (!next) {
      setOn(false);
      return;
    }
    if (await requestReminderPermission()) setOn(true);
    else Alert.alert('Sin permiso', 'Activa las notificaciones de FinaMind (o de Expo Go) en Configuración del iPhone.');
  };

  return (
    <>
      <SettingsRow
        icon="flame.fill"
        tint={tiles.orange}
        label="Recordarme anotar"
        detail="Solo si ese día no anotaste y tus cuentas van «Con cuidado» o peor"
        accessory={<Switch value={on} onValueChange={toggle} accessibilityLabel="Recordarme anotar mis gastos" />}
      />
      {on ? (
        <View className="gap-2 px-4 pb-3">
          <Text className="text-xs text-ink2 dark:text-ink2-dark">¿A qué hora te aviso?</Text>
          <Segmented options={HOURS} value={String(hour)} onChange={(v) => setHour(Number(v))} />
        </View>
      ) : null}
    </>
  );
}
