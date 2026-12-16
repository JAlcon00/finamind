import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { Chips, Field, FormScreen, PrimaryButton } from '@/components/form';
import { HelpButton } from '@/components/help-button';
import { Card } from '@/components/screen';
import { closeToSavingsTx, formatDate, formatMXN, pendingPeriodClose, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

/** FM-16: "¿Lo guardo en Ahorro o lo dejo para gastar?" (RF-33, RN-12). */
export default function PeriodCloseScreen() {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const [pending] = useState(() => pendingPeriodClose(state, todayISO()));
  const [goalId, setGoalId] = useState<string>('none');
  if (!pending) return null;

  const close = async (destination: 'savings' | 'free') => {
    const goal = goalId === 'none' ? undefined : goalId;
    const base = {
      periodStart: pending.range.start,
      periodEnd: pending.range.end,
      leftoverCents: pending.leftoverCents,
      destination,
      goalId: destination === 'savings' ? goal : undefined,
    };
    await mutate((r) => r.closePeriod(base, destination === 'savings' ? closeToSavingsTx(pending, goal) : null));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    goBack();
  };

  return (
    <FormScreen
      footer={
        <>
          <PrimaryButton label="Guardarlo en Ahorro" onPress={() => close('savings')} />
          <Text className="py-1" />
          <PrimaryButton label="Dejarlo para gastar" tone="plain" onPress={() => close('free')} />
        </>
      }>
      <Card className="gap-2">
        <View className="flex-row items-start gap-2">
          <Text className="flex-1 text-base text-ink2 dark:text-ink2-dark">
            Del {formatDate(pending.range.start)} al {formatDate(pending.range.end)} te sobraron
          </Text>
          <HelpButton topic="teSobro" />
        </View>
        <Text className="text-4xl font-bold text-positive dark:text-positive-dark">{formatMXN(pending.leftoverCents)}</Text>
        <Text className="text-base text-ink2 dark:text-ink2-dark">que no gastaste. ¿Lo guardo en Ahorro o lo sumo a lo que puedes gastar ahora?</Text>
      </Card>
      {state.goals.length ? (
        <Field label="Si lo guardas, ¿para qué meta?">
          <Chips options={[{ value: 'none', label: 'Ahorro sin meta' }, ...state.goals.map((g) => ({ value: g.id, label: g.name }))]} value={goalId} onChange={setGoalId} />
        </Field>
      ) : null}
    </FormScreen>
  );
}
