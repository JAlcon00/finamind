import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { cardStatus, formatDate, formatMXN, type CardState, type FinanceState, type ISODate } from '@/domain';

import { Card, CardTitle } from './screen';

const STATE_TEXT: Record<CardState, { label: string; className: string }> = {
  paid: { label: 'Pagada', className: 'text-green-600 dark:text-green-400' },
  ok: { label: 'Al corriente', className: 'text-slate-500 dark:text-slate-400' },
  soon: { label: 'Paga pronto', className: 'text-amber-600 dark:text-amber-400' },
  overdue: { label: 'Vencida', className: 'text-red-600 dark:text-red-400' },
};

/** RF-41: cuenta regresiva a corte y fecha límite, saldo por pagar y uso de línea. */
export function CardsCard({ state, today }: { state: FinanceState; today: ISODate }) {
  if (!state.cards.length) return null;
  return (
    <Card>
      <CardTitle>Tarjetas</CardTitle>
      <View className="gap-3">
        {state.cards.map((c) => {
          const s = cardStatus(c, state.transactions, today);
          const st = STATE_TEXT[s.state];
          return (
            <Pressable key={c.id} onPress={() => router.push({ pathname: '/tarjeta/[id]', params: { id: c.id } })} accessibilityRole="button" accessibilityHint="Abre el detalle y el pago de la tarjeta" className="gap-1">
              <View className="flex-row justify-between">
                <Text className="text-base font-medium text-slate-900 dark:text-slate-50">💳 {c.name}</Text>
                <Text className={`text-sm font-semibold ${st.className}`}>{st.label}</Text>
              </View>
              <Text className="text-sm text-slate-600 dark:text-slate-300">
                {s.pendingToPayCents > 0 ? `Paga ${formatMXN(s.pendingToPayCents)} antes del ${formatDate(s.paymentDue)} (${s.daysToPayment} días)` : 'Sin saldo por pagar'}
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400">
                Corte en {s.daysToCutoff} días · uso de línea {Math.round(s.utilization * 100)}%
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
