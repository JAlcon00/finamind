import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { FormScreen, PrimaryButton } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import { cardDebt, formatDate, formatMXN, payoffAsFixedExpenses, payoffPlanForCard, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** FM-15: "quiero pagar todo lo que debo" (RF-44, RN-09). */
export default function PayoffScreen() {
  const { cardId } = useLocalSearchParams<{ cardId: string }>();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const card = state.cards.find((c) => c.id === cardId);
  const today = todayISO();
  const data = useMemo(() => (card ? { debt: cardDebt(card, state, today), plan: payoffPlanForCard(card, state, today) } : null), [card, state, today]);
  if (!card || !data) return null;
  const { debt, plan } = data;

  const accept = async () => {
    await mutate((r) => r.acceptPayoffPlan(card.id, plan.debtCents, payoffAsFixedExpenses(plan, card, 'otros')));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <FormScreen footer={plan.installments.length ? <PrimaryButton label="Aceptar plan y agendar pagos" onPress={accept} /> : undefined}>
      <Stack.Screen options={{ title: `Pagar ${card.name}` }} />
      <Card className="gap-1">
        <CardTitle>Lo que debes</CardTitle>
        <Text className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatMXN(debt.totalCents)}</Text>
        <Text className="text-sm text-slate-500 dark:text-slate-400">
          Estado de cuenta {formatMXN(debt.statusCents)} · cargos desde el corte {formatMXN(debt.chargesCents)} · MSI pendientes {formatMXN(debt.msiCents)}
        </Text>
      </Card>
      <Card className="gap-1">
        <CardTitle>Lo que te alcanza al mes</CardTitle>
        <Text className="text-xl font-semibold text-slate-900 dark:text-slate-50">{formatMXN(plan.availableMonthlyCents)}</Text>
        <Text className="text-sm text-slate-500 dark:text-slate-400">Ingreso proyectado menos gastos fijos, aportaciones a metas y tu gasto variable promedio.</Text>
      </Card>
      {!plan.feasible ? (
        <Card>
          <Text className="text-base text-red-700 dark:text-red-400">Con tus números actuales no queda dinero para abonar. Revisa tus gastos fijos o el reparto.</Text>
        </Card>
      ) : null}
      {plan.installments.length ? (
        <Card>
          <CardTitle>{plan.installments.length === 1 ? 'Puedes liquidarla en un solo pago' : `Plan en ${plan.installments.length} pagos`}</CardTitle>
          <View className="gap-2">
            {plan.installments.map((p, i) => (
              <View key={p.date} className="flex-row justify-between">
                <Text className="text-base text-slate-900 dark:text-slate-50">
                  {i + 1}. {formatDate(p.date)}
                </Text>
                <Text className="text-base font-medium text-slate-900 dark:text-slate-50">{formatMXN(p.amountCents)}</Text>
              </View>
            ))}
          </View>
          <Text className="mt-3 text-xs text-slate-500 dark:text-slate-400">No incluye intereses. Si pagas menos del total, el banco puede cobrarlos.</Text>
        </Card>
      ) : null}
      {plan.feasible && !plan.installments.length ? (
        <Card>
          <Text className="text-base text-green-700 dark:text-green-400">¡No debes nada en esta tarjeta!</Text>
        </Card>
      ) : null}
    </FormScreen>
  );
}
