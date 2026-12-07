import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';

import { Chips, Field, FormScreen, LinkButton, MoneyField, PrimaryButton, moneyValue } from '@/components/form';
import { GoalBar } from '@/components/goal-bar';
import { Card } from '@/components/screen';
import { crossedLevel, formatDate, formatMXN, goalProgress, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** RF-52: aportar manualmente; al cruzar 25/50/75/100% la barra sube de nivel con vibración. */
export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id);
  const [celebrate, setCelebrate] = useState<number | null>(null);

  const goal = state.goals.find((g) => g.id === id);
  if (!goal) return null;
  const today = todayISO();
  const p = goalProgress(state, goal, today);
  const cents = moneyValue(amount);

  const contribute = async () => {
    if (!cents) return;
    const before = p.pct;
    await mutate((r) => r.addTransaction({ date: today, type: 'saving', amountCents: cents, goalId: goal.id, accountId, description: `Aportación a ${goal.name}` }));
    const after = goal.targetCents > 0 ? (p.savedCents + cents) / goal.targetCents : 0;
    const level = crossedLevel(before, after);
    setAmount('');
    if (level) {
      setCelebrate(level);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const remove = () =>
    Alert.alert('Eliminar meta', `¿Eliminar "${goal.name}"? Sus aportaciones se conservan en tus movimientos.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await mutate((r) => r.deleteGoal(goal.id));
          router.back();
        },
      },
    ]);

  return (
    <FormScreen footer={<PrimaryButton label="Aportar" onPress={contribute} disabled={!cents} />}>
      <Stack.Screen options={{ title: goal.name, headerRight: () => <LinkButton label="Eliminar" tone="danger" onPress={remove} /> }} />
      <Card className="gap-3">
        <GoalBar pct={p.pct} level={p.level} color={goal.color} />
        <Text className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          {formatMXN(p.savedCents)} <Text className="text-base font-normal text-slate-500">de {formatMXN(goal.targetCents)}</Text>
        </Text>
        {goal.deadline ? <Text className="text-sm text-slate-500 dark:text-slate-400">Fecha límite: {formatDate(goal.deadline)}</Text> : null}
        {p.suggestedPerPeriodCents ? (
          <Text className="text-sm text-slate-700 dark:text-slate-200">Sugerido: {formatMXN(p.suggestedPerPeriodCents)} por periodo.</Text>
        ) : null}
        {celebrate ? (
          <Text className="text-base font-semibold text-green-600 dark:text-green-400">{celebrate === 4 ? '🎉 ¡Cumpliste tu meta!' : `🎉 ¡Subiste al nivel ${celebrate}!`}</Text>
        ) : null}
      </Card>
      <Field label="Aportar">
        <MoneyField value={amount} onChange={setAmount} large accessibilityLabel="Monto a aportar" />
      </Field>
      {state.accounts.length > 0 ? (
        <Field label="Desde la cuenta">
          <Chips options={state.accounts.map((a) => ({ value: a.id, label: a.name }))} value={accountId} onChange={setAccountId} />
        </Field>
      ) : null}
    </FormScreen>
  );
}
