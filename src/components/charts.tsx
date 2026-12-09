import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { useFont } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { BarGroup, CartesianChart, Pie, PolarChart } from 'victory-native';

import type { CategorySpending, MonthTrend } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

/**
 * Gráficas con Victory Native (dibujadas con Skia en el hilo de UI).
 * Skia viene incluido en Expo Go, así que no hace falta un build propio.
 */

const ANIMATION = { type: 'timing', duration: 600 } as const;

/** Roboto en los ejes, igual que el resto de la app. Skia lee el .ttf directo; mientras carga, `null` oculta las etiquetas. */
function useAxisFont(size: number) {
  return useFont(Roboto_400Regular, size);
}

/** Empieza en ceros y al montar cambia a los datos reales: así las barras "crecen". */
function useGrowIn<T>(real: T[], zero: (item: T) => T): T[] {
  const [shown, setShown] = useState(() => real.map(zero));
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(real));
    return () => cancelAnimationFrame(id);
  }, [real]);
  return shown.length === real.length ? shown : real;
}

type TrendRow = { label: string; income: number; expense: number };

const compact = (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`);

/** Barras agrupadas de ingresos contra gastos por mes. `mini` = sin eje de montos (widget chico). */
export function IncomeExpenseBars({ trend, height, mini = false }: { trend: MonthTrend[]; height: number; mini?: boolean }) {
  const colors = usePalette();
  const font = useAxisFont(mini ? 10 : 11);
  const real = useMemo<TrendRow[]>(() => trend.map((m) => ({ label: m.label, income: m.incomeCents / 100, expense: Math.max(0, m.expenseCents) / 100 })), [trend]);
  const data = useGrowIn(real, (r) => ({ ...r, income: 0, expense: 0 }));
  const max = Math.max(1, ...real.map((r) => Math.max(r.income, r.expense)));
  return (
    <View style={{ height }}>
      <CartesianChart
        data={data}
        xKey="label"
        yKeys={['income', 'expense']}
        domain={{ y: [0, max] }}
        domainPadding={{ left: mini ? 14 : 22, right: mini ? 14 : 22, top: 6 }}
        padding={{ bottom: mini ? 0 : 2 }}
        frame={{ lineWidth: 0 }}
        xAxis={{ font, labelColor: colors.muted, lineWidth: 0, tickCount: data.length }}
        yAxis={[
          mini
            ? { font: null, lineWidth: 0, tickCount: 0 }
            : { font, labelColor: colors.muted, lineWidth: 0.5, lineColor: colors.line, tickCount: 3, formatYLabel: (v) => compact(Number(v)) },
        ]}>
        {({ points, chartBounds }) => (
          <BarGroup chartBounds={chartBounds} betweenGroupPadding={mini ? 0.35 : 0.4} withinGroupPadding={0.12} roundedCorners={{ topLeft: 4, topRight: 4 }}>
            <BarGroup.Bar points={points.income} color={colors.income} animate={ANIMATION} />
            <BarGroup.Bar points={points.expense} color={colors.expense} animate={ANIMATION} />
          </BarGroup>
        )}
      </CartesianChart>
    </View>
  );
}

/** Dona de gasto por categoría. `children` va encimado en el centro. */
export function SpendingDonut({ byCategory, radius, children }: { byCategory: CategorySpending[]; radius: number; children?: ReactNode }) {
  const colors = usePalette();
  const data = useMemo(() => byCategory.filter((c) => c.amountCents > 0).map((c) => ({ label: c.name, value: c.amountCents / 100, color: c.color })), [byCategory]);
  const size = radius * 2;
  return (
    <View style={{ width: size, height: size }}>
      <PolarChart data={data} labelKey="label" valueKey="value" colorKey="color" containerStyle={{ width: size, height: size }}>
        <Pie.Chart innerRadius="68%" startAngle={-90}>
          {() => (
            <>
              <Pie.Slice animate={ANIMATION} />
              {data.length > 1 && <Pie.SliceAngularInset angularInset={{ angularStrokeWidth: 2, angularStrokeColor: colors.card }} />}
            </>
          )}
        </Pie.Chart>
      </PolarChart>
      {children ? (
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}
