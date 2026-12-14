import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Field, FormScreen, MoneyField, PrimaryButton, moneyText } from '@/components/form';
import { Card } from '@/components/screen';
import { Text } from '@/components/text';
import { accountBalance, formatMXN, initialBalanceFor, parseMXN } from '@/domain';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

/** Corregir el saldo de una cuenta con lo que marca hoy la app del banco. */
export default function AccountBalanceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const account = state.accounts.find((a) => a.id === id);
  const current = account ? accountBalance(account, state.transactions) : 0;
  const [value, setValue] = useState(moneyText(current));
  const cents = parseMXN(value || '0');
  if (!account) return null;

  const save = async () => {
    if (cents === null) return;
    const ok = await confirm({
      title: `¿Dejar ${account.name} en ${formatMXN(cents)}?`,
      message: 'Tus movimientos no cambian. Desde hoy, lo que anotes suma o resta a este saldo.',
      confirmLabel: 'Guardar',
    });
    if (!ok) return;
    await mutate((r) => r.updateAccount(account.id, { initialBalanceCents: initialBalanceFor(account, state.transactions, cents) }));
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar saldo" disabled={cents === null || cents === current} onPress={save} />}>
      <Stack.Screen options={{ title: account.name }} />
      <Card className="gap-1">
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Con lo que anotaste, aquí tendrías</Text>
        <Text className={`text-2xl font-bold ${current < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}>{formatMXN(current)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Es el saldo con el que empezaste, más lo que te entró y menos lo que pagaste desde esta cuenta (gastos, pagos de tarjeta y lo que mandaste a metas).
        </Text>
      </Card>
      <Field label={`¿Cuánto tienes hoy en ${account.name}?`} hint="Ponlo como te lo marca hoy la app de tu banco. Si no anotaste algo que te entró, aquí lo corriges.">
        <MoneyField value={value} onChange={setValue} accessibilityLabel="Cuánto tienes hoy" />
      </Field>
    </FormScreen>
  );
}
