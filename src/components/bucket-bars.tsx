import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';

import { formatMXN, type BudgetResult } from '@/domain';

import { Card, CardTitle } from './screen';

const GRADIENTS: Record<string, [string, string]> = {
  fixed: ['#818cf8', '#4f46e5'],
  savings: ['#4ade80', '#16a34a'],
  free: ['#fcd34d', '#f59e0b'],
};
const OVER: [string, string] = ['#f87171', '#dc2626'];

/** RF-62: barras con degradado por cubeta (asignado vs usado). */
export function BucketBars({ budget }: { budget: BudgetResult }) {
  const rows = [...budget.buckets, budget.free];
  return (
    <Card>
      <CardTitle>Reparto del periodo · {formatMXN(budget.incomeCents)}</CardTitle>
      <View className="gap-3">
        {rows.map((b) => {
          const ratio = b.allocatedCents > 0 ? b.spentCents / b.allocatedCents : b.spentCents > 0 ? 1 : 0;
          const colors = ratio > 1 ? OVER : (GRADIENTS[b.key] ?? ['#94a3b8', '#475569']);
          return (
            <View key={b.key} accessible accessibilityLabel={`${b.label}: usado ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}`}>
              <View className="mb-1 flex-row justify-between">
                <Text className="text-sm font-medium text-slate-900 dark:text-slate-50">
                  {b.label} <Text className="text-xs text-slate-500">{Math.round(b.pct)}%</Text>
                </Text>
                <Text className="text-sm text-slate-500 dark:text-slate-400">
                  {formatMXN(b.spentCents)} / {formatMXN(b.allocatedCents)}
                </Text>
              </View>
              <View className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: '100%', width: `${Math.min(1, ratio) * 100}%`, borderRadius: 999 }} />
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
