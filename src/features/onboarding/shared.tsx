import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/screen';

export interface StepProps {
  next: () => void;
}

export function StepIntro({ title, detail }: { title: string; detail: string }) {
  return (
    <View className="gap-1">
      <Text className="text-2xl font-bold text-slate-900 dark:text-slate-50">{title}</Text>
      <Text className="text-base text-slate-600 dark:text-slate-300">{detail}</Text>
    </View>
  );
}

/** Lista de lo que ya se capturó en el paso, con opción de quitar. */
export function AddedList({ items, onRemove }: { items: { id: string; title: string; detail: string }[]; onRemove: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <Card className="gap-2">
      {items.map((it) => (
        <View key={it.id} className="flex-row items-center justify-between">
          <View className="flex-1 pr-2">
            <Text className="text-base font-medium text-slate-900 dark:text-slate-50">{it.title}</Text>
            <Text className="text-sm text-slate-500 dark:text-slate-400">{it.detail}</Text>
          </View>
          <Pressable onPress={() => onRemove(it.id)} accessibilityRole="button" accessibilityLabel={`Quitar ${it.title}`} hitSlop={8}>
            <Text className="text-sm font-medium text-red-600">Quitar</Text>
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

export function SubForm({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3">
      <Text className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</Text>
      {children}
    </Card>
  );
}

/** Selector numérico simple para porcentajes y días. */
export function Stepper({ value, onChange, min, max, step = 1, suffix = '' }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix?: string }) {
  const btn = 'h-10 w-10 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700';
  return (
    <View className="flex-row items-center gap-3" accessibilityRole="adjustable" accessibilityValue={{ now: value, min, max }}>
      <Pressable className={btn} onPress={() => onChange(Math.max(min, value - step))} accessibilityLabel="Menos">
        <Text className="text-xl text-slate-900 dark:text-slate-50">−</Text>
      </Pressable>
      <Text className="min-w-14 text-center text-lg font-semibold text-slate-900 dark:text-slate-50">
        {value}
        {suffix}
      </Text>
      <Pressable className={btn} onPress={() => onChange(Math.min(max, value + step))} accessibilityLabel="Más">
        <Text className="text-xl text-slate-900 dark:text-slate-50">+</Text>
      </Pressable>
    </View>
  );
}
