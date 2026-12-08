import { useState } from 'react';
import { View } from 'react-native';

import { parseMXN } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { Stepper, SubForm } from '@/features/onboarding/shared';

import { Field, MoneyField, PrimaryButton, TextField } from './form';

/** RF-40: alta de tarjeta con nombre, últimos 4, límite, día de corte y día límite de pago. */
export function CardForm({ onSaved }: { onSaved?: () => void }) {
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('');
  const [last4, setLast4] = useState('');
  const [limit, setLimit] = useState('');
  const [balance, setBalance] = useState('');
  const [cutoffDay, setCutoffDay] = useState(20);
  const [paymentDay, setPaymentDay] = useState(10);
  const limitCents = limit ? parseMXN(limit) : 0;
  const balanceCents = balance ? parseMXN(balance) : 0;
  const valid = name.trim().length > 0 && limitCents !== null && balanceCents !== null;

  const add = async () => {
    if (!valid) return;
    await mutate((r) => r.addCard({ name: name.trim(), last4: last4 || undefined, cutoffDay, paymentDay, creditLimitCents: limitCents ?? 0, statementBalanceCents: balanceCents ?? 0 }));
    setName('');
    setLast4('');
    setLimit('');
    setBalance('');
    onSaved?.();
  };

  return (
    <SubForm title="Agregar tarjeta">
      <Field label="Nombre">
        <TextField value={name} onChangeText={setName} placeholder="BBVA Azul" label="Nombre de la tarjeta" />
      </Field>
      <Field label="Últimos 4 dígitos (opcional)">
        <TextField value={last4} onChangeText={(t) => setLast4(t.replace(/\D/g, '').slice(0, 4))} placeholder="1234" keyboardType="number-pad" label="Últimos 4 dígitos, opcional" />
      </Field>
      <Field label="Límite de crédito">
        <MoneyField value={limit} onChange={setLimit} accessibilityLabel="Límite de crédito" />
      </Field>
      <Field label="Saldo por pagar del último estado de cuenta">
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo por pagar" />
      </Field>
      <View className="flex-row justify-between">
        <Field label="Día de corte">
          <Stepper value={cutoffDay} onChange={setCutoffDay} min={1} max={31} label="Día de corte" />
        </Field>
        <Field label="Día límite de pago">
          <Stepper value={paymentDay} onChange={setPaymentDay} min={1} max={31} label="Día límite de pago" />
        </Field>
      </View>
      <PrimaryButton label="Guardar tarjeta" tone="plain" onPress={add} disabled={!valid} />
    </SubForm>
  );
}
