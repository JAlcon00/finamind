import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { type CardState, cardStatusIn, type FinanceState, formatDate, formatMXN, type ISODate, daysWord, inDays } from '@/domain';

import { PaymentCardThumb } from './payment-card';
import { Card, CardTitle } from './screen';

const STATE_TEXT: Record<CardState, { label: string; className: string }> = {
  paid: { label: 'Pagada', className: 'text-positive dark:text-positive-dark' },
  ok: { label: 'Al día', className: 'text-ink2 dark:text-ink2-dark' },
  soon: { label: 'Paga pronto', className: 'text-warning dark:text-warning-dark' },
  overdue: { label: 'Se pasó la fecha', className: 'text-danger dark:text-danger-dark' },
};

/** RF-41: cuenta regresiva a corte y fecha límite, saldo por pagar y uso de línea. */
export function CardsCard({ state, today, limit }: { state: FinanceState; today: ISODate; limit?: number }) {
  if (!state.cards.length) return null;
  return (
    <Card>
      <CardTitle help="usoLimite">Tarjetas</CardTitle>
      <View className="gap-3">
        {state.cards.slice(0, limit).map((c) => {
          const s = cardStatusIn(c, state, today);
          const st = STATE_TEXT[s.state];
          return (
            <Pressable
              key={c.id}
              onPress={() => router.push({ pathname: '/tarjeta/[id]', params: { id: c.id } })}
              accessibilityRole="button"
              accessibilityHint="Abre el detalle y el pago de la tarjeta"
              className="gap-1">
              <View className="flex-row justify-between">
                <View className="flex-1 flex-row items-center gap-2">
                  <PaymentCardThumb id={c.id} design={c.design} last4={c.last4} />
                  <Text className="flex-1 text-base font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                    {c.name}
                    {c.label ? <Text className="text-sm font-normal text-ink2 dark:text-ink2-dark"> · {c.label}</Text> : null}
                  </Text>
                </View>
                <Text className={`text-sm font-semibold ${st.className}`}>{st.label}</Text>
              </View>
              <Text className="text-sm text-ink2 dark:text-ink2-dark">
                {s.pendingToPayCents > 0 ? `Paga ${formatMXN(s.pendingToPayCents)} antes del ${formatDate(s.paymentDue)} (${daysWord(s.daysToPayment)})` : 'No debes nada'}
              </Text>
              <Text className="text-xs text-ink2 dark:text-ink2-dark">
                Cierra {inDays(s.daysToCutoff)} · llevas usado {Math.round(s.utilization * 100)}% de lo que te prestan
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
