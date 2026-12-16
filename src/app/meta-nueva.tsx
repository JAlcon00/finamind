import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Chips, DateField, Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { addDays, parseMXN, todayISO } from '@/domain';
import { YieldFields, yieldRateBp, yieldValid, type YieldInput } from '@/features/goals/yield-fields';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

export const GOAL_COLORS = ['#22c55e', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f59e0b', '#ef4444', '#14b8a6'];

/** RF-50: crear meta con monto, fecha límite y monto inicial. */
export default function NewGoalScreen() {
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [initial, setInitial] = useState('');
  const [hasDeadline, setHasDeadline] = useState(true);
  const [deadline, setDeadline] = useState(addDays(todayISO(), 180));
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [yieldInput, setYieldInput] = useState<YieldInput>({ enabled: false, rate: '' });

  const targetCents = moneyValue(target);
  const initialCents = initial ? parseMXN(initial) : 0;
  const valid = name.trim().length > 0 && targetCents !== null && initialCents !== null && initialCents >= 0 && yieldValid(yieldInput);

  const save = async () => {
    if (!valid) return;
    const annualRateBp = yieldRateBp(yieldInput) ?? undefined;
    await mutate((r) =>
      r.addGoal({
        name: name.trim(),
        targetCents,
        initialCents,
        deadline: hasDeadline ? deadline : undefined,
        color,
        annualRateBp,
        yieldSince: annualRateBp ? todayISO() : undefined,
      }),
    );
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar meta" onPress={save} disabled={!valid} />}>
      <Field label="Nombre">
        <TextField value={name} onChangeText={setName} placeholder="Fondo de emergencia" autoFocus label="Nombre de la meta" />
      </Field>
      <Field label="¿Cuánto quieres juntar?" help="meta">
        <MoneyField value={target} onChange={setTarget} accessibilityLabel="Objetivo" />
      </Field>
      <Field
        label="¿Cuánto llevas ahorrado?"
        hint="Opcional: lo que ya tienes guardado aparte para esta meta. Si ese dinero está en una de tus cuentas, mejor regístralo como dinero guardado desde esa cuenta, para no contarlo dos veces.">
        <MoneyField value={initial} onChange={setInitial} accessibilityLabel="Monto inicial" />
      </Field>
      <YieldFields value={yieldInput} onChange={setYieldInput} balanceCents={initialCents ?? 0} />
      <Field label="¿Para cuándo?">
        <View className="flex-row items-center justify-between rounded-xl bg-card px-4 py-2 dark:bg-card-dark">
          <Switch value={hasDeadline} onValueChange={setHasDeadline} accessibilityLabel="Tiene fecha" />
        </View>
        {hasDeadline ? <DateField value={deadline} onChange={setDeadline} minimumDate={addDays(todayISO(), 1)} /> : null}
      </Field>
      <Field label="Color">
        <Chips
          options={GOAL_COLORS.map((c, i) => ({ value: c, label: `${i + 1}` }))}
          value={color}
          onChange={setColor}
          colors={Object.fromEntries(GOAL_COLORS.map((c) => [c, c]))}
        />
      </Field>
    </FormScreen>
  );
}
