import { View } from 'react-native';

import { IncomeExpenseBars } from '@/components/charts';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { formatMXN, type MonthTrend, type WidgetSize } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

import { bodyHeight, Money, useWidgetBox, WidgetShell } from '../widget-kit';

// Widget del dashboard: Últimos 6 meses.

function Dot({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <View className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      <Text className="text-[11px] text-ink2 dark:text-ink2-dark">{label}</Text>
    </View>
  );
}

export function TrendWidget({ trend, size }: { trend: MonthTrend[]; size: WidgetSize }) {
  const colors = usePalette();
  const box = useWidgetBox();
  const now = trend[trend.length - 1];
  if (size === 's') {
    return (
      <WidgetShell accentKey="trend" icon="chart.bar.fill" title={now?.label ?? 'Este mes'}>
        <View accessible accessibilityLabel={`Este mes: ingresos ${formatMXN(now?.incomeCents ?? 0)}, gastos ${formatMXN(now?.expenseCents ?? 0)}`} className="flex-1 gap-1">
          <View>
            <Dot color={colors.income} label="Ingresos" />
            <Money cents={now?.incomeCents ?? 0} size={16} count={false} className="text-ink dark:text-ink-dark" />
          </View>
          <View>
            <Dot color={colors.expense} label="Gastos" />
            <Money cents={now?.expenseCents ?? 0} size={16} count={false} className="text-ink dark:text-ink-dark" />
          </View>
        </View>
      </WidgetShell>
    );
  }
  if (trend.filter((m) => m.incomeCents > 0 || m.expenseCents > 0).length < 2) return <TrendStart now={now} />;
  const summary = trend.map((m) => `${m.label}: ingresos ${formatMXN(m.incomeCents)}, gastos ${formatMXN(m.expenseCents)}`).join('. ');
  const legend = (
    <View className="flex-row gap-3">
      <Dot color={colors.income} label="Ingresos" />
      <Dot color={colors.expense} label="Gastos" />
    </View>
  );
  return (
    <WidgetShell accentKey="trend" icon="chart.bar.fill" title="Últimos 6 meses" trailing={legend}>
      <View accessible accessibilityLabel={summary} className="flex-1">
        <IncomeExpenseBars trend={trend} height={Math.max(60, bodyHeight(box))} mini={size !== 'l'} />
      </View>
    </WidgetShell>
  );
}

/** Con menos de dos meses de datos la gráfica se vería vacía: mejor el mes actual y qué esperar. */
function TrendStart({ now }: { now: MonthTrend | undefined }) {
  const colors = usePalette();
  const income = now?.incomeCents ?? 0;
  const expense = now?.expenseCents ?? 0;
  const max = Math.max(1, income, expense);
  const rows = [
    { label: 'Ingresos', cents: income, color: colors.income },
    { label: 'Gastos', cents: expense, color: colors.expense },
  ];
  return (
    <WidgetShell accentKey="trend" icon="chart.bar.fill" title={now ? `Tu ${now.label}` : 'Este mes'}>
      <View className="flex-1 justify-between">
        <View className="gap-2" accessible accessibilityLabel={`Este mes: ingresos ${formatMXN(income)}, gastos ${formatMXN(expense)}`}>
          {rows.map((r) => (
            <View key={r.label} className="flex-row items-center gap-3">
              <Text className="w-16 text-xs text-ink2 dark:text-ink2-dark">{r.label}</Text>
              <View className="flex-1">
                <ProgressBar ratio={r.cents / max} colors={[r.color, r.color]} height={10} />
              </View>
              <Text className="w-24 text-right text-sm font-semibold text-ink tabular-nums dark:text-ink-dark" numberOfLines={1} adjustsFontSizeToFit>
                {formatMXN(r.cents)}
              </Text>
            </View>
          ))}
        </View>
        <Text className="text-xs text-ink2 dark:text-ink2-dark" numberOfLines={2}>
          Cuando tengas más meses anotados, aquí verás cómo cambian tus ingresos y gastos.
        </Text>
      </View>
    </WidgetShell>
  );
}
