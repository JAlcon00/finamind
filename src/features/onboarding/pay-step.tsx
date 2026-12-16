import { useState } from 'react';

import { BrandLogo } from '@/components/brand';
import { Chips, DateField, Field, FormScreen, MoneyField, PrimaryButton, moneyValue } from '@/components/form';
import { Text } from '@/components/text';
import { DEFAULT_PERIOD, formatMXN, todayISO, type IncomeFrequency } from '@/domain';
import { INCOME_FREQS } from '@/features/incomes/income-amount-fields';
import { AcceptTerms } from '@/features/legal/accept-terms';
import { LEGAL_VERSION } from '@/features/legal/documents';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';

import { payDateHint } from '@/features/incomes/pay-date-hint';
import { StepIntro, type StepProps } from './shared';

/** El aguinaldo y otros extras se anotan cuando llegan: aquí solo lo que te pagan siempre. */
const FREQS = INCOME_FREQS.filter((f) => f.value !== 'annual');
const FREQ_LABEL = Object.fromEntries(FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** Cuenta que se crea sola para no preguntar "dónde está tu dinero" el primer día. */
export const STARTER_ACCOUNT = 'Mi dinero';

/**
 * FM-54, paso 1 de 3: bienvenida, cuánto te llega y cada cuánto. Sin cuentas que capturar: se crea
 * "Mi dinero" y ahí cae tu sueldo. Otros ingresos, cuentas y el día en que empieza tu semana van en Ajustes.
 */
export function PayStep({ next }: StepProps) {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const acceptLegal = usePreferences((p) => p.acceptLegal);
  const [accepted, setAccepted] = useState(usePreferences.getState().legalAccepted?.version === LEGAL_VERSION);
  const [frequency, setFrequency] = useState<IncomeFrequency>('semimonthly');
  const [amount, setAmount] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const cents = moneyValue(amount);
  const saved = state.incomes[0];

  const save = async () => {
    acceptLegal(LEGAL_VERSION);
    await mutate(async (r) => {
      await r.setPeriod(DEFAULT_PERIOD, state.settings.weekStartsOn);
      let accountId = state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id;
      if (!accountId) accountId = await r.addAccount({ name: STARTER_ACCOUNT, type: 'other', initialBalanceCents: 0, isDefault: true });
      if (!cents) return;
      await r.addIncome({ name: 'Sueldo', amountCents: cents, frequency, startDate, payDays: frequency === 'semimonthly' ? [15, 31] : undefined, active: true, accountId });
    });
    next();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Continuar" disabled={!accepted || (!cents && !saved)} onPress={save} />}>
      <BrandLogo height={34} />
      <StepIntro title="¿Cuánto te pagan?" help="dineroExtra" detail="Con esto te digo cuánto puedes gastar. Lo demás lo puedes agregar después." />
      {saved ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Ya anotaste {saved.name}: {formatMXN(saved.amountCents)} {FREQ_LABEL[saved.frequency] ?? ''}.
        </Text>
      ) : null}
      <Field label="¿Cada cuánto?">
        <Chips options={FREQS} value={frequency} onChange={setFrequency} />
      </Field>
      <Field label="¿Cuánto te llega cada vez?" hint="Lo que te cae en la cuenta, ya sin descuentos.">
        <MoneyField value={amount} onChange={setAmount} accessibilityLabel="Lo que te llega en cada pago" />
      </Field>
      <Field label={frequency === 'semimonthly' ? 'Tu próximo pago (el 15 y el último día)' : 'Tu próximo pago'} hint={payDateHint(frequency)}>
        <DateField value={startDate} onChange={setStartDate} />
      </Field>
      <AcceptTerms checked={accepted} onChange={setAccepted} />
    </FormScreen>
  );
}
