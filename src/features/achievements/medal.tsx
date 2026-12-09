import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import type { MedalTier } from '@/domain';
import { toIconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

/** Degradado e ícono de cada medalla. Diseño propio: círculo con brillo y aro, sin marcas de terceros. */
export const MEDAL_COLORS: Record<MedalTier, { gradient: [string, string]; icon: string }> = {
  bronze: { gradient: ['#D69A63', '#8C5A2B'], icon: '#FFFFFF' },
  silver: { gradient: ['#E5E9ED', '#8E99A4'], icon: '#1F2937' },
  gold: { gradient: ['#EAD7AE', '#B89B5E'], icon: '#3B2F14' },
  emerald: { gradient: ['#34D399', '#064E3B'], icon: '#FFFFFF' },
};

/** Medalla redonda. Bloqueada: gris con candado chico, para que no dependa solo del color. */
export function Medal({ tier, icon, unlocked, size = 52 }: { tier: MedalTier; icon: string; unlocked: boolean; size?: number }) {
  const colors = usePalette();
  const c = MEDAL_COLORS[tier];
  return (
    <View style={{ width: size, height: size }}>
      {unlocked ? (
        <LinearGradient
          colors={c.gradient}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={{ flex: 1, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
          <View className="absolute inset-[3px] rounded-full border-2 border-white/40" />
          <Icon name={toIconName(icon)} size={size * 0.42} color={c.icon} />
        </LinearGradient>
      ) : (
        <View className="flex-1 items-center justify-center rounded-full bg-fill dark:bg-fill-dark" style={{ borderRadius: size / 2 }}>
          <Icon name={toIconName(icon)} size={size * 0.42} color={colors.muted} />
          <View className="absolute -bottom-0.5 -right-0.5 h-5 w-5 items-center justify-center rounded-full bg-card dark:bg-card-dark">
            <Icon name="lock.fill" size={11} color={colors.muted} />
          </View>
        </View>
      )}
    </View>
  );
}
