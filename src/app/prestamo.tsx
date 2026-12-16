import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from '@/components/text';

import { AccountChips } from '@/components/account-chips';
import { Chips, DateField, Field, FormScreen, LinkButton, MoneyField, PrimaryButton, TextField, moneyText, moneyValue } from '@/components/form';
import { Card } from '@/components/screen';
import {
  LOAN_CATEGORY_ID,
  LOAN_KIND_LABEL,
  fixedDuplicatingLoan,
  formatDate,
  formatMXN,
  formatRatePct,
  loanStatus,
  parseRatePct,
  todayISO,
  type FinanceState,
  type FixedExpense,
  type Loan,
  type LoanKind,
} from '@/domain';
import { announce } from '@/services/a11y';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

const KINDS = (Object.keys(LOAN_KIND_LABEL) as LoanKind[]).map((k) => ({ value: k, label: LOAN_KIND_LABEL[k] }));

interface Form {
  name: string;
  kind: LoanKind;
  balance: string;
  payment: string;
  rate: string;
  next: string;
  accountId?: string;
}

function initialForm(loan: Loan | undefined, fixed: FixedExpense | undefined): Form {
  if (loan)
    return {
      name: loan.name,
      kind: loan.kind,
      balance: moneyText(loanStatus(loan, todayISO()).balanceCents),
      payment: moneyText(loan.paymentCents),
      rate: loan.annualRateBp ? formatRatePct(loan.annualRateBp) : '',
      next: loanStatus(loan, todayISO()).next?.date ?? loan.nextPaymentDate,
      accountId: loan.payFromAccountId,
    };
  return { name: fixed?.name ?? '', kind: 'personal', balance: '', payment: fixed ? moneyText(fixed.amountCents) : '', rate: '', next: fixed?.anchorDate ?? todayISO() };
}

/** El préstamo que sale del formulario; null si falta algo. */
function loanFrom(f: Form, editing: Loan | undefined): (Omit<Loan, 'id'> & { id?: string }) | null {
  const balanceCents = moneyValue(f.balance);
  const paymentCents = moneyValue(f.payment);
  const rateBp = f.rate.trim() ? parseRatePct(f.rate) : undefined;
  if (!f.name.trim() || !balanceCents || !paymentCents || rateBp === null) return null;
  return {
    id: editing?.id,
    name: f.name.trim(),
    kind: f.kind,
    balanceCents,
    balanceDate: todayISO(),
    paymentCents,
    annualRateBp: rateBp,
    nextPaymentDate: f.next,
    categoryId: editing?.categoryId ?? LOAN_CATEGORY_ID,
    payFromAccountId: f.accountId,
  };
}

/** Cuándo terminas y cuánto pagas de intereses con solo la mensualidad. */
function Preview({ loan }: { loan: Omit<Loan, 'id'> }) {
  const s = loanStatus({ ...loan, id: 'preview' }, todayISO());
  if (!s.ends)
    return (
      <Card>
        <Text className="text-base text-danger dark:text-danger-dark">
          Con esa mensualidad la deuda no baja: no alcanza para los intereses. Revisa los datos o pregúntale a quien te prestó por una reestructura (más plazo o menos interés).
        </Text>
      </Card>
    );
  return (
    <Card className="gap-1">
      <Text className="text-base text-ink dark:text-ink-dark">
        Terminas de pagar el {formatDate(s.endDate as string)}: {s.paymentsLeft} {s.paymentsLeft === 1 ? 'pago' : 'pagos'}.
      </Text>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">
        {loan.annualRateBp
          ? `De eso, ${formatMXN(s.interestLeftCents)} son intereses.`
          : 'Sin la tasa de interés hago la cuenta como si no cobrara intereses. Con ella te digo cuánto te cuesta.'}
      </Text>
    </Card>
  );
}

/** Si al dar de alta el préstamo ya había un pago fijo que es su mensualidad, ofrece quitarlo. */
async function fixedToReplace(state: FinanceState, loan: Omit<Loan, 'id'>, fromFixed: FixedExpense | undefined): Promise<string | undefined> {
  if (fromFixed) return fromFixed.id;
  const dup = fixedDuplicatingLoan(state.fixedExpenses, loan);
  if (!dup) return undefined;
  const replace = await confirm({
    title: `¿«${dup.name}» es la mensualidad de este préstamo?`,
    message: `Tienes un pago fijo de ${formatMXN(dup.amountCents)}. Si es lo mismo, lo quito: el préstamo ya aparta su mensualidad y así no se cuenta dos veces.`,
    confirmLabel: 'Sí, quítalo',
    cancelLabel: 'No, es otra cosa',
  });
  return replace ? dup.id : undefined;
}

