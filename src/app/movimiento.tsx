import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Text } from '@/components/text';

import { Chips, DateField, Field, FormScreen, LinkButton, MoneyField, PrimaryButton, Segmented, TextField, moneyText, moneyValue, type Option } from '@/components/form';
import {
  cardPayAccount,
  chargeMatchText,
  findChargeMatch,
  formatMXN,
  incomeAccount,
  keepChargeLink,
  msiFirstDue,
  msiInstallments,
  todayISO,
  type FinanceState,
  type MsiPlan,
  type Transaction,
  type TxType,
} from '@/domain';
import { announce } from '@/services/a11y';
import { confirm } from '@/services/confirm';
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
  /** FM-14: meses sin intereses (null = de contado). */
  msiMonths: number | null;
}

const MSI_MONTHS = ['3', '6', '9', '12', '18', '24'].map((v) => ({ value: v, label: `${v} meses` }));

function defaultAccount(state: FinanceState): string | undefined {
  return state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id;
}

function initialPayWith(state: FinanceState, tx?: Transaction): PayWith | undefined {
  if (tx?.type === 'expense' && tx.cardId) return `card:${tx.cardId}`;
  const acc = tx ? tx.accountId : defaultAccount(state);
  return acc ? `acc:${acc}` : undefined;
}

/** Al registrar un ingreso se propone el primer ingreso fijo (p. ej. el sueldo), no "Variable". */
function defaultIncome(state: FinanceState): string {
  return state.incomes.find((i) => i.active && i.frequency !== 'once')?.id ?? 'variable';
}

function initialForm(state: FinanceState, tx?: Transaction): Form {
  if (!tx)
    return {
      kind: 'expense',
      amount: '',
      payWith: initialPayWith(state),
      incomeId: defaultIncome(state),
      cardId: state.cards[0]?.id,
      isRefund: false,
      date: todayISO(),
      note: '',
      msiMonths: null,
    };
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
    msiMonths: state.msiPlans.find((p) => p.transactionId === tx.id)?.months ?? null,
  };
}

/**
 * Cuenta ligada que se propone: la del ingreso (donde te depositan) o la de la tarjeta
 * (desde donde la pagas). Sin vínculo se queda la que ya estaba elegida.
 */
function linkedPayWith(state: FinanceState, f: Pick<Form, 'kind' | 'incomeId' | 'cardId' | 'payWith'>): PayWith | undefined {
  const income = f.kind === 'income' ? state.incomes.find((i) => i.id === f.incomeId) : undefined;
  const card = f.kind === 'card_payment' ? state.cards.find((c) => c.id === f.cardId) : undefined;
  const acc = (income && incomeAccount(income, state.accounts)) || (card && cardPayAccount(card, state.accounts));
  if (acc) return `acc:${acc.id}`;
  // Una tarjeta de crédito no sirve para recibir un ingreso ni para pagar otra tarjeta.
  return f.kind !== 'expense' && f.payWith?.startsWith('card:') ? initialPayWith(state) : f.payWith;
}

/** Desde el detalle de tarjeta se abre ya como pago de esa tarjeta con el monto planeado. */
function withPrefill(state: FinanceState, f: Form, p: { kind?: Kind; cardId?: string; amount?: string }): Form {
  if (p.kind !== 'card_payment') return f;
  const cents = Number(p.amount);
  const next: Form = { ...f, kind: 'card_payment', cardId: p.cardId ?? f.cardId, amount: cents > 0 ? moneyText(cents) : f.amount };
  return { ...next, payWith: linkedPayWith(state, next) };
}

