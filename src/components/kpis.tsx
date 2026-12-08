import { Text, View } from 'react-native';

import { formatMXN, type Dashboard } from '@/domain';

function Kpi({ label, cents, tone }: { label: string; cents: number; tone?: string }) {
  return (
    <View className="min-w-[46%] flex-1 rounded-2xl bg-white p-4 dark:bg-[#1c1c1e]" accessible accessibilityLabel={`${label}: ${formatMXN(cents)}`}>
      <Text className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{label}</Text>
      <Text className={`mt-1 text-xl font-bold tabular-nums ${tone ?? 'text-slate-900 dark:text-slate-50'}`} adjustsFontSizeToFit numberOfLines={1}>
        {formatMXN(cents)}
      </Text>
    </View>
  );
}

/** RF-60: ingreso, gasto, ahorro y libre disponible hoy. */
export function Kpis({ d }: { d: Dashboard }) {
  return (
    <View className="flex-row flex-wrap gap-3">
      <Kpi label="Libre hoy" cents={d.freeAvailableCents} tone="text-gold-text dark:text-gold-light" />
      <Kpi label="Ingreso" cents={d.incomeCents} />
      <Kpi label="Gasto" cents={d.totals.expenseCents} />
      <Kpi label="Ahorro" cents={d.totals.savingCents} tone="text-brand dark:text-brand-dark" />
    </View>
  );
}
