import { Icon } from '@/components/icon';
import type { IconName } from '@/theme/icons';
import { Pressable, Text, View } from 'react-native';

import { SortableList } from '@/components/sortable-list';
import { DEFAULT_LAYOUT, normalizeLayout, toggleCard, type DashboardCardKey } from '@/domain';
import { haptic } from '@/services/haptics';
import { usePreferences } from '@/state/preferences-store';
import { usePalette } from '@/theme/use-theme-sync';

export const CARD_META: Record<DashboardCardKey, { label: string; icon: IconName }> = {
  kpis: { label: 'Indicadores', icon: 'chart.line.uptrend.xyaxis' },
  health: { label: 'Salud financiera', icon: 'heart.text.square.fill' },
  buckets: { label: 'Cubetas', icon: 'tray.2.fill' },
  trend: { label: 'Últimos 6 meses', icon: 'chart.bar.fill' },
  upcoming: { label: 'Próximos pagos', icon: 'calendar' },
  cards: { label: 'Tarjetas', icon: 'creditcard.fill' },
  donut: { label: '¿En qué gastas?', icon: 'chart.pie.fill' },
  accounts: { label: 'Cuentas', icon: 'building.columns.fill' },
};

function Row({ k, visible, onToggle }: { k: DashboardCardKey; visible: boolean; onToggle: () => void }) {
  const colors = usePalette();
  const meta = CARD_META[k];
  return (
    <View className="mb-2 min-h-[60px] flex-row items-center gap-3 rounded-2xl bg-card pl-3 dark:bg-card-dark">
      <Pressable
        onPress={onToggle}
        hitSlop={6}
        accessibilityRole="switch"
        accessibilityState={{ checked: visible }}
        accessibilityLabel={`Mostrar ${meta.label}`}
        className="h-11 w-11 items-center justify-center">
        <Icon name={visible ? 'eye.fill' : 'eye.slash'} color={visible ? colors.brand : colors.muted} size={20} />
      </Pressable>
      <View className={`h-9 w-9 items-center justify-center rounded-xl ${visible ? 'bg-brand-soft dark:bg-brand-soft-dark' : 'bg-fill dark:bg-fill-dark'}`}>
        <Icon name={meta.icon} color={visible ? colors.brand : colors.muted} size={17} />
      </View>
      <Text className={`flex-1 text-[17px] ${visible ? 'text-ink dark:text-ink-dark' : 'text-ink2 line-through dark:text-ink2-dark'}`}>{meta.label}</Text>
    </View>
  );
}

/**
 * FM-19 + FM-27: ordenar arrastrando (mantén presionada una fila) y ocultar con el ojo.
 * Se guarda al instante, igual que en Inicio de iOS al editar widgets.
 */
export function DashboardEditor() {
  const layout = normalizeLayout(usePreferences((p) => p.dashboard));
  const setDashboard = usePreferences((p) => p.setDashboard);
  return (
    <View className="gap-3">
      <Text className="px-1 text-[13px] text-ink2 dark:text-ink2-dark">
        Mantén presionada una tarjeta y arrástrala para cambiar su lugar. Toca el ojo para mostrarla u ocultarla.
      </Text>
      <SortableList
        data={layout.order}
        keyOf={(k) => k}
        labelOf={(k) => CARD_META[k].label}
        onReorder={(order) => setDashboard({ ...layout, order: order as DashboardCardKey[] })}
        renderItem={(k) => (
          <Row
            k={k}
            visible={!layout.hidden.includes(k)}
            onToggle={() => {
              haptic.select();
              setDashboard(toggleCard(layout, k));
            }}
          />
        )}
      />
      <Pressable onPress={() => setDashboard(DEFAULT_LAYOUT)} accessibilityRole="button" className="min-h-11 items-center justify-center">
        <Text className="text-base font-medium text-brand dark:text-brand-dark">Restablecer orden original</Text>
      </Pressable>
    </View>
  );
}
