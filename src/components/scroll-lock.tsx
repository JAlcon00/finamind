import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type Animated from 'react-native-reanimated';
import type { AnimatedRef, SharedValue } from 'react-native-reanimated';

/** Mientras arrastras una fila, la pantalla no debe desplazarse (FM-27). */
const ScrollLockContext = createContext<(locked: boolean) => void>(() => undefined);

export function useScrollLock() {
  return useContext(ScrollLockContext);
}

/** Da a los hijos un candado de scroll y entrega `scrollEnabled` al ScrollView que los contiene. */
export function ScrollLockProvider({ children }: { children: (scrollEnabled: boolean) => ReactNode }) {
  const [locked, setLocked] = useState(false);
  const value = useMemo(() => setLocked, []);
  return <ScrollLockContext.Provider value={value}>{children(!locked)}</ScrollLockContext.Provider>;
}

/**
 * FM-28: lo que necesita un arrastre para desplazar la pantalla cuando llevas algo al borde
 * (como al mover íconos en el iPhone): el ScrollView, cuánto se ha desplazado y el alto de su contenido.
 */
export interface ScrollHost {
  ref: AnimatedRef<Animated.ScrollView>;
  offset: SharedValue<number>;
  contentHeight: SharedValue<number>;
}

export const ScrollHostContext = createContext<ScrollHost | null>(null);

export function useScrollHost() {
  return useContext(ScrollHostContext);
}
