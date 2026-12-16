import { Icon } from '@/components/icon';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { AddMovementButton } from '@/components/add-button';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/form';
import { buildDashboard, currentPaycheck, formatDate, monthStatement, monthlyTrend, normalizeLayout, periodOf, todayISO, viewAs, type BudgetPeriod, type DashboardLayout } from '@/domain';
import { CARD_META, DashboardEditor } from '@/features/dashboard/dashboard-editor';
import { WidgetGrid } from '@/features/dashboard/widget-grid';
import { WidgetView, type WidgetData } from '@/features/dashboard/widget-views';
import { EstimateNote } from '@/features/legal/estimate-note';
import { CompleteProfileCard } from '@/features/onboarding/complete-profile';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { usePreferences } from '@/state/preferences-store';
import { usePalette } from '@/theme/use-theme-sync';

/** Cambia el layout a partir del último guardado (no de una copia vieja de un gesto). */
function updateLayout(fn: (layout: DashboardLayout) => DashboardLayout) {
  const { dashboard, setDashboard } = usePreferences.getState();
  setDashboard(fn(normalizeLayout(dashboard)));
}

const PERIOD_OPTIONS: { value: BudgetPeriod; label: string }[] = [
  { value: 'monthly', label: 'Mes' },
  { value: 'semimonthly', label: 'Quincena' },
  { value: 'weekly', label: 'Semana' },
];

function EditToggle({ editing, onPress }: { editing: boolean; onPress: () => void }) {
  const colors = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={editing ? 'Terminar de personalizar' : 'Personalizar dashboard'}
      className={`h-11 flex-row items-center justify-center gap-1 rounded-full px-4 ${editing ? 'bg-brand dark:bg-brand-dark' : 'bg-brand-soft dark:bg-brand-soft-dark'}`}>
      {editing ? (
        <Text className="text-[15px] font-semibold text-on-brand dark:text-on-brand-dark">Listo</Text>
      ) : (
        <Icon name="slider.horizontal.3" color={colors.link} size={18} />
      )}
    </Pressable>
  );
}

/**
 * FM-13 + FM-19 + FM-27 + FM-28: dashboard de widgets al estilo de iOS.
 * Mantén presionado cualquier widget (o toca el botón de ajustes) para entrar al modo de edición:
 * los widgets tiemblan, se arrastran a otro lugar, cambian de tamaño desde la esquina o se quitan.
 */
export default function HomeScreen() {
  const state = useFinance((f) => f.state);
  const saved = usePreferences((p) => p.dashboard);
  const layout = useMemo(() => normalizeLayout(saved), [saved]);
  const [editing, setEditing] = useState(false);
  const today = todayISO();
  // Filtro Mes | Quincena | Semana: todo el Inicio se cuenta por ese periodo, sin mezclar uno con otro.
  const chosen = usePreferences((p) => p.spendView);
  const setView = usePreferences((p) => p.setSpendView);
  const view = chosen ?? state.settings.period;
  const d = useMemo(() => {
    const seen = viewAs(state, view);
    return buildDashboard(seen, periodOf(today, seen.settings), today);
  }, [state, view, today]);
  const trend = useMemo(() => monthlyTrend(state.transactions, today, 6, state), [state, today]);
  const statement = useMemo(() => monthStatement(state, today, today), [state, today]);
  const paycheck = useMemo(() => currentPaycheck(state, today), [state, today]);
  const data: WidgetData = { d, state, today, trend, statement, paycheck };

  const toggleEditing = () => {
    haptic.lift();
    setEditing((e) => !e);
  };

  return (
    <Screen
      // Tocar fuera de los widgets sale del modo edición, como en el iPhone. Siempre se pasa para no rearmar la pantalla.
      onPressBackground={() => {
        if (editing) toggleEditing();
      }}
      title={editing ? 'Personalizar' : 'FinaMind'}
      subtitle={editing ? 'Mueve, estira y elige tus widgets' : `Del ${formatDate(d.range.start)} al ${formatDate(d.range.end)}`}
      action={
        <View className="flex-row items-center gap-2">
          <EditToggle editing={editing} onPress={toggleEditing} />
          {editing ? null : <AddMovementButton />}
        </View>
      }>
      {editing ? null : (
        <View className="mb-3">
          <Segmented
            options={PERIOD_OPTIONS}
            value={view}
            // Elegir el periodo de Ajustes vuelve a seguirlo si después lo cambias ahí.
            onChange={(v) => setView(v === state.settings.period ? null : v)}
          />
        </View>
      )}
      {editing ? null : <CompleteProfileCard state={state} />}
      <WidgetGrid
        layout={layout}
        editing={editing}
        update={updateLayout}
        onEnterEdit={() => setEditing(true)}
        labelOf={(k) => CARD_META[k].label}
        render={(k, size) => <WidgetView k={k} size={size} data={data} />}
      />
      {editing ? <DashboardEditor layout={layout} update={updateLayout} /> : <EstimateNote />}
    </Screen>
  );
}
