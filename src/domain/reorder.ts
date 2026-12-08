/**
 * Reordenar arrastrando (FM-27). Funciones puras que también corren en el hilo de UI
 * (por eso llevan la directiva 'worklet'; en pruebas y en JS normal es solo un string).
 */

/** Mueve el elemento `from` a la posición `to` sin mutar la lista. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  'worklet';
  const next = list.slice();
  if (from < 0 || from >= list.length) return next;
  const target = Math.min(list.length - 1, Math.max(0, to));
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item);
  return next;
}

/** Posición vertical de cada fila, apiladas con `gap` entre ellas. */
export function slotTops(heights: readonly number[], gap: number): number[] {
  'worklet';
  const tops: number[] = [];
  let y = 0;
  for (const h of heights) {
    tops.push(y);
    y += h + gap;
  }
  return tops;
}

/** Alto total de la pila (sin hueco al final). */
export function stackHeight(heights: readonly number[], gap: number): number {
  'worklet';
  if (!heights.length) return 0;
  return heights.reduce((a, h) => a + h, 0) + gap * (heights.length - 1);
}

/**
 * Dónde caería la fila `from` si se arrastra `dy` puntos: cuenta cuántas de las otras filas
 * tienen su centro por encima del centro de la fila arrastrada.
 */
export function dropIndex(heights: readonly number[], from: number, dy: number, gap: number): number {
  'worklet';
  const tops = slotTops(heights, gap);
  const center = tops[from] + dy + heights[from] / 2;
  let index = 0;
  for (let k = 0; k < heights.length; k++) {
    if (k !== from && tops[k] + heights[k] / 2 < center) index++;
  }
  return index;
}