/** FM-40: alta y edición de un préstamo. Con `fromFixed`, convierte ese pago fijo en préstamo. */
export default function LoanScreen() {
  const params = useLocalSearchParams<{ id?: string; fromFixed?: string }>();
  const state = useFinance((s) => s.state);
  const mutate = useFinance((s) => s.mutate);
  const editing = state.loans.find((l) => l.id === params.id);
  const fromFixed = state.fixedExpenses.find((fe) => fe.id === params.fromFixed);
  const [f, setF] = useState<Form>(() => initialForm(editing, fromFixed));
  const set = (patch: Partial<Form>) => setF((prev) => ({ ...prev, ...patch }));
  const loan = loanFrom(f, editing);

  const save = async () => {
    if (!loan) return;
    const ok = await confirm({
      title: editing ? '¿Guardar los cambios del préstamo?' : '¿Agregar este préstamo?',
      message: `Aparto ${formatMXN(loan.paymentCents)} cada mes en tus pagos fijos hasta terminar de pagarlo.`,
      confirmLabel: 'Guardar',
    });
    if (!ok) return;
    const replaces = editing ? undefined : await fixedToReplace(state, loan, fromFixed);
    await mutate((r) => r.saveLoan(loan, replaces));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announce('Préstamo guardado');
    goBack();
  };

  const remove = async () => {
    if (!editing) return;
    const ok = await confirm({
      title: `¿Borrar ${editing.name}?`,
      message: 'Deja de apartarse su mensualidad. Bórralo solo si ya lo terminaste de pagar o lo registraste por error.',
      confirmLabel: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    await mutate((r) => r.deleteLoan(editing.id));
    announce('Préstamo borrado');
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label={editing ? 'Guardar cambios' : 'Guardar préstamo'} onPress={save} disabled={!loan} />}>
      <Stack.Screen
        options={{ title: editing ? editing.name : 'Nuevo préstamo', headerRight: editing ? () => <LinkButton label="Borrar" tone="danger" onPress={remove} /> : undefined }}
      />
      {fromFixed ? (
        <Text className="px-1 text-sm text-ink2 dark:text-ink2-dark">Al guardarlo, «{fromFixed.name}» deja de ser un pago fijo aparte: su mensualidad la aparta el préstamo.</Text>
      ) : null}
      <Field label="Nombre">
        <TextField value={f.name} onChangeText={(name) => set({ name })} placeholder="Crédito del auto" label="Nombre del préstamo" />
      </Field>
      <Field label="¿De qué es?" hint="Los préstamos de casa no pagan IVA sobre sus intereses; los demás sí.">
        <Chips options={KINDS} value={f.kind} onChange={(kind) => set({ kind })} />
      </Field>
      <Field
        label="¿Cuánto debes hoy?"
        hint="Lo que te falta por pagar sin contar intereses futuros. Viene en tu estado de cuenta o en la app de quien te prestó como «saldo» o «saldo para liquidar».">
        <MoneyField value={f.balance} onChange={(balance) => set({ balance })} accessibilityLabel="Cuánto debes hoy" />
      </Field>
      <Field label="¿Cuánto pagas cada mes?" help="prestamo">
        <MoneyField value={f.payment} onChange={(payment) => set({ payment })} accessibilityLabel="Mensualidad" />
      </Field>
      <Field label="Próximo pago">
        <DateField value={f.next} onChange={(next) => set({ next })} minimumDate={todayISO()} />
      </Field>
      <Field label="¿Cuánto interés te cobra al año?" help="tasa" hint="Opcional. Búscalo en tu contrato como «tasa de interés anual» (p. ej. 24.5). Con él te digo cuánto te cuesta deber.">
        <TextField label="Tasa de interés anual en porcentaje" value={f.rate} onChangeText={(rate) => set({ rate })} keyboardType="decimal-pad" placeholder="%" />
      </Field>
      {state.accounts.length ? (
        <Field label="Pagar desde" hint="La cuenta de la que sale la mensualidad.">
          <AccountChips accounts={state.accounts} value={f.accountId} onChange={(accountId) => set({ accountId })} noneLabel="Elegir al pagar" />
        </Field>
      ) : null}
      {loan ? <Preview loan={loan} /> : null}
    </FormScreen>
  );
}
