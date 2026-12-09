import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen, PrimaryButton } from '@/components/form';
import { type PaymentCardProps } from '@/components/payment-card';
import { WalletStack } from '@/components/wallet-stack';
import { accountBalances, cardStatusIn, formatMXN, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** Cartera al estilo Wallet: tarjetas de crédito y de débito como las físicas. */
export default function WalletScreen() {
  const state = useFinance((f) => f.state);
  const today = todayISO();

  const credit: PaymentCardProps[] = state.cards.map((c) => {
    const s = cardStatusIn(c, state, today);
    return {
      ...c,
      kind: 'credit',
      detail: s.pendingToPayCents > 0 ? `${formatMXN(s.pendingToPayCents)} por pagar` : 'No debes nada',
      accessibilityHint: 'Abre el detalle y el pago de la tarjeta',
      onPress: () => router.push({ pathname: '/tarjeta/[id]', params: { id: c.id } }),
    };
  });
  const debit: PaymentCardProps[] = accountBalances(
    state.accounts.filter((a) => a.type === 'debit'),
    state.transactions,
  ).map(({ account: a, balanceCents }) => ({
    ...a,
    kind: 'debit',
    detail: `Saldo ${formatMXN(balanceCents)}`,
    accessibilityHint: 'Cambia el nombre, la etiqueta o el color',
    onPress: () => router.push({ pathname: '/personalizar', params: { kind: 'account', id: a.id } }),
  }));

  return (
    <FormScreen>
      <Section title="Crédito" empty="Aún no agregas tarjetas de crédito." cards={credit} />
      <PrimaryButton label="Agregar tarjeta de crédito" tone="plain" onPress={() => router.push('/tarjeta-nueva')} />
      <Section title="Débito" empty="Aún no agregas tarjetas de débito." cards={debit} />
      <PrimaryButton label="Agregar tarjeta de débito" tone="plain" onPress={() => router.push({ pathname: '/cuenta-nueva', params: { type: 'debit' } })} />
    </FormScreen>
  );
}

function Section({ title, empty, cards }: { title: string; empty: string; cards: PaymentCardProps[] }) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-xl font-bold text-ink dark:text-ink-dark">
        {title}
      </Text>
      {cards.length ? <WalletStack cards={cards} /> : <Text className="text-sm text-ink2 dark:text-ink2-dark">{empty}</Text>}
    </View>
  );
}
