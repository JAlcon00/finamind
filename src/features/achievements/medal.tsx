import { View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { BADGE, SYMBOL } from '@/components/brand';
import { Icon } from '@/components/icon';
import type { MedalTier } from '@/domain';
import { toIconName } from '@/theme/icons';
import { usePalette } from '@/theme/use-theme-sync';

/**
 * Colores de cada medalla, copiados de la identidad (assets de Medallas): la misma forma del ícono
 * con el monograma acuñado en metal. `gradient` va de la luz a la sombra; `ink` es el acuñado y el aro.
 */
export const MEDAL_COLORS: Record<MedalTier, { gradient: [string, string]; ink: string }> = {
  bronze: { gradient: ['#E9BC93', '#B9784A'], ink: '#6E4123' },
  silver: { gradient: ['#F3F5F7', '#B4BDC6'], ink: '#4E5964' },
  gold: { gradient: ['#F6E3A8', '#CFA349'], ink: '#6B4E12' },
  emerald: { gradient: ['#C9F7DA', '#22C55E'], ink: '#0F5132' },
};

/**
 * Medalla con la forma del ícono de FinaMind. El logro concreto se muestra con su ícono en una ficha chica
 * en la esquina, no dentro de la medalla. Bloqueada: gris con candado, para que no dependa solo del color.
 */
export function Medal({ tier, icon, unlocked, size = 52 }: { tier: MedalTier; icon: string; unlocked: boolean; size?: number }) {
  const colors = usePalette();
  const c = MEDAL_COLORS[tier];
  const id = `medal-${tier}`;
  const chip = Math.max(18, Math.round(size * 0.42));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 1024 1024" accessible={false}>
        {unlocked ? (
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0" stopColor={c.gradient[0]} />
              <Stop offset="1" stopColor={c.gradient[1]} />
            </LinearGradient>
          </Defs>
        ) : null}
        <Path d={BADGE} fill={unlocked ? `url(#${id})` : colors.fill} />
        {unlocked ? <Path d={BADGE} transform="translate(64 64) scale(.875)" fill="none" stroke={c.ink} strokeOpacity={0.35} strokeWidth={10} /> : null}
        <G transform="translate(512 512) scale(0.92499) translate(-518 -589.94)">
          <Path d={SYMBOL} fill={unlocked ? c.ink : colors.muted} fillOpacity={unlocked ? 1 : 0.45} />
        </G>
      </Svg>
      <View
        className="absolute items-center justify-center rounded-full bg-card dark:bg-card-dark"
        style={{ width: chip, height: chip, right: -chip * 0.25, bottom: -chip * 0.25 }}>
        <Icon name={unlocked ? toIconName(icon) : 'lock.fill'} size={Math.round(chip * 0.58)} color={unlocked ? c.ink : colors.muted} />
      </View>
    </View>
  );
}
