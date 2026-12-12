import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/text';
import { formatMXN, type PaycheckPlan, shortDate, type WidgetSize } from '@/domain';
import { bucketGradient } from '@/theme/colors';
import { type IconName } from '@/theme/icons';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

import { bodyHeight, Money, useWidgetBox, WidgetShell } from '../widget-kit';
import { Caption, Empty, Figures } from './shared';

// Widget del dashboard: Reparto de tu pago (FM-38).

function SplitBar({ plan, height = 10 }: { plan: PaycheckPlan; height?: number }) {
  const dark = useIsDark();
  const total = plan.payday.amountCents;
  if (total <= 0) return null;
  return (
    <View style={{ height }} className="flex-row overflow-hidden rounded-full bg-fill dark:bg-fill-dark" importantForAccessibility="no-hide-descendants">
      {plan.shares
        .filter((s) => s.amountCents > 0)
        .map((s) => (
          <View key={s.key} style={{ flex: s.amountCents / total, backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
        ))}
    </View>
  );
}

interface Note {
  text: string;
  color: string;
}

function PaycheckLarge({ plan, note }: { plan: PaycheckPlan; note: Note | null }) {
  const box = useWidgetBox();
  const dark = useIsDark();
  const sharesHeight = plan.shares.length * 24;
  const dueRows = Math.max(0, Math.floor((bodyHeight(box, 34 + 10 + sharesHeight + 26 + (note ? 20 : 0)) - 40) / 22));
  return (
    <View className="flex-1 gap-2.5">
      <Money cents={plan.payday.amountCents} size={28} className="text-ink dark:text-ink-dark" />
      <SplitBar plan={plan} />
      <View>
        {plan.shares.map((s) => (
          <View key={s.key} className="h-6 flex-row items-center gap-2">
            <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              {s.label}
            </Text>
            <Text className="text-sm font-semibold text-ink tabular-nums dark:text-ink-dark">{formatMXN(s.amountCents)}</Text>
          </View>
        ))}
      </View>
      {dueRows > 0 ? (
        <View className="border-t border-line pt-2 dark:border-line-dark">
          <Text className="mb-0.5 text-xs font-semibold text-ink2 dark:text-ink2-dark" numberOfLines={1}>
            {plan.due.length ? `Vence antes del ${shortDate(plan.until)}` : 'Nada vence antes de tu siguiente pago'}
          </Text>
          {plan.due.slice(0, dueRows).map((d) => (
            <View key={`${d.date}${d.kind}${d.name}`} className="h-[22px] flex-row items-center gap-2">
              <Text className="flex-1 text-[13px] text-ink dark:text-ink-dark" numberOfLines={1}>
                {shortDate(d.date)} · {d.name}
              </Text>
              <Text className="text-[13px] text-ink tabular-nums dark:text-ink-dark">{formatMXN(d.amountCents)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {note ? (
        <Text className="text-xs font-medium" style={{ color: note.color }} numberOfLines={2}>
          {note.text}
        </Text>
      ) : null}
    </View>
  );
}

export function PaycheckWidget({ plan, size, goalAskCents = 0 }: { plan: PaycheckPlan | null; size: WidgetSize; goalAskCents?: number }) {
  const colors = usePalette();
  const dark = useIsDark();
  if (!plan) return <Empty k="paycheck" icon="banknote.fill" title="De tu pago" detail="Agrega tu sueldo para saber cuánto apartar cada vez que te pagan." />;
  const label = `Tu pago del ${shortDate(plan.payday.date)}, ${formatMXN(plan.payday.amountCents)}. Apártalo así: ${plan.shares.map((s) => `${s.label} ${formatMXN(s.amountCents)}`).join(', ')}.${goalAskCents > 0 ? ` Puedes mandar ${formatMXN(goalAskCents)} a tu meta.` : ''} Abre el detalle`;
  const warn =
    plan.shortCents > 0
      ? `Faltan ${formatMXN(plan.shortCents)} para lo que vence. Toca para ver qué hacer`
      : plan.raisedCents > 0
        ? 'Aparté más para pagos fijos: vence algo pronto'
        : null;
  const ask = goalAskCents > 0 ? `¿Mando ${formatMXN(goalAskCents)} de ahorro a tu meta? Toca aquí` : null;
  const note: Note | null = warn
    ? { text: warn, color: plan.shortCents > 0 ? colors.danger : colors.warning }
    : ask
      ? { text: ask, color: colors.link }
      : null;
  const shell = { accentKey: 'paycheck', icon: 'banknote.fill' as IconName, onPress: () => router.push('/reparto'), label };
  if (size === 'l')
    return (
      <WidgetShell {...shell} title={`Tu pago del ${shortDate(plan.payday.date)}`} help="deTuPago">
        <PaycheckLarge plan={plan} note={note} />
      </WidgetShell>
    );
  if (size === 's') {
    const free = plan.shares[plan.shares.length - 1];
    const fixed = plan.shares.find((s) => s.key === 'fixed');
    return (
      <WidgetShell {...shell} title={`De tu pago del ${shortDate(plan.payday.date)}`}>
        <View className="flex-1">
          <Caption>{free.label}</Caption>
          <Money cents={free.amountCents} size={22} className="text-ink dark:text-ink-dark" />
          {fixed ? (
            <Text className="mt-0.5 text-xs tabular-nums" style={{ color: warn ? colors.warning : colors.muted }} numberOfLines={1}>
              Pagos fijos {formatMXN(fixed.amountCents)}
            </Text>
          ) : null}
        </View>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell {...shell} title={`De tu pago del ${shortDate(plan.payday.date)} · ${formatMXN(plan.payday.amountCents)}`} help="deTuPago">
      <View className="flex-1 justify-between gap-2">
        <Figures items={plan.shares.slice(-4).map((s) => ({ label: s.label, cents: s.amountCents, dot: bucketGradient(s.key, false, dark)[0] }))} />
        {note ? (
          <Text className="text-xs font-medium" style={{ color: note.color }} numberOfLines={2}>
            {note.text}
          </Text>
        ) : (
          <SplitBar plan={plan} height={6} />
        )}
      </View>
    </WidgetShell>
  );
}
