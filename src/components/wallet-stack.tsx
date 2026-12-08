import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CARD_ASPECT_RATIO } from '@/domain';
import { enterCard, layoutSpring } from '@/theme/motion';

import { PaymentCard, type PaymentCardProps } from './payment-card';

/** Lo que asoma de cada tarjeta tapada: nombre, detalle y etiqueta. */
const PEEK = 74;

/**
 * Pila al estilo Wallet de Apple: las tarjetas se enciman y de cada una asoma la franja
 * superior; la última se ve completa. Tocar cualquiera abre su detalle.
 * VoiceOver recorre cada tarjeta como un botón con su descripción completa.
 */
export function WalletStack({ cards }: { cards: PaymentCardProps[] }) {
  const [width, setWidth] = useState(0);
  const height = width / CARD_ASPECT_RATIO;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} className="w-full">
      {width > 0
        ? cards.map((c, i) => (
            <Animated.View key={c.id} entering={enterCard(i)} layout={layoutSpring} style={{ marginTop: i === 0 ? 0 : -(height - PEEK), zIndex: i }}>
              <PaymentCard {...c} />
            </Animated.View>
          ))
        : null}
    </View>
  );
}
