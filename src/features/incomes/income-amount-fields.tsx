import { useState } from 'react';

import { Chips, Field, MoneyField, Segmented, moneyText, moneyValue } from '@/components/form';
import { Text } from '@/components/text';
import { formatMXN, monthlyFromPerPay, perPayFromMonthly, type IncomeFrequency } from '@/domain';

export const INCOME_FREQS: { value: IncomeFrequency; label: string }[] = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Catorcenal' },
  { value: 'semimonthly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
  { value: 'annual', label: 'Anual' },
];

export type AmountMode = 'per_pay' | 'per_month';

const MODES: { value: AmountMode; label: string }[] = [
  { value: 'per_month', label: 'Lo que gano al mes' },
  { value: 'per_pay', label: 'Lo de cada pago' },
];

/**
 * Lo que capturas del sueldo: lo del mes (se reparte en cada pago) o lo de cada pago, y cada cuánto te
 * pagan. Se empieza por lo del mes: si cambias de semanal a quincenal, lo del mes se queda y cada pago
 * se recalcula. Un ingreso anual (aguinaldo) se anota por pago.
 */
export function useIncomeAmount(initial?: { perPayCents: number; frequency: IncomeFrequency }) {
  const [rawMode, setRawMode] = useState<AmountMode>('per_month');
  const [frequency, setFrequency] = useState<IncomeFrequency>(initial?.frequency ?? 'weekly');
  const startMonthly = initial && initial.frequency !== 'annual';
  const [amount, setAmount] = useState(initial ? moneyText(startMonthly ? monthlyFromPerPay(initial.perPayCents, initial.frequency) : initial.perPayCents) : '');
  const mode: AmountMode = frequency === 'annual' ? 'per_pay' : rawMode;
  const typed = moneyValue(amount);
  const perPayCents = typed && mode === 'per_month' ? perPayFromMonthly(typed, frequency) : typed;
  // Al cambiar de modo se pasa la cifra para que no tengas que volver a escribirla.
  const setMode = (next: AmountMode) => {
    if (typed && next !== mode) setAmount(moneyText(next === 'per_month' ? monthlyFromPerPay(typed, frequency) : perPayFromMonthly(typed, frequency)));
    setRawMode(next);
  };
  return { mode, setMode, amount, setAmount, frequency, setFrequency, perPayCents };
}

type IncomeAmount = ReturnType<typeof useIncomeAmount>;

/** Explica la otra cifra: cuánto es cada pago o cuánto es al mes. */
function Preview({ a }: { a: IncomeAmount }) {
  if (!a.perPayCents || a.frequency === 'monthly') return null;
  const text =
    a.mode === 'per_month'
      ? `Cada pago te llegan ${formatMXN(a.perPayCents)} (lo del mes × 12 ÷ pagos del año). Si tu recibo dice otra cifra, anota lo de cada pago.`
      : `Al mes son unos ${formatMXN(monthlyFromPerPay(a.perPayCents, a.frequency))} en promedio.`;
  return <Text className="text-sm text-ink2 dark:text-ink2-dark">{text}</Text>;
}

export function IncomeAmountFields({ a, autoFocus }: { a: IncomeAmount; autoFocus?: boolean }) {
  return (
    <>
      <Field label="¿Cada cuánto te pagan?">
        <Chips options={INCOME_FREQS} value={a.frequency} onChange={a.setFrequency} />
      </Field>
      {a.frequency === 'annual' ? null : (
        <Field label="¿Qué cifra sabes?">
          <Segmented options={MODES} value={a.mode} onChange={a.setMode} />
        </Field>
      )}
      <Field label={a.mode === 'per_month' ? '¿Cuánto ganas al mes?' : '¿Cuánto te llega en cada pago?'} hint="Lo que te cae en la cuenta, ya sin descuentos.">
        <MoneyField value={a.amount} onChange={a.setAmount} autoFocus={autoFocus} accessibilityLabel={a.mode === 'per_month' ? 'Lo que ganas al mes' : 'Monto de cada pago'} />
      </Field>
      <Preview a={a} />
    </>
  );
}
