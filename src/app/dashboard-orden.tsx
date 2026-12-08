import { Pressable, Switch, Text, View } from 'react-native';

import { FormScreen, LinkButton } from '@/components/form';
import { Card } from '@/components/screen';
import { DEFAULT_LAYOUT, moveCard, normalizeLayout, toggleCard, type DashboardCardKey } from '@/domain';
import { usePreferences } from '@/state/preferences-store';

const LABELS: Record<DashboardCardKey, string> = {
  kpis: 'Indicadores',
  health: 'Salud financiera',
  buckets: 'Cubetas',
  trend: 'Últimos 6 meses',
  upcoming: 'Próximos pagos',
  cards: 'Tarjetas',
  donut: '¿En qué gastas?',
  accounts: 'Cuentas',
};

function Arrow({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} className={disabled ? 'opacity-20' : ''}>
      <Text className="text-xl text-brand dark:text-brand-dark">{label.startsWith('Subir') ? '↑' : '↓'}</Text>
    </Pressable>
  );
}

/** FM-19 (RF-64): ordenar y ocultar las tarjetas del dashboard; se guarda al instante. */
export default function DashboardOrderScreen() {
  const layout = normalizeLayout(usePreferences((p) => p.dashboard));
  const setDashboard = usePreferences((p) => p.setDashboard);
  const last = layout.order.length - 1;
  return (
    <FormScreen>
      <Card className="gap-1">
        {layout.order.map((k, i) => {
          const visible = !layout.hidden.includes(k);
          return (
            <View key={k} className="flex-row items-center gap-4 border-b border-slate-100 py-2 dark:border-slate-800">
              <Text className={`flex-1 text-base ${visible ? 'text-slate-900 dark:text-slate-50' : 'text-slate-500 dark:text-slate-400'}`}>{LABELS[k]}</Text>
              <Arrow label={`Subir ${LABELS[k]}`} disabled={i === 0} onPress={() => setDashboard(moveCard(layout, k, -1))} />
              <Arrow label={`Bajar ${LABELS[k]}`} disabled={i === last} onPress={() => setDashboard(moveCard(layout, k, 1))} />
              <Switch value={visible} onValueChange={() => setDashboard(toggleCard(layout, k))} accessibilityLabel={`Mostrar ${LABELS[k]}`} />
            </View>
          );
        })}
      </Card>
      <LinkButton label="Restablecer orden original" onPress={() => setDashboard(DEFAULT_LAYOUT)} />
    </FormScreen>
  );
}
