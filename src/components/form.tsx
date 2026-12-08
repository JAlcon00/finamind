import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';

import { formatDate, parseISO, parseMXN, toISO, type ISODate } from '@/domain';
import { usePalette } from '@/theme/use-theme-sync';

/** Contenedor de formularios en hojas modales. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-mineral dark:bg-black">
      <ScrollView contentContainerClassName="gap-4 p-4 pb-10" keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View className="border-t border-slate-200 bg-mineral p-4 pb-8 dark:border-slate-800 dark:bg-black">{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <View className="gap-1">
      <Text className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{label}</Text>
      {children}
      {hint ? <Text className="text-xs text-slate-600 dark:text-slate-400">{hint}</Text> : null}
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
      className="rounded-xl bg-white px-4 py-3 text-base text-slate-900 dark:bg-[#1c1c1e] dark:text-slate-50"
      {...props}
    />
  );
}

/** Campo de monto: guarda el texto tal cual y el padre lo convierte con `parseMXN`. */
export function MoneyField({ value, onChange, large, autoFocus, accessibilityLabel }: { value: string; onChange: (v: string) => void; large?: boolean; autoFocus?: boolean; accessibilityLabel?: string }) {
  const colors = usePalette();
  return (
    <View className="flex-row items-center rounded-xl bg-white px-4 dark:bg-[#1c1c1e]">
      <Text importantForAccessibility="no" accessibilityElementsHidden className={`${large ? 'text-4xl' : 'text-base'} font-semibold text-slate-500 dark:text-slate-400`}>$</Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9.,]/g, ''))}
        keyboardType="decimal-pad"
        placeholder="0.00"
        placeholderTextColor={colors.muted}
        autoFocus={autoFocus}
        accessibilityLabel={accessibilityLabel ?? 'Monto'}
        className={`flex-1 py-3 pl-1 ${large ? 'text-4xl font-bold' : 'text-base'} tabular-nums text-slate-900 dark:text-slate-50`}
      />
    </View>
  );
}

/** Convierte el texto del campo de monto a centavos positivos (o null). */
export function moneyValue(text: string): number | null {
  const c = parseMXN(text);
  return c !== null && c > 0 ? c : null;
}

export function moneyText(cents: number): string {
  return (cents / 100).toFixed(2);
}

export interface Option<T extends string> {
  value: T;
  label: string;
}

/** Control segmentado para pocas opciones. */
export function Segmented<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <View className="flex-row rounded-xl bg-slate-200 p-1 dark:bg-slate-800" accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            className={`min-h-11 flex-1 items-center justify-center rounded-lg px-1 py-2 ${selected ? 'bg-white dark:bg-slate-600' : ''}`}>
            <Text numberOfLines={1} className={`text-sm ${selected ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fila de chips para elegir una opción entre muchas. */
export function Chips<T extends string>({ options, value, onChange, colors }: { options: Option<T>[]; value: T | undefined; onChange: (v: T) => void; colors?: Partial<Record<T, string>> }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((o) => {
        const selected = o.value === value;
        const color = colors?.[o.value];
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            className={`min-h-11 flex-row items-center gap-1 rounded-full border px-3 py-2 ${selected ? 'border-brand bg-brand dark:border-brand-dark dark:bg-brand-dark' : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-[#1c1c1e]'}`}>
            {color ? <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} /> : null}
            <Text className={`text-sm ${selected ? 'font-semibold text-white dark:text-brand-ink' : 'text-slate-700 dark:text-slate-200'}`}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function DateField({ value, onChange, minimumDate }: { value: ISODate; onChange: (d: ISODate) => void; minimumDate?: ISODate }) {
  const min = minimumDate ? parseISO(minimumDate) : undefined;
  if (Platform.OS === 'ios') {
    return (
      <View className="flex-row items-center justify-between rounded-xl bg-white px-4 py-2 dark:bg-[#1c1c1e]">
        <Text className="text-base text-slate-900 dark:text-slate-50">{formatDate(value)}</Text>
        <DateTimePicker value={parseISO(value)} mode="date" display="compact" locale="es-MX" minimumDate={min} onChange={(_, d) => d && onChange(toISO(d))} />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fecha ${formatDate(value)}`}
      className="rounded-xl bg-white px-4 py-3 dark:bg-[#1c1c1e]"
      onPress={() => DateTimePickerAndroid.open({ value: parseISO(value), mode: 'date', minimumDate: min, onChange: (_, d) => d && onChange(toISO(d)) })}>
      <Text className="text-base text-slate-900 dark:text-slate-50">{formatDate(value)}</Text>
    </Pressable>
  );
}

export function PrimaryButton({ label, onPress, disabled, tone = 'brand' }: { label: string; onPress: () => void; disabled?: boolean; tone?: 'brand' | 'danger' | 'plain' }) {
  const bg = { brand: 'bg-brand dark:bg-brand-dark', danger: 'bg-red-600', plain: 'bg-slate-200 dark:bg-slate-800' }[tone];
  const fg = { brand: 'text-white dark:text-brand-ink', danger: 'text-white', plain: 'text-slate-900 dark:text-slate-50' }[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`items-center rounded-xl py-4 ${bg} ${disabled ? 'opacity-40' : 'active:opacity-80'}`}>
      <Text className={`text-base font-semibold ${fg}`}>{label}</Text>
    </Pressable>
  );
}

export function LinkButton({ label, onPress, tone = 'brand' }: { label: string; onPress: () => void; tone?: 'brand' | 'danger' }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12} className="min-h-11 justify-center">
      <Text className={`text-base font-medium ${tone === 'danger' ? 'text-red-700 dark:text-red-400' : 'text-brand dark:text-brand-dark'}`}>{label}</Text>
    </Pressable>
  );
}
