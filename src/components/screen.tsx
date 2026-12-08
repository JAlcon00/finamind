import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { enterCard, layoutSpring } from '@/theme/motion';

import { ScrollLockProvider } from './scroll-lock';

export function Screen({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas dark:bg-canvas-dark">
      <ScrollLockProvider>
        {(scrollEnabled) => (
          <ScrollView scrollEnabled={scrollEnabled} contentContainerClassName="px-4 pb-32 gap-4" contentInsetAdjustmentBehavior="automatic">
            <View className="flex-row items-start justify-between pt-2">
              <View className="flex-1">
                <Text accessibilityRole="header" className="text-[34px] font-bold leading-[41px] tracking-tight text-ink dark:text-ink-dark">
                  {title}
                </Text>
                {subtitle ? <Text className="mt-0.5 text-sm text-ink2 dark:text-ink2-dark">{subtitle}</Text> : null}
              </View>
              {action}
            </View>
            {children}
          </ScrollView>
        )}
      </ScrollLockProvider>
    </SafeAreaView>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-3xl bg-card p-4 dark:bg-card-dark ${className}`}>{children}</View>;
}

/** Bloque que entra con un leve ascenso escalonado y se acomoda con resorte cuando cambia el layout. */
export function Reveal({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View entering={enterCard(index)} layout={layoutSpring}>
      {children}
    </Animated.View>
  );
}

export function CardTitle({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" className="mb-3 text-[13px] font-semibold text-ink2 dark:text-ink2-dark">
      {children}
    </Text>
  );
}

export function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <Card className="items-center gap-2 py-10">
      <View className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-brand-soft dark:bg-brand-soft-dark">{icon}</View>
      <Text className="text-base font-semibold text-ink dark:text-ink-dark">{title}</Text>
      <Text className="text-center text-sm text-ink2 dark:text-ink2-dark">{detail}</Text>
    </Card>
  );
}
