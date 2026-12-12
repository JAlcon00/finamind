import { View } from 'react-native';

import { SpendingDonut } from '@/components/charts';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { type Dashboard, formatMXN, type WidgetSize } from '@/domain';
import { widgetAccent } from '@/theme/colors';

import { bodyHeight, Money, padFor, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';
import { Caption, Empty } from './shared';

// Widget del dashboard: ¿En qué gastas?.

const totalOf = (list: Dashboard['byCategory']) => list.reduce((a, c) => a + c.amountCents, 0);

/** Sin gastos anotados (p. ej. recién terminado el onboarding) se ven tus pagos fijos de estos días. */
function sourceOf(d: Dashboard) {
  const plan = totalOf(d.byCategory) <= 0;
  const byCategory = plan ? d.committed : d.byCategory;
  const small = plan ? 'Pagos fijos' : 'Gastos';
  return { plan, byCategory, top: byCategory.slice(0, 5), total: totalOf(byCategory), titles: { s: small, full: plan ? 'Tus pagos fijos' : '¿En qué gastas?' } };
}

export function DonutWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const box = useWidgetBox();
  const { plan, byCategory, top, total, titles } = sourceOf(d);
  if (total <= 0) return <Empty k="donut" icon="chart.pie.fill" title="¿En qué gastas?" detail="Aún no hay gastos en estos días." />;
  const small = size === 's';
  const body = bodyHeight(box);
  const radius = Math.floor(Math.min(small ? (body - 22) / 2 : body / 2, (box.width - padFor(size) * 2) * (small ? 0.5 : 0.25)));
  const rows = small ? 0 : Math.min(size === 'l' ? 5 : 3, rowsThatFit(body - 48, size === 'l' ? 26 : 20, 0));
  return (
    <WidgetShell accentKey="donut" icon="chart.pie.fill" title={small ? titles.s : titles.full}>
      <View
        accessible
        accessibilityLabel={`${plan ? 'Pagos fijos de estos días' : 'Gasto total'} ${formatMXN(total)}. ${top
          .slice(0, 3)
          .map((c, i) => `${i + 1}. ${c.name}: ${formatMXN(c.amountCents)}`)
          .join(', ')}`}
        className={small ? 'flex-1 items-center justify-between' : 'flex-1 flex-row items-center gap-4'}>
        <SpendingDonut byCategory={byCategory} radius={radius}>
          {size === 'l' ? <Icon name="cart.fill" color={widgetAccent('donut')[0]} size={Math.round(radius * 0.4)} /> : null}
        </SpendingDonut>
        {small ? (
          <Money cents={total} size={15} className="text-center text-ink dark:text-ink-dark" />
        ) : (
          <View className="flex-1 gap-1">
            <Caption>{plan ? 'Vas a pagar' : 'Gastaste'}</Caption>
            <Money cents={total} size={size === 'l' ? 22 : 16} className="text-ink dark:text-ink-dark" />
            {top.slice(0, rows).map((c) => (
              <View key={c.categoryId} style={{ height: size === 'l' ? 26 : 20 }} className="flex-row items-center gap-1.5">
                <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                <Text className="flex-1 text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
                  {c.name}
                </Text>
                <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark">{Math.round((c.amountCents / total) * 100)}%</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </WidgetShell>
  );
}
