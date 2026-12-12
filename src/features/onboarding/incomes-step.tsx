import { useState } from 'react';

import { AccountChips } from '@/components/account-chips';

import { DateField, Field, FormScreen, PrimaryButton, TextField } from '@/components/form';
import { formatMXN, todayISO } from '@/domain';
import { INCOME_FREQS, IncomeAmountFields, useIncomeAmount } from '@/features/incomes/income-amount-fields';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, SubForm, type StepProps } from './shared';


const FREQ_LABEL = Object.fromEntries(INCOME_FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** Pista para la fecha del primer pago: de ella salen el día de la semana o del mes en que te pagan. */
export function payDateHint(frequency: string): string | undefined {
  if (frequency === 'weekly' || frequency === 'biweekly') return 'Si te pagan cada viernes, elige un viernes. Si empezaste a trabajar a medio mes, elige tu primer pago.';
  if (frequency === 'monthly') return 'Cada mes te pagan el mismo día que elijas.';
  return undefined;
}

/** RF-03: ingresos fijos con monto, frecuencia y primer pago. */
export function IncomesStep({ next }: StepProps) {
  const incomes = useFinance((f) => f.state.incomes);
  const accounts = useFinance((f) => f.state.accounts);
  // Se propone la cuenta por defecto; la persona puede elegir otra o "Después".
  const [accountId, setAccountId] = useState<string | undefined>(() => accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id);
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('Sueldo');
  const pay = useIncomeAmount();
  const { frequency, perPayCents: cents } = pay;
  const [startDate, setStartDate] = useState(todayISO());

  const add = async () => {
    if (!cents || !name.trim()) return;
    await mutate((r) =>
      r.addIncome({ name: name.trim(), amountCents: cents, frequency, startDate, payDays: frequency === 'semimonthly' ? [15, 31] : undefined, active: true, accountId }),
    );
    setName('');
    pay.setAmount('');
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={next} disabled={incomes.length === 0} />}>
      <StepIntro title="¿Cuánto te pagan?" help="dineroExtra" detail="Tu sueldo y otros pagos que llegan siempre. Si sabes lo que ganas al mes, lo reparto en cada pago. El aguinaldo, las utilidades y otros extras los anotas cuando lleguen." />
      <AddedList
        items={incomes.map((i) => ({ id: i.id, title: i.name, detail: `${formatMXN(i.amountCents)} ${FREQ_LABEL[i.frequency] ?? ''}` }))}
        onRemove={(id) => mutate((r) => r.deleteIncome(id))}
      />
      <SubForm title="Agregar ingreso">
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder="Sueldo" label="Nombre del ingreso" />
        </Field>
        <IncomeAmountFields a={pay} />
        <Field label={frequency === 'semimonthly' ? 'Primer pago (paga el 15 y el último día)' : 'Primer pago'} hint={payDateHint(frequency)}>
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
