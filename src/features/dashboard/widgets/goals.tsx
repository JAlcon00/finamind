import { router } from 'expo-router';
import { View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { type FinanceState, formatMXN, goalProgress, type ISODate, type WidgetSize } from '@/domain';
import { widgetAccent } from '@/theme/colors';

import { bodyHeight, Money, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';
import { Caption, Empty } from './shared';

// Widget del dashboard: Tus metas. Muestra desde el primer día lo que ya llevabas guardado (onboarding).

export function GoalsWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const box = useWidgetBox();
  if (!state.goals.length) return <Empty k="goals" icon="flag.fill" title="Tus metas" detail="Aún no tienes metas. Crea una en la pestaña Metas." />;
  const rows = state.goals.map((g) => goalProgress(state, g, today)).sort((a, b) => b.pct - a.pct);
  const saved = rows.reduce((a, r) => a + r.savedCents, 0);
  const target = rows.reduce((a, r) => a + r.goal.targetCents, 0);
  const ratio = target > 0 ? saved / target : 0;
  const label = `En tus metas llevas ${formatMXN(saved)} de ${formatMXN(target)}. ${rows.map((r) => `${r.goal.name}: ${Math.round(r.pct * 100)}%`).join(', ')}. Ver metas`;
  const shell = { accentKey: 'goals', icon: 'flag.fill' as const, onPress: () => router.push('/metas'), label };
  if (size === 's') {
    return (
      <WidgetShell {...shell} title="Tus metas">
        <View className="flex-1 justify-between">
          <View>
            <Caption>Llevas guardado</Caption>
            <Money cents={saved} size={20} className="text-ink dark:text-ink-dark" />
            <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
              de {formatMXN(target)}
            </Text>
          </View>
          <ProgressBar ratio={ratio} colors={widgetAccent('goals')} height={8} />
        </View>
      </WidgetShell>
    );
  }
  const large = size === 'l';
  const rowH = large ? 46 : 26;
  const fit = rowsThatFit(bodyHeight(box, large ? 46 : 0), rowH);
  return (
    <WidgetShell {...shell} title={large ? 'Tus metas' : `Tus metas · ${formatMXN(saved)}`}>
      {large ? (
        <View className="mb-2">
          <Caption>Llevas guardado</Caption>
          <Money cents={saved} size={24} className="text-ink dark:text-ink-dark" />
        </View>
      ) : null}
      <View className={large ? 'gap-2' : 'flex-1 justify-around'}>
        {rows.slice(0, fit).map((r) => (
          <View key={r.goal.id} style={{ height: rowH }} className={large ? 'justify-center gap-1' : 'flex-row items-center gap-3'}>
            <View className={large ? 'flex-row items-center gap-2' : 'w-24'}>
              <Text className={`${large ? 'flex-1 text-sm' : 'text-xs'} font-medium text-ink dark:text-ink-dark`} numberOfLines={1}>
                {r.goal.name}
              </Text>
              {large ? (
                <Text className="text-[13px] text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
                  {formatMXN(r.savedCents)} / {formatMXN(r.goal.targetCents)}
                </Text>
              ) : null}
            </View>
            <View className={large ? '' : 'flex-1'}>
              <ProgressBar ratio={r.pct} colors={[r.goal.color, r.goal.color]} height={large ? 10 : 8} />
            </View>
            {large ? null : <Text className="w-10 text-right text-xs text-ink2 tabular-nums dark:text-ink2-dark">{Math.round(r.pct * 100)}%</Text>}
          </View>
        ))}
      </View>
    </WidgetShell>
  );
}
