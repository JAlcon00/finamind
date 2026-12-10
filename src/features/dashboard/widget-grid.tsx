import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  measure,
  scrollTo,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  FadeIn,
  FadeInDown,
  ZoomIn,
  ZoomOut,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { useScrollHost, useScrollLock, type ScrollHost } from '@/components/scroll-lock';
import {
  dragOrder,
  moveCard,
  nextSize,
  packWidgets,
  placementOf,
  reorderWidgets,
  resizeWidget,
  sizeFromSpan,
  toggleCard,
  WIDGET_SIZE_LABEL,
  WIDGET_SIZES,
  WIDGET_SPAN,
  type DashboardCardKey,
  type DashboardLayout,
  type WidgetSize,
} from '@/domain';
import { announce } from '@/services/a11y';
import { haptic } from '@/services/haptics';
import { exitFade, spring } from '@/theme/motion';

import { WidgetBoxProvider, WidgetTextScale } from './widget-kit';
import { usePalette } from '@/theme/use-theme-sync';

/** Espacio entre widgets, igual al de las tarjetas del resto de la app. */
const GAP = 12;
/** Mantener presionado para levantar un widget (y entrar a editar si no lo estabas). */
const LIFT_DELAY_MS = 350;
/** Cuánto gira cada widget al temblar: los grandes menos, como en iOS. */
const WIGGLE_DEG: Record<WidgetSize, number> = { s: 1.6, m: 0.9, l: 0.6 };
/** Zona junto al borde de la pantalla donde un widget arrastrado empieza a desplazarla. */
const EDGE = 90;
/** Puntos por cuadro al desplazar con el dedo pegado al borde (≈ 840 pt/s a 60 Hz). */
const MAX_SCROLL_STEP = 14;

type Update = (fn: (layout: DashboardLayout) => DashboardLayout) => void;

interface Shared {
  order: SharedValue<string[]>;
  sizes: SharedValue<Record<string, WidgetSize>>;
  /** Ancho de una celda más el espacio entre celdas. */
  unit: SharedValue<number>;
  active: SharedValue<string | null>;
  editing: SharedValue<boolean>;
  start: SharedValue<{ left: number; top: number; cx: number; cy: number; order: string[] }>;
  offset: SharedValue<{ x: number; y: number }>;
  /** Dedo en coordenadas de la ventana, para saber si está junto al borde. */
  fingerY: SharedValue<number>;
  /** Desplazamiento de la pantalla al levantar el widget. */
  scrollStart: SharedValue<number>;
  host: ScrollHost | null;
}

/** Cuánto se ha desplazado la pantalla desde que levantaste el widget. */
function scrolledSince(shared: Shared): number {
  'worklet';
  return shared.host ? shared.host.offset.value - shared.scrollStart.value : 0;
}

/** Mueve los demás widgets según dónde quedó el arrastrado (dedo + lo que se desplazó la pantalla). */
function followDrag(shared: Shared, id: string): boolean {
  'worklet';
  const u = shared.unit.value || 1;
  const s = shared.start.value;
  const dy = shared.offset.value.y + scrolledSince(shared);
  const next = dragOrder(shared.order.value, shared.sizes.value, id, s.cx + shared.offset.value.x / u, s.cy + dy / u);
  if (next.join('|') === shared.order.value.join('|')) return false;
  shared.order.set(next);
  return true;
}

/** Velocidad de desplazamiento: crece mientras más cerca del borde esté el dedo (negativa = hacia arriba). */
function edgeSpeed(fingerY: number, top: number, height: number): number {
  'worklet';
  const fromTop = fingerY - top;
  const fromBottom = top + height - fingerY;
  if (fromTop < EDGE) return -MAX_SCROLL_STEP * Math.min(1, (EDGE - fromTop) / EDGE);
  if (fromBottom < EDGE) return MAX_SCROLL_STEP * Math.min(1, (EDGE - fromBottom) / EDGE);
  return 0;
}

function frameOf(id: string, order: string[], sizes: Record<string, WidgetSize>, unit: number) {
  'worklet';
  const p = placementOf(packWidgets(order, sizes), id);
  if (!p) return null;
  return { left: p.col * unit, top: p.row * unit, width: p.w * unit - GAP, height: p.h * unit - GAP, p };
}

interface ItemProps {
  id: DashboardCardKey;
  size: WidgetSize;
  label: string;
  index: number;
  count: number;
  editing: boolean;
  shared: Shared;
  update: Update;
  onEnterEdit: () => void;
  /** Ancho de la cuadrícula: con él se sabe el tamaño real del widget. */
  gridWidth: number;
  children: ReactNode;
}

