import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from '@/components/text';

import { Chips, DateField, Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { fixedSource, formatMXN, todayISO, type FixedFrequency } from '@/domain';
import { confirmNotDuplicate } from '@/features/debts/confirm-not-duplicate';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, SubForm, type StepProps } from './shared';

const FREQS: { value: FixedFrequency; label: string }[] = [
  { value: 'monthly', label: 'Mensual' },
  { value: 'bimonthly', label: 'Bimestral' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'semiannual', label: 'Semestral' },
  { value: 'annual', label: 'Anual' },
];
const NO_CARD = 'none';
const FREQ_LABEL = Object.fromEntries(FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** RF-04: gastos fijos con monto, frecuencia y fecha de pago. */
export function FixedStep({ next }: StepProps) {
  const state = useFinance((f) => f.state);
  const { fixedExpenses, categories, cards } = state;
  const [cardId, setCardId] = useState<string>(NO_CARD);
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('vivienda');
  const [frequency, setFrequency] = useState<FixedFrequency>('monthly');
  const [anchorDate, setAnchorDate] = useState(todayISO());
  const cents = moneyValue(amount);
  // Los pagos de una deuda (MSI, préstamos, plan para pagar todo) se editan en esa deuda; aquí solo los demás.
  const own = fixedExpenses.filter((f) => fixedSource(f) === 'expense');
  const cardName = (id?: string) => cards.find((c) => c.id === id)?.name;

  const add = async () => {
    if (!cents || !name.trim()) return;
    const card = cardId === NO_CARD ? undefined : cardId;
    if (!(await confirmNotDuplicate(state, { name: name.trim(), amountCents: cents, cardId: card }))) return;
    await mutate((r) => r.addFixedExpense({ name: name.trim(), amountCents: cents, categoryId, frequency, anchorDate, cardId: card, source: 'expense' }));
    setName('');
    setAmount('');
  };

  return (
    <FormScreen footer={<PrimaryButton label={own.length ? 'Continuar' : 'No tengo pagos fijos'} onPress={next} />}>
      <StepIntro
        help="pagosFijos"
        title="Tus pagos fijos"
        detail="Lo que pagas siempre: renta, luz, internet, seguros… Si algo se paga cada 2 meses o una vez al año, voy guardando un poquito cada vez para que no te agarre desprevenido."
      />
      <AddedList
        items={own.map((f) => ({
          id: f.id,
          title: f.name,
          detail: `${formatMXN(f.amountCents)} ${FREQ_LABEL[f.frequency]}${cardName(f.cardId) ? ` · con ${cardName(f.cardId)}` : ''}`,
        }))}
        onRemove={(id) => mutate((r) => r.deleteFixedExpense(id))}
      />
      <SubForm title="Agregar pago fijo">
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder="Renta" label="Nombre del pago fijo" />
        </Field>
        <MoneyField value={amount} onChange={setAmount} accessibilityLabel="Monto de cada pago" />
        <Chips options={FREQS} value={frequency} onChange={setFrequency} />
        <Field label="Categoría">
          <Chips options={categories.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onChange={setCategoryId} />
        </Field>
        <Field label="Próxima fecha de pago">
          <DateField value={anchorDate} onChange={setAnchorDate} />
        </Field>
        {cards.length ? (
          <Field label="¿Cómo lo pagas?" hint="Si lo pagas con tarjeta de crédito, lo cuento una sola vez: no se suma otra vez cuando pagues la tarjeta.">
            <Chips options={[{ value: NO_CARD, label: 'Débito o efectivo' }, ...cards.map((c) => ({ value: c.id, label: c.name }))]} value={cardId} onChange={setCardId} />
          </Field>
        ) : null}
        <PrimaryButton label="Agregar pago fijo" tone="plain" onPress={add} disabled={!cents || !name.trim()} />
      </SubForm>
      <SubForm title="¿Pagas un préstamo?" help="prestamo">
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Auto, personal, de tienda o de casa: regístralo como préstamo, no como pago fijo. Así sé cuánto debes y cuándo terminas, y su mensualidad se aparta sola.
        </Text>
        <PrimaryButton label={state.loans.length ? `Préstamos (${state.loans.length})` : 'Agregar préstamo'} tone="plain" onPress={() => router.push('/prestamos')} />
      </SubForm>
    </FormScreen>
  );
}
