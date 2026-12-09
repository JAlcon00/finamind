import { View } from 'react-native';
import { Text } from '@/components/text';

import { formatMXN, type MonthTrend } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

import { IncomeExpenseBars } from './charts';
import { Card, CardTitle } from './screen';

/** FM-19 (RF-64): ingresos contra gastos de los últimos 6 meses. */
export function TrendCard({ trend }: { trend: MonthTrend[] }) {
  const colors = usePalette();
  const INCOME = colors.income;
  const EXPENSE = colors.expense;
  const hasData = trend.some((m) => m.incomeCents || m.expenseCents);
  const summary = trend.map((m) => `${m.label}: ingresos ${formatMXN(m.incomeCents)}, gastos ${formatMXN(m.expenseCents)}`).join('. ');
  return (
    <Card>
      <CardTitle>Últimos 6 meses</CardTitle>
      {hasData ? (
        <View accessible accessibilityLabel={summary}>
          <IncomeExpenseBars trend={trend} height={160} />
          <View className="mt-2 flex-row gap-4">
            <Legend color={INCOME} label="Ingresos" />
            <Legend color={EXPENSE} label="Gastos" />
          </View>
        </View>
      ) : (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Aquí verás cómo cambian tus ingresos y gastos mes con mes.</Text>
      )}
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      <Text className="text-xs text-ink2 dark:text-ink2-dark">{label}</Text>
    </View>
  );
}
