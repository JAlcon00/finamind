import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Field, FormScreen, LinkButton, MoneyField, PrimaryButton, moneyText } from '@/components/form';
import { PaymentCard } from '@/components/payment-card';
import { Card, CardTitle } from '@/components/screen';
import { cardPlannedPending, cardStatusIn, formatDate, formatMXN, msiRemaining, parseMXN, todayISO } from '@/domain';
import { CardFixedLink } from '@/features/cards/card-fixed-link';
import { useFinance } from '@/state/finance-store';

/** Detalle de tarjeta: ciclo (RF-41), pago (RF-42), MSI (RF-43) y plan para pagar todo (RF-44). */
export default function CardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const card = state.cards.find((c) => c.id === id);
  const today = todayISO();
  const s = card ? cardStatusIn(card, state, today) : undefined;
  const [balance, setBalance] = useState(s ? moneyText(s.statementCents) : '');
  if (!card || !s) return null;

  const plans = state.msiPlans
    .filter((p) => p.cardId === card.id)
    .map((p) => ({ p, r: msiRemaining(p, today) }))
    .filter((x) => x.r.count > 0);
  const balanceCents = parseMXN(balance || '0');

  const remove = () =>
    Alert.alert('Eliminar tarjeta', `¿Eliminar ${card.name}? Sus movimientos se conservan.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await mutate((r) => r.deleteCard(card.id));
          router.back();
        },
      },
    ]);

  return (
    <FormScreen
      footer={
        <PrimaryButton
          label="Registrar pago"
          onPress={() =>
            router.push({ pathname: '/movimiento', params: { kind: 'card_payment', cardId: card.id, amount: String(cardPlannedPending(card, s) || s.pendingToPayCents) } })
          }
        />
      }>
      <Stack.Screen options={{ title: card.name, headerRight: () => <LinkButton label="Eliminar" tone="danger" onPress={remove} /> }} />
      <View className="gap-1 px-2 pt-1">
        <PaymentCard {...card} kind="credit" />
        <View className="items-center">
          <LinkButton label="Personalizar" onPress={() => router.push({ pathname: '/personalizar', params: { kind: 'card', id: card.id } })} />
        </View>
      </View>
      <Card className="gap-1">
        <Text className="text-2xl font-bold text-ink dark:text-ink-dark">{formatMXN(s.pendingToPayCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          por pagar antes del {formatDate(s.paymentDue)} ({s.daysToPayment} días)
        </Text>
        <Text className="mt-2 text-sm text-ink2 dark:text-ink2-dark">
          Próximo corte: {formatDate(s.nextCutoff)} ({s.daysToCutoff} días)
        </Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Cargos desde el corte: {formatMXN(s.currentPeriodChargesCents)}</Text>
        {s.msiPendingCents > 0 ? <Text className="text-sm text-ink2 dark:text-ink2-dark">MSI por cobrar en próximos estados: {formatMXN(s.msiPendingCents)}</Text> : null}
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Uso de línea: {Math.round(s.utilization * 100)}% de {formatMXN(card.creditLimitCents)}
        </Text>
      </Card>

      {plans.length ? (
        <Card>
          <CardTitle>Meses sin intereses</CardTitle>
          <View className="gap-2">
            {plans.map(({ p, r }) => (
              <View key={p.id}>
                <Text className="text-base text-ink dark:text-ink-dark">{p.name}</Text>
                <Text className="text-sm text-ink2 dark:text-ink2-dark">
                  Faltan {r.count} de {p.months}: {formatMXN(r.cents)} · siguiente {formatMXN(r.next?.amountCents ?? 0)} el {formatDate(r.next?.date ?? p.firstDue)}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <CardFixedLink card={card} status={s} state={state} today={today} />

      <PrimaryButton label="Quiero pagar todo lo que debo" tone="plain" onPress={() => router.push({ pathname: '/pagar-todo/[cardId]', params: { cardId: card.id } })} />

      <Field
        label={`Saldo del estado de cuenta al corte del ${formatDate(s.lastCutoff)}`}
        hint="Actualízalo cuando llegue tu estado de cuenta. Mientras, sumo tus compras con la tarjeta y resto tus pagos, sin contar dos veces lo que ya venía en el saldo.">
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo del estado de cuenta" />
      </Field>
      <PrimaryButton
        label="Guardar saldo"
        tone="plain"
        disabled={balanceCents === null || balanceCents === s.statementCents}
        onPress={() => balanceCents !== null && mutate((r) => r.updateCard(card.id, { statementBalanceCents: balanceCents, statementCutoff: s.lastCutoff }))}
      />
    </FormScreen>
  );
}
