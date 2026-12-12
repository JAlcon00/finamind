import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { View } from 'react-native';

import { Chips, Field, MoneyField, moneyText, moneyValue, PrimaryButton } from '@/components/form';
import { Icon } from '@/components/icon';
import { Card, CardTitle } from '@/components/screen';
import { Text } from '@/components/text';
import { formatMXN, paycheckSavings, savingsToGoalsTxs, todayISO, type PaycheckPlan } from '@/domain';
import { announce } from '@/services/a11y';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

/**
 * Debajo de "Apártalo así": ¿mando el ahorro de este pago directo a tu meta? Al decir que sí se
 * guarda en la meta y la barra avanza, así el ahorro y las metas no van por separado.
 */
export function SavingsToGoal({ plan }: { plan: PaycheckPlan }) {
  const colors = usePalette();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const today = todayISO();
  const info = paycheckSavings(state, plan, today);
  const [target, setTarget] = useState<string>(() => info.goals[0]?.id ?? 'split');
  const [amount, setAmount] = useState(() => moneyText(info.pendingCents));
  const [later, setLater] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const accountId = state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id;

  if (done) {
    return (
      <Card className="flex-row items-center gap-2">
        <Icon name="checkmark.circle.fill" color={colors.positive} size={18} />
        <Text className="flex-1 text-[15px] text-ink dark:text-ink-dark">{done}</Text>
      </Card>
    );
  }
  if (!info.canSend || later) return null;

  const cents = moneyValue(amount);
  const name = info.goals.find((g) => g.id === target)?.name;
  const send = async () => {
    if (!cents) return;
    const txs = savingsToGoalsTxs(state, target, cents, today, accountId);
    if (!txs.length) return;
    await mutate(async (r) => {
      for (const tx of txs) await r.addTransaction(tx);
    });
    const msg = name ? `Listo: guardaste ${formatMXN(cents)} en ${name}.` : `Listo: repartiste ${formatMXN(cents)} entre tus metas.`;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announce(msg);
    setDone(msg);
  };

  const options = [
    ...info.goals.map((g) => ({ value: g.id, label: g.name })),
    ...(info.goals.length > 1 ? [{ value: 'split', label: 'Repartir entre todas' }] : []),
  ];
  return (
    <Card className="gap-3">
      <View>
        <CardTitle help="ahorroAMeta">¿Lo mando a tu meta?</CardTitle>
        <Text className="-mt-1 text-base text-ink2 dark:text-ink2-dark">
          De este pago te toca guardar {formatMXN(info.pendingCents)}. Si lo mandas a una meta, se va llenando con cada pago.
        </Text>
      </View>
      {options.length > 1 ? (
        <Field label="¿A cuál meta?">
          <Chips options={options} value={target} onChange={setTarget} />
        </Field>
      ) : null}
      <Field label="¿Cuánto mando?">
        <MoneyField value={amount} onChange={setAmount} accessibilityLabel="Cuánto mandas a tu meta" />
      </Field>
      <PrimaryButton label={name ? `Sí, mandarlo a ${name}` : 'Sí, repartirlo'} onPress={send} disabled={!cents} />
      <PrimaryButton label="Ahora no" tone="plain" onPress={() => setLater(true)} />
    </Card>
  );
}
