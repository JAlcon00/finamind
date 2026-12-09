import { View } from 'react-native';
import { Text } from '@/components/text';
import { BarChart } from 'react-native-gifted-charts';

import { formatMXN, type MonthTrend } from '@/domain';
import { FONT_FAMILY } from '@/theme/font-weight';
import { usePalette } from '@/theme/use-theme-sync';

import { Card, CardTitle } from './screen';

/** FM-19 (RF-64): ingresos contra gastos de los últimos 6 meses. */
export function TrendCard({ trend }: { trend: MonthTrend[] }) {
  const colors = usePalette();
  const INCOME = colors.income;
  const EXPENSE = colors.expense;
  const hasData = trend.some((m) => m.incomeCents || m.expenseCents);
  const data = trend.flatMap((m) => [
    { value: m.incomeCents / 100, frontColor: INCOME, spacing: 2, label: m.label, labelWidth: 34, labelTextStyle: { color: colors.muted, fontSize: 11, fontFamily: FONT_FAMILY.regular } },
    { value: Math.max(0, m.expenseCents) / 100, frontColor: EXPENSE },
  ]);
  const summary = trend.map((m) => `${m.label}: ingresos ${formatMXN(m.incomeCents)}, gastos ${formatMXN(m.expenseCents)}`).join('. ');
  return (
    <Card>
      <CardTitle>Últimos 6 meses</CardTitle>
      {hasData ? (
        <View accessible accessibilityLabel={summary}>
          <BarChart
            data={data}
            barWidth={12}
            spacing={16}
            initialSpacing={8}
            roundedTop
            roundedBottom
            hideRules
            noOfSections={3}
            yAxisThickness={0}
            xAxisThickness={0}
            yAxisTextStyle={{ color: colors.muted, fontSize: 10, fontFamily: FONT_FAMILY.regular }}
            formatYLabel={(v) => (Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : v)}
            height={140}
            disableScroll
            isAnimated
            animationDuration={600}
          />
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