/** Plan MSI que corresponde al formulario, o null si no aplica. */
function msiPlanFor(f: Form, cents: number, state: FinanceState): Omit<MsiPlan, 'id' | 'transactionId'> | null {
  const card = f.payWith?.startsWith('card:') ? state.cards.find((c) => `card:${c.id}` === f.payWith) : undefined;
  if (f.kind !== 'expense' || f.isRefund || !card || !f.msiMonths || !f.categoryId) return null;
  const name = f.note.trim() || state.categories.find((c) => c.id === f.categoryId)?.name || 'Compra';
  return { cardId: card.id, name, totalCents: cents, months: f.msiMonths, firstDue: msiFirstDue(card, f.date), categoryId: f.categoryId };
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
  const cards: Option<PayWith>[] = state.cards.map((c) => ({ value: `card:${c.id}`, label: c.name, icon: 'creditcard.fill' }));
  return (
    <>
      <Field label="Categoría">
        <Chips
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          value={f.categoryId}
          onChange={(categoryId) => set({ categoryId })}
          colors={Object.fromEntries(categories.map((c) => [c.id, c.color]))}
        />
      </Field>
      <Field
        label="Pagar con"
        hint={f.payWith?.startsWith('card:') ? 'Cuenta como gasto hoy. Cuando pagues la tarjeta solo pasas dinero de tu cuenta a la tarjeta: no se cuenta otra vez.' : undefined}>
        <Chips options={[...accountOptions(state), ...cards]} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
      {f.payWith?.startsWith('card:') && !f.isRefund ? <MsiFields f={f} set={set} state={state} /> : null}
      <View className="flex-row items-center justify-between rounded-xl bg-card px-4 py-3 dark:bg-card-dark">
        <Text className="text-base text-ink dark:text-ink-dark">Me regresaron este dinero</Text>
        <Switch value={f.isRefund} onValueChange={(isRefund) => set({ isRefund })} />
      </View>
    </>
  );
}

/** RF-43: al pagar con tarjeta, la app pregunta si es a meses sin intereses y muestra las mensualidades. */
function MsiFields({ f, set, state }: { f: Form; set: SetForm; state: FinanceState }) {
  const cents = moneyValue(f.amount);
  const plan = cents ? msiPlanFor(f, cents, state) : null;
  const list = plan ? msiInstallments(plan) : [];
  return (
    <View className="gap-2 rounded-xl bg-card px-4 py-3 dark:bg-card-dark">
      <View className="flex-row items-center justify-between">
        <Text className="text-base text-ink dark:text-ink-dark">¿A meses sin intereses?</Text>
        <Switch value={f.msiMonths !== null} onValueChange={(on) => set({ msiMonths: on ? 3 : null })} />
      </View>
      {f.msiMonths !== null ? <Chips options={MSI_MONTHS} value={String(f.msiMonths)} onChange={(m) => set({ msiMonths: Number(m) })} /> : null}
      {list.length ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          {list.length} pagos de {formatMXN(list[0].amountCents)} desde el {list[0].date.split('-').reverse().join('/')}. Te los recuerdo cada mes como pago fijo de la tarjeta.
        </Text>
      ) : null}
    </View>
  );
}

function IncomeFields({ f, set, state }: { f: Form; set: SetForm; state: FinanceState }) {
  return (
    <>
      <Field label="Tipo de ingreso" help="dineroExtra" hint="Si es tu sueldo, elígelo. Si es dinero que no llega siempre (aguinaldo, utilidades, bonos, una venta), elige Extra.">
        <Chips
          options={[{ value: 'variable', label: 'Extra' }, ...state.incomes.map((i) => ({ value: i.id, label: i.name }))]}
          value={f.incomeId}
          onChange={(incomeId) => set({ incomeId, payWith: linkedPayWith(state, { ...f, incomeId }) })}
        />
      </Field>
      <Field
        label="A la cuenta"
        hint={linkedHint(
          state.incomes.find((i) => i.id === f.incomeId),
          state,
        )}>
        <Chips options={accountOptions(state)} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
    </>
  );
}

function linkedHint(income: FinanceState['incomes'][number] | undefined, state: FinanceState): string | undefined {
  const acc = income && incomeAccount(income, state.accounts);
  return acc ? `${income.name} te cae en ${acc.name}: al guardar, sube lo que tienes ahí.` : undefined;
}

function CardPaymentFields({ f, set, state }: { f: Form; set: SetForm; state: FinanceState }) {
  return (
    <>
      <Field label="Tarjeta">
        {state.cards.length ? (
          <Chips
            options={state.cards.map((c) => ({ value: c.id, label: c.name }))}
            value={f.cardId}
            onChange={(cardId) => set({ cardId, payWith: linkedPayWith(state, { ...f, cardId }) })}
          />
        ) : (
          <Text className="text-sm text-ink2 dark:text-ink2-dark">Aún no tienes tarjetas registradas.</Text>
        )}
      </Field>
      <Field label="Desde la cuenta" hint={payFromHint(state, f.cardId)}>
        <Chips options={accountOptions(state)} value={f.payWith} onChange={(payWith) => set({ payWith })} />
      </Field>
    </>
  );
}

function payFromHint(state: FinanceState, cardId: string | undefined): string | undefined {
  const card = state.cards.find((c) => c.id === cardId);
  const acc = card && cardPayAccount(card, state.accounts);
  return acc ? `${card.name} se paga desde ${acc.name}.` : undefined;
}

