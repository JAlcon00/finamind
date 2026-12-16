import { router } from 'expo-router';
import { View } from 'react-native';

import { LinkButton, PrimaryButton } from '@/components/form';
import { Icon } from '@/components/icon';
import { Card } from '@/components/screen';
import { Text } from '@/components/text';
import { nextProfileTask, type FinanceState, type ProfileTask } from '@/domain';
import { usePreferences } from '@/state/preferences-store';
import { type IconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

const COPY: Record<ProfileTask, { icon: IconName; title: string; detail: string; action: string }> = {
  cards: { icon: 'creditcard.fill', title: '¿Tienes tarjeta de crédito?', detail: 'Te aviso antes de la fecha de pago y cuento tus compras a meses.', action: 'Agregar tarjeta' },
  fixed: { icon: 'calendar', title: 'Anota tus pagos fijos uno por uno', detail: 'Renta, luz, teléfono: así te aviso un día antes de cada pago.', action: 'Agregar pagos fijos' },
  accounts: { icon: 'banknote.fill', title: '¿Tienes dinero en otro lado?', detail: 'Agrega tu efectivo, tu tarjeta de débito o tu banco y cuánto tienes hoy.', action: 'Agregar cuentas' },
  goals: { icon: 'star.fill', title: '¿Para qué quieres ahorrar?', detail: 'Ponle nombre y cantidad, y ve cómo avanza tu meta.', action: 'Crear una meta' },
};

/**
 * FM-54: lo que el onboarding ya no pregunta se sugiere aquí, una cosa a la vez.
 * Desaparece cuando ya hay datos de ese tipo o cuando tocas «Ahora no».
 */
export function CompleteProfileCard({ state }: { state: FinanceState }) {
  const colors = usePalette();
  const dismissed = usePreferences((p) => p.profileDismissed ?? []);
  const dismiss = usePreferences((p) => p.dismissProfileTask);
  const task = nextProfileTask(state, dismissed);
  if (!task) return null;
  const c = COPY[task];
  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3">
        <Icon name={c.icon} size={22} color={colors.link} />
        <View className="flex-1 gap-0.5">
          <Text accessibilityRole="header" className="text-base font-semibold text-ink dark:text-ink-dark">
            {c.title}
          </Text>
          <Text className="text-sm text-ink2 dark:text-ink2-dark">{c.detail}</Text>
        </View>
      </View>
      <PrimaryButton label={c.action} tone="plain" onPress={() => router.push({ pathname: '/completar', params: { que: task } })} />
      <View className="items-center">
        <LinkButton label="Ahora no" onPress={() => dismiss(task)} />
      </View>
    </Card>
  );
}
