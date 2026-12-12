import { useState } from 'react';

import { BrandLogo } from '@/components/brand';
import { Chips, Field, FormScreen, PrimaryButton } from '@/components/form';
import { DEFAULT_PERIOD, type Weekday } from '@/domain';
import { AcceptTerms } from '@/features/legal/accept-terms';
import { LEGAL_VERSION } from '@/features/legal/documents';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';

import { StepIntro, type StepProps } from './shared';

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'].map((label, i) => ({ value: String(i), label }));

/**
 * RF-02: bienvenida. El presupuesto es por mes (cada cuánto te pagan se pregunta en cada ingreso, para
 * sumar tu sueldo del mes); aquí solo se elige el día en que empieza tu semana para la vista semanal.
 * Si quieres presupuestar por semana o quincena, se cambia en Ajustes. También se aceptan Términos y Aviso de privacidad.
 */
export function PeriodStep({ next }: StepProps) {
  const settings = useFinance((f) => f.state.settings);
  const mutate = useFinance((f) => f.mutate);
  const [weekStart, setWeekStart] = useState(String(settings.weekStartsOn));
  const acceptLegal = usePreferences((p) => p.acceptLegal);
  const [accepted, setAccepted] = useState(usePreferences.getState().legalAccepted?.version === LEGAL_VERSION);

  const save = async () => {
    acceptLegal(LEGAL_VERSION);
    await mutate((r) => r.setPeriod(DEFAULT_PERIOD, Number(weekStart) as Weekday));
    next();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" disabled={!accepted} onPress={save} />}>
      <BrandLogo height={34} />
      <StepIntro
        title="¡Bienvenido a FinaMind!"
        detail="Organizo tu dinero por mes: sumo todo lo que te pagan en el mes y lo comparo con lo que tienes que pagar. También te digo cuánto te toca gastar cada semana."
      />
      <Field label="Tu semana empieza el">
        <Chips options={DAYS} value={weekStart} onChange={setWeekStart} />
      </Field>
      <AcceptTerms checked={accepted} onChange={setAccepted} />
    </FormScreen>
  );
}
