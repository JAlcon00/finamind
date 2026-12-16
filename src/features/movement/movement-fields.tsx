import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Chips, DateField, Field, LinkButton, moneyValue, TextField, type Option } from '@/components/form';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { cardPayAccount, formatMXN, msiInstallments, todayISO, type FinanceState } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

import { forwardOf, hasExtras, linkedPayWith, msiPlanFor, otherAccount, type Form, type PayWith, type SetForm } from './movement-form';

type Props = { f: Form; set: SetForm; state: FinanceState };

const CASH = '0';
const MSI_OPTIONS: Option<string>[] = [{ value: CASH, label: 'De contado' }, ...['3', '6', '9', '12', '18', '24'].map((v) => ({ value: v, label: `${v} meses` }))];

function accountOptions(state: FinanceState): Option<PayWith>[] {
  return state.accounts.map((a) => ({ value: `acc:${a.id}`, label: a.name }));
}

/**
 * Gasto: solo la categoría está a la vista. "Pagar con" aparece si tienes más de una forma de pago
 * y los meses sin intereses solo cuando eliges una tarjeta de crédito.
 */
export function ExpenseFields({ f, set, state }: Props) {
  const categories = state.categories.filter((c) => !c.hidden || c.id === f.categoryId);
  const payOptions: Option<PayWith>[] = [...accountOptions(state), ...state.cards.map((c) => ({ value: `card:${c.id}` as PayWith, label: c.name, icon: 'creditcard.fill' as const }))];
  const withCard = !!f.payWith?.startsWith('card:');
  return (
    <>
      <Field label="¿En qué?">
        <Chips
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          value={f.categoryId}
          onChange={(categoryId) => set({ categoryId })}
          colors={Object.fromEntries(categories.map((c) => [c.id, c.color]))}
        />
      </Field>
      {payOptions.length > 1 ? (
        <Field label="Pagar con">
          <Chips options={payOptions} value={f.payWith} onChange={(payWith) => set({ payWith, msiMonths: payWith.startsWith('card:') ? f.msiMonths : null })} />
        </Field>
      ) : null}
      {withCard && !f.isRefund ? <MsiFields f={f} set={set} state={state} /> : null}
    </>
  );
}

/** RF-43: con tarjeta, una sola fila: de contado o a cuántos meses sin intereses. */
function MsiFields({ f, set, state }: Props) {
  const cents = moneyValue(f.amount);
  const plan = cents ? msiPlanFor(f, cents, state) : null;
  const list = plan ? msiInstallments(plan) : [];
  return (
    <Field label="¿Cómo lo pagas?" help="msi">
      <Chips options={MSI_OPTIONS} value={String(f.msiMonths ?? CASH)} onChange={(m) => set({ msiMonths: m === CASH ? null : Number(m) })} />
      {list.length ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          {list.length} pagos de {formatMXN(list[0].amountCents)}. Te los recuerdo cada mes.
        </Text>
      ) : null}
    </Field>
  );
}

/** Ingreso: se propone tu sueldo y la cuenta donde te cae. Solo se pregunta lo que tiene más de una opción. */
export function IncomeFields({ f, set, state }: Props) {
  const incomes = state.incomes.filter((i) => i.active || i.id === f.incomeId);
  const accounts = accountOptions(state);
  return (
    <>
      {incomes.length ? (
        <Field label="¿Qué te pagaron?" help="dineroExtra">
          <Chips
            options={[...incomes.map((i) => ({ value: i.id, label: i.name })), { value: 'variable', label: 'Otro dinero' }]}
            value={f.incomeId}
            onChange={(incomeId) => set({ incomeId, payWith: linkedPayWith(state, { ...f, incomeId }), forwardTo: forwardOf(state, incomeId) })}
          />
        </Field>
      ) : null}
      {accounts.length > 1 ? (
        <Field label="¿A qué cuenta?">
          <Chips options={accounts} value={f.payWith} onChange={(payWith) => set({ payWith })} />
        </Field>
      ) : null}
      <ForwardNote f={f} set={set} state={state} />
    </>
  );
}

/**
 * Si configuraste que este ingreso lo pasas a otra cuenta, se anota solo; aquí solo se avisa y se puede
 * quitar por esta vez. No cuenta como gasto ni como otro ingreso.
 */
