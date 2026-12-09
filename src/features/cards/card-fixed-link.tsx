import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Text } from '@/components/text';

import { AccountChips } from '@/components/account-chips';
import { Field, MoneyField, PrimaryButton, Segmented, moneyText, moneyValue } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import {
  cardPlannedPayment,
  cardUnbudgetedDebt,
  fixedSource,
  formatMXN,
  type CardFixedPayment,
  type CardStatus,
  type CreditCard,
  type FinanceState,
  type FixedExpense,
  type ISODate,
} from '@/domain';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';

const MODES: { value: CardFixedPayment; label: string }[] = [
  { value: 'no_interest', label: 'Todo' },
  { value: 'minimum', label: 'Lo mínimo' },
  { value: 'custom', label: 'Otro monto' },
];

const MODE_HINT: Record<CardFixedPayment, string> = {
  no_interest: 'Pagas todo lo que debes del mes: el banco no te cobra intereses. Es lo mejor.',
  minimum: 'Pagas lo menos posible. Lo que no pagas te cobra intereses y la deuda crece.',
  custom: 'Pagas la cantidad que elijas (nunca más de lo que debes). Lo que falte te cobra intereses.',
};

interface Draft {
  mode: CardFixedPayment;
  amount: string;
  accountId?: string;
}

function draftOf(card: CreditCard): Draft {
  return { mode: card.fixedPayment ?? 'no_interest', amount: card.fixedPaymentCents ? moneyText(card.fixedPaymentCents) : '', accountId: card.payFromAccountId };
}

function changed(card: CreditCard, d: Draft): boolean {
  const cents = d.mode === 'custom' ? moneyValue(d.amount) : null;
  return d.mode !== (card.fixedPayment ?? 'no_interest') || d.accountId !== card.payFromAccountId || (d.mode === 'custom' && cents !== (card.fixedPaymentCents ?? null));
}

/** Gastos fijos recurrentes que se pueden cargar a esta tarjeta (los MSI y planes ya están ligados solos). */
function linkable(list: FixedExpense[], cardId: string): FixedExpense[] {
  return list.filter((fe) => fixedSource(fe) === 'expense' && (!fe.cardId || fe.cardId === cardId));
}

/** La tarjeta como gasto fijo: cuánto se aparta en Fijos, desde qué cuenta se paga y qué gastos fijos se le cargan. */
export function CardFixedLink({ card, status, state, today }: { card: CreditCard; status: CardStatus; state: FinanceState; today: ISODate }) {
  const mutate = useFinance((f) => f.mutate);
  const [d, setD] = useState<Draft>(() => draftOf(card));
  const custom = d.mode === 'custom' ? moneyValue(d.amount) : null;
  const valid = d.mode !== 'custom' || (custom !== null && custom > 0);
  const preview: CreditCard = { ...card, fixedPayment: d.mode, fixedPaymentCents: custom ?? undefined };
  const planned = cardPlannedPayment(preview, status.statementCents);
  // FM-34: lo que compraste con la tarjeta ya salió de su cubeta; en Fijos solo se aparta la deuda que no.
  const reserve = Math.min(planned, cardUnbudgetedDebt(card, state, today));

  const save = async () => {
    const acc = state.accounts.find((a) => a.id === d.accountId);
    const ok = await confirm({
      title: '¿Guardar cómo pagas esta tarjeta?',
      message: `Pagarás ${formatMXN(planned)} de ${card.name}${acc ? ` desde ${acc.name}` : ''}. Se apartan ${formatMXN(reserve)} en tus pagos fijos.`,
      confirmLabel: 'Guardar',
    });
    if (!ok) return;
    await mutate((r) => r.updateCard(card.id, { fixedPayment: d.mode, fixedPaymentCents: d.mode === 'custom' ? (custom ?? undefined) : undefined, payFromAccountId: d.accountId }));
  };

  return (
    <Card className="gap-3">
      <CardTitle>Cómo la pagas</CardTitle>
      <Segmented options={MODES} value={d.mode} onChange={(mode) => setD({ ...d, mode })} />
      <Text className="text-sm text-ink2 dark:text-ink2-dark">{MODE_HINT[d.mode]}</Text>
      {d.mode === 'custom' ? <MoneyField value={d.amount} onChange={(amount) => setD({ ...d, amount })} accessibilityLabel="Cuánto pagarás de la tarjeta" /> : null}
      <Text className="text-base text-ink dark:text-ink-dark">
        Pagarás {formatMXN(planned)} antes del {status.paymentDue.split('-').reverse().join('/')}
      </Text>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">
        {reserve > 0
          ? `Aparto ${formatMXN(reserve)} en tus pagos fijos: es lo que ya debías antes de usar FinaMind, más intereses o comisiones. Tus compras con la tarjeta ya las conté como gasto el día que las hiciste.`
          : 'No tengo que apartar nada: tus compras con la tarjeta ya las conté como gasto el día que las hiciste. Pagarla es solo pasar dinero de tu cuenta a la tarjeta.'}
      </Text>
      <Field label="Pagar desde" hint="Cuando registres el pago, el dinero sale de esta cuenta.">
        <AccountChips accounts={state.accounts} value={d.accountId} onChange={(accountId) => setD({ ...d, accountId })} noneLabel="Elegir al pagar" />
      </Field>
      <PrimaryButton label="Guardar" tone="plain" onPress={save} disabled={!valid || !changed(card, d)} />
      <ChargedFixed card={card} list={linkable(state.fixedExpenses, card.id)} />
    </Card>
  );
}

/** Gym, recargas…: gastos fijos que siempre pagas con esta tarjeta. */
function ChargedFixed({ card, list }: { card: CreditCard; list: FixedExpense[] }) {
  const mutate = useFinance((f) => f.mutate);
  if (!list.length) return null;

  const toggle = async (fe: FixedExpense, on: boolean) => {
    const ok = await confirm({
      title: on ? `¿Pagar ${fe.name} con ${card.name}?` : `¿Dejar de pagar ${fe.name} con ${card.name}?`,
      message: on ? 'Se carga solo a la tarjeta en su fecha y cuenta como pago fijo; no lo tienes que registrar.' : 'Se pagará desde tus cuentas.',
      confirmLabel: on ? 'Ligar' : 'Quitar',
    });
    if (ok) await mutate((r) => r.setFixedExpenseCard(fe.id, on ? card.id : null));
  };

  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-ink dark:text-ink-dark">Pagos fijos que haces con esta tarjeta</Text>
      {list.map((fe) => (
        <View key={fe.id} className="flex-row items-center justify-between">
          <Text className="flex-1 text-base text-ink dark:text-ink-dark">
            {fe.name} · {formatMXN(fe.amountCents)}
          </Text>
          <Switch value={fe.cardId === card.id} onValueChange={(on) => toggle(fe, on)} accessibilityLabel={`Pagar ${fe.name} con ${card.name}`} />
        </View>
      ))}
    </View>
  );
}
