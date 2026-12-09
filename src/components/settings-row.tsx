import { Icon } from '@/components/icon';
import type { IconName } from '@/theme/icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { usePalette } from '@/theme/use-theme-sync';

/** Fila de ajustes al estilo iOS: ícono en un cuadro de color, texto y accesorio (chevron o switch). */
export function SettingsRow({
  icon,
  tint,
  label,
  detail,
  onPress,
  accessory,
  last,
  destructive,
  hint,
}: {
  icon: IconName;
  tint: string;
  label: string;
  detail?: string;
  onPress?: () => void;
  accessory?: ReactNode;
  last?: boolean;
  /** Acción que borra datos: la etiqueta va en rojo. */
  destructive?: boolean;
  /** Lo que pasa al tocarla, para VoiceOver. */
  hint?: string;
}) {
  const colors = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={hint}
      className="min-h-[52px] flex-row items-center gap-3 pl-4 active:bg-fill dark:active:bg-fill-dark">
      <View className="h-8 w-8 items-center justify-center rounded-[9px]" style={{ backgroundColor: tint }}>
        <Icon name={icon} color="#FFFFFF" size={17} weight="semibold" />
      </View>
      <View className={`min-h-[52px] flex-1 flex-row items-center gap-2 py-3 pr-4 ${last ? '' : 'border-b border-line dark:border-line-dark'}`}>
        <View className="flex-1">
          <Text className={`text-[17px] ${destructive ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}>{label}</Text>
          {detail ? <Text className="mt-0.5 text-[13px] text-ink2 dark:text-ink2-dark">{detail}</Text> : null}
        </View>
        {accessory ?? (onPress ? <Icon name="chevron.right" color={colors.muted} size={13} weight="semibold" /> : null)}
      </View>
    </Pressable>
  );
}

export function SettingsGroup({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <View className="gap-1.5">
      {title ? <Text className="px-4 text-[13px] font-semibold text-ink2 dark:text-ink2-dark">{title}</Text> : null}
      <View className="overflow-hidden rounded-3xl bg-card dark:bg-card-dark">{children}</View>
      {footer ? <Text className="px-4 text-[13px] leading-[18px] text-ink2 dark:text-ink2-dark">{footer}</Text> : null}
    </View>
  );
}
