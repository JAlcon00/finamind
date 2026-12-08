import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { duration } from '@/theme/motion';

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Cuenta de un valor al siguiente (en centavos enteros) para que el cambio de un monto se note.
 * Con "Reducir movimiento" salta directo al valor final.
 */
export function useCountUp(target: number, ms: number = duration.expressive): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);
  const from = useRef(value);
  useEffect(() => {
    if (reduced) {
      from.current = target;
      return;
    }
    const start = from.current;
    const t0 = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - t0) / ms);
      const v = Math.round(start + (target - start) * easeOut(t));
      from.current = v;
      setValue(v);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms, reduced]);
  return reduced ? target : value;
}
