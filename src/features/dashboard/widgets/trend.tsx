import { View } from 'react-native';

import { IncomeExpenseBars } from '@/components/charts';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { formatMXN, type MonthStatement, type MonthTrend, type WidgetSize } from '@/domain';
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

/**
 * Lo que se dibuja del mes en curso. Sin nada anotado (recién terminado el onboarding) se usan tus ingresos
 * y pagos fijos del mes, para que no salga todo en $0.
 */
function thisMonth(now: MonthTrend | undefined, st: MonthStatement) {
  const income = now?.incomeCents ?? 0;
  const expense = now?.expenseCents ?? 0;
  const plan = income === 0 && expense === 0 && st.incomeCents + st.pendingExpenseCents > 0;
  return plan
    ? { plan, income: st.incomeCents, expense: st.pendingExpenseCents, incomeLabel: 'Te va a entrar', expenseLabel: 'Pagos fijos' }
    : { plan, income, expense, incomeLabel: 'Ingresos', expenseLabel: 'Gastos' };
}

export function TrendWidget({ trend, statement, size }: { trend: MonthTrend[]; statement: MonthStatement; size: WidgetSize }) {
  const colors = usePalette();
  const box = useWidgetBox();
  const now = trend[trend.length - 1];
  const m = thisMonth(now, statement);
  if (size === 's') {
    return (
      <WidgetShell accentKey="trend" icon="chart.bar.fill" title={now?.label ?? 'Este mes'}>
        <View accessible accessibilityLabel={`Este mes: ${m.incomeLabel.toLowerCase()} ${formatMXN(m.income)}, ${m.expenseLabel.toLowerCase()} ${formatMXN(m.expense)}`} className="flex-1 gap-1">
          <View>
            <Dot color={colors.income} label={m.incomeLabel} />
            <Money cents={m.income} size={16} count={false} className="text-ink dark:text-ink-dark" />
          </View>
          <View>
            <Dot color={colors.expense} label={m.expenseLabel} />
            <Money cents={m.expense} size={16} count={false} className="text-ink dark:text-ink-dark" />
          </View>
        </View>
      </WidgetShell>
    );
  }
  if (trend.filter((m) => m.incomeCents > 0 || m.expenseCents > 0).length < 2) return <TrendStart now={now} m={m} />;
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
function TrendStart({ now, m }: { now: MonthTrend | undefined; m: ReturnType<typeof thisMonth> }) {
  const colors = usePalette();
  const { income, expense } = m;
  const max = Math.max(1, income, expense);
  const rows = [
    { label: m.incomeLabel, cents: income, color: colors.income },
    { label: m.expenseLabel, cents: expense, color: colors.expense },
  ];
  return (
    <WidgetShell accentKey="trend" icon="chart.bar.fill" title={now ? `Tu ${now.label}` : 'Este mes'}>
      <View className="flex-1 justify-between">
        <View className="gap-2" accessible accessibilityLabel={`Este mes: ${m.incomeLabel.toLowerCase()} ${formatMXN(income)}, ${m.expenseLabel.toLowerCase()} ${formatMXN(expense)}`}>
          {rows.map((r) => (
            <View key={r.label} className="flex-row items-center gap-3">
              <Text className="w-20 text-xs text-ink2 dark:text-ink2-dark" numberOfLines={2}>
                {r.label}
              </Text>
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
          {m.plan ? 'Lo que planeaste para este mes. Anota tus movimientos para ver lo real.' : 'Cuando tengas más meses anotados, aquí verás cómo cambian tus ingresos y gastos.'}
        </Text>
      </View>
    </WidgetShell>
  );
}
