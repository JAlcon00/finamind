import { useState } from 'react';

import { Chips, DateField, Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { formatMXN, todayISO, type FixedFrequency } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, SubForm, type StepProps } from './shared';

const FREQS: { value: FixedFrequency; label: string }[] = [
  { value: 'monthly', label: 'Mensual' },
  { value: 'bimonthly', label: 'Bimestral' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'semiannual', label: 'Semestral' },
  { value: 'annual', label: 'Anual' },
];
const FREQ_LABEL = Object.fromEntries(FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** RF-04: gastos fijos con monto, frecuencia y fecha de pago. */
export function FixedStep({ next }: StepProps) {
  const { fixedExpenses, categories } = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('vivienda');
  const [frequency, setFrequency] = useState<FixedFrequency>('monthly');
  const [anchorDate, setAnchorDate] = useState(todayISO());
  const cents = moneyValue(amount);
  const own = fixedExpenses.filter((f) => !f.cardId);

  const add = async () => {
    if (!cents || !name.trim()) return;
    await mutate((r) => r.addFixedExpense({ name: name.trim(), amountCents: cents, categoryId, frequency, anchorDate }));
    setName('');
    setAmount('');
  };

  return (
    <FormScreen footer={<PrimaryButton label={own.length ? 'Continuar' : 'No tengo gastos fijos'} onPress={next} />}>
      <StepIntro title="Tus gastos fijos" detail="Renta, luz, internet, seguros… Si se pagan cada 2 meses o una vez al año, aparto la parte que toca en cada periodo." />
      <AddedList
        items={own.map((f) => ({ id: f.id, title: f.name, detail: `${formatMXN(f.amountCents)} ${FREQ_LABEL[f.frequency]}` }))}
        onRemove={(id) => mutate((r) => r.deleteFixedExpense(id))}
      />
      <SubForm title="Agregar gasto fijo">
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder="Renta" label="Nombre del gasto fijo" />
        </Field>
        <MoneyField value={amount} onChange={setAmount} accessibilityLabel="Monto de cada pago" />
        <Chips options={FREQS} value={frequency} onChange={setFrequency} />
        <Field label="Categoría">
          <Chips options={categories.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onChange={setCategoryId} />
        </Field>
        <Field label="Próxima fecha de pago">
          <DateField value={anchorDate} onChange={setAnchorDate} />
        </Field>
        <PrimaryButton label="Agregar gasto fijo" tone="plain" onPress={add} disabled={!cents || !name.trim()} />
      </SubForm>
    </FormScreen>
  );
}
