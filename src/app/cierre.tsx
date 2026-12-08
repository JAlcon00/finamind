import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Chips, Field, FormScreen, PrimaryButton } from '@/components/form';
import { Card } from '@/components/screen';
import { closeToSavingsTx, formatDate, formatMXN, pendingPeriodClose, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** FM-16: "¿Lo mando a Ahorro o lo dejo en Libre?" (RF-33, RN-12). */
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
    router.back();
  };

  return (
    <FormScreen
      footer={
        <>
          <PrimaryButton label="Mandarlo a Ahorro" onPress={() => close('savings')} />
          <Text className="py-1" />
          <PrimaryButton label="Dejarlo en Libre" tone="plain" onPress={() => close('free')} />
        </>
      }>
      <Card className="gap-2">
        <Text className="text-base text-ink2 dark:text-ink2-dark">
          Del {formatDate(pending.range.start)} al {formatDate(pending.range.end)} te sobraron
        </Text>
        <Text className="text-4xl font-bold text-positive dark:text-positive-dark">{formatMXN(pending.leftoverCents)}</Text>
        <Text className="text-base text-ink2 dark:text-ink2-dark">de Libre. ¿Lo mando a Ahorro o lo dejo en Libre para este periodo?</Text>
      </Card>
      {state.goals.length ? (
        <Field label="Si va a Ahorro, ¿a qué meta?">
          <Chips options={[{ value: 'none', label: 'Ahorro general' }, ...state.goals.map((g) => ({ value: g.id, label: g.name }))]} value={goalId} onChange={setGoalId} />
        </Field>
      ) : null}
    </FormScreen>
  );
}
