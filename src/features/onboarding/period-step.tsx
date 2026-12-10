import { useState } from 'react';

import { BrandLogo } from '@/components/brand';
import { Chips, Field, FormScreen, PrimaryButton, Segmented } from '@/components/form';
import type { BudgetPeriod, Weekday } from '@/domain';
import { AcceptTerms } from '@/features/legal/accept-terms';
import { LEGAL_VERSION } from '@/features/legal/documents';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';

import { StepIntro, type StepProps } from './shared';

const PERIODS: { value: BudgetPeriod; label: string }[] = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'semimonthly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'].map((label, i) => ({ value: String(i), label }));

/** RF-02: cómo registrar ingresos y periodo de presupuesto. Aquí también se aceptan Términos y Aviso de privacidad. */
export function PeriodStep({ next }: StepProps) {
  const settings = useFinance((f) => f.state.settings);
  const mutate = useFinance((f) => f.mutate);
  const [period, setPeriod] = useState<BudgetPeriod>(settings.period);
  const [weekStart, setWeekStart] = useState(String(settings.weekStartsOn));
  const acceptLegal = usePreferences((p) => p.acceptLegal);
  const [accepted, setAccepted] = useState(usePreferences.getState().legalAccepted?.version === LEGAL_VERSION);

  const save = async () => {
    acceptLegal(LEGAL_VERSION);
    await mutate((r) => r.setPeriod(period, Number(weekStart) as Weekday));
    next();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" disabled={!accepted} onPress={save} />}>
      <BrandLogo height={34} />
      <StepIntro title="¡Bienvenido a FinaMind!" detail="Primero, ¿cada cuánto te pagan? Así organizo tu dinero al mismo ritmo." />
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />
      {period === 'weekly' ? (
        <Field label="Tu semana empieza el">
          <Chips options={DAYS} value={weekStart} onChange={setWeekStart} />
        </Field>
      ) : null}
      <AcceptTerms checked={accepted} onChange={setAccepted} />
    </FormScreen>
  );
}
