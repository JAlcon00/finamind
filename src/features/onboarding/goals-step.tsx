import { useState } from 'react';

import { DateField, Field, FormScreen, MoneyField, PrimaryButton, TextField, moneyValue } from '@/components/form';
import { addDays, formatMXN, parseMXN, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { AddedList, StepIntro, SubForm } from './shared';

const COLORS = ['#22c55e', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899'];

/** RF-08 (opcional): metas con lo que ya llevas ahorrado. Termina el onboarding. */
export function GoalsStep({ finish }: { finish: () => void }) {
  const goals = useFinance((f) => f.state.goals);
  const mutate = useFinance((f) => f.mutate);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [initial, setInitial] = useState('');
  const [deadline, setDeadline] = useState(addDays(todayISO(), 365));
  const targetCents = moneyValue(target);
  const initialCents = initial ? parseMXN(initial) : 0;
  const valid = name.trim().length > 0 && targetCents !== null && initialCents !== null;

  const add = async () => {
    if (!valid) return;
    await mutate((r) => r.addGoal({ name: name.trim(), targetCents, initialCents, deadline, color: COLORS[goals.length % COLORS.length] }));
    setName('');
    setTarget('');
    setInitial('');
  };

  return (
    <FormScreen footer={<PrimaryButton label="Terminar" onPress={finish} />}>
      <StepIntro title="Tus metas" help="fondoEmergencia" detail="Opcional. ¿Para qué estás ahorrando? Si ya llevas algo guardado, anótalo." />
      <AddedList
        items={goals.map((g) => ({ id: g.id, title: g.name, detail: `${formatMXN(g.initialCents)} de ${formatMXN(g.targetCents)}` }))}
        onRemove={(id) => mutate((r) => r.deleteGoal(id))}
      />
      <SubForm title="Agregar meta">
        <Field label="Nombre">
          <TextField value={name} onChangeText={setName} placeholder="Fondo de emergencia" label="Nombre de la meta" />
        </Field>
        <Field label="¿Cuánto quieres juntar?" help="meta">
          <MoneyField value={target} onChange={setTarget} accessibilityLabel="Objetivo" />
        </Field>
        <Field label="¿Cuánto llevas?" hint="Solo lo que tienes guardado aparte, no lo que ya anotaste en una de tus cuentas.">
          <MoneyField value={initial} onChange={setInitial} accessibilityLabel="Ya ahorrado" />
        </Field>
        <Field label="¿Para cuándo?">
          <DateField value={deadline} onChange={setDeadline} minimumDate={addDays(todayISO(), 1)} />
        </Field>
        <PrimaryButton label="Agregar meta" tone="plain" onPress={add} disabled={!valid} />
      </SubForm>
    </FormScreen>
  );
}
