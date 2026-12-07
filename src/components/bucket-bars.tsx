import { Text, View } from 'react-native';

import { formatMXN, type BudgetResult } from '@/domain';

import { Card, CardTitle } from './screen';

const COLORS: Record<string, string> = { fixed: '#6366f1', savings: '#22c55e', free: '#f59e0b' };

/** Reparto por cubeta: asignado vs usado (RF-62; el degradado llega con FM-13). */
export function BucketBars({ budget }: { budget: BudgetResult }) {
  const rows = [...budget.buckets, budget.free];
  return (
    <Card>
      <CardTitle>Reparto del periodo · {formatMXN(budget.incomeCents)}</CardTitle>
      <View className="gap-3">
        {rows.map((b) => {
          const used = b.allocatedCents > 0 ? Math.min(1, b.spentCents / b.allocatedCents) : 0;
          return (
            <View key={b.key} accessible accessibilityLabel={`${b.label}: usado ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}`}>
              <View className="mb-1 flex-row justify-between">
                <Text className="text-sm font-medium text-slate-900 dark:text-slate-50">{b.label}</Text>
                <Text className="text-sm text-slate-500 dark:text-slate-400">
                  {formatMXN(b.spentCents)} / {formatMXN(b.allocatedCents)}
                </Text>
              </View>
              <View className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <View className="h-2 rounded-full" style={{ width: `${used * 100}%`, backgroundColor: COLORS[b.key] ?? '#64748b' }} />
              </View>
            </View>
          );
        })}
      </View>
      {budget.warnings.map((w) => (
        <Text key={w} className="mt-3 text-sm text-amber-600 dark:text-amber-400">
          {w}
        </Text>
      ))}
    </Card>
  );
}
