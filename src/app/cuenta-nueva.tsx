import { router } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { Field, FormScreen, MoneyField, PrimaryButton, Segmented, TextField } from '@/components/form';
import { parseMXN, type AccountType } from '@/domain';
import { useFinance } from '@/state/finance-store';

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'debit', label: 'Débito' },
  { value: 'bank', label: 'Banco' },
  { value: 'other', label: 'Otra' },
];

/** RF-05 / RF-25: alta de cuenta con saldo inicial. */
export default function NewAccountScreen() {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const [type, setType] = useState<AccountType>('debit');
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [isDefault, setIsDefault] = useState(state.accounts.length === 0);

  const balanceCents = balance ? parseMXN(balance) : 0;
  const label = name.trim() || ACCOUNT_TYPES.find((t) => t.value === type)!.label;
  const valid = balanceCents !== null;

  const save = async () => {
    if (balanceCents === null) return;
    await mutate((r) => r.addAccount({ name: label, type, initialBalanceCents: balanceCents, isDefault }));
    router.back();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar cuenta" onPress={save} disabled={!valid} />}>
      <Segmented options={ACCOUNT_TYPES} value={type} onChange={setType} />
      <Field label="Nombre">
        <TextField value={name} onChangeText={setName} placeholder={label} label="Nombre de la cuenta" />
      </Field>
      <Field label="Saldo actual">
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo inicial" />
      </Field>
      <View className="flex-row items-center justify-between rounded-xl bg-white px-4 py-3 dark:bg-[#1c1c1e]">
        <Text className="text-base text-slate-900 dark:text-slate-50">Usar por defecto al capturar</Text>
        <Switch value={isDefault} onValueChange={setIsDefault} />
      </View>
    </FormScreen>
  );
}
