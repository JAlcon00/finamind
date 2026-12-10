import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import Animated, { useAnimatedRef, useScrollOffset, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { HelpTopic } from '@/features/help/glossary';
import { enterCard, layoutSpring } from '@/theme/motion';

import { HelpButton } from './help-button';

import { ScrollHostContext, ScrollLockProvider, type ScrollHost } from './scroll-lock';

const CONTENT = { paddingHorizontal: 16, paddingBottom: 128, gap: 16 };

/**
 * Pantalla con título grande y contenido desplazable.
 * `onPressBackground`: tocar cualquier parte vacía de la pantalla (por ejemplo, para salir del modo edición de Inicio).
 */
export function Screen({
  title,
  subtitle,
  action,
  onPressBackground,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  onPressBackground?: () => void;
  children: ReactNode;
}) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const host: ScrollHost = { ref, offset: useScrollOffset(ref), contentHeight: useSharedValue(0) };
  const content = (
    <>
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
    </>
  );
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas dark:bg-canvas-dark">
      <ScrollHostContext.Provider value={host}>
        <ScrollLockProvider>
          {(scrollEnabled) => (
            <Animated.ScrollView
              ref={ref}
              scrollEnabled={scrollEnabled}
              onContentSizeChange={(_, h) => host.contentHeight.set(h)}
              // Animated.ScrollView no pasa por NativeWind: estilos directos (px-4 pb-32 gap-4).
              contentContainerStyle={onPressBackground ? { flexGrow: 1 } : CONTENT}
              contentInsetAdjustmentBehavior="automatic">
              {onPressBackground ? (
                <Pressable onPress={onPressBackground} accessible={false} className="flex-grow gap-4 px-4 pb-32">
                  {content}
                </Pressable>
              ) : (
                content
              )}
            </Animated.ScrollView>
          )}
        </ScrollLockProvider>
      </ScrollHostContext.Provider>
    </SafeAreaView>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-2xl bg-card p-4 dark:bg-card-dark ${className}`}>{children}</View>;
}

/** Bloque que entra con un leve ascenso escalonado y se acomoda con resorte cuando cambia el layout. */
export function Reveal({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View entering={enterCard(index)} layout={layoutSpring}>
      {children}
    </Animated.View>
  );
}

/** Título de tarjeta. `help` agrega un "?" que explica la sección (src/features/help/glossary.ts). */
export function CardTitle({ children, help }: { children: ReactNode; help?: HelpTopic }) {
  const title = (
    <Text accessibilityRole="header" className={`${help ? 'flex-shrink' : 'mb-3'} text-[13px] font-semibold text-ink2 dark:text-ink2-dark`}>
      {children}
    </Text>
  );
  if (!help) return title;
  return (
    <View className="mb-3 flex-row items-center gap-1.5">
      {title}
      <HelpButton topic={help} size={15} />
    </View>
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
