import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { type Dashboard, formatMXN, FREE_LABEL, type WidgetSize } from '@/domain';
import { bucketGradient } from '@/theme/colors';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

import { bodyHeight, Money, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';
import { Caption } from './shared';

// Widget del dashboard: Apartados (cubetas).

const ratioOf = (spent: number, alloc: number) => (alloc > 0 ? spent / alloc : spent > 0 ? 1 : 0);

export function BucketsWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const dark = useIsDark();
  const colors = usePalette();
  const box = useWidgetBox();
  const { budget } = d;
  if (size === 's') {
    const f = budget.free;
    const left = f.allocatedCents - f.spentCents;
    const ratio = ratioOf(f.spentCents, f.allocatedCents);
    return (
      <WidgetShell accentKey="buckets" icon="tray.2.fill" title={FREE_LABEL} help="paraGastar">
        <View accessible accessibilityLabel={`${FREE_LABEL}: usaste ${formatMXN(f.spentCents)} de ${formatMXN(f.allocatedCents)}`} className="flex-1 gap-1.5">
          <View>
            <Caption>{left >= 0 ? 'Te quedan' : 'Te pasaste'}</Caption>
            <Money cents={left} abs size={20} className={left < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'} />
          </View>
          <ProgressBar ratio={ratio} colors={bucketGradient('free', ratio > 1, dark)} height={8} />
        </View>
      </WidgetShell>
    );
  }
  const all = [...budget.buckets, budget.free];
  const large = size === 'l';
  const rowH = large ? 46 : 22;
  const rows = all.slice(0, rowsThatFit(bodyHeight(box), rowH));
  return (
    <WidgetShell accentKey="buckets" icon="tray.2.fill" title={`Tus apartados · ${formatMXN(budget.incomeCents)}`} help="apartados">
      <View className={large ? 'gap-5' : 'flex-1 justify-around'}>
        {rows.map((b) => {
          const ratio = ratioOf(b.spentCents, b.allocatedCents);
          const over = ratio > 1;
          const a11y = `${b.label}: usaste ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}${over ? ', te pasaste' : ''}`;
          if (!large)
            return (
              <View key={b.key} accessible accessibilityLabel={a11y} className="flex-row items-center gap-3">
                <Text className="w-24 text-xs font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                  {b.label}
                </Text>
                <View className="flex-1">
                  <ProgressBar ratio={ratio} colors={bucketGradient(b.key, over, dark)} height={8} />
                </View>
                <Text className={`w-10 text-right text-xs tabular-nums ${over ? 'font-semibold text-danger dark:text-danger-dark' : 'text-ink2 dark:text-ink2-dark'}`}>
                  {Math.round(ratio * 100)}%
                </Text>
              </View>
            );
          return (
            <View key={b.key} accessible accessibilityLabel={a11y} className="gap-1">
              <View className="flex-row items-center gap-2">
                <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: bucketGradient(b.key, false, dark)[0] }} />
                <Text className="flex-1 text-sm font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                  {b.label}
                </Text>
                {over ? <Icon name="exclamationmark.triangle.fill" color={colors.danger} size={12} /> : null}
                <Text className={`text-[13px] tabular-nums ${over ? 'font-semibold text-danger dark:text-danger-dark' : 'text-ink2 dark:text-ink2-dark'}`} numberOfLines={1}>
                  {formatMXN(b.spentCents)} / {formatMXN(b.allocatedCents)}
                </Text>
              </View>
              <ProgressBar ratio={ratio} colors={bucketGradient(b.key, over, dark)} height={10} />
            </View>
          );
        })}
      </View>
    </WidgetShell>
  );
}
