import { useState } from 'react';

import { CardLookFields, emptyLookDraft } from '@/components/card-look-fields';
import { Field, FormScreen, MoneyField, PrimaryButton, Segmented, TextField } from '@/components/form';
import { cardLookFromInput, formatMXN, nextDesignKey, parseMXN, type AccountType } from '@/domain';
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
  const [look, setLook] = useState(() => emptyLookDraft(nextDesignKey(accounts.length)));
  const name = look.name;
  const setName = (n: string) => setLook({ ...look, name: n });
  const isDebit = type === 'debit';
  const [balance, setBalance] = useState('');
  const cents = balance ? parseMXN(balance) : 0;
  const label = name.trim() || TYPES.find((t) => t.value === type)!.label;

  const add = async () => {
    if (cents === null) return;
    await mutate((r) => r.addAccount({ name: label, type, initialBalanceCents: cents, isDefault: accounts.length === 0, ...(isDebit ? cardLookFromInput(look) : {}) }));
    setLook(emptyLookDraft(nextDesignKey(accounts.length + 1)));
    setBalance('');
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={next} disabled={accounts.length === 0} />}>
      <StepIntro
        help="saldo"
        title="¿Dónde está tu dinero?"
        detail="Anota dónde guardas tu dinero (efectivo, tarjeta de débito, banco) y cuánto tienes hoy en cada lugar. Así siempre sabrás cuánto te queda."
      />
      <AddedList
        items={accounts.map((a) => ({ id: a.id, title: a.name + (a.isDefault ? ' (por defecto)' : ''), detail: formatMXN(a.initialBalanceCents) }))}
        onRemove={(id) => mutate((r) => r.deleteAccount(id))}
      />
      <SubForm title="Agregar cuenta">
        <Segmented options={TYPES} value={type} onChange={setType} />
        {isDebit ? (
          <CardLookFields previewId="nueva-cuenta" kind="debit" value={look} onChange={setLook} namePlaceholder="Débito" />
        ) : (
          <Field label="Nombre">
            <TextField value={name} onChangeText={setName} placeholder={label} label="Nombre de la cuenta" />
          </Field>
        )}
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo actual" />
        <PrimaryButton label="Agregar cuenta" tone="plain" onPress={add} disabled={cents === null} />
      </SubForm>
    </FormScreen>
  );
}
