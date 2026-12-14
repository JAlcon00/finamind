import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen, PrimaryButton } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import { cardDebt, formatDate, formatMXN, payoffAsFixedExpenses, payoffPlanForCard, todayISO } from '@/domain';
import { EstimateNote } from '@/features/legal/estimate-note';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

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
    goBack();
  };

  return (
    <FormScreen footer={plan.feasible && plan.installments.length ? <PrimaryButton label="Aceptar plan y agendar pagos" onPress={accept} /> : undefined}>
      <Stack.Screen options={{ title: `Pagar ${card.name}` }} />
      <Card className="gap-1">
        <CardTitle help="intereses">Lo que debes</CardTitle>
        <Text className="text-3xl font-bold text-ink dark:text-ink-dark">{formatMXN(debt.totalCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Del último cierre {formatMXN(debt.statusCents)} · compras desde entonces {formatMXN(debt.chargesCents)} · compras a meses que faltan {formatMXN(debt.msiCents)}
        </Text>
        <Text className="mt-2 text-base text-ink dark:text-ink-dark">Lo que hay que planear: {formatMXN(plan.debtCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Es lo que ya debías antes, más intereses y comisiones. Tus compras anotadas ya las conté como gasto, y las compras a meses sin intereses se pagan solas cada mes: no
          conviene adelantarlas.
        </Text>
      </Card>
      <Card className="gap-1">
        <CardTitle help="planDejarDeDeber">Lo que te alcanza al mes</CardTitle>
        <Text className="text-xl font-semibold text-ink dark:text-ink-dark">{formatMXN(plan.availableMonthlyCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Lo que esperas ganar, menos tus pagos fijos, lo que guardas para tus metas y lo que sueles gastar en lo demás.
        </Text>
        {plan.sharedWith.length ? (
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            Se reparte con {plan.sharedWith.join(', ')}: primero el pago mínimo de cada una y lo demás a la que te cobra más interés.
          </Text>
        ) : null}
      </Card>
      {!plan.feasible ? (
        <Card>
          <Text className="text-base text-danger dark:text-danger-dark">
            Con tus números actuales la deuda no baja: lo que alcanzas a pagar no cubre los intereses. Revisa tus pagos fijos o cómo divides tu dinero, o pídele a tu banco que te
            dé más plazo o una tasa más baja (se llama reestructura).
          </Text>
        </Card>
      ) : null}
      {plan.shortCents > 0 ? (
        <Card>
          <Text className="text-base text-warning dark:text-warning-dark">
            Te faltan {formatMXN(plan.shortCents)} al mes para cubrir los pagos mínimos de tus tarjetas y préstamos.
          </Text>
        </Card>
      ) : null}
      {plan.feasible && plan.installments.length ? (
        <Card>
          <CardTitle>{plan.installments.length === 1 ? 'Puedes terminar de pagarla en un solo pago' : `Plan en ${plan.installments.length} pagos`}</CardTitle>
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
              ? 'No incluye intereses porque no sé cuánto interés te cobra esta tarjeta: anótalo en la tarjeta para ver cuánto te costará de verdad.'
              : `Pagarás unos ${formatMXN(plan.interestCents)} de intereses (con IVA). Entre más rápido pagues, menos pagas.`}
          </Text>
        </Card>
      ) : null}
      {plan.feasible && !plan.installments.length ? (
        <Card>
          <Text className="text-base text-positive dark:text-positive-dark">
            {debt.totalCents > 0 ? 'Vas bien: si pagas lo de cada mes completo, no debes nada extra.' : '¡No debes nada en esta tarjeta!'}
          </Text>
        </Card>
      ) : null}
      <EstimateNote />
    </FormScreen>
  );
}
