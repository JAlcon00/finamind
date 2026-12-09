import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { DEFAULT_LAYOUT, toggleCard, type DashboardCardKey, type DashboardLayout } from '@/domain';
import { announce } from '@/services/a11y';
import { haptic } from '@/services/haptics';
import { enterFade, exitFade, layoutSpring } from '@/theme/motion';
import type { IconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

export const CARD_META: Record<DashboardCardKey, { label: string; icon: IconName }> = {
  paycheck: { label: 'De tu pago', icon: 'banknote.fill' },
  kpis: { label: 'Puedes gastar hoy', icon: 'dollarsign.circle.fill' },
  statement: { label: 'Lo que entró y salió', icon: 'list.bullet.rectangle' },
  health: { label: '¿Cómo vas?', icon: 'heart.text.square.fill' },
  buckets: { label: 'Tus apartados', icon: 'tray.2.fill' },
  trend: { label: 'Últimos 6 meses', icon: 'chart.bar.fill' },
  upcoming: { label: 'Próximos pagos', icon: 'calendar' },
  cards: { label: 'Tarjetas', icon: 'creditcard.fill' },
  donut: { label: '¿En qué gastas?', icon: 'chart.pie.fill' },
  accounts: { label: 'Cuentas', icon: 'building.columns.fill' },
  streak: { label: 'Días seguidos anotando', icon: 'flame.fill' },
};

/**
 * FM-28: debajo de la cuadrícula en modo edición. Widgets quitados para volver a agregarlos
 * (como la galería de widgets de iOS) y la opción de restablecer el acomodo original.
 */
export function DashboardEditor({ layout, update }: { layout: DashboardLayout; update: (fn: (l: DashboardLayout) => DashboardLayout) => void }) {
  const colors = usePalette();
  const hidden = layout.order.filter((k) => layout.hidden.includes(k));
  return (
    <Animated.View entering={enterFade} exiting={exitFade} layout={layoutSpring} className="gap-3">
      <Text className="px-1 text-[13px] text-ink2 dark:text-ink2-dark">
        Arrastra un widget para moverlo. Toca la esquina para cambiar su tamaño o arrástrala para estirarlo; el − lo quita.
      </Text>
      {hidden.length ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className="px-1 text-[13px] font-semibold text-ink2 dark:text-ink2-dark">
            Agregar widgets
          </Text>
          {hidden.map((k) => (
            <Pressable
              key={k}
              onPress={() => {
                haptic.select();
                update((l) => toggleCard(l, k));
                announce(`${CARD_META[k].label} agregado al final`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Agregar ${CARD_META[k].label}`}
              className="min-h-[56px] flex-row items-center gap-3 rounded-2xl bg-card px-3 dark:bg-card-dark">
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-brand-soft dark:bg-brand-soft-dark">
                <Icon name={CARD_META[k].icon} color={colors.brand} size={17} />
              </View>
              <Text className="flex-1 text-[17px] text-ink dark:text-ink-dark">{CARD_META[k].label}</Text>
              <Icon name="plus.circle.fill" color={colors.positive} size={24} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <Pressable
        onPress={() => {
          haptic.select();
          update(() => DEFAULT_LAYOUT);
          announce('Acomodo original restablecido');
        }}
        accessibilityRole="button"
        className="min-h-11 items-center justify-center">
        <Text className="text-base font-medium text-brand dark:text-brand-dark">Restablecer acomodo original</Text>
      </Pressable>
    </Animated.View>
  );
}
