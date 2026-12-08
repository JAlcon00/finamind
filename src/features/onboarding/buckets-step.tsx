import { useMemo, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { BucketBars } from '@/components/bucket-bars';
import { Field, FormScreen, PrimaryButton, Segmented } from '@/components/form';
import { bucketsDemand, computeBudget, periodOf, todayISO, withBucketAmount, type BucketConfig } from '@/domain';
import { FixedBucketFields } from '@/features/budget/fixed-bucket-fields';
import { useFinance } from '@/state/finance-store';

import { StepIntro, Stepper, SubForm, type StepProps } from './shared';

type First = 'fixed' | 'savings';

function withChoices(buckets: BucketConfig[], fixed: BucketConfig, savingsPct: number, savingsOn: boolean, first: First): BucketConfig[] {
  return buckets.map((b) => {
    if (b.key === 'fixed') return { ...fixed, priority: first === 'fixed' ? 1 : 2 };
    if (b.key === 'savings') return { ...b, pct: savingsPct, enabled: savingsOn, priority: first === 'savings' ? 1 : 2 };
    return b;
  });
}

/** RF-06: % y prioridad de cubetas con vista previa del reparto. */
export function BucketsStep({ next }: StepProps) {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const fixed = state.budget.buckets.find((b) => b.key === 'fixed');
  const savings = state.budget.buckets.find((b) => b.key === 'savings');
  // Antes de repartir: ingreso y compromisos ya capturados en los pasos anteriores.
  const base = useMemo(() => {
    const today = todayISO();
    return computeBudget(state, periodOf(today, state.settings), today);
  }, [state]);
  // Por defecto se pregunta en pesos y se precarga con la suma de gastos fijos, MSI y tarjetas.
  const [fixedCfg, setFixedCfg] = useState<BucketConfig>(() => {
    const f = fixed ?? { key: 'fixed', label: 'Fijos', pct: 50, priority: 1, enabled: true };
    return f.amountCents === undefined && base.fixedCommitmentsCents > 0 ? withBucketAmount(f, base.fixedCommitmentsCents, base.incomeCents) : f;
  });
  const [savingsPct, setSavingsPct] = useState(savings?.pct ?? 20);
  const [savingsOn, setSavingsOn] = useState(savings?.enabled ?? true);
  const [first, setFirst] = useState<First>((savings?.priority ?? 2) < (fixed?.priority ?? 1) ? 'savings' : 'fixed');

  const buckets = withChoices(state.budget.buckets, fixedCfg, savingsPct, savingsOn, first);
  const over = bucketsDemand(buckets, base.incomeCents).over;
  const preview = useMemo(() => {
    const today = todayISO();
    const s = { ...state, budget: { ...state.budget, buckets } };
    return computeBudget(s, periodOf(today, s.settings), today);
  }, [state, buckets]);

  const save = async () => {
    await mutate((r) => r.saveBuckets(buckets, true));
    next();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={save} disabled={over} />}>
      <StepIntro title="Reparte tu ingreso" detail="Cada periodo tu ingreso llena las cubetas en orden de prioridad. Lo que sobra es Libre para gastar." />
      <SubForm title="Fijos">
        <FixedBucketFields bucket={fixedCfg} onChange={setFixedCfg} incomeCents={base.incomeCents} commitmentsCents={base.fixedCommitmentsCents} period={state.settings.period} />
      </SubForm>
      <SubForm title="Ahorro">
        <View className="flex-row items-center justify-between">
          <Text className="text-base text-ink2 dark:text-ink2-dark">Activado</Text>
          <Switch value={savingsOn} onValueChange={setSavingsOn} />
        </View>
        {savingsOn ? <Stepper value={savingsPct} onChange={setSavingsPct} min={0} max={100} step={5} suffix="%" label="Porcentaje para ahorro" /> : null}
      </SubForm>
      {savingsOn ? (
        <Field label="¿Qué se llena primero si no alcanza?">
          <Segmented
            options={[
              { value: 'fixed', label: 'Fijos' },
              { value: 'savings', label: 'Ahorro' },
            ]}
            value={first}
            onChange={setFirst}
          />
        </Field>
      ) : null}
      {over ? <Text className="text-sm text-danger dark:text-danger-dark">Fijos y Ahorro piden más que tu ingreso: baja alguno para continuar.</Text> : null}
      <BucketBars budget={preview} />
    </FormScreen>
  );
}
