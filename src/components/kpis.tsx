import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from '@/components/icon';
import type { IconName } from '@/theme/icons';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { formatMXN, type Dashboard } from '@/domain';
import { useCountUp } from '@/hooks/use-count-up';
import { hero } from '@/theme/colors';
import { usePalette } from '@/theme/use-theme-sync';

export function Kpi({ label, cents, icon, tone }: { label: string; cents: number; icon: IconName; tone: string }) {
  const shown = useCountUp(cents);
  return (
    <View className="flex-1 gap-1.5 rounded-3xl bg-card p-3.5 dark:bg-card-dark" accessible accessibilityLabel={`${label}: ${formatMXN(cents)}`}>
      <View className="flex-row items-center gap-1.5">
        <Icon name={icon} color={tone} size={13} weight="semibold" />
        <Text className="text-[13px] font-medium text-ink2 dark:text-ink2-dark">{label}</Text>
      </View>
      <Text className="text-[17px] font-bold tabular-nums text-ink dark:text-ink-dark" adjustsFontSizeToFit numberOfLines={1}>
        {formatMXN(shown)}
      </Text>
    </View>
  );
}

/** RF-60: lo que puedes gastar hoy es lo primero que ves; ingreso, gasto y ahorro lo acompañan. */
export function Kpis({ d }: { d: Dashboard }) {
  const colors = usePalette();
  const free = useCountUp(d.freeAvailableCents);
  return (
    <View className="gap-3">
      <View className="overflow-hidden rounded-[22px]" accessible accessibilityLabel={`Puedes gastar hoy: ${formatMXN(d.freeAvailableCents)}`}>
        <LinearGradient colors={[hero.from, hero.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20, gap: 4 }}>
          <View className="flex-row items-center gap-1.5">
            <Icon name="dollarsign.circle.fill" color={hero.label} size={14} weight="semibold" />
            <Text className="text-[15px] font-medium" style={{ color: hero.label }}>
              Puedes gastar hoy
            </Text>
          </View>
          <Text className="text-[40px] font-bold leading-[48px] tracking-tight text-white tabular-nums" adjustsFontSizeToFit numberOfLines={1}>
            {formatMXN(free)}
          </Text>
        </LinearGradient>
      </View>
      <View className="flex-row gap-3">
        <Kpi label="Te entra" cents={d.incomeCents} icon="arrow.down.circle.fill" tone={colors.income} />
        <Kpi label="Gastaste" cents={d.totals.expenseCents} icon="arrow.up.circle.fill" tone={colors.expense} />
        <Kpi label="Ahorraste" cents={d.totals.savingCents} icon="leaf.fill" tone={colors.link} />
      </View>
    </View>
  );
}
