import { useState } from 'react';
import { View } from 'react-native';

import { Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { cardStatus, formatMXN, msiAsFixedExpense, parseMXN, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, Stepper, SubForm, type StepProps } from './shared';

function MsiForm({ cardId }: { cardId: string }) {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('');
  const [monthly, setMonthly] = useState('');
  const [months, setMonths] = useState(6);
  const cents = moneyValue(monthly);
  const card = state.cards.find((c) => c.id === cardId);

  const add = async () => {
    if (!cents || !card) return;
    // La siguiente mensualidad entra en el próximo estado de cuenta; se paga en la fecha límite que sigue.
    const s = cardStatus(card, state.transactions, todayISO());
    const firstDue = s.paymentDue >= todayISO() ? s.paymentDue : cardStatus(card, [], s.nextCutoff).paymentDue;
    await mutate((r) => r.addFixedExpense(msiAsFixedExpense(name.trim() || `MSI ${card.name}`, cents, months, firstDue, 'otros', card.id)));
    setName('');
    setMonthly('');
  };

  return (
    <SubForm title={`MSI vigente en ${card?.name ?? 'la tarjeta'}`}>
      <TextField value={name} onChangeText={setName} placeholder="Qué compraste" />
      <MoneyField value={monthly} onChange={setMonthly} accessibilityLabel="Mensualidad" />
      <Field label="Meses restantes">
        <Stepper value={months} onChange={setMonths} min={1} max={48} />
      </Field>
      <PrimaryButton label="Agregar MSI" tone="plain" onPress={add} disabled={!cents} />
    </SubForm>
  );
}

/** RF-07 (opcional): tarjetas con saldo actual y MSI vigentes. */
export function CardsStep({ next }: StepProps) {
  const { cards, fixedExpenses } = useFinance((f) => f.state);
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
  };

  const msi = fixedExpenses.filter((f) => f.cardId);
  return (
    <FormScreen footer={<PrimaryButton label={cards.length ? 'Continuar' : 'No tengo tarjetas'} onPress={next} />}>
      <StepIntro title="Tarjetas de crédito" detail="Opcional. Con el corte y la fecha límite te aviso cuándo pagar y cuánto." />
      <AddedList
        items={[
          ...cards.map((c) => ({ id: c.id, title: c.name, detail: `Corte ${c.cutoffDay} · pago ${c.paymentDay} · por pagar ${formatMXN(c.statementBalanceCents)}`, kind: 'card' })),
          ...msi.map((m) => ({ id: m.id, title: m.name, detail: `MSI ${formatMXN(m.amountCents)} al mes hasta ${m.endDate}`, kind: 'msi' })),
        ]}
        onRemove={(id) => mutate((r) => (cards.some((c) => c.id === id) ? r.deleteCard(id) : r.deleteFixedExpense(id)))}
      />
      {cards.map((c) => (
        <MsiForm key={c.id} cardId={c.id} />
      ))}
      <SubForm title="Agregar tarjeta">
        <TextField value={name} onChangeText={setName} placeholder="Nombre de la tarjeta" />
        <TextField value={last4} onChangeText={(t) => setLast4(t.replace(/\D/g, '').slice(0, 4))} placeholder="Últimos 4 (opcional)" keyboardType="number-pad" />
        <Field label="Límite de crédito">
          <MoneyField value={limit} onChange={setLimit} accessibilityLabel="Límite de crédito" />
        </Field>
        <Field label="Saldo por pagar del último estado de cuenta">
          <MoneyField value={balance} onChange={setBalance} accessibilityLabel="Saldo por pagar" />
        </Field>
        <View className="flex-row justify-between">
          <Field label="Día de corte">
            <Stepper value={cutoffDay} onChange={setCutoffDay} min={1} max={31} />
          </Field>
          <Field label="Día límite de pago">
            <Stepper value={paymentDay} onChange={setPaymentDay} min={1} max={31} />
          </Field>
        </View>
        <PrimaryButton label="Agregar tarjeta" tone="plain" onPress={add} disabled={!valid} />
      </SubForm>
    </FormScreen>
  );
}
