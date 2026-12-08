import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { AccountChips } from '@/components/account-chips';
import { Field, MoneyField, PrimaryButton, Segmented, moneyText, moneyValue } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import {
  cardLinkedMonthlyCents,
  cardPlannedPayment,
  formatMXN,
  periodOf,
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
  { value: 'no_interest', label: 'Sin intereses' },
  { value: 'minimum', label: 'Mínimo' },
  { value: 'custom', label: 'Otro monto' },
];

const MODE_HINT: Record<CardFixedPayment, string> = {
  no_interest: 'Apartas el saldo completo del estado de cuenta: no pagas intereses.',
  minimum: 'Apartas solo el pago mínimo. El resto genera intereses.',
  custom: 'Apartas el monto que elijas (nunca más que el saldo).',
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
  return list.filter((fe) => !fe.endDate && (!fe.cardId || fe.cardId === cardId));
}

/** La tarjeta como gasto fijo: cuánto se aparta en Fijos, desde qué cuenta se paga y qué gastos fijos se le cargan. */
export function CardFixedLink({ card, status, state, today }: { card: CreditCard; status: CardStatus; state: FinanceState; today: ISODate }) {
  const mutate = useFinance((f) => f.mutate);
  const [d, setD] = useState<Draft>(() => draftOf(card));
  const custom = d.mode === 'custom' ? moneyValue(d.amount) : null;
  const valid = d.mode !== 'custom' || (custom !== null && custom > 0);
  const preview: CreditCard = { ...card, fixedPayment: d.mode, fixedPaymentCents: custom ?? undefined };
  const planned = cardPlannedPayment(preview, status.statementCents);
  const linked = Math.min(planned, cardLinkedMonthlyCents(state, card.id, periodOf(today, state.settings)));

  const save = async () => {
    const acc = state.accounts.find((a) => a.id === d.accountId);
    const ok = await confirm({
      title: '¿Guardar cómo pagas esta tarjeta?',
      message: `En Fijos apartarás ${formatMXN(planned)} para ${card.name}${acc ? `, pagados desde ${acc.name}` : ''}.`,
      confirmLabel: 'Guardar',
    });
    if (!ok) return;
    await mutate((r) => r.updateCard(card.id, { fixedPayment: d.mode, fixedPaymentCents: d.mode === 'custom' ? (custom ?? undefined) : undefined, payFromAccountId: d.accountId }));
  };

  return (
    <Card className="gap-3">
      <CardTitle>En tus gastos fijos</CardTitle>
      <Segmented options={MODES} value={d.mode} onChange={(mode) => setD({ ...d, mode })} />
      <Text className="text-sm text-ink2 dark:text-ink2-dark">{MODE_HINT[d.mode]}</Text>
      {d.mode === 'custom' ? <MoneyField value={d.amount} onChange={(amount) => setD({ ...d, amount })} accessibilityLabel="Monto a apartar para la tarjeta" /> : null}
      <Text className="text-base text-ink dark:text-ink-dark">
        Pago de este estado de cuenta: {formatMXN(planned)} antes del {status.paymentDue.split('-').reverse().join('/')}
      </Text>
      {linked > 0 ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          {formatMXN(linked)} de ese pago son gastos fijos que cargas a esta tarjeta y ya se apartan por su cuenta; en Fijos solo se suma la diferencia.
        </Text>
      ) : null}
      <Field label="Pagar desde" hint="Se propone al registrar el pago y de ahí baja el saldo.">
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
      message: on ? 'Sigue apartándose en Fijos en su categoría y deja de sumarse otra vez en el pago de la tarjeta.' : 'Se pagará desde tus cuentas.',
      confirmLabel: on ? 'Ligar' : 'Quitar',
    });
    if (ok) await mutate((r) => r.setFixedExpenseCard(fe.id, on ? card.id : null));
  };

  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold text-ink dark:text-ink-dark">Gastos fijos que pagas con esta tarjeta</Text>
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
