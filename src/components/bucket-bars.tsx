import { Icon } from '@/components/icon';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { formatMXN, type BudgetResult } from '@/domain';
import { bucketGradient } from '@/theme/colors';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

import { ProgressBar } from './progress-bar';
import { Card, CardTitle } from './screen';

/** RF-62: barras con degradado por cubeta (asignado vs usado). */
export function BucketBars({ budget }: { budget: BudgetResult }) {
  const colors = usePalette();
  const dark = useIsDark();
  const rows = [...budget.buckets, budget.free];
  return (
    <Card>
      <CardTitle help="apartados">Tus apartados · {formatMXN(budget.incomeCents)}</CardTitle>
      <View className="gap-3">
        {rows.map((b) => {
          const ratio = b.allocatedCents > 0 ? b.spentCents / b.allocatedCents : b.spentCents > 0 ? 1 : 0;
          const over = ratio > 1;
          return (
            <View key={b.key} accessible accessibilityLabel={`${b.label}: usaste ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}${over ? ', te pasaste' : ''}`}>
              <View className="mb-1 flex-row justify-between">
                <Text className="text-sm font-medium text-ink dark:text-ink-dark">
                  {b.label} <Text className="text-xs text-ink2 dark:text-ink2-dark">{Math.round(b.pct)}%</Text>
                </Text>
                <View className="flex-row items-center gap-1">
                  {over ? <Icon name="exclamationmark.triangle.fill" color={colors.danger} size={12} /> : null}
                  <Text className={`text-sm tabular-nums ${over ? 'font-semibold text-danger dark:text-danger-dark' : 'text-ink2 dark:text-ink2-dark'}`}>
                    {formatMXN(b.spentCents)} / {formatMXN(b.allocatedCents)}
                  </Text>
                </View>
              </View>
              <ProgressBar ratio={ratio} colors={bucketGradient(b.key, over, dark)} />
              {b.carryInCents > 0 ? <Text className="mt-1 text-xs text-ink2 dark:text-ink2-dark">Incluye {formatMXN(b.carryInCents)} que ya habías apartado antes.</Text> : null}
            </View>
          );
        })}
      </View>
      {budget.warnings.map((w) => (
        <Text key={w} className="mt-3 text-sm text-warning dark:text-warning-dark">
          {w}
        </Text>
      ))}
    </Card>
  );
}
