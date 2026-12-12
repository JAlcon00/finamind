import { useState } from 'react';
import { View } from 'react-native';

import { Chips, Field, PrimaryButton, Segmented } from '@/components/form';
import { SettingsGroup } from '@/components/settings-row';
import { Text } from '@/components/text';
import { MAX_START_DAY, periodSwitch, startDayOf, type BudgetPeriod, type Weekday } from '@/domain';
import { Stepper } from '@/features/onboarding/shared';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';

const PERIODS: { value: BudgetPeriod; label: string }[] = [
  { value: 'monthly', label: 'Mes' },
  { value: 'semimonthly', label: 'Quincena' },
  { value: 'weekly', label: 'Semana' },
];

export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DAY_CHIPS = WEEKDAYS.map((label, i) => ({ value: String(i), label }));

const EXPLAIN: Record<BudgetPeriod, string> = {
  monthly: 'Cuento todo lo que te pagan en el mes y lo que tienes que pagar, también lo que vence antes de tu siguiente sueldo. En el Inicio puedes ver cuánto te toca por semana.',
  semimonthly: 'Tus apartados y lo que puedes gastar se calculan por quincena.',
  weekly: 'Tus apartados y lo que puedes gastar se calculan por semana.',
};

/** Cómo se dice el periodo con su día de inicio: "del 5 al 4 del mes siguiente". */
function startNote(period: BudgetPeriod, day: number): string {
  if (period === 'semimonthly') return `Tus quincenas empiezan el día ${day} y el ${day + 15}.`;
  return day === 1 ? 'Tu mes va del 1 al último día.' : `Tu mes va del día ${day} al ${day - 1} del mes siguiente.`;
}

/** Día de inicio del mes o de la quincena (tu corte de nómina), con confirmación antes de guardar. */
function PeriodStart() {
  const settings = useFinance((f) => f.state.settings);
  const mutate = useFinance((f) => f.mutate);
  const { period } = settings;
  const [weekStart, setWeekStart] = useState(String(settings.weekStartsOn));
  const [day, setDay] = useState(startDayOf(settings));
  const max = period === 'weekly' ? 1 : MAX_START_DAY[period];
  const shown = Math.min(day, max);
  const changed = Number(weekStart) !== settings.weekStartsOn || (period !== 'weekly' && shown !== startDayOf(settings));

  const save = async () => {
    const week = WEEKDAYS[Number(weekStart)].toLowerCase();
    const ok = await confirm({
      title: '¿Cambiar cuándo empieza tu periodo?',
      message: period === 'weekly' ? `Tu semana empezará el ${week}.` : `${startNote(period, shown)} Tu semana empezará el ${week}.`,
      confirmLabel: 'Cambiar',
    });
    if (ok) await mutate((r) => r.setPeriodStart(Number(weekStart) as Weekday, period === 'weekly' ? startDayOf(settings) : shown));
  };

  return (
    <View className="gap-3 px-3 pb-3">
      <Field label="Tu semana empieza el" hint="Si en tu trabajo cortan el jueves, tu semana empieza el viernes.">
        <Chips options={DAY_CHIPS} value={weekStart} onChange={setWeekStart} />
      </Field>
      {period === 'weekly' ? null : (
        <Field label={period === 'monthly' ? 'Tu mes empieza el día' : 'Tu primera quincena empieza el día'} hint="El día después de tu corte de nómina.">
          <Stepper value={shown} onChange={setDay} min={1} max={max} label={period === 'monthly' ? 'Día en que empieza tu mes' : 'Día en que empieza tu quincena'} />
          <Text className="mt-1 text-sm text-ink2 dark:text-ink2-dark">{startNote(period, shown)}</Text>
        </Field>
      )}
      {changed ? <PrimaryButton label="Guardar" onPress={save} /> : null}
    </View>
  );
}

/** Ajustes › Presupuesto: por mes (de entrada), quincena o semana, y cuándo empieza. Los montos por periodo se convierten solos. */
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
      <PeriodStart key={period} />
    </SettingsGroup>
  );
}
