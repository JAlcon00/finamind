import { useState } from 'react';

import { Chips, Field, FormScreen, PrimaryButton, Segmented } from '@/components/form';
import type { BudgetPeriod, Weekday } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { StepIntro, type StepProps } from './shared';

const PERIODS: { value: BudgetPeriod; label: string }[] = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'semimonthly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'].map((label, i) => ({ value: String(i), label }));

/** RF-02: cómo registrar ingresos y periodo de presupuesto. */
export function PeriodStep({ next }: StepProps) {
  const settings = useFinance((f) => f.state.settings);
  const mutate = useFinance((f) => f.mutate);
  const [period, setPeriod] = useState<BudgetPeriod>(settings.period);
  const [weekStart, setWeekStart] = useState(String(settings.weekStartsOn));

  const save = async () => {
    await mutate((r) => r.setPeriod(period, Number(weekStart) as Weekday));
    next();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" onPress={save} />}>
      <StepIntro title="¡Bienvenido a FinaMind!" detail="Primero, ¿cada cuánto quieres planear tu dinero? Usa el mismo ritmo con el que te pagan." />
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />
      {period === 'weekly' ? (
        <Field label="Tu semana empieza el">
          <Chips options={DAYS} value={weekStart} onChange={setWeekStart} />
        </Field>
      ) : null}
    </FormScreen>
  );
}
