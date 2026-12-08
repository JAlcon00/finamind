import { Text, View } from 'react-native';

import { formatMXN, type BudgetResult } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

import { Card, CardTitle } from './screen';

/** RF-62 + FM-26: barra sólida por cubeta (asignado vs usado), con el color fijo de cada cubeta. */
export function BucketBars({ budget }: { budget: BudgetResult }) {
  const colors = usePalette();
  const rows = [...budget.buckets, budget.free];
  return (
    <Card>
      <CardTitle>Reparto del periodo · {formatMXN(budget.incomeCents)}</CardTitle>
      <View className="gap-3">
        {rows.map((b) => {
          const ratio = b.allocatedCents > 0 ? b.spentCents / b.allocatedCents : b.spentCents > 0 ? 1 : 0;
          const fill = ratio > 1 ? colors.negative : (colors.buckets[b.key as keyof typeof colors.buckets] ?? colors.buckets.other);
          const over = ratio > 1 ? ' (excedido)' : '';
          return (
            <View key={b.key} accessible accessibilityLabel={`${b.label}: usado ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}${over}`}>
              <View className="mb-1 flex-row justify-between">
                <Text className="text-sm font-medium text-slate-900 dark:text-slate-50">
                  {b.label} <Text className="text-xs text-slate-500">{Math.round(b.pct)}%</Text>
                </Text>
                <Text className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
                  {ratio > 1 ? '⚠︎ ' : ''}
                  {formatMXN(b.spentCents)} / {formatMXN(b.allocatedCents)}
                </Text>
              </View>
              <View className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <View style={{ height: '100%', width: `${Math.min(1, ratio) * 100}%`, borderRadius: 999, backgroundColor: fill }} />
              </View>
            </View>
          );
        })}
      </View>
      {budget.warnings.map((w) => (
        <Text key={w} className="mt-3 text-sm text-amber-700 dark:text-amber-400">
          {w}
        </Text>
      ))}
    </Card>
  );
}
