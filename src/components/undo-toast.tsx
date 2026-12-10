import { Icon } from '@/components/icon';
import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/services/haptics';
import { useToast } from '@/state/toast-store';

const VISIBLE_MS = 5000;

/** Aviso flotante sobre la barra de pestañas con acción "Deshacer" (u otra, como "Ver") durante 5 s (docs/DISENO.md). */
export function UndoToast() {
  const toast = useToast((t) => t.toast);
  const dismiss = useToast((t) => t.dismiss);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    AccessibilityInfo.announceForAccessibility(toast.undo ? `${toast.message}. Puedes deshacer.` : toast.message);
    const id = toast.id;
    const timer = setTimeout(() => dismiss(id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);

  if (!toast) return null;
  return (
    <View pointerEvents="box-none" className="absolute left-0 right-0 items-center px-4" style={{ bottom: insets.bottom + 64 }}>
      <Animated.View
        key={toast.id}
        entering={FadeInDown.springify().damping(18)}
        exiting={FadeOutDown.duration(160)}
        accessibilityLiveRegion="polite"
        className="w-full max-w-[440px] flex-row items-center gap-3 rounded-2xl bg-[#1C1C1E] py-2 pl-4 pr-2 dark:bg-[#3A3A3C]"
        style={{ shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
        <Icon name={toast.icon ?? 'checkmark.circle.fill'} color={toast.icon ? '#BEF264' : '#86EFAC'} size={18} />
        <Text className="flex-1 text-[15px] text-white">{toast.message}</Text>
        {toast.undo ? (
          <Pressable
            onPress={async () => {
              dismiss(toast.id);
              haptic.success();
              await toast.undo?.();
            }}
            accessibilityRole="button"
            className="min-h-11 justify-center rounded-xl px-3 active:bg-white/10">
            <Text className="text-[15px] font-semibold text-[#6EE7B7]">Deshacer</Text>
          </Pressable>
        ) : toast.action ? (
          <Pressable
            onPress={async () => {
              dismiss(toast.id);
              await toast.action?.run();
            }}
            accessibilityRole="button"
            className="min-h-11 justify-center rounded-xl px-3 active:bg-white/10">
            <Text className="text-[15px] font-semibold text-[#6EE7B7]">{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
