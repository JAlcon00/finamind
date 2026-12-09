import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { HELP, type HelpTopic } from '@/features/help/glossary';
import { haptic } from '@/services/haptics';
import { type IconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

import { Icon } from './icon';
import { PressableScale } from './pressable-scale';

/**
 * Botón "?" junto a una palabra o sección: abre una hoja con qué significa, por qué importa,
 * un consejo y un ejemplo. El texto sale de `src/features/help/glossary.ts`, el mismo de
 * Ajustes › ¿Qué significa?, para no escribir dos veces lo mismo.
 *
 * `tone` permite usarlo sobre fondos de color (la tarjeta verde de Inicio).
 */
export function HelpButton({ topic, size = 16, tone }: { topic: HelpTopic; size?: number; tone?: string }) {
  const colors = usePalette();
  const [open, setOpen] = useState(false);
  const entry = HELP[topic];
  return (
    <>
      <Pressable
        onPress={() => {
          haptic.select();
          setOpen(true);
        }}
        hitSlop={14}
        accessibilityRole="button"
        accessibilityLabel={`¿Qué es ${entry.term}?`}
        accessibilityHint="Abre una explicación corta"
        className="items-center justify-center rounded-full active:opacity-50">
        <Icon name="questionmark.circle" size={size} color={tone ?? colors.muted} />
      </Pressable>
      <HelpSheet topic={topic} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Section({ icon, title, tint, children }: { icon: IconName; title: string; tint: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-1.5">
        <Icon name={icon} size={14} color={tint} />
        <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase tracking-wide" style={{ color: tint }}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** Hoja que sube desde abajo con la explicación de un término. */
export function HelpSheet({ topic, visible, onClose }: { topic: HelpTopic; visible: boolean; onClose: () => void }) {
  const colors = usePalette();
  const insets = useSafeAreaInsets();
  const entry: { term: string; meaning: string; why?: string; tip?: string; example?: string } = HELP[topic];
  const seeAll = () => {
    onClose();
    router.push('/glosario');
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar explicación" className="absolute inset-0 bg-black/40" />
        <Animated.View
          entering={SlideInDown.springify().damping(20)}
          accessibilityViewIsModal
          className="max-h-[80%] rounded-t-3xl bg-card dark:bg-card-dark"
          style={{ paddingBottom: insets.bottom + 16 }}>
          <View className="items-center pt-2">
            <View className="h-1.5 w-10 rounded-full bg-line dark:bg-line-dark" />
          </View>
          <ScrollView contentContainerClassName="gap-4 px-5 pt-3 pb-2">
            <Text accessibilityRole="header" className="text-2xl font-bold text-ink dark:text-ink-dark">
              {entry.term}
            </Text>
            <Text className="text-[17px] leading-6 text-ink dark:text-ink-dark">{entry.meaning}</Text>
            {entry.why ? (
              <Section icon="info.circle.fill" title="¿Por qué importa?" tint={colors.petroleo}>
                <Text className="text-base leading-6 text-ink dark:text-ink-dark">{entry.why}</Text>
              </Section>
            ) : null}
            {entry.tip ? (
              <View className="rounded-2xl bg-brand-soft p-3 dark:bg-brand-soft-dark">
                <Section icon="lightbulb.fill" title="Consejo" tint={colors.brand}>
                  <Text className="text-base leading-6 text-ink dark:text-ink-dark">{entry.tip}</Text>
                </Section>
              </View>
            ) : null}
            {entry.example ? (
              <View className="rounded-2xl bg-fill px-3 py-2 dark:bg-fill-dark">
                <Text className="text-sm text-ink2 dark:text-ink2-dark">Ejemplo: {entry.example}</Text>
              </View>
            ) : null}
          </ScrollView>
          <View className="gap-1 px-5 pt-2">
            <PressableScale onPress={onClose} accessibilityRole="button" className="min-h-12 items-center justify-center rounded-2xl bg-brand dark:bg-brand-dark">
              <Text className="text-[17px] font-semibold text-on-brand dark:text-on-brand-dark">Entendido</Text>
            </PressableScale>
            <Pressable onPress={seeAll} accessibilityRole="link" className="min-h-11 items-center justify-center active:opacity-50">
              <Text className="text-[15px] font-medium text-brand dark:text-brand-dark">Ver todas las palabras</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
