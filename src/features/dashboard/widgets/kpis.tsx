import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';

import { HelpButton } from '@/components/help-button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { type Dashboard, formatMXN, type WidgetSize } from '@/domain';
import { haptic } from '@/services/haptics';
import { usePreferences, type SpendView } from '@/state/preferences-store';
import { hero, widgetAccent } from '@/theme/colors';
import { type IconName } from '@/theme/icons';

import { heroFont, IconTile, Money, padFor, useWidgetBox } from '../widget-kit';

// Widget del dashboard: Puedes gastar hoy.

/** Cifras chicas sobre la tarjeta tinta (mediano y grande). */
type Stat = { label: string; cents: number; icon: IconName };

/** Vista de la semana: lo que te toca, lo que llevas y lo que queda del mes. */
function weekStats(d: Dashboard, large: boolean): Stat[] {
  const w = d.week as NonNullable<Dashboard['week']>;
  return [
    { label: large ? 'Te toca' : 'Toca', cents: w.allowanceCents, icon: 'calendar' },
    { label: 'Gastaste', cents: w.spentCents, icon: 'arrow.up.circle.fill' },
    { label: large ? 'Queda del mes' : 'Del mes', cents: d.freeAvailableCents, icon: 'dollarsign.circle.fill' },
  ];
}

function HeroStats({ d, large, week }: { d: Dashboard; large: boolean; week: boolean }) {
  // Recién terminado el onboarding aún no hay movimientos: en vez de tres $0 se ve con qué empiezas.
  const items: Stat[] = week
    ? weekStats(d, large)
    : d.start.fresh
    ? [
        { label: large ? 'Tienes hoy' : 'Tienes', cents: d.start.cashCents, icon: 'building.columns.fill' },
        { label: 'Debes', cents: d.start.debtCents, icon: 'creditcard.fill' },
        { label: large ? 'En tus metas' : 'Guardado', cents: d.start.savedCents, icon: 'leaf.fill' },
      ]
    : [
        { label: large ? 'Te entra' : 'Ingreso', cents: d.incomeCents, icon: 'arrow.down.circle.fill' },
        { label: large ? 'Gastaste' : 'Gasto', cents: d.totals.expenseCents, icon: 'arrow.up.circle.fill' },
        { label: large ? 'Ahorraste' : 'Ahorro', cents: d.totals.savingCents, icon: 'leaf.fill' },
      ];
  return (
    <View className="flex-row gap-2">
      {items.map((it) => (
        <View key={it.label} className={`flex-1 ${large ? 'rounded-2xl p-2.5' : ''}`} style={large ? { backgroundColor: 'rgba(255,255,255,0.1)' } : undefined}>
          <View className="flex-row items-center gap-1">
            {large ? <Icon name={it.icon} color={hero.label} size={12} weight="semibold" /> : null}
            <Text className="flex-1 text-xs" style={{ color: hero.label }} numberOfLines={1}>
              {it.label}
            </Text>
          </View>
          <Money cents={it.cents} size={large ? 16 : 14} count={false} className="text-white" />
        </View>
      ))}
    </View>
  );
}

/** Mes | Semana: cambia lo que muestra la tarjeta sin salir del Inicio. */
function ViewToggle({ value, onChange }: { value: SpendView; onChange: (v: SpendView) => void }) {
  const options: { value: SpendView; label: string }[] = [
    { value: 'month', label: 'Mes' },
    { value: 'week', label: 'Semana' },
  ];
  return (
    <View className="flex-row rounded-full p-0.5" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.value === 'month' ? 'Ver lo del mes' : 'Ver lo de esta semana'}
            hitSlop={6}
            onPress={() => {
              if (on) return;
              haptic.select();
              onChange(o.value);
            }}
            className="rounded-full px-2.5 py-1"
            style={on ? { backgroundColor: 'rgba(255,255,255,0.9)' } : undefined}>
            <Text className="text-[11px] font-semibold" style={{ color: on ? hero.from : hero.label }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function spokenDetail(d: Dashboard, week: boolean): string {
  const { start } = d;
  if (week && d.week) return `Esta semana te toca ${formatMXN(d.week.allowanceCents)} y llevas ${formatMXN(d.week.spentCents)}. Del mes te queda ${formatMXN(d.freeAvailableCents)}`;
  return start.fresh
    ? `Tienes hoy ${formatMXN(start.cashCents)}, debes ${formatMXN(start.debtCents)}, en tus metas ${formatMXN(start.savedCents)}`
    : `Te entra ${formatMXN(d.incomeCents)}, gastaste ${formatMXN(d.totals.expenseCents)}, ahorraste ${formatMXN(d.totals.savingCents)}`;
}

/** Qué muestra la tarjeta: lo del mes o tu parte de la semana (la semana solo existe si presupuestas por mes). */
function heroModel(d: Dashboard, view: SpendView) {
  const w = view === 'week' ? d.week : null;
  if (w) return { week: true, cents: Math.max(0, w.availableCents), when: 'esta semana', smallLine: `Gastaste ${formatMXN(w.spentCents)}` };
  const smallLine = d.start.fresh ? `Tienes ${formatMXN(d.start.cashCents)}` : `Gastaste ${formatMXN(d.totals.expenseCents)}`;
  return { week: false, cents: d.freeAvailableCents, when: d.week ? 'este mes' : 'hoy', smallLine };
}

export function KpisWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const box = useWidgetBox();
  const accent = widgetAccent('kpis');
  const view = usePreferences((p) => p.spendView);
  const setView = usePreferences((p) => p.setSpendView);
  const small = size === 's';
  const { week, cents, when, smallLine } = heroModel(d, view);
  const label = `Puedes gastar ${when}: ${formatMXN(cents)}. ${spokenDetail(d, week)}`;
  const toggle = d.week ? <ViewToggle value={week ? 'week' : 'month'} onChange={setView} /> : null;
  const amount = heroFont(box, size === 'l' ? 0.15 : small ? 0.16 : 0.1, 24, 52);
  return (
    <LinearGradient colors={[hero.from, hero.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, padding: padFor(size) }}>
      <View className="flex-1 justify-between">
        <View className="flex-row items-center gap-2">
          <IconTile icon="dollarsign.circle.fill" accent={accent} size={small ? 30 : size === 'l' ? 36 : 32} glass />
          <Text className="flex-1 text-[13px] font-semibold" style={{ color: hero.label }} numberOfLines={1}>
            {small ? 'Para gastar' : `Puedes gastar ${when}`}
          </Text>
          {toggle && !small ? toggle : <HelpButton topic="puedesGastarHoy" size={15} tone={hero.label} />}
        </View>
        {small ? toggle : null}
        <View accessible accessibilityLabel={label}>
          <Money cents={cents} size={amount} className="tracking-tight text-white" />
        </View>
        {small ? (
          <Text className="text-xs text-white/80 tabular-nums" numberOfLines={1}>
            {smallLine}
          </Text>
        ) : (
          <HeroStats d={d} large={size === 'l'} week={week} />
        )}
      </View>
    </LinearGradient>
  );
}
