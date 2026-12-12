import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/text';
import { EVENT_ICON } from '@/components/upcoming-card';
import { addDays, type FinanceState, formatMXN, type ISODate, shortDate, upcomingEvents, type WidgetSize } from '@/domain';
import { widgetAccent } from '@/theme/colors';
import { type IconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

import { bodyHeight, RowTile, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';

// Widget del dashboard: Próximos pagos.

export function UpcomingWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const colors = usePalette();
  const box = useWidgetBox();
  const all = upcomingEvents(state, today);
  const thisWeek = all.filter((e) => e.date <= addDays(today, 7));
  // Sin nada esta semana se ve lo siguiente del mes (tu próximo pago, corte o ingreso) en vez de un widget vacío.
  const week = thisWeek.length ? thisWeek : all;
  const later = !thisWeek.length;
  const shell = { accentKey: 'upcoming', icon: 'calendar' as IconName, onPress: () => router.push('/calendario') };
  if (!week.length) {
    return (
      <WidgetShell {...shell} title="Próximos 7 días" label="Próximos 7 días: nada programado. Ver calendario">
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Nada programado esta semana.</Text>
      </WidgetShell>
    );
  }
  if (size === 's') {
    const e = week[0];
    return (
      <WidgetShell {...shell} title="Lo que sigue" label={`Próximo: ${shortDate(e.date)}, ${e.title}${e.amountCents ? `, ${formatMXN(e.amountCents)}` : ''}. Ver calendario`}>
        <View className="flex-1">
          <Text className="text-xs font-semibold uppercase" style={{ color: widgetAccent('upcoming')[0] }}>
            {shortDate(e.date)}
          </Text>
          <Text className="text-[15px] font-semibold leading-[19px] text-ink dark:text-ink-dark" numberOfLines={2}>
            {e.title}
          </Text>
          {e.amountCents ? <Text className="text-sm text-ink2 tabular-nums dark:text-ink2-dark">{formatMXN(e.amountCents)}</Text> : null}
          {week.length > 1 && !later ? <Text className="text-xs text-ink2 dark:text-ink2-dark">+{week.length - 1} más esta semana</Text> : null}
        </View>
      </WidgetShell>
    );
  }
  const rowH = size === 'l' ? 40 : 28;
  const fit = rowsThatFit(bodyHeight(box), rowH);
  return (
    <WidgetShell {...shell} title={later ? 'Lo que sigue' : 'Próximos 7 días'} label={`${later ? 'Lo que sigue' : 'Próximos 7 días'}. Ver calendario`}>
      <View className="flex-1">
        {week.slice(0, fit).map((e) => (
          <View key={`${e.kind}${e.date}${e.title}`} style={{ height: rowH }} className="flex-row items-center gap-2.5">
            <RowTile icon={EVENT_ICON[e.kind]} color={e.kind === 'income' ? colors.income : widgetAccent('upcoming')[0]} size={size === 'l' ? 28 : 22} />
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              <Text className="font-semibold">{shortDate(e.date)}</Text> · {e.title}
            </Text>
            {e.amountCents ? (
              <Text className={`text-sm font-medium tabular-nums ${e.kind === 'income' ? 'text-positive dark:text-positive-dark' : 'text-ink dark:text-ink-dark'}`}>
                {e.kind === 'income' ? '+' : ''}
                {formatMXN(e.amountCents)}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </WidgetShell>
  );
}
