import { View } from 'react-native';
import { Text } from '@/components/text';
import { PieChart } from 'react-native-gifted-charts';

import { formatMXN, type CategorySpending } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

import { Card, CardTitle } from './screen';

/** RF-61: dona de gasto por categoría y top 5. */
export function CategoryDonut({ byCategory, top5, radius = 90 }: { byCategory: CategorySpending[]; top5: CategorySpending[]; radius?: number }) {
  const colors = usePalette();
  const total = byCategory.reduce((a, c) => a + c.amountCents, 0);
  if (total <= 0) {
    return (
      <Card>
        <CardTitle>¿En qué gastas?</CardTitle>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Aún no hay gastos en estos días.</Text>
      </Card>
    );
  }
  return (
    <Card>
      <CardTitle>¿En qué gastas?</CardTitle>
      <View className="items-center py-2" accessible accessibilityLabel={`Gasto total ${formatMXN(total)}`}>
        <PieChart
          data={byCategory.map((c) => ({ value: c.amountCents / 100, color: c.color }))}
          donut
          radius={radius}
          innerRadius={Math.round(radius * 0.69)}
          innerCircleColor={colors.card}
          centerLabelComponent={() => (
            <View className="items-center">
              <Text className="text-xs text-ink2 dark:text-ink2-dark">Gastado</Text>
              <Text className="text-base font-bold text-ink dark:text-ink-dark">{formatMXN(total)}</Text>
            </View>
          )}
        />
      </View>
      <View className="mt-2 gap-2">
        {top5.map((c, i) => (
          <View key={c.categoryId} className="flex-row items-center justify-between" accessible accessibilityLabel={`${i + 1}. ${c.name}: ${formatMXN(c.amountCents)}`}>
            <View className="flex-row items-center gap-2">
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
              <Text className="text-sm text-ink dark:text-ink-dark">
                {i + 1}. {c.name}
              </Text>
            </View>
            <Text className="text-sm font-medium text-ink dark:text-ink-dark">
              {formatMXN(c.amountCents)} · {Math.round((c.amountCents / total) * 100)}%
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
