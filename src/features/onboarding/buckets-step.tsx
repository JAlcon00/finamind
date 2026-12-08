import { useMemo, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { BucketBars } from '@/components/bucket-bars';
import { Field, FormScreen, PrimaryButton, Segmented } from '@/components/form';
import { computeBudget, periodOf, todayISO, type BucketConfig } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { StepIntro, Stepper, SubForm, type StepProps } from './shared';

type First = 'fixed' | 'savings';

function withChoices(buckets: BucketConfig[], fixedPct: number, savingsPct: number, savingsOn: boolean, first: First): BucketConfig[] {
  return buckets.map((b) => {
    if (b.key === 'fixed') return { ...b, pct: fixedPct, priority: first === 'fixed' ? 1 : 2 };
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
  const [fixedPct, setFixedPct] = useState(fixed?.pct ?? 50);
  const [savingsPct, setSavingsPct] = useState(savings?.pct ?? 20);
  const [savingsOn, setSavingsOn] = useState(savings?.enabled ?? true);
  const [first, setFirst] = useState<First>((savings?.priority ?? 2) < (fixed?.priority ?? 1) ? 'savings' : 'fixed');

  const buckets = withChoices(state.budget.buckets, fixedPct, savingsPct, savingsOn, first);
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
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={save} disabled={fixedPct + (savingsOn ? savingsPct : 0) > 100} />}>
      <StepIntro title="Reparte tu ingreso" detail="Cada periodo tu ingreso llena las cubetas en orden de prioridad. Lo que sobra es Libre para gastar." />
      <SubForm title="Fijos">
        <Stepper value={fixedPct} onChange={setFixedPct} min={0} max={100} step={5} suffix="%" label="Porcentaje para fijos" />
      </SubForm>
      <SubForm title="Ahorro">
        <View className="flex-row items-center justify-between">
          <Text className="text-base text-slate-700 dark:text-slate-200">Activado</Text>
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
      <BucketBars budget={preview} />
    </FormScreen>
  );
}
