import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen } from '@/components/form';
import { Card } from '@/components/screen';
import { EventRow } from '@/components/upcoming-card';
import { formatDate, todayISO, upcomingEvents } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** RF-13: calendario de próximos pagos (60 días). */
export default function CalendarScreen() {
  const state = useFinance((f) => f.state);
  const events = upcomingEvents(state, todayISO(), 60);
  const days = [...new Set(events.map((e) => e.date))];
  return (
    <FormScreen>
      {days.length === 0 ? <Text className="text-base text-ink2 dark:text-ink2-dark">Sin pagos en los próximos 60 días.</Text> : null}
      {days.map((d) => (
        <View key={d} className="gap-1">
          <Text className="px-1 text-xs font-semibold uppercase text-ink2 dark:text-ink2-dark">{formatDate(d)}</Text>
          <Card className="py-2">
            {events
              .filter((e) => e.date === d)
              .map((e) => (
                <EventRow key={`${e.kind}${e.title}`} e={e} />
              ))}
          </Card>
        </View>
      ))}
    </FormScreen>
  );
}
