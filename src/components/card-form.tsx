import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';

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
        // «¿Cuánto debes hoy?» ya trae los cargos de hoy y de antes (el gym cobrado a la tarjeta).
        balanceAsOf: todayISO(),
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
    <SubForm title="Agregar tarjeta de crédito" help="cat">
      <CardLookFields previewId="nueva-tarjeta" kind="credit" value={look} onChange={setLook} />
      <Field label="¿Cuánto te presta la tarjeta?" help="limite" hint="Tu límite de crédito: lo máximo que puedes gastar con ella.">
        <MoneyField value={limit} onChange={setLimit} accessibilityLabel="Límite de crédito" />
      </Field>
      <Field label="¿Cuánto debes hoy?" help="estadoCuenta" hint="Lo que te marca hoy la app de tu banco. Ya trae lo que se cobra solo a la tarjeta (como el gym): eso no lo vuelvo a sumar.">
        <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Cuánto debes" />
      </Field>
      <Field label="Pago mínimo" help="pagoMinimo" hint="Opcional. Lo menos que puedes pagar para que no te multen. Ojo: lo que no pagues te cobra intereses.">
        <MoneyField value={minPayment} onChange={setMinPayment} accessibilityLabel="Pago mínimo" />
      </Field>
      <Field
        label="¿Cuánto interés te cobra al año?"
        help="tasa"
        hint="Opcional. Búscalo en tu estado de cuenta como «tasa de interés anual» (p. ej. 65.5). Con él te digo cuánto te cuesta deber.">
        <TextField label="Tasa de interés anual en porcentaje" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="%" />
      </Field>
      <View className="flex-row justify-between">
        <Field label="Día de corte" help="corte">
          <Stepper value={cutoffDay} onChange={setCutoffDay} min={1} max={31} label="Día de corte" />
        </Field>
        <Field label="Último día para pagar" help="ultimoDia">
          <Stepper value={paymentDay} onChange={setPaymentDay} min={1} max={31} label="Último día para pagar" />
        </Field>
      </View>
      <Text className="text-[13px] text-ink2 dark:text-ink2-dark">
        Día de corte: el día que el banco cierra tus compras del mes y te manda la cuenta. Último día para pagar: si pagas todo antes, no te cobran intereses.
      </Text>
      <PrimaryButton label="Guardar tarjeta" tone="plain" onPress={add} disabled={!valid} />
    </SubForm>
  );
}
