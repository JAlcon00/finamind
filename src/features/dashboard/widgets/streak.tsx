import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { dayStreak, type FinanceState, type ISODate, type WidgetSize } from '@/domain';
import { confirm } from '@/services/confirm';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { widgetAccent } from '@/theme/colors';
import { usePalette } from '@/theme/use-theme-sync';

import { heroFont, useWidgetBox, WidgetShell } from '../widget-kit';

// Widget del dashboard: Días seguidos anotando (FM-43).

function NoSpendButton({ today }: { today: ISODate }) {
  const mutate = useFinance((f) => f.mutate);
  const mark = async () => {
    const ok = await confirm({ title: '¿Hoy no gastaste nada?', message: 'Contará para tu racha de días anotando.', confirmLabel: 'No gasté nada' });
    if (!ok) return;
    await mutate((r) => r.markNoSpendDay(today));
    haptic.success();
  };
  return (
    <Pressable
      onPress={mark}
      accessibilityRole="button"
      accessibilityLabel="Hoy no gasté nada"
      accessibilityHint="Cuenta el día para tu racha sin anotar un gasto"
      className="min-h-[36px] items-center justify-center rounded-full bg-brand-soft px-3 active:opacity-70 dark:bg-brand-soft-dark">
      <Text className="text-[13px] font-semibold text-brand dark:text-brand-dark" numberOfLines={1} adjustsFontSizeToFit>
        Hoy no gasté nada
      </Text>
    </Pressable>
  );
}

/** Siete puntos: los últimos días, el de hoy al final. */
function WeekDots({ current, loggedToday }: { current: number; loggedToday: boolean }) {
  const colors = usePalette();
  const accent = widgetAccent('streak');
  return (
    <View className="flex-row gap-1.5" importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 7 }, (_, i) => {
        const back = 6 - i;
        const isToday = back === 0;
        const on = loggedToday ? back < current : back >= 1 && back <= current;
        return <View key={i} className="h-2 flex-1 rounded-full" style={{ backgroundColor: on ? accent[0] : colors.fill, opacity: isToday && !loggedToday ? 0.6 : 1 }} />;
      })}
    </View>
  );
}

export function StreakWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const colors = usePalette();
  const box = useWidgetBox();
  const { current, loggedToday } = dayStreak(state, today);
  const flame = current > 0 ? widgetAccent('streak')[0] : colors.muted;
  const days = `${current} ${current === 1 ? 'día' : 'días'}`;
  const status = loggedToday ? 'Ya anotaste hoy' : current > 0 ? 'Anota hoy para no perderla' : 'Anota algo para empezar';
  const label = `Días seguidos anotando: ${days}. ${status}.`;
  const num = heroFont(box, size === 's' ? 0.17 : 0.09, 24, 40);
  const big = (
    <View className="flex-row items-center gap-1.5">
      <Icon name="flame.fill" color={flame} size={Math.round(num * 0.9)} />
      <Text className="font-bold tabular-nums text-ink dark:text-ink-dark" style={{ fontSize: num, lineHeight: Math.round(num * 1.18) }} numberOfLines={1} adjustsFontSizeToFit>
        {days}
      </Text>
    </View>
  );
  const done = (
    <View className="flex-row items-center gap-1">
      <Icon name="checkmark.circle.fill" color={colors.positive} size={14} />
      <Text className="text-xs font-medium text-positive dark:text-positive-dark" numberOfLines={1}>
        {status}
      </Text>
    </View>
  );
  if (size === 's') {
    return (
      <WidgetShell accentKey="streak" icon="flame.fill" title="Días seguidos">
        <View className="flex-1 justify-between">
          <View accessible accessibilityLabel={label}>
            {big}
          </View>
          {loggedToday ? done : <NoSpendButton today={today} />}
        </View>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell accentKey="streak" icon="flame.fill" title="Días seguidos anotando">
      <View className="flex-1 justify-between gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <View accessible accessibilityLabel={label} className="flex-1">
            {big}
            {loggedToday ? (
              done
            ) : (
              <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={1}>
                {status}
              </Text>
            )}
          </View>
          {loggedToday ? null : <NoSpendButton today={today} />}
        </View>
        <WeekDots current={current} loggedToday={loggedToday} />
      </View>
    </WidgetShell>
  );
}
