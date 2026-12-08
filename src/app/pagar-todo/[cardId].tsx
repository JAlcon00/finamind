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
    <FormScreen footer={plan.feasible && plan.installments.length ? <PrimaryButton label="Aceptar plan y agendar pagos" onPress={accept} /> : undefined}>
      <Stack.Screen options={{ title: `Pagar ${card.name}` }} />
      <Card className="gap-1">
        <CardTitle>Lo que debes</CardTitle>
        <Text className="text-3xl font-bold text-ink dark:text-ink-dark">{formatMXN(debt.totalCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Estado de cuenta {formatMXN(debt.statusCents)} · cargos desde el corte {formatMXN(debt.chargesCents)} · MSI pendientes {formatMXN(debt.msiCents)}
        </Text>
        <Text className="mt-2 text-base text-ink dark:text-ink-dark">Por planear: {formatMXN(plan.debtCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Lo que traías de antes, intereses y comisiones. Tus compras registradas ya salieron de su cubeta y los MSI se cobran solos cada mes, sin intereses: no conviene
          adelantarlos.
        </Text>
      </Card>
      <Card className="gap-1">
        <CardTitle>Lo que te alcanza al mes</CardTitle>
        <Text className="text-xl font-semibold text-ink dark:text-ink-dark">{formatMXN(plan.availableMonthlyCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Ingreso proyectado menos gastos fijos, aportaciones a metas y tu gasto variable promedio.</Text>
        {plan.sharedWith.length ? (
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            Se reparte con {plan.sharedWith.join(', ')}: primero el mínimo de cada una y lo demás a la de tasa más alta.
          </Text>
        ) : null}
      </Card>
      {!plan.feasible ? (
        <Card>
          <Text className="text-base text-danger dark:text-danger-dark">
            Con tus números actuales la deuda no baja: lo que alcanzas a pagar no cubre los intereses. Revisa tus gastos fijos o el reparto, o habla con tu banco de una
            reestructura.
          </Text>
        </Card>
      ) : null}
      {plan.shortCents > 0 ? (
        <Card>
          <Text className="text-base text-warning dark:text-warning-dark">Te faltan {formatMXN(plan.shortCents)} al mes para cubrir los pagos mínimos de tus tarjetas.</Text>
        </Card>
      ) : null}
      {plan.feasible && plan.installments.length ? (
        <Card>
          <CardTitle>{plan.installments.length === 1 ? 'Puedes liquidarla en un solo pago' : `Plan en ${plan.installments.length} pagos`}</CardTitle>
          <View className="gap-2">
            {plan.installments.map((p, i) => (
              <View key={p.date} className="flex-row justify-between">
                <Text className="text-base text-ink dark:text-ink-dark">
                  {i + 1}. {formatDate(p.date)}
                </Text>
                <Text className="text-base font-medium text-ink dark:text-ink-dark">{formatMXN(p.amountCents)}</Text>
              </View>
            ))}
          </View>
          <Text className="mt-3 text-sm text-ink2 dark:text-ink2-dark">
            {plan.missingRate
              ? 'No incluye intereses porque falta la tasa de esta tarjeta: captúrala en su detalle para ver el costo real.'
              : `Intereses estimados con IVA: ${formatMXN(plan.interestCents)}. Pagar más rápido los reduce.`}
          </Text>
        </Card>
      ) : null}
      {plan.feasible && !plan.installments.length ? (
        <Card>
          <Text className="text-base text-positive dark:text-positive-dark">
            {debt.totalCents > 0 ? 'No hay deuda fuera de tu presupuesto: con pagar cada estado de cuenta vas al corriente.' : '¡No debes nada en esta tarjeta!'}
          </Text>
        </Card>
      ) : null}
    </FormScreen>
  );
}
