import { useState } from 'react';

import { Field, FormScreen, MoneyField, PrimaryButton, Segmented, TextField } from '@/components/form';
import { formatMXN, parseMXN, type AccountType } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, SubForm, type StepProps } from './shared';

const TYPES: { value: AccountType; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'debit', label: 'Débito' },
  { value: 'bank', label: 'Banco' },
  { value: 'other', label: 'Otra' },
];

/** RF-05: cuentas y saldo inicial. La primera queda por defecto. */
export function AccountsStep({ next }: StepProps) {
  const accounts = useFinance((f) => f.state.accounts);
  const mutate = useFinance((f) => f.mutate);
  const [type, setType] = useState<AccountType>('debit');
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const cents = balance ? parseMXN(balance) : 0;
  const label = name.trim() || TYPES.find((t) => t.value === type)!.label;

  const add = async () => {
    if (cents === null) return;
    await mutate((r) => r.addAccount({ name: label, type, initialBalanceCents: cents, isDefault: accounts.length === 0 }));
    setName('');
    setBalance('');
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={next} disabled={accounts.length === 0} />}>
      <StepIntro title="¿Dónde está tu dinero?" detail="Agrega tus cuentas con lo que tienen hoy. Cada movimiento se etiqueta con una cuenta para que veas su saldo." />
      <AddedList
        items={accounts.map((a) => ({ id: a.id, title: a.name + (a.isDefault ? ' (por defecto)' : ''), detail: formatMXN(a.initialBalanceCents) }))}
        onRemove={(id) => mutate((r) => r.deleteAccount(id))}
      />
      <SubForm title="Agregar cuenta">
        <Segmented options={TYPES} value={type} onChange={setType} />
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder={label} label="Nombre de la cuenta" />
        </Field>
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo actual" />
        <PrimaryButton label="Agregar cuenta" tone="plain" onPress={add} disabled={cents === null} />
      </SubForm>
    </FormScreen>
  );
}
