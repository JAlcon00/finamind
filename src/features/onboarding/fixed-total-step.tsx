import { useMemo, useState } from 'react';

import { Field, FormScreen, MoneyField, PrimaryButton, moneyText, moneyValue } from '@/components/form';
import { computeBudget, periodOf, todayISO, withBucketAmount, withBucketPct, type BucketConfig } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { StepIntro, type StepProps } from './shared';

/** Ahorro sugerido para empezar; se cambia en Ajustes › Categorías y apartados. */
export const STARTER_SAVINGS_PCT = 10;

/** Pagos fijos primero y un 10 % de ahorro: sin preguntar porcentajes ni prioridades el primer día. */
export function starterBuckets(buckets: BucketConfig[], fixedCents: number, incomeCents: number): BucketConfig[] {
  return buckets.map((b) => {
    if (b.key === 'fixed') return { ...withBucketAmount(b, fixedCents, incomeCents), priority: 1, enabled: true };
    if (b.key === 'savings') return { ...withBucketPct(b, STARTER_SAVINGS_PCT), priority: 2, enabled: true };
    return b;
  });
}

/**
 * FM-54, paso 2 de 3: un solo número con todo lo que pagas fijo al mes. El desglose (renta, luz,
 * tarjetas a meses) se agrega después desde el Inicio para recibir avisos de cada pago.
 */
export function FixedTotalStep({ next }: StepProps) {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const base = useMemo(() => {
    const today = todayISO();
    return computeBudget(state, periodOf(today, state.settings), today);
  }, [state]);
  const current = state.budget.buckets.find((b) => b.key === 'fixed')?.amountCents ?? base.fixedCommitmentsCents;
  const [amount, setAmount] = useState(moneyText(current));
  const cents = amount.trim() ? moneyValue(amount) : 0;

  const save = async () => {
    if (cents === null) return;
    await mutate((r) => r.saveBuckets(starterBuckets(state.budget.buckets, cents, base.incomeCents), true));
    next();
  };

  return (
    <FormScreen footer={<PrimaryButton label={cents ? 'Continuar' : 'No tengo pagos fijos'} disabled={cents === null} onPress={save} />}>
      <StepIntro
        title="¿Cuánto pagas de cosas fijas al mes?"
        help="apartados"
        detail="Suma lo que pagas cada mes sí o sí: renta, luz, agua, teléfono, internet, colegiaturas. Un número aproximado está bien."
      />
      <Field label="Al mes" hint="Si tienes tarjetas o compras a meses, las agregas después desde el Inicio.">
        <MoneyField value={amount} onChange={setAmount} autoFocus accessibilityLabel="Lo que pagas de cosas fijas al mes" />
      </Field>
    </FormScreen>
  );
}
