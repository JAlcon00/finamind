import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { formatMXN, type MonthStatement, type StatementIncomeLine } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

import { Icon } from './icon';
import { Card } from './screen';

const FREQ: Record<string, string> = { weekly: 'semanal', biweekly: 'cada 14 días', semimonthly: 'quincenal', monthly: 'mensual', annual: 'anual', once: 'único' };

function Row({ label, cents, detail, strong, tone }: { label: string; cents: number; detail?: string; strong?: boolean; tone?: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${formatMXN(cents)}${detail ? `. ${detail}` : ''}`} className="flex-row items-start justify-between gap-3 py-1.5">
      <View className="flex-1">
        <Text className={`${strong ? 'text-base font-semibold' : 'text-[15px]'} text-ink dark:text-ink-dark`}>{label}</Text>
        {detail ? <Text className="text-xs text-ink2 dark:text-ink2-dark">{detail}</Text> : null}
      </View>
      <Text className={`${strong ? 'text-base font-bold' : 'text-[15px] font-medium'} tabular-nums text-ink dark:text-ink-dark`} style={tone ? { color: tone } : undefined}>
        {formatMXN(cents)}
      </Text>
    </View>
  );
}

function incomeDetail(l: StatementIncomeLine): string {
  const pays = l.payDates.length;
  const parts = [pays ? `${pays} ${pays === 1 ? 'pago' : 'pagos'} de ${formatMXN(l.amountCents)} (${FREQ[l.frequency]})` : `Ya registraste: ${formatMXN(l.receivedCents)}`];
  if (pays && l.frequency !== 'monthly' && l.monthlyAverageCents) parts.push(`promedio ${formatMXN(l.monthlyAverageCents)}/mes`);
  if (pays) parts.push(`te llegó ${formatMXN(l.receivedCents)}`);
  return parts.join(' · ');
}

function Divider() {
  return <View className="my-1 h-px bg-line dark:bg-line-dark" />;
}

function MonthNav({ label, onShift }: { label: string; onShift?: (n: number) => void }) {
  const colors = usePalette();
  const title = <Text accessibilityRole="header" className="flex-1 text-[13px] font-semibold text-ink2 dark:text-ink2-dark">{`Lo que entró y salió · ${label}`}</Text>;
  if (!onShift) return <View className="mb-2 flex-row">{title}</View>;
  const arrow = (n: number) => (
    <Pressable
      onPress={() => onShift(n)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={n < 0 ? 'Mes anterior' : 'Mes siguiente'}
      className="h-8 w-8 items-center justify-center">
      <Icon name={n < 0 ? 'chevron.left' : 'chevron.right'} color={colors.link} size={16} weight="semibold" />
    </Pressable>
  );
  return (
    <View className="mb-2 flex-row items-center gap-1">
      {title}
      {arrow(-1)}
      {arrow(1)}
    </View>
  );
}

/**
 * FM-31: ingresos − gastos = resultado del mes. Los ingresos fijos se cuentan por sus pagos reales
 * del mes (un sueldo semanal paga 4 o 5 veces) y se muestra cuánto ya registraste.
 */
export function StatementCard({ st, onShift }: { st: MonthStatement; onShift?: (n: number) => void }) {
  const colors = usePalette();
  const resultTone = st.resultCents < 0 ? colors.danger : colors.positive;
  return (
    <Card>
      <MonthNav label={st.label} onShift={onShift} />
      {st.incomes.map((l) => (
        <Row key={l.incomeId} label={l.name} cents={l.amountForMonthCents} detail={incomeDetail(l)} />
      ))}
      {st.variableCents ? <Row label="Dinero extra" cents={st.variableCents} detail="Aguinaldo, bonos y otros ingresos que no llegan siempre" /> : null}
      <Row
        label="Te entra este mes"
        cents={st.incomeCents}
        strong
        tone={colors.income}
        detail={st.pendingCents > 0 ? `Ya te llegó ${formatMXN(st.receivedCents)} · falta ${formatMXN(st.pendingCents)}` : undefined}
      />
      <Divider />
      <Row label="Gastaste hasta hoy" cents={st.expenseCents} strong detail="Incluye compras con tarjeta y a meses; si te regresaron dinero, ya se restó" />
      {st.pendingExpenseCents > 0 ? <Row label="Te falta pagar" cents={st.pendingExpenseCents} detail="Pagos fijos y de tarjeta que faltan, también los que vencen antes de tu siguiente sueldo" /> : null}
      <Divider />
      <Row
        label={st.resultCents < 0 ? 'Te faltan hasta hoy' : 'Te queda hasta hoy'}
        cents={Math.abs(st.resultCents)}
        strong
        tone={resultTone}
        detail={st.savingCents ? `Lo que te entró menos lo que gastaste. De ahí guardaste ${formatMXN(st.savingCents)} en tus metas` : 'Lo que te entró menos lo que gastaste'}
      />
      <Row
        label="Al final del mes"
        cents={st.expectedResultCents}
        tone={st.expectedResultCents < 0 ? colors.danger : undefined}
        detail="Si llega lo esperado y pagas lo que falta"
      />
    </Card>
  );
}
