import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/text';

import { CARD_ASPECT_RATIO, cardDesign, cardSpokenLabel, maskedNumber, type CardKind, type CardLook, type CardNetwork } from '@/domain';

import { PressableScale } from './pressable-scale';

export interface PaymentCardProps extends CardLook {
  id: string;
  kind: CardKind;
  name: string;
  /** Línea bajo el nombre (p. ej. saldo o "por pagar"). Se lee también en VoiceOver. */
  detail?: string;
  onPress?: () => void;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

const CHIP = ['#EAD8A4', '#B89B5E'] as const;

/** Nombre de la red como texto con su estilo tipográfico; nunca el logotipo registrado. */
function NetworkMark({ network, color }: { network?: CardNetwork; color: string }) {
  if (!network || network === 'other') return null;
  const base = { color, fontWeight: '800' as const };
  if (network === 'visa') return <Text style={[base, { fontSize: 22, fontStyle: 'italic', letterSpacing: 1 }]}>VISA</Text>;
  if (network === 'mastercard') return <Text style={[base, { fontSize: 15, letterSpacing: 0.2 }]}>mastercard</Text>;
  if (network === 'amex')
    return (
      <View style={{ borderWidth: 1.5, borderColor: color, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
        <Text style={[base, { fontSize: 12, letterSpacing: 1.5 }]}>AMEX</Text>
      </View>
    );
  return <Text style={[base, { fontSize: 15, letterSpacing: 1.5 }]}>CARNET</Text>;
}

/** Chip EMV dibujado con vistas: placa dorada con sus pistas de contacto. */
function Chip() {
  return (
    <LinearGradient colors={CHIP} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.chip}>
      <View style={[styles.chipLine, { top: 9 }]} />
      <View style={[styles.chipLine, { top: 19 }]} />
      <View style={styles.chipMid} />
    </LinearGradient>
  );
}

/**
 * Tarjeta de crédito o débito como el plástico real: proporción ISO ID-1 (85.6 × 54 mm),
 * degradado elegido, chip, nombre, etiqueta, últimos 4, tipo y red. Todo el texto tiene ≥4.5:1
 * contra el degradado (lo prueba `card-design.test.ts`). VoiceOver la lee como un solo elemento.
 */
export function PaymentCard({ id, kind, name, label, last4, network, design, detail, onPress, accessibilityHint, style }: PaymentCardProps) {
  const d = cardDesign(id, design);
  const light = d.ink !== '#FFFFFF';
  const number = maskedNumber(last4);
  const spoken = cardSpokenLabel({ kind, name, label, last4, network }) + (detail ? `. ${detail}` : '');

  const face = (
    <LinearGradient colors={d.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.face}>
      {/* Brillo diagonal sutil, como la laca del plástico. */}
      <View pointerEvents="none" style={[styles.sheen, { backgroundColor: light ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.07)' }]} />
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text style={{ color: d.ink }} className="text-[17px] font-semibold" numberOfLines={1}>
            {name}
          </Text>
          {detail ? (
            <Text style={{ color: d.ink2 }} className="text-[13px] tabular-nums" numberOfLines={1}>
              {detail}
            </Text>
          ) : null}
        </View>
        {label ? (
          <View className="max-w-[45%] rounded-full px-2.5 py-1" style={{ backgroundColor: light ? 'rgba(17,24,39,0.08)' : 'rgba(0,0,0,0.22)' }}>
            <Text style={{ color: d.ink }} className="text-xs font-semibold" numberOfLines={1}>
              {label}
            </Text>
          </View>
        ) : null}
      </View>
      <Chip />
      <View className="gap-1.5">
        <Text style={{ color: d.ink, fontVariant: ['tabular-nums'] }} className="text-[19px] font-medium tracking-[3px]">
          {number ?? '•••• ••••'}
        </Text>
        <View className="flex-row items-end justify-between">
          <Text style={{ color: d.ink2 }} className="text-[11px] font-bold tracking-[1.5px]">
            {kind === 'credit' ? 'CRÉDITO' : 'DÉBITO'}
          </Text>
          <NetworkMark network={network} color={d.ink} />
        </View>
      </View>
    </LinearGradient>
  );

  const shell = [styles.shell, style];
  if (onPress) {
    return (
      <PressableScale scaleTo={0.98} onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} accessibilityHint={accessibilityHint} style={shell}>
        {face}
      </PressableScale>
    );
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={shell}>
      {face}
    </View>
  );
}

/** Miniatura para filas de listas (40 × 25 pt): solo color y últimos 4. Decorativa. */
export function PaymentCardThumb({ id, design, last4 }: { id: string; design?: string; last4?: string }) {
  const d = cardDesign(id, design);
  return (
    <LinearGradient
      colors={d.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.thumb}>
      {last4 ? <Text style={{ color: d.ink, fontSize: 8, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{last4}</Text> : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: '100%',
    aspectRatio: CARD_ASPECT_RATIO,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  face: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    padding: 18,
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  sheen: { position: 'absolute', top: -80, left: -40, width: '70%', height: '220%', transform: [{ rotate: '-28deg' }] },
  chip: { width: 42, height: 30, borderRadius: 6, overflow: 'hidden' },
  chipLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(90,70,30,0.45)' },
  chipMid: { position: 'absolute', top: 6, bottom: 6, left: 14, width: 14, borderRadius: 3, borderWidth: 1, borderColor: 'rgba(90,70,30,0.45)' },
  thumb: { width: 40, height: 25, borderRadius: 4, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 3 },
});
