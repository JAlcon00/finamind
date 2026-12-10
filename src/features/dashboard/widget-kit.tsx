import { LinearGradient } from 'expo-linear-gradient';
import { createContext, use, useEffect, useRef, type ReactNode } from 'react';
import { View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { HelpButton } from '@/components/help-button';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { MaxFontScale, Text } from '@/components/text';
import { formatMXN, type WidgetSize } from '@/domain';
import type { HelpTopic } from '@/features/help/glossary';
import { useCountUp } from '@/hooks/use-count-up';
import { widgetAccent, withAlpha } from '@/theme/colors';
import type { IconName } from '@/theme/icons';
import { spring } from '@/theme/motion';
import { useIsDark } from '@/theme/use-theme-sync';

/**
 * Identidad de los widgets de Inicio: "fichas de color con ícono".
 * Cada widget tiene su color (tokens.json › widgets): el ícono va en una ficha con ese degradado y
 * la tarjeta lleva un tinte muy suave del mismo color que se desvanece hacia abajo. Así se reconoce
 * cada widget de un vistazo, sin leer, en claro y en oscuro.
 */

/** Tamaño real del widget en puntos. Lo pone la cuadrícula; el contenido decide cuánto cabe. */
export interface WidgetBox {
  size: WidgetSize;
  width: number;
  height: number;
}

const BoxContext = createContext<WidgetBox>({ size: 's', width: 170, height: 170 });
export const WidgetBoxProvider = BoxContext;
export const useWidgetBox = () => use(BoxContext);

/** Relleno interior según el tamaño: los pequeños aprovechan más el espacio. */
export const padFor = (size: WidgetSize) => (size === 's' ? 14 : 16);
/** Lado de la ficha del ícono en el encabezado. */
export const tileFor = (size: WidgetSize) => (size === 'l' ? 36 : size === 'm' ? 32 : 30);
/** Alto del encabezado (ficha + espacio debajo). */
export const headerFor = (size: WidgetSize) => tileFor(size) + 10;

/** Espacio libre para el contenido debajo del encabezado. */
export function bodyHeight(box: WidgetBox, extra = 0): number {
  return box.height - padFor(box.size) * 2 - headerFor(box.size) - extra;
}

/** Cuántas filas de `rowHeight` caben en `space` (al menos `min`). */
export function rowsThatFit(space: number, rowHeight: number, min = 1): number {
  return Math.max(min, Math.floor(space / rowHeight));
}

/** Tamaño de letra para la cifra principal: crece con el widget, dentro de un rango legible. */
export function heroFont(box: WidgetBox, ratio: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, Math.min(box.width, box.height * 2) * ratio)));
}

/** Ficha cuadrada con esquinas suaves, degradado del color del widget y el glifo en blanco. */
export function IconTile({ icon, accent, size = 32, glass = false }: { icon: IconName; accent: [string, string]; size?: number; glass?: boolean }) {
  const radius = Math.round(size * 0.3);
  if (glass) {
    // Sobre un fondo de color (la tarjeta esmeralda): ficha de vidrio blanco.
    return (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: 'rgba(255,255,255,0.16)' }} className="items-center justify-center">
        <Icon name={icon} color="#FFFFFF" size={Math.round(size * 0.54)} weight="semibold" />
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: radius, shadowColor: accent[1], shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }}>
      <LinearGradient colors={accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color="#FFFFFF" size={Math.round(size * 0.54)} weight="semibold" />
      </LinearGradient>
    </View>
  );
}

/** Encabezado del widget: ficha con el ícono, título y "?" opcional. */
export function WidgetHeader({
  icon,
  accent,
  title,
  help,
  tone,
  glass,
  trailing,
}: {
  icon: IconName;
  accent: [string, string];
  title: string;
  help?: HelpTopic;
  /** Color del título sobre fondos de color. */
  tone?: string;
  glass?: boolean;
  trailing?: ReactNode;
}) {
  const { size } = useWidgetBox();
  return (
    <View className="flex-row items-center gap-2" style={{ height: tileFor(size), marginBottom: 10 }}>
      <IconTile icon={icon} accent={accent} size={tileFor(size)} glass={glass} />
      <Text
        accessibilityRole="header"
        numberOfLines={size === 's' ? 2 : 1}
        className={`flex-1 font-semibold ${size === 's' ? 'text-[12px] leading-[15px]' : 'text-[13px]'} ${tone ? '' : 'text-ink2 dark:text-ink2-dark'}`}
        style={tone ? { color: tone } : undefined}>
        {title}
      </Text>
      {help ? <HelpButton topic={help} size={15} tone={tone} /> : null}
      {trailing}
    </View>
  );
}

