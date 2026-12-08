import { useState } from 'react';
import { View } from 'react-native';

import { cardLookFromInput, lastCutoffOn, nextDesignKey, parseMXN, parseRatePct, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { Stepper, SubForm } from '@/features/onboarding/shared';

import { CardLookFields, emptyLookDraft } from './card-look-fields';
import { Field, MoneyField, PrimaryButton, TextField } from './form';

/** RF-40: alta de tarjeta con nombre, etiqueta, apariencia, límite, día de corte y día límite de pago. */
export function CardForm({ onSaved }: { onSaved?: () => void }) {
  const mutate = useFinance((f) => f.mutate);
  const count = useFinance((f) => f.state.cards.length);
  const [look, setLook] = useState(() => emptyLookDraft(nextDesignKey(count)));
  const [limit, setLimit] = useState('');
  const [balance, setBalance] = useState('');
  const [minPayment, setMinPayment] = useState('');
  const [rate, setRate] = useState('');
  const [cutoffDay, setCutoffDay] = useState(20);
  const [paymentDay, setPaymentDay] = useState(10);
  const limitCents = limit ? parseMXN(limit) : 0;
  const balanceCents = balance ? parseMXN(balance) : 0;
  const minCents = minPayment ? parseMXN(minPayment) : undefined;
  const rateBp = rate ? parseRatePct(rate) : undefined;
  const valid = look.name.trim().length > 0 && limitCents !== null && balanceCents !== null && minCents !== null && rateBp !== null;

  const add = async () => {
    if (!valid) return;
    await mutate((r) =>
      r.addCard({
        name: look.name.trim(),
        ...cardLookFromInput(look),
        cutoffDay,
        paymentDay,
        creditLimitCents: limitCents ?? 0,
        statementBalanceCents: balanceCents ?? 0,
        statementCutoff: lastCutoffOn(cutoffDay, todayISO()),
        minPaymentCents: minCents ?? undefined,
        annualRateBp: rateBp ?? undefined,
      }),
    );
    setLook(emptyLookDraft(nextDesignKey(count + 1)));
    setLimit('');
    setBalance('');
    setMinPayment('');
    setRate('');
    onSaved?.();
  };

  return (
    <SubForm title="Agregar tarjeta de crédito">
      <CardLookFields previewId="nueva-tarjeta" kind="credit" value={look} onChange={setLook} />
      <Field label="Límite de crédito">
        <MoneyField value={limit} onChange={setLimit} accessibilityLabel="Límite de crédito" />
      </Field>
      <Field label="Saldo por pagar del último estado de cuenta">
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo por pagar" />
      </Field>
      <Field label="Pago mínimo del estado de cuenta" hint="Opcional. Viene en tu estado de cuenta.">
        <MoneyField value={minPayment} onChange={setMinPayment} accessibilityLabel="Pago mínimo" />
      </Field>
      <Field label="Tasa de interés anual" hint="Opcional, sin IVA (p. ej. 65.5). Viene en tu estado de cuenta; sirve para calcular cuánto te cuestan los intereses.">
        <TextField label="Tasa de interés anual en porcentaje" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="%" />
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
