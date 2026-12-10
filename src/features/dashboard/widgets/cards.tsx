import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { PaymentCardThumb } from '@/components/payment-card';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { cardStatusIn, type FinanceState, formatMXN, inDays, type ISODate, type WidgetSize } from '@/domain';
import { widgetAccent } from '@/theme/colors';

import { bodyHeight, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';
import { Empty } from './shared';

// Widget del dashboard: Tarjetas.

export function CardsWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const box = useWidgetBox();
  if (!state.cards.length) return <Empty k="cards" icon="creditcard.fill" title="Tarjetas" detail="Aún no registras tarjetas de crédito." />;
  const rows = state.cards
    .map((c) => ({ c, s: cardStatusIn(c, state, today) }))
    .sort((a, b) => (b.s.pendingToPayCents > 0 ? 1 : 0) - (a.s.pendingToPayCents > 0 ? 1 : 0) || a.s.daysToPayment - b.s.daysToPayment);
  const line = (r: (typeof rows)[number]) => (r.s.pendingToPayCents > 0 ? `${formatMXN(r.s.pendingToPayCents)} ${inDays(r.s.daysToPayment)}` : 'No debes nada');
  const open = (id: string) => router.push({ pathname: '/tarjeta/[id]', params: { id } });
  if (size === 's') {
    const r = rows[0];
    return (
      <WidgetShell accentKey="cards" icon="creditcard.fill" title="Tarjetas" onPress={() => open(r.c.id)} label={`Tarjeta ${r.c.name}: ${line(r)}. Abre el detalle`}>
        <View className="flex-1">
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
            {r.c.name}
          </Text>
          <Text className="text-sm text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={2}>
            {r.s.pendingToPayCents > 0 ? `Paga ${line(r)}` : line(r)}
          </Text>
          {rows.length > 1 ? <Text className="text-xs text-ink2 dark:text-ink2-dark">+{rows.length - 1} más</Text> : null}
        </View>
      </WidgetShell>
    );
  }
  const rowH = size === 'l' ? 62 : 44;
  const fit = rowsThatFit(bodyHeight(box), rowH);
  return (
    <WidgetShell accentKey="cards" icon="creditcard.fill" title="Tarjetas" help="usoLimite">
      <View className="gap-3">
        {rows.slice(0, fit).map((r) => (
          <Pressable
            key={r.c.id}
            onPress={() => open(r.c.id)}
            accessibilityRole="button"
            accessibilityHint="Abre el detalle y el pago de la tarjeta"
            className="min-h-11 flex-row items-center gap-3 active:opacity-60">
            <PaymentCardThumb id={r.c.id} design={r.c.design} last4={r.c.last4} />
            <View className="flex-1">
              <Text className="text-[15px] font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                {r.c.name}
              </Text>
              <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
                {line(r)}
              </Text>
              {size === 'l' ? (
                <View className="mt-1">
                  <ProgressBar ratio={r.s.utilization} colors={widgetAccent('cards')} height={4} />
                </View>
              ) : null}
            </View>
            <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark">{Math.round(r.s.utilization * 100)}%</Text>
          </Pressable>
        ))}
      </View>
    </WidgetShell>
  );
}