/**
 * Marco de un widget: fondo de tarjeta con el tinte de su color, encabezado y contenido.
 * `accentKey` elige el color de tokens.json; `accent` lo reemplaza (el semáforo usa el color de su nivel).
 */
export function WidgetShell({
  accentKey,
  accent: accentOverride,
  icon,
  title,
  help,
  onPress,
  label,
  trailing,
  children,
}: {
  accentKey: string;
  accent?: [string, string];
  icon: IconName;
  title: string;
  help?: HelpTopic;
  onPress?: () => void;
  label?: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const dark = useIsDark();
  const { size } = useWidgetBox();
  const accent = accentOverride ?? widgetAccent(accentKey);
  const body = (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[withAlpha(accent[0], dark ? 0.26 : 0.13), withAlpha(accent[0], 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.55, y: 0.9 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <View className="flex-1" style={{ padding: padFor(size) }}>
        <WidgetHeader icon={icon} accent={accent} title={title} help={help} trailing={trailing} />
        <View className="flex-1">{children}</View>
      </View>
    </>
  );
  if (!onPress) return <View className="flex-1 bg-card dark:bg-card-dark">{body}</View>;
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={label} className="flex-1 bg-card dark:bg-card-dark">
      {body}
    </PressableScale>
  );
}

/** Tope de texto grande dentro de los widgets: crecen un poco, pero el contenido sigue cabiendo. */
export function WidgetTextScale({ children }: { children: ReactNode }) {
  return <MaxFontScale value={1.25}>{children}</MaxFontScale>;
}

type MoneyProps = {
  cents: number;
  abs?: boolean;
  className?: string;
  style?: StyleProp<TextStyle>;
  /** Tamaño de letra en puntos (si no viene en `className`). */
  size?: number;
};

function MoneyText({ cents, abs, className = '', style, size }: MoneyProps) {
  return (
    <Text
      className={`font-bold tabular-nums ${className}`}
      style={[size ? { fontSize: size, lineHeight: Math.round(size * 1.18) } : null, style]}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
      numberOfLines={1}>
      {formatMXN(abs ? Math.abs(cents) : cents)}
    </Text>
  );
}

function CountingMoney(props: MoneyProps) {
  return <MoneyText {...props} cents={useCountUp(props.cents)} />;
}

/**
 * Monto animado: da un pequeño salto cuando cambia, para que se note qué se movió en el dashboard.
 * Con `count` (cifras principales) además cuenta del valor anterior al nuevo.
 * Con "Reducir movimiento" solo cambia.
 */
export function Money({ count = true, ...props }: MoneyProps & { count?: boolean }) {
  const reduced = useReducedMotion();
  const pop = useSharedValue(1);
  const prev = useRef(props.cents);
  useEffect(() => {
    if (prev.current === props.cents) return;
    prev.current = props.cents;
    if (!reduced) pop.set(withSequence(withTiming(1.08, { duration: 120 }), withSpring(1, spring.bouncy)));
  }, [props.cents, reduced, pop]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return <Animated.View style={[{ alignSelf: 'stretch', transformOrigin: 'left center' }, anim]}>{count ? <CountingMoney {...props} /> : <MoneyText {...props} />}</Animated.View>;
}

/** Ficha pequeña para filas de lista (pagos, cuentas, apartados). */
export function RowTile({ icon, color, size = 26 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: color }} className="items-center justify-center">
      <Icon name={icon} color="#FFFFFF" size={Math.round(size * 0.55)} weight="semibold" />
    </View>
  );
}
