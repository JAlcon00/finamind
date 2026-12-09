import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { HelpButton } from '@/components/help-button';
import { Icon } from '@/components/icon';
import { Card } from '@/components/screen';
import type { HelpTopic } from '@/features/help/glossary';
import { usePalette } from '@/theme/use-theme-sync';

export interface StepProps {
  next: () => void;
}

export function StepIntro({ title, detail, help }: { title: string; detail: string; help?: HelpTopic }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <Text accessibilityRole="header" className="flex-shrink text-2xl font-bold text-ink dark:text-ink-dark">
          {title}
        </Text>
        {help ? <HelpButton topic={help} size={20} /> : null}
      </View>
      <Text className="text-base text-ink2 dark:text-ink2-dark">{detail}</Text>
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
            <Text className="text-base font-medium text-ink dark:text-ink-dark">{it.title}</Text>
            <Text className="text-sm text-ink2 dark:text-ink2-dark">{it.detail}</Text>
          </View>
          <Pressable onPress={() => onRemove(it.id)} accessibilityRole="button" accessibilityLabel={`Quitar ${it.title}`} hitSlop={12} className="min-h-11 justify-center">
            <Text className="text-sm font-medium text-danger dark:text-danger-dark">Quitar</Text>
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

export function SubForm({ title, children, help }: { title: string; children: ReactNode; help?: HelpTopic }) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-1.5">
        <Text accessibilityRole="header" className="flex-shrink text-sm font-semibold text-ink dark:text-ink-dark">
          {title}
        </Text>
        {help ? <HelpButton topic={help} size={15} /> : null}
      </View>
      {children}
    </Card>
  );
}

/** Selector numérico simple para porcentajes y días. */
export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix = '',
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  label?: string;
}) {
  const colors = usePalette();
  const btn = 'h-10 w-10 items-center justify-center rounded-full bg-fill dark:bg-fill-dark';
  const dec = () => onChange(Math.max(min, value - step));
  const inc = () => onChange(Math.min(max, value + step));
  // FM-23: con VoiceOver es un solo control ajustable (desliza arriba/abajo).
  return (
    <View
      className="flex-row items-center gap-3"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${value}${suffix}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? inc() : dec())}>
      <Pressable className={btn} onPress={dec} accessibilityLabel="Menos">
        <Icon name="minus" size={16} color={colors.text} weight="semibold" />
      </Pressable>
      <Text className="min-w-14 text-center text-lg font-semibold text-ink dark:text-ink-dark">
        {value}
        {suffix}
      </Text>
      <Pressable className={btn} onPress={inc} accessibilityLabel="Más">
        <Icon name="plus" size={16} color={colors.text} weight="semibold" />
      </Pressable>
    </View>
  );
}
