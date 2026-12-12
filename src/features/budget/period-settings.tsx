import { View } from 'react-native';

import { Segmented } from '@/components/form';
import { SettingsGroup } from '@/components/settings-row';
import { periodSwitch, type BudgetPeriod } from '@/domain';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';

const PERIODS: { value: BudgetPeriod; label: string }[] = [
  { value: 'monthly', label: 'Mes' },
  { value: 'semimonthly', label: 'Quincena' },
  { value: 'weekly', label: 'Semana' },
];

const EXPLAIN: Record<BudgetPeriod, string> = {
  monthly: 'Cuento todo lo que te pagan en el mes y lo que tienes que pagar, también lo que vence antes de tu siguiente sueldo. En el Inicio puedes ver cuánto te toca por semana.',
  semimonthly: 'Tus apartados y lo que puedes gastar se calculan por quincena (del 1 al 15 y del 16 a fin de mes).',
  weekly: 'Tus apartados y lo que puedes gastar se calculan por semana.',
};

/** Ajustes › Presupuesto: por mes (de entrada), quincena o semana. Los montos por periodo se convierten solos. */
export function BudgetPeriodSettings() {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const { period, weekStartsOn } = state.settings;

  const change = async (next: BudgetPeriod) => {
    if (next === period) return;
    const label = PERIODS.find((p) => p.value === next)?.label.toLowerCase() ?? next;
    const ok = await confirm({
      title: `¿Presupuestar por ${label}?`,
      message: `${EXPLAIN[next]} Lo que apartaste en pesos y lo que guardas en tus metas se ajusta para que valga lo mismo.`,
      confirmLabel: 'Cambiar',
    });
    if (ok) await mutate((r) => r.switchPeriod(next, weekStartsOn, periodSwitch(state, next)));
  };

  return (
    <SettingsGroup title="Presupuesto por" footer={EXPLAIN[period]}>
      <View className="p-3">
        <Segmented options={PERIODS} value={period} onChange={change} />
      </View>
    </SettingsGroup>
  );
}
