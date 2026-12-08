import { Icon } from '@/components/icon';
import { useEffect, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { dropIndex, moveItem, slotTops, stackHeight } from '@/domain';
import { haptic } from '@/services/haptics';
import { spring } from '@/theme/motion';
import { usePalette } from '@/theme/use-theme-sync';

import { useScrollLock } from './scroll-lock';

/** Tiempo que hay que mantener presionada una fila para levantarla (como en las listas de iOS). */
const LIFT_DELAY_MS = 220;

interface DragState {
  active: SharedValue<string | null>;
  order: SharedValue<string[]>;
  heights: SharedValue<Record<string, number>>;
  startOrder: SharedValue<string[]>;
  startTop: SharedValue<number>;
  dy: SharedValue<number>;
}

function heightsOf(order: readonly string[], heights: Record<string, number>): number[] {
  'worklet';
  return order.map((k) => heights[k] ?? 0);
}

function topOf(key: string, order: readonly string[], heights: Record<string, number>, gap: number): number {
  'worklet';
  const i = order.indexOf(key);
  return i < 0 ? 0 : slotTops(heightsOf(order, heights), gap)[i];
}

interface ItemProps {
  id: string;
  index: number;
  count: number;
  gap: number;
  drag: DragState;
  ready: SharedValue<boolean>;
  label: string;
  onCommit: (order: string[]) => void;
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}

function SortableItem({ id, index, count, gap, drag, ready, label, onCommit, onMove, children }: ItemProps) {
  const lockScroll = useScrollLock();
  const reduced = useReducedMotion();
  const colors = usePalette();
  const lifted = useSharedValue(0);

  const pan = usePanGesture({
    activateAfterLongPress: LIFT_DELAY_MS,
    onActivate: () => {
      'worklet';
      drag.startOrder.set(drag.order.value);
      drag.startTop.set(topOf(id, drag.order.value, drag.heights.value, gap));
      drag.dy.set(0);
      drag.active.set(id);
      lifted.set(withSpring(1, spring.snappy));
      scheduleOnRN(lockScroll, true);
      scheduleOnRN(haptic.lift);
    },
    onUpdate: (e) => {
      'worklet';
      drag.dy.set(e.translationY);
      const start = drag.startOrder.value;
      const from = start.indexOf(id);
      const to = dropIndex(heightsOf(start, drag.heights.value), from, e.translationY, gap);
      const next = moveItem(start, from, to);
      if (next.indexOf(id) !== drag.order.value.indexOf(id)) {
        drag.order.set(next);
        scheduleOnRN(haptic.select);
      }
    },
    onDeactivate: () => {
      'worklet';
      const changed = drag.order.value.join('|') !== drag.startOrder.value.join('|');
      if (changed) scheduleOnRN(onCommit, drag.order.value);
      scheduleOnRN(haptic.drop);
    },
    onFinalize: () => {
      'worklet';
      if (drag.active.value === id) drag.active.set(null);
      lifted.set(withSpring(0, spring.snappy));
      scheduleOnRN(lockScroll, false);
    },
  });

  const style = useAnimatedStyle(() => {
    const isActive = drag.active.value === id;
    const target = topOf(id, drag.order.value, drag.heights.value, gap);
    let top = target;
    if (isActive) top = drag.startTop.value + drag.dy.value;
    else if (ready.value) top = reduced ? withTiming(target, { duration: 0 }) : withSpring(target, spring.smooth);
    return {
      top,
      zIndex: isActive ? 10 : 0,
      transform: [{ scale: 1 + lifted.value * 0.03 }],
      shadowOpacity: lifted.value * 0.18,
    };
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    // Todas las filas se miden en el mismo cuadro. Desde JS, `.value` puede leer una copia vieja y cada
    // `.set` pisaba las alturas de las demás: la lista nunca quedaba lista y se veía vacía.
    // `modify` aplica el cambio en el hilo de UI sobre el valor real, así que ninguna medida se pierde.
    drag.heights.modify((prev) => {
      'worklet';
      return prev[id] === h ? prev : { ...prev, [id]: h };
    });
  };

  // VoiceOver: el arrastre tiene equivalente con acciones "Subir" y "Bajar" (FM-27, RNF-06).
  const actions = [...(index > 0 ? [{ name: 'moveUp', label: 'Subir' }] : []), ...(index < count - 1 ? [{ name: 'moveDown', label: 'Bajar' }] : [])];

  return (
    <GestureDetector gesture={pan}>
      <Animated.View onLayout={onLayout} style={[{ position: 'absolute', left: 0, right: 0, shadowColor: '#000', shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }, style]}>
        <View className="flex-row items-center">
          <View className="flex-1">{children}</View>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={`Reordenar ${label}`}
            accessibilityValue={{ text: `posición ${index + 1} de ${count}` }}
            accessibilityHint="Mantén presionada la fila y arrástrala, o usa las acciones Subir y Bajar."
            accessibilityActions={[...actions, { name: 'increment', label: 'Bajar' }, { name: 'decrement', label: 'Subir' }]}
            onAccessibilityAction={(e) => {
              const name = e.nativeEvent.actionName;
              if ((name === 'moveUp' || name === 'decrement') && index > 0) onMove(index, index - 1);
              if ((name === 'moveDown' || name === 'increment') && index < count - 1) onMove(index, index + 1);
            }}
            className="h-11 w-10 items-center justify-center">
            <Icon name="line.3.horizontal" color={colors.muted} size={18} />
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * Lista que se reordena manteniendo presionada una fila y arrastrándola (FM-27).
 * Las filas se colocan en posición absoluta para que el cambio de orden se anime sin saltos.
 */
export function SortableList<T>({
  data,
  keyOf,
  labelOf,
  renderItem,
  onReorder,
  gap = 0,
}: {
  data: readonly T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  onReorder: (keys: string[]) => void;
  gap?: number;
}) {
  const keys = data.map(keyOf);
  const signature = keys.join('|');
  const drag: DragState = {
    active: useSharedValue<string | null>(null),
    order: useSharedValue(keys),
    heights: useSharedValue<Record<string, number>>({}),
    startOrder: useSharedValue(keys),
    startTop: useSharedValue(0),
    dy: useSharedValue(0),
  };
  const ready = useDerivedValue(() => drag.order.value.every((k) => drag.heights.value[k] !== undefined));

  // El orden que llega de afuera (guardado, restablecido, filas nuevas) manda cuando no se está arrastrando.
  useEffect(() => {
    if (drag.active.value === null) drag.order.set(signature ? signature.split('|') : []);
  }, [signature, drag.active, drag.order]);

  const container = useAnimatedStyle(() => ({
    height: stackHeight(heightsOf(drag.order.value, drag.heights.value), gap),
    opacity: ready.value ? 1 : 0,
  }));

  const move = (from: number, to: number) => {
    const next = moveItem(keys, from, to);
    haptic.select();
    onReorder(next);
  };

  return (
    <Animated.View style={container}>
      {data.map((item, i) => {
        const id = keyOf(item);
        return (
          <SortableItem key={id} id={id} index={i} count={data.length} gap={gap} drag={drag} ready={ready} label={labelOf(item)} onCommit={onReorder} onMove={move}>
            {renderItem(item, i)}
          </SortableItem>
        );
      })}
    </Animated.View>
  );
}
