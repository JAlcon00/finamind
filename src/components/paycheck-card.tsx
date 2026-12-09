import { View } from 'react-native';
import { Text } from '@/components/text';

import { formatMXN, paycheckNotes, shortDate, type PaycheckDue, type PaycheckPlan } from '@/domain';
import { bucketGradient } from '@/theme/colors';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

import { Icon } from './icon';
import { Card, CardTitle } from './screen';

const DUE_NOTE: Record<PaycheckDue['kind'], string> = {
  fixed: '',
  card_charge: ' · se carga a tu tarjeta',
  card: ' · lo que debías de antes',
};

/** Barra con el pago partido en sus apartados, del mismo color que sus barras en Inicio. */
function SplitBar({ plan }: { plan: PaycheckPlan }) {
  const dark = useIsDark();
  const total = plan.payday.amountCents;
  if (total <= 0) return null;
  return (
    <View className="h-3 flex-row overflow-hidden rounded-full bg-line dark:bg-line-dark" importantForAccessibility="no-hide-descendants">
      {plan.shares
        .filter((s) => s.amountCents > 0)
        .map((s) => (
          <View key={s.key} style={{ flex: s.amountCents / total, backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
        ))}
    </View>
  );
}

/** FM-38: cuánto apartar de un pago para cada apartado y qué vence antes del siguiente. */
export function PaycheckCard({ plan }: { plan: PaycheckPlan }) {
  const colors = usePalette();
  const dark = useIsDark();
  const { payday, next } = plan;
  const notes = paycheckNotes(plan);
  return (
    <Card className="gap-3">
      <View>
        <CardTitle help="deTuPago">{`Tu pago del ${shortDate(payday.date)} · ${payday.names.join(' + ')}`}</CardTitle>
        <Text className="-mt-2 text-[28px] font-bold text-ink tabular-nums dark:text-ink-dark">{formatMXN(payday.amountCents)}</Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Apártalo así:</Text>
      </View>
      <SplitBar plan={plan} />
      <View className="gap-2">
        {plan.shares.map((s) => (
          <View key={s.key} accessible accessibilityLabel={`${s.label}: ${formatMXN(s.amountCents)}`} className="flex-row items-center gap-2">
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
            <Text className="flex-1 text-[15px] text-ink dark:text-ink-dark">{s.label}</Text>
            {s.adjustCents !== 0 ? (
              <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark">
                {s.adjustCents > 0 ? '+' : '−'}
                {formatMXN(Math.abs(s.adjustCents))}
              </Text>
            ) : null}
            <Text className="text-[15px] font-semibold text-ink tabular-nums dark:text-ink-dark">{formatMXN(s.amountCents)}</Text>
          </View>
        ))}
      </View>
      <View className="gap-1 border-t border-line pt-3 dark:border-line-dark">
        <Text className="text-[13px] font-semibold text-ink2 dark:text-ink2-dark">
          {next ? `Antes de tu siguiente pago (${shortDate(next.date)}) vence` : `Hasta el ${shortDate(plan.until)} vence`}
        </Text>
        {plan.due.length ? (
          plan.due.map((d) => (
            <View key={`${d.date}${d.kind}${d.name}`} className="flex-row items-center gap-2 py-0.5">
              <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
                {shortDate(d.date)} · {d.name}
                <Text className="text-ink2 dark:text-ink2-dark">{DUE_NOTE[d.kind]}</Text>
              </Text>
              <Text className="text-sm text-ink tabular-nums dark:text-ink-dark">{formatMXN(d.amountCents)}</Text>
            </View>
          ))
        ) : (
          <Text className="text-sm text-ink2 dark:text-ink2-dark">Nada. Lo de pagos fijos se queda guardado para los que vienen.</Text>
        )}
      </View>
      {notes.map((n) => (
        <View key={n} className="flex-row gap-2">
          <Icon
            name={plan.shortCents > 0 || plan.raisedCents > 0 ? 'exclamationmark.circle.fill' : 'checkmark.circle.fill'}
            color={plan.shortCents > 0 ? colors.danger : plan.raisedCents > 0 ? colors.warning : colors.positive}
            size={16}
          />
          <Text className="flex-1 text-sm text-ink dark:text-ink-dark">{n}</Text>
        </View>
      ))}
    </Card>
  );
}
