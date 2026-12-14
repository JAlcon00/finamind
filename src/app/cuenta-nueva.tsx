import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Text } from '@/components/text';

import { CardLookFields, emptyLookDraft } from '@/components/card-look-fields';
import { Field, FormScreen, MoneyField, PrimaryButton, Segmented, TextField } from '@/components/form';
import { cardLookFromInput, nextDesignKey, parseMXN, type AccountType } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'debit', label: 'Débito' },
  { value: 'bank', label: 'Banco' },
  { value: 'other', label: 'Otra' },
];

/** RF-05 / RF-25: alta de cuenta con saldo inicial. Débito se ve y se nombra como la tarjeta física. */
export default function NewAccountScreen() {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const params = useLocalSearchParams<{ type?: AccountType }>();
  const [type, setType] = useState<AccountType>(params.type ?? 'debit');
  const [look, setLook] = useState(() => emptyLookDraft(nextDesignKey(state.cards.length + state.accounts.length)));
  const name = look.name;
  const setName = (n: string) => setLook({ ...look, name: n });
  const isDebit = type === 'debit';
  const [balance, setBalance] = useState('');
  const [isDefault, setIsDefault] = useState(state.accounts.length === 0);

  const balanceCents = balance ? parseMXN(balance) : 0;
  const label = name.trim() || ACCOUNT_TYPES.find((t) => t.value === type)!.label;
  const valid = balanceCents !== null;

  const save = async () => {
    if (balanceCents === null) return;
    await mutate((r) => r.addAccount({ name: label, type, initialBalanceCents: balanceCents, isDefault, ...(isDebit ? cardLookFromInput(look) : {}) }));
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar cuenta" onPress={save} disabled={!valid} />}>
      <Segmented options={ACCOUNT_TYPES} value={type} onChange={setType} />
      {isDebit ? (
        <CardLookFields previewId="nueva-cuenta" kind="debit" value={look} onChange={setLook} namePlaceholder="Débito" />
      ) : (
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder={label} label="Nombre de la cuenta" />
        </Field>
      )}
      <Field label="Saldo actual">
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo inicial" />
      </Field>
      <View className="flex-row items-center justify-between rounded-xl bg-card px-4 py-3 dark:bg-card-dark">
        <Text className="text-base text-ink dark:text-ink-dark">Usar por defecto al capturar</Text>
        <Switch value={isDefault} onValueChange={setIsDefault} />
      </View>
    </FormScreen>
  );
}
