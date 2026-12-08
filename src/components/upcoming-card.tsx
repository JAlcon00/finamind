import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { addDays, formatMXN, shortDate, upcomingEvents, type CalendarEvent, type EventKind, type FinanceState, type ISODate } from '@/domain';

import { Card, CardTitle } from './screen';

export const EVENT_ICON: Record<EventKind, string> = { income: '💰', fixed: '📌', card_cutoff: '✂️', card_due: '⏰' };

export function EventRow({ e }: { e: CalendarEvent }) {
  const sign = e.kind === 'income' ? '+' : '';
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text className="flex-1 text-sm text-slate-900 dark:text-slate-50" numberOfLines={1}>
        {EVENT_ICON[e.kind]} {shortDate(e.date)} · {e.title}
      </Text>
      {e.amountCents ? (
        <Text className={`text-sm font-medium tabular-nums ${e.kind === 'income' ? 'text-green-700 dark:text-green-400' : 'text-slate-900 dark:text-slate-50'}`}>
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
      {week.length ? week.slice(0, 6).map((e) => <EventRow key={`${e.kind}${e.date}${e.title}`} e={e} />) : <Text className="text-sm text-slate-500 dark:text-slate-400">Nada programado esta semana.</Text>}
      <Pressable onPress={() => router.push('/calendario')} accessibilityRole="button" hitSlop={8} className="mt-1 min-h-11 justify-center">
        <Text className="text-sm font-medium text-brand dark:text-brand-dark">Ver calendario</Text>
      </Pressable>
    </Card>
  );
}
