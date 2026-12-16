import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField, Field, FormScreen, PrimaryButton } from '@/components/form';
import { Text } from '@/components/text';
import { amountOn, formatDate, formatMXN, todayISO, withIncomeSchedule, type Income } from '@/domain';
import { INCOME_FREQS, IncomeAmountFields, useIncomeAmount } from '@/features/incomes/income-amount-fields';
import { payDateHint } from '@/features/onboarding/incomes-step';
import { announce } from '@/services/a11y';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

const FREQ_LABEL = Object.fromEntries(INCOME_FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/**
 * Corregir el sueldo (no es un aumento): lo que te pagan, cada cuánto y desde qué día. Si anotaste
 * $14,000 al mes pero te pagan cada semana, aquí lo cambias y se reparte en cada pago.
 */
export default function IncomeEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const income = useFinance((f) => f.state.incomes.find((i) => i.id === id));
  if (!income) {
    return (
      <FormScreen>
        <Text className="px-1 text-base text-ink dark:text-ink-dark">No encontré ese ingreso.</Text>
      </FormScreen>
    );
  }
  return <IncomeEditForm income={income} />;
}

function IncomeEditForm({ income }: { income: Income }) {
  const mutate = useFinance((f) => f.mutate);
  const today = todayISO();
  const pay = useIncomeAmount({ perPayCents: amountOn(income, today), frequency: income.frequency === 'once' ? 'monthly' : income.frequency });
  const [startDate, setStartDate] = useState(income.startDate);
  const cents = pay.perPayCents;
  const same = cents === amountOn(income, today) && pay.frequency === income.frequency && startDate === income.startDate;

  const save = async () => {
    if (!cents) return;
    const ok = await confirm({
      title: `¿Corregir ${income.name}?`,
      message: `Te pagan ${formatMXN(cents)} ${FREQ_LABEL[pay.frequency]}, desde el pago del ${formatDate(startDate)}. Recalculo tus apartados, lo que te entra en el mes y ¿Cómo vas? con esto. Lo que ya anotaste como recibido no cambia.`,
      confirmLabel: 'Corregir',
    });
    if (!ok) return;
    await mutate((r) => r.updateIncomeSchedule(income.id, withIncomeSchedule(income, { amountCents: cents, frequency: pay.frequency, startDate })));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announce(`Listo: ${income.name} ahora es ${formatMXN(cents)} ${FREQ_LABEL[pay.frequency]}`);
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar" onPress={save} disabled={!cents || same} />}>
      <View className="gap-1 px-1">
        <Text className="text-lg font-semibold text-ink dark:text-ink-dark">{income.name}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Hoy está como {formatMXN(amountOn(income, today))} {FREQ_LABEL[income.frequency] ?? ''}. Si te subieron el sueldo, mejor usa «Me subieron o bajaron lo que me pagan».
        </Text>
      </View>
      <IncomeAmountFields a={pay} />
      <Field label={pay.frequency === 'semimonthly' ? 'Primer pago (paga el 15 y el último día)' : 'Primer pago'} hint={payDateHint(pay.frequency)}>
        <DateField value={startDate} onChange={setStartDate} />
      </Field>
    </FormScreen>
  );
}
