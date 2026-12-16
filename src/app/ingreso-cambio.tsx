import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { Chips, DateField, Field, FormScreen, MoneyField, PrimaryButton, moneyValue } from '@/components/form';
import { Card } from '@/components/screen';
import { amountOn, formatDate, formatMXN, payDateChoices, shortDate, todayISO, type Income, type ISODate } from '@/domain';
import { INCOME_FREQS } from '@/features/incomes/income-amount-fields';
import { announce } from '@/services/a11y';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

const OTHER = 'otro';
const FREQ_LABEL = Object.fromEntries(INCOME_FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** Opciones de fecha: los días de pago cercanos y "Otro día". */
function dateOptions(inc: Income, today: ISODate) {
  const dates = payDateChoices(inc, today);
  return [...dates.map((d) => ({ value: d, label: d <= today ? `${shortDate(d)} (ya llegó)` : shortDate(d) })), { value: OTHER, label: 'Otro día' }];
}

/** Lo que cambia en dinero: cuánto más (o menos) te llega en cada pago. */
function Difference({ before, after, frequency }: { before: number; after: number; frequency: string }) {
  const diff = after - before;
  if (!diff) return null;
  return (
    <Card>
      <Text className="text-base text-ink dark:text-ink-dark">
        {diff > 0 ? `Te van a llegar ${formatMXN(diff)} más en cada pago.` : `Te van a llegar ${formatMXN(-diff)} menos en cada pago.`}
      </Text>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">
        Antes: {formatMXN(before)} {FREQ_LABEL[frequency] ?? ''}. Ahora: {formatMXN(after)}.
      </Text>
    </Card>
  );
}

/**
 * Me subieron (o bajaron) el sueldo: nuevo monto y desde qué pago aplica. Lo de antes se queda como estaba;
 * tus apartados, ¿Cómo vas?, el plan para dejar de deber y tus logros usan el nuevo desde esa fecha.
 */
export default function IncomeChangeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const income = useFinance((f) => f.state.incomes.find((i) => i.id === id));
  const mutate = useFinance((f) => f.mutate);
  const today = todayISO();
  const options = income ? dateOptions(income, today) : [];
  const [amount, setAmount] = useState('');
  const [choice, setChoice] = useState<string>(options.find((o) => o.value > today)?.value ?? OTHER);
  const [otherDate, setOtherDate] = useState<ISODate>(today);

  if (!income) {
    return (
      <FormScreen>
        <Text className="px-1 text-base text-ink dark:text-ink-dark">No encontré ese ingreso.</Text>
      </FormScreen>
    );
  }

  const from = choice === OTHER ? otherDate : choice;
  const cents = moneyValue(amount);
  const before = amountOn(income, from);
  const once = income.frequency === 'once';

  const save = async () => {
    if (!cents) return;
    await mutate((r) => r.changeIncomeAmount(income.id, once ? income.startDate : from, cents));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announce(`Listo: ${income.name} ahora es ${formatMXN(cents)}`);
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar" onPress={save} disabled={!cents || cents === before} />}>
      <View className="gap-1 px-1">
        <Text className="text-lg font-semibold text-ink dark:text-ink-dark">{income.name}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Hoy te pagan {formatMXN(amountOn(income, today))} {FREQ_LABEL[income.frequency] ?? ''}.
        </Text>
      </View>
      <Field label="¿Cuánto te van a pagar ahora en cada pago?" hint="Lo que te cae en la cuenta, ya sin descuentos.">
        <MoneyField value={amount} onChange={setAmount} autoFocus accessibilityLabel="Nuevo monto de cada pago" />
      </Field>
      {once ? null : (
        <Field
          label="¿Desde qué pago te llega así?"
          hint={`Los pagos antes del ${formatDate(from)} se quedan como estaban. Desde ese día uso el monto nuevo para dividir tu dinero y para ¿Cómo vas?.`}>
          <Chips options={options} value={choice} onChange={setChoice} />
          {choice === OTHER ? (
            <View className="mt-2">
              <DateField value={otherDate} onChange={setOtherDate} />
            </View>
          ) : null}
        </Field>
      )}
      {cents ? <Difference before={before} after={cents} frequency={income.frequency} /> : null}
    </FormScreen>
  );
}