function useWiggle(editing: boolean, index: number) {
  const reduced = useReducedMotion();
  const wiggle = useSharedValue(0);
  useEffect(() => {
    if (editing && !reduced) {
      const beat = withSequence(withTiming(1, { duration: 130 }), withTiming(-1, { duration: 130 }));
      wiggle.set(withDelay((index % 3) * 70, withRepeat(beat, -1, true)));
    } else {
      wiggle.set(withTiming(0, { duration: 120 }));
    }
  }, [editing, reduced, index, wiggle]);
  return { wiggle, reduced };
}

function ResizeHandle({ id, label, size, shared, update }: { id: DashboardCardKey; label: string; size: WidgetSize; shared: Shared; update: Update }) {
  const colors = usePalette();
  const lockScroll = useScrollLock();
  const span = useSharedValue({ w: 1, h: 1, size: 's' as WidgetSize });

  const resize = (next: WidgetSize) => update((l) => resizeWidget(l, id, next));

  const pan = usePanGesture({
    minDistance: 4,
    onActivate: () => {
      'worklet';
      const f = frameOf(id, shared.order.value, shared.sizes.value, shared.unit.value);
      span.set({ w: f?.p.w ?? 1, h: f?.p.h ?? 1, size: shared.sizes.value[id] ?? 's' });
      scheduleOnRN(lockScroll, true);
      scheduleOnRN(haptic.lift);
    },
    onUpdate: (e) => {
      'worklet';
      const u = shared.unit.value || 1;
      const next = sizeFromSpan(span.value.w + e.translationX / u, span.value.h + e.translationY / u);
      if (next !== span.value.size) {
        span.set({ ...span.value, size: next });
        scheduleOnRN(resize, next);
        scheduleOnRN(haptic.select);
      }
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(lockScroll, false);
      scheduleOnRN(haptic.drop);
    },
  });

  const cycle = () => {
    const next = nextSize(size);
    haptic.select();
    resize(next);
    announce(`${label}: tamaño ${WIDGET_SIZE_LABEL[next]}`);
  };

  return (
    <GestureDetector gesture={pan}>
      <Animated.View entering={ZoomIn.duration(160)} exiting={ZoomOut.duration(120)} style={{ position: 'absolute', right: 4, bottom: 4 }}>
        <Pressable
          onPress={cycle}
          accessibilityRole="button"
          accessibilityLabel={`Cambiar tamaño de ${label}`}
          accessibilityValue={{ text: WIDGET_SIZE_LABEL[size] }}
          accessibilityHint="Toca para pasar a pequeño, mediano o grande. También puedes arrastrar la esquina."
          className="h-11 w-11 items-center justify-center">
          <View
            className="h-8 w-8 items-center justify-center rounded-full bg-brand dark:bg-brand-dark"
            style={{ shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
            <Icon name="arrow.up.left.and.arrow.down.right" color={colors.onBrand} size={14} weight="bold" />
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

function RemoveBadge({ id, label, update }: { id: DashboardCardKey; label: string; update: Update }) {
  const colors = usePalette();
  return (
    <Animated.View entering={ZoomIn.duration(160)} exiting={ZoomOut.duration(120)} style={{ position: 'absolute', left: 4, top: 4 }}>
      <Pressable
        onPress={() => {
          haptic.warning();
          update((l) => toggleCard(l, id));
          announce(`${label} quitado. Puedes volver a agregarlo abajo.`);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Quitar ${label}`}
        className="h-11 w-11 items-center justify-center">
        <View
          className="h-7 w-7 items-center justify-center rounded-full bg-card dark:bg-card-dark"
          style={{ shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
          <Icon name="minus.circle.fill" color={colors.muted} size={26} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Al abrir Inicio los widgets entran escalonados; uno que agregas después entra solo. */
const enterWidget = (index: number) =>
  FadeInDown.delay(Math.min(index, 8) * 55)
    .springify()
    .damping(18)
    .stiffness(170);

function GridItem({ id, size, label, index, count, editing, shared, update, onEnterEdit, gridWidth, children }: ItemProps) {
  const lockScroll = useScrollLock();
  const { wiggle, reduced } = useWiggle(editing, index);
  const lifted = useSharedValue(0);
  const placed = useSharedValue(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    // El primer cuadro se coloca directo; después, cada cambio de lugar o tamaño se anima.
    const t = setTimeout(() => {
      placed.set(true);
      setSettled(true);
    }, 60);
    return () => clearTimeout(t);
  }, [placed]);

  const unit = (gridWidth + GAP) / 2;
  const box = { size, width: WIDGET_SPAN[size].w * unit - GAP, height: WIDGET_SPAN[size].h * unit - GAP };

  const commitOrder = (order: string[]) => update((l) => reorderWidgets(l, order));

  const pan = usePanGesture({
    activateAfterLongPress: LIFT_DELAY_MS,
    onActivate: () => {
      'worklet';
      const f = frameOf(id, shared.order.value, shared.sizes.value, shared.unit.value);
      if (!f) return;
      shared.start.set({ left: f.left, top: f.top, cx: f.p.col + f.p.w / 2, cy: f.p.row + f.p.h / 2, order: shared.order.value });
      shared.offset.set({ x: 0, y: 0 });
      shared.scrollStart.set(shared.host ? shared.host.offset.value : 0);
      shared.active.set(id);
      lifted.set(withSpring(1, spring.snappy));
      scheduleOnRN(lockScroll, true);
      scheduleOnRN(haptic.lift);
      if (!shared.editing.value) scheduleOnRN(onEnterEdit);
    },
    onUpdate: (e) => {
      'worklet';
      if (shared.active.value !== id) return;
      shared.offset.set({ x: e.translationX, y: e.translationY });
      shared.fingerY.set(e.absoluteY);
      if (followDrag(shared, id)) scheduleOnRN(haptic.select);
    },
    onDeactivate: () => {
      'worklet';
      if (shared.active.value !== id) return;
      if (shared.order.value.join('|') !== shared.start.value.order.join('|')) scheduleOnRN(commitOrder, shared.order.value);
      scheduleOnRN(haptic.drop);
    },
    onFinalize: () => {
      'worklet';
      if (shared.active.value === id) shared.active.set(null);
      lifted.set(withSpring(0, spring.snappy));
      scheduleOnRN(lockScroll, false);
    },
  });

  const frame = useAnimatedStyle(() => {
    const f = frameOf(id, shared.order.value, shared.sizes.value, shared.unit.value);
    if (!f) return { opacity: 0 };
    const isActive = shared.active.value === id;
    const animate = (v: number) => (placed.value && !reduced ? withSpring(v, spring.smooth) : v);
    return {
      opacity: 1,
      left: isActive ? shared.start.value.left + shared.offset.value.x : animate(f.left),
      top: isActive ? shared.start.value.top + shared.offset.value.y + scrolledSince(shared) : animate(f.top),
      width: animate(f.width),
      height: animate(f.height),
      zIndex: isActive ? 10 : 0,
      shadowOpacity: 0.06 + lifted.value * 0.16,
      transform: [{ scale: 1 + lifted.value * 0.04 }, { rotateZ: `${isActive ? 0 : wiggle.value * WIGGLE_DEG[size]}deg` }],
    };
  });

  // VoiceOver: todo lo que hace el arrastre y la esquina tiene una acción equivalente (RNF-06).
  const actions = [
    ...(index > 0 ? [{ name: 'before', label: 'Mover antes' }] : []),
    ...(index < count - 1 ? [{ name: 'after', label: 'Mover después' }] : []),
    ...WIDGET_SIZES.filter((s) => s !== size).map((s) => ({ name: `size_${s}`, label: `Hacer ${WIDGET_SIZE_LABEL[s]}` })),
    { name: 'remove', label: 'Quitar' },
  ];
  const onAction = (name: string) => {
    if (name === 'before' || name === 'after') {
      update((l) => moveCard(l, id, name === 'before' ? -1 : 1));
      announce(`${label}: posición ${index + (name === 'before' ? 0 : 2)} de ${count}`);
    } else if (name.startsWith('size_')) {
      const s = name.slice(5) as WidgetSize;
      update((l) => resizeWidget(l, id, s));
      announce(`${label}: tamaño ${WIDGET_SIZE_LABEL[s]}`);
    } else if (name === 'remove') {
      update((l) => toggleCard(l, id));
      announce(`${label} quitado`);
    }
  };

  return (
    <GestureDetector gesture={pan}>
      <Animated.View exiting={exitFade} style={[{ position: 'absolute', shadowColor: '#000', shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, borderRadius: 22 }, frame]}>
        <View
          accessible={editing}
          accessibilityLabel={editing ? `${label}, widget ${WIDGET_SIZE_LABEL[size]}` : undefined}
          accessibilityValue={editing ? { text: `posición ${index + 1} de ${count}` } : undefined}
          accessibilityHint={editing ? 'Mantén presionado y arrastra para moverlo, o usa las acciones para mover, cambiar tamaño o quitar.' : undefined}
          accessibilityActions={editing ? actions : undefined}
          onAccessibilityAction={(e) => onAction(e.nativeEvent.actionName)}
          // En edición, tocar un widget no sale del modo (solo tocar fuera de ellos).
          onStartShouldSetResponder={() => editing}
          className="flex-1 overflow-hidden rounded-[22px]">
          <Animated.View entering={enterWidget(index)} pointerEvents={editing ? 'none' : 'auto'} className="flex-1">
            {/* Al cambiar de tamaño, el contenido nuevo aparece con un fundido mientras el marco se estira. */}
            <Animated.View key={size} entering={settled ? FadeIn.duration(260) : undefined} className="flex-1">
              <WidgetBoxProvider value={box}>
                <WidgetTextScale>{children}</WidgetTextScale>
              </WidgetBoxProvider>
            </Animated.View>
          </Animated.View>
        </View>
        {editing ? <RemoveBadge id={id} label={label} update={update} /> : null}
        {editing ? <ResizeHandle id={id} label={label} size={size} shared={shared} update={update} /> : null}
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * FM-28: Inicio como cuadrícula de widgets de 2 columnas al estilo de iOS.
 * - Mantén presionado un widget: entras a editar (tiemblan) y lo puedes arrastrar a otro lugar.
 * - En modo edición: "−" lo quita y la esquina lo cambia de tamaño (toca o arrastra).
 * Los widgets se colocan en posición absoluta calculada por el dominio, así que no hace falta medir
 * cada uno (evita el problema de mediciones dentro del ScrollView que corrigió el PR 12).
 */
export function WidgetGrid({
  layout,
  editing,
  update,
  onEnterEdit,
  labelOf,
  render,
}: {
  layout: DashboardLayout;
  editing: boolean;
  update: Update;
  onEnterEdit: () => void;
  labelOf: (k: DashboardCardKey) => string;
  render: (k: DashboardCardKey, size: WidgetSize) => ReactNode;
}) {
  const visible = layout.order.filter((k) => !layout.hidden.includes(k));
  const signature = visible.join('|');
  const [width, setWidth] = useState(0);
  const shared: Shared = {
    order: useSharedValue<string[]>(visible),
    sizes: useSharedValue<Record<string, WidgetSize>>(layout.sizes),
    unit: useSharedValue(0),
    active: useSharedValue<string | null>(null),
    editing: useSharedValue(editing),
    start: useSharedValue({ left: 0, top: 0, cx: 0, cy: 0, order: [] as string[] }),
    offset: useSharedValue({ x: 0, y: 0 }),
    fingerY: useSharedValue(0),
    scrollStart: useSharedValue(0),
    host: useScrollHost(),
  };

  // Al llevar un widget al borde de arriba o de abajo, la pantalla se desplaza con él.
  useFrameCallback(() => {
    const id = shared.active.value;
    const host = shared.host;
    if (id === null || !host) return;
    const view = measure(host.ref);
    if (!view) return;
    const speed = edgeSpeed(shared.fingerY.value, view.pageY, view.height);
    if (speed === 0) return;
    const max = Math.max(0, host.contentHeight.value - view.height);
    const from = host.offset.value;
    const to = Math.min(max, Math.max(0, from + speed));
    if (to === from) return;
    scrollTo(host.ref, 0, to, false);
    // El offset se actualiza con el evento de scroll; lo adelantamos para que el widget no se quede atrás.
    host.offset.set(to);
    if (followDrag(shared, id)) scheduleOnRN(haptic.select);
  });

  // Lo guardado manda cuando no se está arrastrando (restablecer, quitar, agregar, VoiceOver).
  useEffect(() => {
    if (shared.active.value === null) shared.order.set(signature ? signature.split('|') : []);
  }, [signature, shared.active, shared.order]);
  useEffect(() => shared.sizes.set({ ...layout.sizes }), [layout.sizes, shared.sizes]);
  useEffect(() => shared.editing.set(editing), [editing, shared.editing]);
  useEffect(() => shared.unit.set((width + GAP) / 2), [width, shared.unit]);

  const container = useAnimatedStyle(() => {
    const rows = packWidgets(shared.order.value, shared.sizes.value).rows;
    return { height: rows ? rows * shared.unit.value - GAP : 0 };
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  return (
    <View onLayout={onLayout}>
      <Animated.View style={container}>
        {width > 0
          ? visible.map((k, i) => (
              <GridItem
                key={k}
                id={k}
                size={layout.sizes[k]}
                label={labelOf(k)}
                index={i}
                count={visible.length}
                editing={editing}
                shared={shared}
                update={update}
                onEnterEdit={onEnterEdit}
                gridWidth={width}>
                {render(k, layout.sizes[k])}
              </GridItem>
            ))
          : null}
      </Animated.View>
    </View>
  );
}
