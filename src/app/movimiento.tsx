import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen, LinkButton, MoneyField, PrimaryButton, Segmented, moneyValue } from '@/components/form';
import { findChargeMatch, forwardTransferFor, keepChargeLink, linkedForward, type FinanceState, type Transaction } from '@/domain';
import { CardPaymentFields, ExpenseFields, IncomeFields, MoreOptions, TransferFields } from '@/features/movement/movement-fields';
import {
  buildTx,
  initialForm,
  isQuickKind,
  isValidFor,
  KIND_LABEL,
  msiPlanFor,
  QUICK_KINDS,
  switchKind,
  withPrefill,
  type Form,
  type Prefill,
  type SetForm,
} from '@/features/movement/movement-form';
import { announce } from '@/services/a11y';
import { goBack } from '@/services/navigation';
import { useFinance } from '@/state/finance-store';
import { useToast } from '@/state/toast-store';

const FIELDS = { expense: ExpenseFields, income: IncomeFields, card_payment: CardPaymentFields, transfer: TransferFields };

interface ChargeLink {
  tx: Omit<Transaction, 'id'>;
  /** Cargo que se juntó solo con este gasto (para avisar y poder deshacer). */
  joined?: { name: string; categoryId?: string };
}

/**
 * C: si el gasto con tarjeta parece un cargo que ya se cobra solo (gym, mensualidad), se junta solo
 * (toma su categoría) y el cargo deja de sumarse: cuenta una vez. Se avisa con "Deshacer" en vez de preguntar.
 * Un movimiento ya ligado conserva su vínculo mientras siga con la misma tarjeta.
 */
function withChargeLink(state: FinanceState, tx: Omit<Transaction, 'id'>, editing: Transaction | undefined, isMsiPurchase: boolean): ChargeLink {
  const kept = keepChargeLink(state, tx, editing?.autoChargeKey);
  if (kept || isMsiPurchase) return { tx: { ...tx, autoChargeKey: kept } };
  const match = findChargeMatch(state, tx, editing?.id);
  if (!match) return { tx: { ...tx, autoChargeKey: undefined } };
  return { tx: { ...tx, autoChargeKey: match.key, categoryId: match.categoryId }, joined: { name: match.name, categoryId: tx.categoryId } };
}

function screenTitle(f: Form, editing: boolean): string {
  if (f.kind === 'transfer') return 'Mover dinero';
  if (!isQuickKind(f.kind)) return KIND_LABEL[f.kind];
  return editing ? 'Editar movimiento' : 'Nuevo movimiento';
}

/**
 * FM-09 / FM-10: capturar o editar un movimiento.
 * Gasto en 3 toques: "+", monto y categoría, y Guardar. Fecha, nota y devolución van en "Más opciones".
 * Pagar una tarjeta se abre desde la tarjeta y mover dinero desde la cuenta.
 */
export default function MovementScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: Prefill['kind']; cardId?: string; amount?: string; from?: string }>();
  const state = useFinance((s) => s.state);
  const mutate = useFinance((s) => s.mutate);
  const showToast = useToast((t) => t.show);
  const editing = state.transactions.find((t) => t.id === params.id);
  const [f, setF] = useState<Form>(() => withPrefill(state, initialForm(state, editing), params));
  const set: SetForm = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const valid = isValidFor(f, state);

  const save = async () => {
    const cents = moneyValue(f.amount);
    if (!cents || !valid) return;
    const plan = msiPlanFor(f, cents, state);
    const { tx, joined } = withChargeLink(state, buildTx(f, cents), editing, !!plan);
    const hadPlan = !!editing && state.msiPlans.some((p) => p.transactionId === editing.id);
    const forward = forwardTransferFor(tx, f.kind === 'income' ? f.forwardTo : undefined);
    const hadForward = !!editing && !!linkedForward(state, editing.id);
    const txId = await mutate(async (r) => {
      let id = editing?.id;
      if (id) await r.updateTransaction(id, tx);
      else id = await r.addTransaction(tx);
      if (plan || hadPlan) await r.setMsiForTransaction(id, plan);
      if (forward || hadForward) await r.setForwardForTransaction(id, forward);
      return id;
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (joined) {
      // Si no era ese cargo, se separa otra vez y vuelve la categoría que elegiste.
      const undo = () => mutate((r) => r.updateTransaction(txId, { ...tx, autoChargeKey: undefined, categoryId: joined.categoryId })).then(() => undefined);
      showToast(`Lo junté con el cargo de ${joined.name} para no contarlo dos veces`, undo);
    } else announce(editing ? 'Cambios guardados' : `${KIND_LABEL[f.kind]} guardado`);
    goBack();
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
          goBack();
        },
      },
    ]);

  const Fields = FIELDS[f.kind];
  return (
    <FormScreen footer={<PrimaryButton label={editing ? 'Guardar cambios' : 'Guardar'} onPress={save} disabled={!valid} />}>
      <Stack.Screen
        options={{
          title: screenTitle(f, !!editing),
          headerRight: editing ? () => <LinkButton label="Borrar" tone="danger" onPress={remove} /> : undefined,
        }}
      />
      {isQuickKind(f.kind) ? <Segmented options={QUICK_KINDS} value={f.kind} onChange={(kind) => set(switchKind(state, f, kind))} /> : null}
      <MoneyField value={f.amount} onChange={(amount) => set({ amount })} large autoFocus={!editing} />
      <Fields f={f} set={set} state={state} />
      {f.kind === 'expense' && editing?.autoChargeKey ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Es un cargo que se cobra solo a tu tarjeta. Lo cuento una sola vez.</Text>
      ) : null}
      <MoreOptions f={f} set={set} />
    </FormScreen>
  );
}