const FIELDS = { expense: ExpenseFields, income: IncomeFields, card_payment: CardPaymentFields };

/**
 * C: si el gasto con tarjeta parece un cargo que ya se cobra solo (gym, mensualidad), pregunta si es ese.
 * Si sí, el movimiento lo registra (toma su categoría) y el cargo deja de sumarse solo: cuenta una vez.
 * Un movimiento ya ligado conserva su vínculo mientras siga con la misma tarjeta.
 */
async function withChargeLink(state: FinanceState, tx: Omit<Transaction, 'id'>, editing: Transaction | undefined, isMsiPurchase: boolean): Promise<Omit<Transaction, 'id'>> {
  const kept = keepChargeLink(state, tx, editing?.autoChargeKey);
  if (kept || isMsiPurchase) return { ...tx, autoChargeKey: kept };
  const match = findChargeMatch(state, tx, editing?.id);
  if (!match) return { ...tx, autoChargeKey: undefined };
  const same = await confirm({
    title: `¿Es el cargo de ${match.name}?`,
    message: `${chargeMatchText(match, state)} Si es ese, lo junto con este gasto para no contarlo dos veces.`,
    confirmLabel: 'Sí, es ese',
    cancelLabel: 'No, es otro',
  });
  return same ? { ...tx, autoChargeKey: match.key, categoryId: match.categoryId } : { ...tx, autoChargeKey: undefined };
}

/**
 * FM-09 / FM-10: capturar o editar un movimiento.
 * Gasto en 3 toques: "+", categoría y Guardar (con la cuenta por defecto).
 */
export default function MovementScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: Kind; cardId?: string; amount?: string }>();
  const state = useFinance((s) => s.state);
  const mutate = useFinance((s) => s.mutate);
  const editing = state.transactions.find((t) => t.id === params.id);
  const [f, setF] = useState<Form>(() => withPrefill(state, initialForm(state, editing), params));
  const set: SetForm = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const valid = isValid(f);

  const save = async () => {
    const cents = moneyValue(f.amount);
    if (!cents || !valid) return;
    const plan = msiPlanFor(f, cents, state);
    const tx = await withChargeLink(state, buildTx(f, cents), editing, !!plan);
    const hadPlan = !!editing && state.msiPlans.some((p) => p.transactionId === editing.id);
    await mutate(async (r) => {
      let txId = editing?.id;
      if (txId) await r.updateTransaction(txId, tx);
      else txId = await r.addTransaction(tx);
      if (plan || hadPlan) await r.setMsiForTransaction(txId, plan);
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announce(editing ? 'Cambios guardados' : `${KINDS.find((k) => k.value === f.kind)?.label ?? 'Movimiento'} guardado`);
    router.back();
  };

  const remove = () =>
    editing &&
    Alert.alert('Borrar movimiento', 'Tus apartados, tu calificación y lo que tienes en cada cuenta se vuelven a calcular.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await mutate((r) => r.deleteTransaction(editing.id));
          announce('Movimiento borrado');
          router.back();
        },
      },
    ]);

  const Fields = FIELDS[f.kind];
  return (
    <FormScreen footer={<PrimaryButton label={editing ? 'Guardar cambios' : 'Guardar'} onPress={save} disabled={!valid} />}>
      <Stack.Screen
        options={{
          title: editing ? 'Editar movimiento' : 'Nuevo movimiento',
          headerRight: editing ? () => <LinkButton label="Borrar" tone="danger" onPress={remove} /> : undefined,
        }}
      />
      <Segmented options={KINDS} value={f.kind} onChange={(kind) => set({ kind, payWith: linkedPayWith(state, { ...f, kind }) })} />
      <MoneyField value={f.amount} onChange={(amount) => set({ amount })} large autoFocus={!editing} />
      <Fields f={f} set={set} state={state} />
      {f.kind === 'expense' && editing?.autoChargeKey ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Este gasto es un cargo que se cobra solo a tu tarjeta. Lo cuento una sola vez.</Text>
      ) : null}
      <Field label="Fecha">
        <DateField value={f.date} onChange={(date) => set({ date })} />
      </Field>
      <Field label="Nota">
        <TextField value={f.note} onChangeText={(note) => set({ note })} placeholder="Opcional" label="Nota, opcional" />
      </Field>
    </FormScreen>
  );
}
