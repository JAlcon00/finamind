import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { HelpButton } from '@/components/help-button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { type Dashboard, formatMXN, type WidgetSize } from '@/domain';
import { hero, widgetAccent } from '@/theme/colors';
import { type IconName } from '@/theme/icons';

import { heroFont, IconTile, Money, padFor, useWidgetBox } from '../widget-kit';

// Widget del dashboard: Puedes gastar hoy.

/** Cifras chicas sobre la tarjeta tinta (mediano y grande). */
function HeroStats({ d, large }: { d: Dashboard; large: boolean }) {
  // Recién terminado el onboarding aún no hay movimientos: en vez de tres $0 se ve con qué empiezas.
  const items: { label: string; cents: number; icon: IconName }[] = d.start.fresh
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

export function KpisWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const box = useWidgetBox();
  const accent = widgetAccent('kpis');
  const small = size === 's';
  const { start } = d;
  const detail = start.fresh
    ? `Tienes hoy ${formatMXN(start.cashCents)}, debes ${formatMXN(start.debtCents)}, en tus metas ${formatMXN(start.savedCents)}`
    : `Te entra ${formatMXN(d.incomeCents)}, gastaste ${formatMXN(d.totals.expenseCents)}, ahorraste ${formatMXN(d.totals.savingCents)}`;
  const label = `Puedes gastar hoy: ${formatMXN(d.freeAvailableCents)}. ${detail}`;
  const amount = heroFont(box, size === 'l' ? 0.15 : small ? 0.16 : 0.1, 24, 52);
  return (
    <LinearGradient colors={[hero.from, hero.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, padding: padFor(size) }}>
      <View accessible accessibilityLabel={label} className="flex-1 justify-between">
        <View className="flex-row items-center gap-2">
          <IconTile icon="dollarsign.circle.fill" accent={accent} size={small ? 30 : size === 'l' ? 36 : 32} glass />
          <Text className="flex-1 text-[13px] font-semibold" style={{ color: hero.label }} numberOfLines={1}>
            {small ? 'Para gastar hoy' : 'Puedes gastar hoy'}
          </Text>
          <HelpButton topic="puedesGastarHoy" size={15} tone={hero.label} />
        </View>
        <Money cents={d.freeAvailableCents} size={amount} className="tracking-tight text-white" />
        {small ? (
          <Text className="text-xs text-white/80 tabular-nums" numberOfLines={1}>
            {start.fresh ? `Tienes ${formatMXN(start.cashCents)}` : `Gastaste ${formatMXN(d.totals.expenseCents)}`}
          </Text>
        ) : (
          <HeroStats d={d} large={size === 'l'} />
        )}
      </View>
    </LinearGradient>
  );
}
