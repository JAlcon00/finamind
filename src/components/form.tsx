import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInputProps } from 'react-native';
import { Text, TextInput } from '@/components/text';

import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { formatCentsInput, formatDate, parseISO, parseMXN, toISO, typeCents, type ISODate } from '@/domain';
import type { HelpTopic } from '@/features/help/glossary';
import { haptic } from '@/services/haptics';
import { type IconName } from '@/theme/icons';
import { spring } from '@/theme/motion';
import { usePalette } from '@/theme/use-theme-sync';

import { HelpButton } from './help-button';
import { Icon } from './icon';
import { PressableScale } from './pressable-scale';
import { ScrollLockProvider } from './scroll-lock';

const SEGMENT_PAD = 3;

/** Contenedor de formularios en hojas modales. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-canvas dark:bg-canvas-dark">
      <ScrollLockProvider>
        {(scrollEnabled) => (
          // iOS 26 dibuja el encabezado de los modales como vidrio encima del contenido:
          // `automatic` deja el formulario debajo del título y respeta las zonas seguras.
          <ScrollView scrollEnabled={scrollEnabled} contentContainerClassName="gap-4 p-4 pb-10" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        )}
      </ScrollLockProvider>
      {footer ? <View className="border-t border-line bg-canvas p-4 pb-8 dark:border-line-dark dark:bg-canvas-dark">{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Campo con etiqueta. `help` agrega un "?" junto a la etiqueta (src/features/help/glossary.ts). */
export function Field({ label, children, hint, help }: { label: string; children: ReactNode; hint?: string; help?: HelpTopic }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-1.5">
        <Text className="flex-shrink text-xs font-semibold uppercase tracking-wide text-ink2 dark:text-ink2-dark">{label}</Text>
        {help ? <HelpButton topic={help} size={14} /> : null}
      </View>
      {children}
      {hint ? <Text className="text-xs text-ink2 dark:text-ink2-dark">{hint}</Text> : null}
    </View>
  );
}

/** `label` es el nombre que lee VoiceOver; el placeholder solo es un ejemplo (FM-25). */
export function TextField({ label, ...props }: TextInputProps & { label: string }) {
  const colors = usePalette();
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={colors.muted}
      className="rounded-xl bg-card px-4 py-3 text-base text-ink dark:bg-card-dark dark:text-ink-dark"
      {...props}
    />
  );
}

/**
 * Campo de monto al estilo Nu o Mercado Pago: los dígitos entran por la derecha como centavos y
 * las comas y el punto se acomodan solos (`typeCents`). El padre recibe el texto formateado
 * ("1,234.56") y lo convierte con `parseMXN` o `moneyValue`.
 */
export function MoneyField({
  value,
  onChange,
  large,
  autoFocus,
  accessibilityLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  large?: boolean;
  autoFocus?: boolean;
  accessibilityLabel?: string;
}) {
  const colors = usePalette();
  return (
    <View className="flex-row items-center rounded-xl bg-card px-4 dark:bg-card-dark">
      <Text importantForAccessibility="no" accessibilityElementsHidden className={`${large ? 'text-4xl' : 'text-base'} font-semibold text-ink2 dark:text-ink2-dark`}>
        $
      </Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(typeCents(t))}
        // El cursor siempre al final: se escribe y se borra desde la derecha, como en las apps de bancos.
        selection={{ start: value.length, end: value.length }}
        keyboardType="number-pad"
        placeholder="0.00"
        placeholderTextColor={colors.muted}
        autoFocus={autoFocus}
        accessibilityLabel={accessibilityLabel ?? 'Monto'}
        className={`flex-1 py-3 pl-1 ${large ? 'text-4xl font-bold' : 'text-base'} text-ink dark:text-ink-dark`}
      />
    </View>
  );
}

/** Convierte el texto del campo de monto a centavos positivos (o null). */
export function moneyValue(text: string): number | null {
  const c = parseMXN(text);
  return c !== null && c > 0 ? c : null;
}

/** Texto para precargar el campo de monto (vacío si es cero). */
export function moneyText(cents: number): string {
  return cents ? formatCentsInput(cents) : '';
}

export interface Option<T extends string> {
  value: T;
  label: string;
  /** Ícono del set estándar que acompaña la etiqueta (solo en Chips). */
  icon?: IconName;
}

