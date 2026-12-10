import { Switch, View } from 'react-native';

import { Field, TextField } from '@/components/form';
import { Text } from '@/components/text';
import { formatMXN, formatRatePct, parseGoalRate, yearEarning } from '@/domain';

/** Ejemplo que se muestra mientras escribe la tasa: cuánto ganarían $10,000 en un año. */
const EXAMPLE_CENTS = 1000000;

export interface YieldInput {
  enabled: boolean;
  rate: string;
}

/** Tasa en puntos base si el rendimiento está activo y la tasa es válida; null si no hay o no sirve. */
export function yieldRateBp(input: YieldInput): number | null {
  return input.enabled ? parseGoalRate(input.rate) : null;
}

/** El formulario puede guardarse: sin rendimiento, o con una tasa válida. */
export function yieldValid(input: YieldInput): boolean {
  return !input.enabled || parseGoalRate(input.rate) !== null;
}

/**
 * FM-45: "¿Este dinero te da rendimiento?" y la tasa anual (p. ej. cajita de Nu al 6.25% o 13%).
 * Se usa al crear la meta (pantalla y onboarding) y en el detalle de la meta.
 */
export function YieldFields({ value, onChange, balanceCents = 0 }: { value: YieldInput; onChange: (v: YieldInput) => void; balanceCents?: number }) {
  const bp = parseGoalRate(value.rate);
  const base = balanceCents > 0 ? balanceCents : EXAMPLE_CENTS;
  return (
    <Field
      label="¿Este dinero te da rendimiento?"
      help="rendimiento"
      hint={value.enabled ? undefined : 'Actívalo si lo guardas en una cajita, cuenta de ahorro o inversión que te paga intereses.'}>
      <View className="flex-row items-center justify-between rounded-xl bg-card px-4 py-2 dark:bg-card-dark">
        <Text className="flex-1 text-base text-ink dark:text-ink-dark">{value.enabled ? 'Sí, me paga intereses' : 'No'}</Text>
        <Switch value={value.enabled} onValueChange={(enabled) => onChange({ ...value, enabled })} accessibilityLabel="Este dinero te da rendimiento" />
      </View>
      {value.enabled ? (
        <View className="gap-1">
          <TextField
            value={value.rate}
            onChangeText={(rate) => onChange({ ...value, rate })}
            placeholder="Ejemplo: 6.25"
            keyboardType="decimal-pad"
            label="Tasa anual en porcentaje"
          />
          <Text className="text-xs text-ink2 dark:text-ink2-dark">
            {bp
              ? `Al ${formatRatePct(bp)} al año, ${balanceCents > 0 ? 'lo que llevas' : formatMXN(EXAMPLE_CENTS)} ganaría como ${formatMXN(yearEarning(base, bp))} en un año, sin guardar más.`
              : value.rate.trim()
                ? 'Escribe solo el número del porcentaje, por ejemplo 6.25 o 13.'
                : 'El % al año que te da tu banco (lo ves en su app como "tasa anual").'}
          </Text>
        </View>
      ) : null}
    </Field>
  );
}
