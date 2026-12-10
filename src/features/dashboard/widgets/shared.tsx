import { View } from 'react-native';

import { Text } from '@/components/text';
import { type DashboardCardKey } from '@/domain';
import { type IconName } from '@/theme/icons';

import { Money, WidgetShell } from '../widget-kit';

// Piezas que comparten varios widgets del dashboard.

/** Etiqueta chica arriba de una cifra. */
export function Caption({ children, tone }: { children: string; tone?: string }) {
  return (
    <Text className={`text-xs ${tone ? '' : 'text-ink2 dark:text-ink2-dark'}`} style={tone ? { color: tone } : undefined} numberOfLines={1}>
      {children}
    </Text>
  );
}

export function Empty({ k, icon, title, detail }: { k: DashboardCardKey; icon: IconName; title: string; detail: string }) {
  return (
    <WidgetShell accentKey={k} icon={icon} title={title}>
      <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={4}>
        {detail}
      </Text>
    </WidgetShell>
  );
}

/** Columnas de cifras con su etiqueta (mediano). */
export function Figures({ items }: { items: { label: string; cents: number; tone?: string; dot?: string }[] }) {
  return (
    <View className="flex-row gap-3">
      {items.map((it) => (
        <View key={it.label} className="flex-1">
          <View className="flex-row items-center gap-1">
            {it.dot ? <View className="h-2 w-2 rounded-full" style={{ backgroundColor: it.dot }} /> : null}
            <Text className="flex-1 text-xs text-ink2 dark:text-ink2-dark" numberOfLines={1}>
              {it.label}
            </Text>
          </View>
          <Money cents={it.cents} size={19} count={false} className="text-ink dark:text-ink-dark" style={it.tone ? { color: it.tone } : undefined} />
        </View>
      ))}
    </View>
  );
}