/** Control segmentado para pocas opciones: el fondo del seleccionado se desliza como en iOS. */
export function Segmented<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const segment = width > 0 ? (width - SEGMENT_PAD * 2) / options.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(index * segment, spring.snappy));
  }, [index, segment, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} className="flex-row rounded-xl bg-fill p-[3px] dark:bg-fill-dark" accessibilityRole="radiogroup">
      {segment > 0 ? (
        <Animated.View
          pointerEvents="none"
          className="absolute bottom-[3px] left-[3px] top-[3px] rounded-[10px] bg-raised dark:bg-raised-dark"
          style={[{ width: segment, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }, pill]}
        />
      ) : null}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!selected) haptic.select();
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            className="min-h-11 flex-1 items-center justify-center px-1 py-2">
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className={`text-sm ${selected ? 'font-semibold text-ink dark:text-ink-dark' : 'text-ink2 dark:text-ink2-dark'}`}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fila de chips para elegir una opción entre muchas. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  colors,
}: {
  options: Option<T>[];
  value: T | undefined;
  onChange: (v: T) => void;
  colors?: Partial<Record<T, string>>;
}) {
  const palette = usePalette();
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const selected = o.value === value;
        const color = colors?.[o.value];
        return (
          <PressableScale
            key={o.value}
            scaleTo={0.94}
            onPress={() => {
              if (!selected) haptic.select();
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            className={`min-h-11 flex-row items-center gap-1.5 rounded-full px-3.5 py-2 ${selected ? 'bg-brand dark:bg-brand-dark' : 'bg-card dark:bg-card-dark'}`}>
            {color ? <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} /> : null}
            {o.icon ? <Icon name={o.icon} size={14} color={selected ? palette.onBrand : palette.muted} /> : null}
            <Text className={`text-sm ${selected ? 'font-semibold text-on-brand dark:text-on-brand-dark' : 'text-ink dark:text-ink-dark'}`}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function DateField({ value, onChange, minimumDate }: { value: ISODate; onChange: (d: ISODate) => void; minimumDate?: ISODate }) {
  const min = minimumDate ? parseISO(minimumDate) : undefined;
  if (Platform.OS === 'ios') {
    return (
      <View className="flex-row items-center justify-between rounded-xl bg-card px-4 py-2 dark:bg-card-dark">
        <Text className="text-base text-ink dark:text-ink-dark">{formatDate(value)}</Text>
        <DateTimePicker value={parseISO(value)} mode="date" display="compact" locale="es-MX" minimumDate={min} onChange={(_, d) => d && onChange(toISO(d))} />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fecha ${formatDate(value)}`}
      className="rounded-xl bg-card px-4 py-3 dark:bg-card-dark"
      onPress={() => DateTimePickerAndroid.open({ value: parseISO(value), mode: 'date', minimumDate: min, onChange: (_, d) => d && onChange(toISO(d)) })}>
      <Text className="text-base text-ink dark:text-ink-dark">{formatDate(value)}</Text>
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, disabled, tone = 'brand' }: { label: string; onPress: () => void; disabled?: boolean; tone?: 'brand' | 'danger' | 'plain' }) {
  const bg = { brand: 'bg-brand dark:bg-brand-dark', danger: 'bg-danger', plain: 'bg-brand-soft dark:bg-brand-soft-dark' }[tone];
  const fg = { brand: 'text-on-brand dark:text-on-brand-dark', danger: 'text-white', plain: 'text-link dark:text-link-dark' }[tone];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`min-h-[52px] items-center justify-center rounded-[14px] px-4 py-3.5 ${bg} ${disabled ? 'opacity-40' : ''}`}>
      <Text className={`text-[17px] font-semibold ${fg}`}>{label}</Text>
    </PressableScale>
  );
}

export function LinkButton({ label, onPress, tone = 'brand' }: { label: string; onPress: () => void; tone?: 'brand' | 'danger' }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12} className="min-h-11 justify-center">
      <Text className={`text-base font-medium ${tone === 'danger' ? 'text-danger dark:text-danger-dark' : 'text-link dark:text-link-dark'}`}>{label}</Text>
    </Pressable>
  );
}