function ForwardNote({ f, set, state }: Props) {
  const target = forwardOf(state, f.incomeId);
  const to = state.accounts.find((a) => a.id === (f.forwardTo ?? target));
  if (!to || `acc:${to.id}` === f.payWith) return null;
  const on = f.forwardTo === to.id;
  return (
    <View className="flex-row items-center justify-between gap-2 rounded-xl bg-card px-4 py-2 dark:bg-card-dark">
      <Text className="flex-1 text-sm text-ink2 dark:text-ink2-dark">{on ? `Lo paso también a ${to.name}, como siempre.` : `Se queda donde cayó.`}</Text>
      <LinkButton label={on ? 'Esta vez no' : `Pasarlo a ${to.name}`} onPress={() => set({ forwardTo: on ? undefined : to.id })} />
    </View>
  );
}

export function CardPaymentFields({ f, set, state }: Props) {
  const card = state.cards.find((c) => c.id === f.cardId);
  const acc = card && cardPayAccount(card, state.accounts);
  return (
    <>
      <Field label="Tarjeta">
        {state.cards.length ? (
          <Chips options={state.cards.map((c) => ({ value: c.id, label: c.name }))} value={f.cardId} onChange={(cardId) => set({ cardId, payWith: linkedPayWith(state, { ...f, cardId }) })} />
        ) : (
          <Text className="text-sm text-ink2 dark:text-ink2-dark">Aún no tienes tarjetas registradas.</Text>
        )}
      </Field>
      <Field label="Desde la cuenta" hint={acc ? `${card.name} se paga desde ${acc.name}.` : undefined}>
        <Chips options={accountOptions(state)} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
    </>
  );
}

export function TransferFields({ f, set, state }: Props) {
  const from = f.payWith?.replace('acc:', '');
  const targets = state.accounts.filter((a) => a.id !== from).map((a) => ({ value: a.id, label: a.name }));
  if (state.accounts.length < 2) return <Text className="text-sm text-ink2 dark:text-ink2-dark">Necesitas al menos dos cuentas. Agrégalas en Ajustes.</Text>;
  return (
    <>
      <Field label="De la cuenta">
        <Chips
          options={accountOptions(state)}
          value={f.payWith}
          onChange={(payWith) => set({ payWith, toAccountId: f.toAccountId === payWith.replace('acc:', '') ? otherAccount(state, payWith) : f.toAccountId })}
        />
      </Field>
      <Field label="A la cuenta" hint="Solo mueves tu dinero: no es gasto ni ingreso.">
        <Chips options={targets} value={f.toAccountId} onChange={(toAccountId) => set({ toAccountId })} />
      </Field>
    </>
  );
}

function dateLabel(date: string): string {
  return date === todayISO() ? 'Hoy' : date.split('-').reverse().join('/');
}

/** Fecha, nota y devolución, guardadas en una línea: casi siempre es hoy y sin nota. */
export function MoreOptions({ f, set }: Omit<Props, 'state'>) {
  const colors = usePalette();
  const [open, setOpen] = useState(() => hasExtras(f));
  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityHint="Cambia la fecha, agrega una nota o marca una devolución" className="min-h-11 flex-row items-center gap-1.5">
        <Icon name="calendar" size={15} color={colors.muted} />
        <Text className="text-base text-ink2 dark:text-ink2-dark">{dateLabel(f.date)}</Text>
        <Text className="text-base text-ink2 dark:text-ink2-dark"> · </Text>
        <Text className="text-base text-link dark:text-link-dark">Más opciones</Text>
      </Pressable>
    );
  }
  return (
    <>
      <Field label="Fecha">
        <DateField value={f.date} onChange={(date) => set({ date })} />
      </Field>
      <Field label="Nota">
        <TextField value={f.note} onChangeText={(note) => set({ note })} placeholder="Opcional" label="Nota, opcional" />
      </Field>
      {f.kind === 'expense' ? (
        <View className="flex-row items-center justify-between rounded-xl bg-card px-4 py-3 dark:bg-card-dark">
          <Text className="flex-1 pr-2 text-base text-ink dark:text-ink-dark">Es una devolución (me regresaron este dinero)</Text>
          <Switch value={f.isRefund} onValueChange={(isRefund) => set({ isRefund, msiMonths: isRefund ? null : f.msiMonths })} accessibilityLabel="Es una devolución" />
        </View>
      ) : null}
    </>
  );
}
