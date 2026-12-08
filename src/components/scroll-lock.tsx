import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

/** Mientras arrastras una fila, la pantalla no debe desplazarse (FM-26). */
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
