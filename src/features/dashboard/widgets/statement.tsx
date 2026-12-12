import { router } from 'expo-router';
import { View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { formatMXN, type MonthStatement, type WidgetSize } from '@/domain';
import { bucketGradient, tiles, widgetAccent } from '@/theme/colors';
import { type IconName } from '@/theme/icons';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

import { Money, RowTile, WidgetShell } from '../widget-kit';
import { Caption, Figures } from './shared';

// Widget del dashboard: Lo que entró y salió en el mes (FM-31).

/**
 * Aún no anotas nada este mes (p. ej. recién terminaste el onboarding): en vez de "Te queda $0" se ve
 * lo planeado con tus ingresos y pagos fijos, y cuánto te quedaría al final del mes.
 */
export const isPlanOnly = (st: MonthStatement) => st.receivedCents === 0 && st.expenseCents === 0 && st.savingCents === 0;

function StatementLarge({ st }: { st: MonthStatement }) {
  const colors = usePalette();
  const dark = useIsDark();
  const tone = st.resultCents < 0 ? colors.danger : colors.positive;
  const rows: { icon: IconName; color: string; label: string; cents: number; tone?: string }[] = [
    { icon: 'arrow.down.circle.fill', color: colors.income, label: 'Te entró', cents: st.receivedCents, tone: colors.income },
    { icon: 'arrow.up.circle.fill', color: colors.expense, label: 'Gastaste', cents: st.expenseCents },
    ...(st.pendingCents > 0 ? [{ icon: 'calendar' as IconName, color: tiles.indigo, label: 'Falta que te llegue', cents: st.pendingCents }] : []),
    ...(st.pendingExpenseCents > 0 ? [{ icon: 'pin.fill' as IconName, color: tiles.orange, label: 'Te falta pagar', cents: st.pendingExpenseCents }] : []),
    {
      icon: 'flag.checkered',
      color: widgetAccent('statement')[0],
      label: 'Al final del mes',
      cents: st.expectedResultCents,
      tone: st.expectedResultCents < 0 ? colors.danger : undefined,
    },
  ];
  const spentRatio = st.receivedCents > 0 ? st.expenseCents / st.receivedCents : st.expenseCents > 0 ? 1 : 0;
  const plan = isPlanOnly(st);
  const head = plan ? st.expectedResultCents : st.resultCents;
  const headTone = head < 0 ? colors.danger : colors.positive;
  return (
    <View className="flex-1 justify-between">
      <View>
        <Caption>{plan ? (head < 0 ? 'Te faltarían al final del mes' : 'Te quedaría al final del mes') : st.resultCents < 0 ? 'Te faltan hasta hoy' : 'Te queda hasta hoy'}</Caption>
        <Money cents={head} abs size={30} style={{ color: plan ? headTone : tone }} />
        <View className="mt-1.5">
          <ProgressBar ratio={spentRatio} colors={spentRatio > 1 ? bucketGradient('over', true, dark) : [colors.expense, colors.expense]} height={6} />
        </View>
      </View>
      <View>
        {(plan ? rows.filter((r) => r.cents !== 0 || r.icon === 'flag.checkered') : rows).map((r) => (
          <View key={r.label} className="h-8 flex-row items-center gap-2.5">
            <RowTile icon={r.icon} color={r.color} size={22} />
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              {r.label}
            </Text>
            <Text className="text-sm font-semibold text-ink tabular-nums dark:text-ink-dark" style={r.tone ? { color: r.tone } : undefined}>
              {formatMXN(r.cents)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function StatementWidget({ st, size }: { st: MonthStatement; size: WidgetSize }) {
  const colors = usePalette();
  const tone = st.resultCents < 0 ? colors.danger : colors.positive;
  const label = `${st.resultCents < 0 ? 'Te faltan' : 'Te quedan'} hasta hoy en ${st.label}: ${formatMXN(Math.abs(st.resultCents))}. Te entró ${formatMXN(st.receivedCents)}, gastaste ${formatMXN(st.expenseCents)}. Al terminar el mes: ${formatMXN(st.expectedResultCents)}`;
  const shell = { accentKey: 'statement', icon: 'list.bullet.rectangle' as IconName, onPress: () => router.push('/movimientos'), label };
  if (size === 'l')
    return (
      <WidgetShell {...shell} title={`Lo que entró y salió · ${st.label}`}>
        <StatementLarge st={st} />
      </WidgetShell>
    );
  if (isPlanOnly(st)) return <StatementPlan st={st} size={size} shell={shell} />;
  if (size === 's') {
    return (
      <WidgetShell {...shell} title={st.resultCents < 0 ? 'Te faltan este mes' : 'Te quedan este mes'}>
        <View className="flex-1">
          <Money cents={st.resultCents} abs size={22} style={{ color: tone }} />
          <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={2}>
            Al final del mes {formatMXN(st.expectedResultCents)}
          </Text>
        </View>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell {...shell} title={`Tu ${st.label}`}>
      <View className="flex-1 justify-between gap-1">
        <Figures
          items={[
            { label: 'Te entró', cents: st.receivedCents, tone: colors.income },
            { label: 'Gastaste', cents: st.expenseCents },
            { label: st.resultCents < 0 ? 'Te faltan' : 'Te queda', cents: Math.abs(st.resultCents), tone },
          ]}
        />
        {st.pendingCents > 0 ? (
          <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
            Falta que te llegue {formatMXN(st.pendingCents)}
          </Text>
        ) : null}
      </View>
    </WidgetShell>
  );
}

type Shell = { accentKey: string; icon: IconName; onPress: () => void; label: string };

/** Mediano y pequeño mientras no hay nada anotado en el mes: lo que esperas que entre y salga. */
function StatementPlan({ st, size, shell }: { st: MonthStatement; size: 's' | 'm'; shell: Shell }) {
  const colors = usePalette();
  const end = st.expectedResultCents;
  const tone = end < 0 ? colors.danger : colors.positive;
  const label = `Lo planeado para ${st.label}: te va a entrar ${formatMXN(st.incomeCents)}, pagos por hacer ${formatMXN(st.pendingExpenseCents)}. Al final del mes ${end < 0 ? 'te faltarían' : 'te quedaría'} ${formatMXN(Math.abs(end))}`;
  if (size === 's')
    return (
      <WidgetShell {...shell} label={label} title="Al final del mes">
        <View className="flex-1">
          <Money cents={end} abs size={22} style={{ color: tone }} />
          <Text className="text-xs text-ink2 dark:text-ink2-dark" numberOfLines={2}>
            {end < 0 ? 'Te faltarían, según lo que planeaste' : 'Te quedaría, según lo que planeaste'}
          </Text>
        </View>
      </WidgetShell>
    );
  return (
    <WidgetShell {...shell} label={label} title={`Tu ${st.label} · lo planeado`}>
      <View className="flex-1 justify-between gap-1">
        <Figures
          items={[
            { label: 'Te va a entrar', cents: st.incomeCents, tone: colors.income },
            { label: 'Pagos por hacer', cents: st.pendingExpenseCents },
            { label: end < 0 ? 'Te faltarían' : 'Te quedaría', cents: Math.abs(end), tone },
          ]}
        />
        <Text className="text-xs text-ink2 dark:text-ink2-dark" numberOfLines={1}>
          Anota tus gastos para ver lo real.
        </Text>
      </View>
    </WidgetShell>
  );
}
