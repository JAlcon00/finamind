import { useState } from 'react';

import { CardForm } from '@/components/card-form';
import { DateField, Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { cardStatus, cardStatusIn, fixedSource, formatDate, formatMXN, msiAsFixedExpense, todayISO } from '@/domain';
import { confirmNotDuplicate } from '@/features/debts/confirm-not-duplicate';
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
  // La siguiente mensualidad entra en el próximo estado de cuenta; se paga en la fecha límite que sigue.
  // Si ya la adelantaste, eliges la fecha del siguiente pago que de verdad falta.
  const suggested = (() => {
    if (!card) return todayISO();
    const s = cardStatusIn(card, state, todayISO());
    return s.paymentDue >= todayISO() ? s.paymentDue : cardStatus(card, [], s.nextCutoff).paymentDue;
  })();
  const [firstDue, setFirstDue] = useState<string | null>(null);
  const due = firstDue ?? suggested;

  const add = async () => {
    if (!cents || !card) return;
    if (!(await confirmNotDuplicate(state, { name: name.trim(), amountCents: cents, cardId: card.id }))) return;
    await mutate((r) => r.addFixedExpense(msiAsFixedExpense(name.trim() || `Compra a meses ${card.name}`, cents, months, due, 'otros', card.id)));
    setName('');
    setMonthly('');
    setFirstDue(null);
  };

  return (
    <SubForm title={`¿Tienes compras a meses en ${card?.name ?? 'la tarjeta'}?`} help="msi">
      <Field label="Qué compraste">
        <TextField value={name} onChangeText={setName} placeholder="Qué compraste" label="Qué compraste" />
      </Field>
      <MoneyField value={monthly} onChange={setMonthly} accessibilityLabel="Mensualidad" />
      <Field label="¿Cuántos pagos te faltan?">
        <Stepper value={months} onChange={setMonths} min={1} max={48} label="Pagos que te faltan" />
      </Field>
      <Field label="¿Cuándo pagas la siguiente?" hint="Si ya adelantaste mensualidades, pon la fecha de la siguiente que te falta y cuenta solo las que faltan.">
        <DateField value={due} onChange={setFirstDue} />
      </Field>
      <PrimaryButton label="Agregar compra a meses" tone="plain" onPress={add} disabled={!cents} />
    </SubForm>
  );
}

/** RF-07 (opcional): tarjetas con saldo actual y MSI vigentes. */
export function CardsStep({ next }: StepProps) {
  const { cards, fixedExpenses } = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  // MSI vigentes: gastos fijos de tarjeta con fin. El gym o las recargas se ligan en el paso de gastos fijos.
  const msi = fixedExpenses.filter((f) => f.cardId && fixedSource(f) === 'msi');
  return (
    <FormScreen footer={<PrimaryButton label={cards.length ? 'Continuar' : 'No tengo tarjetas'} onPress={next} />}>
      <StepIntro title="Tarjetas de crédito" help="tarjetaCredito" detail="Opcional. Con el día en que cierra y el último día para pagar, te aviso cuándo y cuánto pagar para no pagar intereses." />
      <AddedList
        items={[
          ...cards.map((c) => ({
            id: c.id,
            title: c.name,
            detail: `Cierra el ${c.cutoffDay} · pagas a más tardar el ${c.paymentDay} · debes ${formatMXN(c.statementBalanceCents)}`,
          })),
          ...msi.map((m) => ({ id: m.id, title: m.name, detail: `A meses: ${formatMXN(m.amountCents)} al mes hasta el ${formatDate(m.endDate as string)}` })),
        ]}
        onRemove={(id) => mutate((r) => (cards.some((c) => c.id === id) ? r.deleteCard(id) : r.deleteFixedExpense(id)))}
      />
      {cards.map((c) => (
        <MsiForm key={c.id} cardId={c.id} />
      ))}
      <CardForm />
    </FormScreen>
  );
}
