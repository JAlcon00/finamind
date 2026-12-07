import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import { Chips, DateField, Field, FormScreen, LinkButton, MoneyField, PrimaryButton, Segmented, TextField, moneyText, moneyValue, type Option } from '@/components/form';
import { todayISO, type FinanceState, type Transaction, type TxType } from '@/domain';
import { useFinance } from '@/state/finance-store';

type Kind = Extract<TxType, 'expense' | 'income' | 'card_payment'>;

const KINDS: Option<Kind>[] = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'card_payment', label: 'Pago de tarjeta' },
];

/** Forma de pago: `acc:<id>` o `card:<id>`. */
type PayWith = `acc:${string}` | `card:${string}`;

interface Form {
  kind: Kind;
  amount: string;
  categoryId?: string;
  payWith?: PayWith;
  incomeId: string;
  cardId?: string;
  isRefund: boolean;
  date: string;
  note: string;
}

function defaultAccount(state: FinanceState): string | undefined {
  return state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id;
}

function initialPayWith(state: FinanceState, tx?: Transaction): PayWith | undefined {
  if (tx?.type === 'expense' && tx.cardId) return `card:${tx.cardId}`;
  const acc = tx ? tx.accountId : defaultAccount(state);
  return acc ? `acc:${acc}` : undefined;
}

function initialForm(state: FinanceState, tx?: Transaction): Form {
  if (!tx) return { kind: 'expense', amount: '', payWith: initialPayWith(state), incomeId: 'variable', cardId: state.cards[0]?.id, isRefund: false, date: todayISO(), note: '' };
  return {
    kind: tx.type as Kind,
    amount: moneyText(tx.amountCents),
    categoryId: tx.categoryId,
    payWith: initialPayWith(state, tx),
    incomeId: tx.incomeId ?? 'variable',
    cardId: tx.type === 'card_payment' ? tx.cardId : state.cards[0]?.id,
    isRefund: tx.isRefund ?? false,
    date: tx.date,
    note: tx.description ?? '',
  };
}

function buildTx(f: Form, cents: number): Omit<Transaction, 'id'> {
  const [via, id] = (f.payWith ?? '').split(':');
  const base = { date: f.date, amountCents: cents, description: f.note.trim() || undefined, accountId: via === 'acc' ? id : undefined };
  if (f.kind === 'expense') return { ...base, type: f.kind, categoryId: f.categoryId, cardId: via === 'card' ? id : undefined, isRefund: f.isRefund };
  if (f.kind === 'income') return { ...base, type: f.kind, incomeId: f.incomeId === 'variable' ? undefined : f.incomeId };
  return { ...base, type: f.kind, cardId: f.cardId };
}

function isValid(f: Form): boolean {
  if (moneyValue(f.amount) === null) return false;
  if (f.kind === 'expense') return !!f.categoryId;
  if (f.kind === 'card_payment') return !!f.cardId;
  return true;
}

type SetForm = (patch: Partial<Form>) => void;

function accountOptions(state: FinanceState): Option<PayWith>[] {
  return state.accounts.map((a) => ({ value: `acc:${a.id}`, label: a.name }));
}

function ExpenseFields({ f, set, state }: { f: Form; set: SetForm; state: FinanceState }) {
  const categories = state.categories.filter((c) => !c.hidden || c.id === f.categoryId);
  const cards: Option<PayWith>[] = state.cards.map((c) => ({ value: `card:${c.id}`, label: `💳 ${c.name}` }));
  return (
    <>
      <Field label="Categoría">
        <Chips options={categories.map((c) => ({ value: c.id, label: c.name }))} value={f.categoryId} onChange={(categoryId) => set({ categoryId })} colors={Object.fromEntries(categories.map((c) => [c.id, c.color]))} />
      </Field>
      <Field label="Pagar con" hint={f.payWith?.startsWith('card:') ? 'Cuenta en su categoría, pero no descuenta de Libre: se paga al pagar la tarjeta.' : undefined}>
        <Chips options={[...accountOptions(state), ...cards]} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
      <View className="flex-row items-center justify-between rounded-xl bg-white px-4 py-3 dark:bg-[#1c1c1e]">
        <Text className="text-base text-slate-900 dark:text-slate-50">Es devolución o reembolso</Text>
        <Switch value={f.isRefund} onValueChange={(isRefund) => set({ isRefund })} />
      </View>
    </>
  );
}

function IncomeFields({ f, set, state }: { f: Form; set: SetForm; state: FinanceState }) {
  return (
    <>
      <Field label="Tipo de ingreso" hint="Variable: aguinaldo, PTU, prima, extras. Se suma al periodo cuando llega.">
        <Chips options={[{ value: 'variable', label: 'Variable' }, ...state.incomes.map((i) => ({ value: i.id, label: i.name }))]} value={f.incomeId} onChange={(incomeId) => set({ incomeId })} />
      </Field>
      <Field label="A la cuenta">
        <Chips options={accountOptions(state)} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
    </>
  );
}

function CardPaymentFields({ f, set, state }: { f: Form; set: SetForm; state: FinanceState }) {
  return (
    <>
      <Field label="Tarjeta">
        {state.cards.length ? (
          <Chips options={state.cards.map((c) => ({ value: c.id, label: c.name }))} value={f.cardId} onChange={(cardId) => set({ cardId })} />
        ) : (
          <Text className="text-sm text-slate-500">Aún no tienes tarjetas registradas.</Text>
        )}
      </Field>
      <Field label="Desde la cuenta">
        <Chips options={accountOptions(state)} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
    </>
  );
}

const FIELDS = { expense: ExpenseFields, income: IncomeFields, card_payment: CardPaymentFields };

/**
 * FM-09 / FM-10: capturar o editar un movimiento.
 * Gasto en 3 toques: "+", categoría y Guardar (con la cuenta por defecto).
 */
export default function MovementScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useFinance((s) => s.state);
  const mutate = useFinance((s) => s.mutate);
  const editing = state.transactions.find((t) => t.id === id);
  const [f, setF] = useState<Form>(() => initialForm(state, editing));
  const set: SetForm = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const valid = isValid(f);

  const save = async () => {
    const cents = moneyValue(f.amount);
    if (!cents || !valid) return;
    const tx = buildTx(f, cents);
    await mutate(async (r) => {
      if (editing) await r.updateTransaction(editing.id, tx);
      else await r.addTransaction(tx);
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const remove = () =>
    editing &&
    Alert.alert('Borrar movimiento', 'El reparto, el semáforo y los saldos se recalculan.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await mutate((r) => r.deleteTransaction(editing.id));
          router.back();
        },
      },
    ]);

  const Fields = FIELDS[f.kind];
  return (
    <FormScreen footer={<PrimaryButton label={editing ? 'Guardar cambios' : 'Guardar'} onPress={save} disabled={!valid} />}>
      <Stack.Screen options={{ title: editing ? 'Editar movimiento' : 'Nuevo movimiento', headerRight: editing ? () => <LinkButton label="Borrar" tone="danger" onPress={remove} /> : undefined }} />
      <Segmented options={KINDS} value={f.kind} onChange={(kind) => set({ kind })} />
      <MoneyField value={f.amount} onChange={(amount) => set({ amount })} large autoFocus={!editing} />
      <Fields f={f} set={set} state={state} />
      <Field label="Fecha">
        <DateField value={f.date} onChange={(date) => set({ date })} />
      </Field>
      <Field label="Nota">
        <TextField value={f.note} onChangeText={(note) => set({ note })} placeholder="Opcional" />
      </Field>
    </FormScreen>
  );
}
