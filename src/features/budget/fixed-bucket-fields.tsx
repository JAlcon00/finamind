import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { Field, LinkButton, MoneyField, Segmented, moneyText } from '@/components/form';
import { parseMXN, bucketPct, bucketTargetCents, formatMXN, withBucketAmount, withBucketPct, type BucketConfig, type BudgetPeriod } from '@/domain';
import { Stepper } from '@/features/onboarding/shared';

type Mode = 'amount' | 'pct';

const PERIOD_WORD: Record<BudgetPeriod, string> = { weekly: 'semana', semimonthly: 'quincena', monthly: 'mes' };

/**
 * Fijos en pesos o en %: muestra el equivalente sobre el ingreso del periodo, ofrece usar la suma de
 * los compromisos registrados (gastos fijos, MSI y pagos de tarjeta) y avisa si no alcanzan.
 */
export function FixedBucketFields({
  bucket,
  onChange,
  incomeCents,
  commitmentsCents,
  period,
}: {
  bucket: BucketConfig;
  onChange: (b: BucketConfig) => void;
  incomeCents: number;
  commitmentsCents: number;
  period: BudgetPeriod;
}) {
  const word = PERIOD_WORD[period];
  const mode: Mode = bucket.amountCents !== undefined ? 'amount' : 'pct';
  const [text, setText] = useState(moneyText(bucket.amountCents ?? 0));
  const target = bucketTargetCents(bucket, incomeCents);
  const pct = Math.round(bucketPct(bucket, incomeCents));

  const setAmount = (cents: number) => {
    setText(moneyText(cents));
    onChange(withBucketAmount(bucket, cents, incomeCents));
  };
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    if (m === 'pct') return onChange(withBucketPct(bucket, Math.min(100, Math.round(pct / 5) * 5)));
    setAmount(commitmentsCents || target);
  };

  return (
    <View className="gap-3">
      <Segmented
        options={[
          { value: 'amount', label: 'En pesos' },
          { value: 'pct', label: 'En %' },
        ]}
        value={mode}
        onChange={switchMode}
      />
      {mode === 'amount' ? (
        <Field
          label={`¿Cuánto pagas de cosas fijas por ${word}?`}
          hint={incomeCents > 0 ? `Es el ${pct}% de lo que ganas por ${word} (${formatMXN(incomeCents)}).` : `Anota lo que ganas para ver qué parte representa.`}>
          <MoneyField
            value={text}
            onChange={(t) => {
              setText(t);
              onChange(withBucketAmount(bucket, Math.max(0, parseMXN(t) ?? 0), incomeCents));
            }}
            accessibilityLabel={`Pagos fijos por ${word}`}
          />
        </Field>
      ) : (
        <Field label="¿Qué parte de lo que ganas?" help="apartados" hint={incomeCents > 0 ? `Son ${formatMXN(target)} por ${word}.` : undefined}>
          <Stepper value={bucket.pct} onChange={(p) => onChange(withBucketPct(bucket, p))} min={0} max={100} step={5} suffix="%" label="Porcentaje para pagos fijos" />
        </Field>
      )}
      {commitmentsCents > 0 ? (
        <View className="gap-1">
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            Lo que ya anotaste (renta, servicios, compras a meses y tarjetas) suma {formatMXN(commitmentsCents)} por {word}.
          </Text>
          {commitmentsCents > target ? (
            <Text className="text-sm font-medium text-warning dark:text-warning-dark">
              Es más de lo que apartas para ellos ({formatMXN(target)}): te faltan {formatMXN(commitmentsCents - target)}.
            </Text>
          ) : null}
          {target !== commitmentsCents ? <LinkButton label={`Usar ${formatMXN(commitmentsCents)}`} onPress={() => setAmount(commitmentsCents)} /> : null}
        </View>
      ) : null}
    </View>
  );
}
