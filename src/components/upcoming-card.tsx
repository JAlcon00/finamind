import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { addDays, formatMXN, shortDate, upcomingEvents, type CalendarEvent, type EventKind, type FinanceState, type ISODate } from '@/domain';

import { type IconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

import { Icon } from './icon';
import { Card, CardTitle } from './screen';

export const EVENT_ICON: Record<EventKind, IconName> = {
  income: 'arrow.down.circle.fill',
  fixed: 'pin.fill',
  card_charge: 'creditcard.fill',
  card_cutoff: 'scissors',
  card_due: 'alarm.fill',
};

export function EventRow({ e }: { e: CalendarEvent }) {
  const colors = usePalette();
  const sign = e.kind === 'income' ? '+' : '';
  return (
    <View className="flex-row items-center justify-between gap-2 py-1">
      <Icon name={EVENT_ICON[e.kind]} size={15} color={e.kind === 'income' ? colors.income : colors.muted} />
      <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
        {shortDate(e.date)} · {e.title}
      </Text>
      {e.amountCents ? (
        <Text className={`text-sm font-medium ${e.kind === 'income' ? 'text-positive dark:text-positive-dark' : 'text-ink dark:text-ink-dark'}`}>
          {sign}
          {formatMXN(e.amountCents)}
        </Text>
      ) : null}
    </View>
  );
}

/** RF-13: lo que viene en los próximos 7 días. */
export function UpcomingCard({ state, today }: { state: FinanceState; today: ISODate }) {
  const week = upcomingEvents(state, today, 7).filter((e) => e.date <= addDays(today, 7));
  return (
    <Card>
      <CardTitle>Próximos 7 días</CardTitle>
      {week.length ? (
        week.slice(0, 6).map((e) => <EventRow key={`${e.kind}${e.date}${e.title}`} e={e} />)
      ) : (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Nada programado esta semana.</Text>
      )}
      <Pressable onPress={() => router.push('/calendario')} accessibilityRole="button" hitSlop={8} className="mt-1 min-h-11 justify-center">
        <Text className="text-sm font-medium text-brand dark:text-brand-dark">Ver calendario</Text>
      </Pressable>
    </Card>
  );
}
