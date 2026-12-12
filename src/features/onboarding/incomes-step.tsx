import { useState } from 'react';

import { AccountChips } from '@/components/account-chips';

import { Chips, DateField, Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { formatMXN, todayISO, type IncomeFrequency } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, SubForm, type StepProps } from './shared';

export const INCOME_FREQS: { value: IncomeFrequency; label: string }[] = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Catorcenal' },
  { value: 'semimonthly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
  { value: 'annual', label: 'Anual' },
];

const FREQ_LABEL = Object.fromEntries(INCOME_FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** RF-03: ingresos fijos con monto, frecuencia y primer pago. */
export function IncomesStep({ next }: StepProps) {
  const incomes = useFinance((f) => f.state.incomes);
  const accounts = useFinance((f) => f.state.accounts);
  // Se propone la cuenta por defecto; la persona puede elegir otra o "Después".
  const [accountId, setAccountId] = useState<string | undefined>(() => accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id);
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('Sueldo');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<IncomeFrequency>('weekly');
  const [startDate, setStartDate] = useState(todayISO());
  const cents = moneyValue(amount);

  const add = async () => {
    if (!cents || !name.trim()) return;
    await mutate((r) =>
      r.addIncome({ name: name.trim(), amountCents: cents, frequency, startDate, payDays: frequency === 'semimonthly' ? [15, 31] : undefined, active: true, accountId }),
    );
    setName('');
    setAmount('');
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={next} disabled={incomes.length === 0} />}>
      <StepIntro title="¿Cuánto te pagan?" help="dineroExtra" detail="Tu sueldo y otros pagos que llegan siempre. Con cada cuánto te pagan sumo lo que te entra en el mes. El aguinaldo, las utilidades y otros extras los anotas cuando lleguen." />
      <AddedList
        items={incomes.map((i) => ({ id: i.id, title: i.name, detail: `${formatMXN(i.amountCents)} ${FREQ_LABEL[i.frequency] ?? ''}` }))}
        onRemove={(id) => mutate((r) => r.deleteIncome(id))}
      />
      <SubForm title="Agregar ingreso">
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder="Sueldo" label="Nombre del ingreso" />
        </Field>
        <MoneyField value={amount} onChange={setAmount} accessibilityLabel="Monto de cada pago" />
        <Chips options={INCOME_FREQS} value={frequency} onChange={setFrequency} />
        <Field label={frequency === 'semimonthly' ? 'Primer pago (paga el 15 y el último día)' : 'Primer pago'}>
          <DateField value={startDate} onChange={setStartDate} />
        </Field>
        {accounts.length ? (
          <Field label="¿Dónde te lo depositan?" hint="Cuando anotes el pago, sube lo que tienes en esa cuenta.">
            <AccountChips accounts={accounts} value={accountId} onChange={setAccountId} noneLabel="Después" />
          </Field>
        ) : null}
        <PrimaryButton label="Agregar ingreso" tone="plain" onPress={add} disabled={!cents || !name.trim()} />
      </SubForm>
    </FormScreen>
  );
}
