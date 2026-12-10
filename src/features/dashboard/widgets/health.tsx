import { View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { ScoreRing } from '@/components/score-ring';
import { Text } from '@/components/text';
import { type Dashboard, type WidgetSize } from '@/domain';
import { healthColor } from '@/theme/colors';
import { toIconName, type IconName } from '@/theme/icons';
import { useIsDark } from '@/theme/use-theme-sync';

import { bodyHeight, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';

// Widget del dashboard: ¿Cómo vas? (semáforo).

export function HealthWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const dark = useIsDark();
  const box = useWidgetBox();
  const { level, score } = d.health;
  const color = healthColor(level.key, dark);
  const label = `Cómo vas con tu dinero: ${level.text}, ${score} de 100, ${level.label}`;
  const shell = { accentKey: 'health', accent: [color, color] as [string, string], icon: 'heart.text.square.fill' as IconName, title: '¿Cómo vas?', help: 'comoVas' as const };
  const ring = size === 's' ? Math.min(64, bodyHeight(box) - 40) : size === 'm' ? Math.min(92, bodyHeight(box)) : 96;
  const head = (
    <View accessible accessibilityLabel={label} className={size === 's' ? 'flex-1 justify-between' : 'flex-row items-center gap-4'}>
      <ScoreRing score={score} color={color} icon={toIconName(level.icon)} size={ring} />
      <View className={size === 's' ? '' : 'flex-1'}>
        <Text className={`${size === 's' ? 'text-[15px]' : 'text-xl'} font-bold text-ink dark:text-ink-dark`} numberOfLines={2}>
          {level.text}
        </Text>
        {size === 's' ? null : (
          <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={1}>
            {level.label} · {score}/100
          </Text>
        )}
      </View>
    </View>
  );
  if (size !== 'l') return <WidgetShell {...shell}>{size === 's' ? head : <View className="flex-1 justify-center">{head}</View>}</WidgetShell>;
  const fit = rowsThatFit(bodyHeight(box, ring + 12 + (d.health.caps[0] ? 20 : 0)), 30, 0);
  return (
    <WidgetShell {...shell}>
      {head}
      {d.health.caps[0] ? (
        <Text className="mt-2 text-xs font-medium text-danger dark:text-danger-dark" numberOfLines={1}>
          {d.health.caps[0]}
        </Text>
      ) : null}
      <View className="mt-3 gap-1">
        {d.health.components.slice(0, fit).map((c) => (
          <View key={c.key} className="h-[26px] justify-center" accessible accessibilityLabel={`${Math.round(c.points)} de ${c.weight}: ${c.reason}`}>
            <Text className="text-xs text-ink2 dark:text-ink2-dark" numberOfLines={1}>
              {c.reason}
            </Text>
            <ProgressBar ratio={c.weight > 0 ? c.points / c.weight : 0} colors={[color, color]} height={4} />
          </View>
        ))}
      </View>
    </WidgetShell>
  );
}
