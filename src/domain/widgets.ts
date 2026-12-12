/**
 * FM-28: Inicio como cuadrícula de widgets al estilo de iOS.
 *
 * Cada tarjeta del dashboard es un widget de tamaño pequeño (1×1), mediano (2×1) o grande (2×2)
 * en una cuadrícula de 2 columnas. Los widgets se acomodan como bloques de Lego: cada uno ocupa
 * el primer hueco libre (de arriba abajo, de izquierda a derecha) donde cabe, así nunca quedan
 * huecos que se puedan llenar.
 *
 * Funciones puras que también corren en el hilo de UI mientras arrastras (directiva 'worklet').
 */

export const DASHBOARD_CARDS = ['paycheck', 'kpis', 'statement', 'streak', 'health', 'buckets', 'goals', 'trend', 'upcoming', 'cards', 'donut', 'accounts'] as const;
export type DashboardCardKey = (typeof DASHBOARD_CARDS)[number];

export const WIDGET_SIZES = ['s', 'm', 'l'] as const;
export type WidgetSize = (typeof WIDGET_SIZES)[number];

export const GRID_COLUMNS = 2;

/** Celdas que ocupa cada tamaño: ancho × alto. */
export const WIDGET_SPAN: Record<WidgetSize, { w: number; h: number }> = {
  s: { w: 1, h: 1 },
  m: { w: 2, h: 1 },
  l: { w: 2, h: 2 },
};

export const WIDGET_SIZE_LABEL: Record<WidgetSize, string> = { s: 'pequeño', m: 'mediano', l: 'grande' };

/** Tamaño con el que llega cada widget la primera vez. */
export const DEFAULT_SIZES: Record<DashboardCardKey, WidgetSize> = {
  paycheck: 'm',
  kpis: 'm',
  statement: 'm',
  health: 's',
  upcoming: 's',
  buckets: 'l',
  goals: 'm',
  trend: 'm',
  cards: 'm',
  donut: 'l',
  accounts: 's',
  streak: 's',
};

export interface WidgetPlacement {
  key: string;
  col: number;
  row: number;
  w: number;
  h: number;
}

export interface GridPacking {
  placements: WidgetPlacement[];
  rows: number;
}

function fits(used: boolean[][], row: number, col: number, w: number, h: number): boolean {
  'worklet';
  for (let r = row; r < row + h; r++) {
    for (let c = col; c < col + w; c++) if (used[r]?.[c]) return false;
  }
  return true;
}

function firstFit(used: boolean[][], w: number, h: number, columns: number): { row: number; col: number } {
  'worklet';
  for (let row = 0; ; row++) {
    for (let col = 0; col + w <= columns; col++) if (fits(used, row, col, w, h)) return { row, col };
  }
}

/** Acomoda los widgets en orden: cada uno en el primer hueco donde cabe. */
export function packWidgets(keys: readonly string[], sizes: Readonly<Record<string, WidgetSize>>, cols?: number): GridPacking {
  'worklet';
  const columns = cols ?? GRID_COLUMNS;
  const used: boolean[][] = [];
  const placements: WidgetPlacement[] = [];
  let rows = 0;
  for (const key of keys) {
    const span = WIDGET_SPAN[sizes[key] ?? 's'];
    const w = Math.min(span.w, columns);
    const { row, col } = firstFit(used, w, span.h, columns);
    for (let r = row; r < row + span.h; r++) {
      used[r] = used[r] ?? [];
      for (let c = col; c < col + w; c++) used[r][c] = true;
    }
    placements.push({ key, col, row, w, h: span.h });
    rows = Math.max(rows, row + span.h);
  }
  return { placements, rows };
}

/** Lugar de un widget dentro del acomodo (o null si no está). */
export function placementOf(packing: GridPacking, key: string): WidgetPlacement | null {
  'worklet';
  return packing.placements.find((p) => p.key === key) ?? null;
}

/**
 * Orden en que se ven los widgets (fila por fila, de izquierda a derecha). Es el orden que se guarda
 * y el que lee VoiceOver; acomodarlo de nuevo da exactamente la misma cuadrícula.
 */
export function visualOrder(keys: readonly string[], sizes: Readonly<Record<string, WidgetSize>>, columns?: number): string[] {
  'worklet';
  return packWidgets(keys, sizes, columns)
    .placements.slice()
    .sort((a, b) => a.row - b.row || a.col - b.col)
    .map((p) => p.key);
}

/**
 * Mientras arrastras: prueba el widget en cada posición del orden y se queda con la que deja su centro
 * más cerca del dedo. `x` y `y` están en celdas (1 = ancho de una celda más el espacio entre celdas).
 * Solo cambia si la nueva posición queda claramente más cerca, para que no tiemble entre dos lugares.
 */
export function dragOrder(current: readonly string[], sizes: Readonly<Record<string, WidgetSize>>, dragged: string, x: number, y: number, columns?: number): string[] {
  'worklet';
  if (!current.includes(dragged)) return current.slice();
  const distance = (order: readonly string[]) => {
    const p = placementOf(packWidgets(order, sizes, columns), dragged) as WidgetPlacement;
    return Math.hypot(p.col + p.w / 2 - x, p.row + p.h / 2 - y);
  };
  const others = current.filter((k) => k !== dragged);
  let best: string[] = current.slice();
  let bestDistance = distance(current) - 0.25;
  for (let i = 0; i <= others.length; i++) {
    const candidate = [...others.slice(0, i), dragged, ...others.slice(i)];
    const d = distance(candidate);
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * Tamaño al estirar o encoger desde la esquina: `w` y `h` son las celdas que cubre el arrastre.
 * Si baja más de media celda es grande; si se ensancha más de media celda es mediano.
 */
export function sizeFromSpan(w: number, h: number): WidgetSize {
  'worklet';
  if (h >= 1.5) return 'l';
  if (w >= 1.5) return 'm';
  return 's';
}

/** Al tocar la esquina: pequeño → mediano → grande → pequeño. */
export function nextSize(size: WidgetSize): WidgetSize {
  return WIDGET_SIZES[(WIDGET_SIZES.indexOf(size) + 1) % WIDGET_SIZES.length];
}

// ----- Layout guardado -----

export interface DashboardLayout {
  /** Orden de todos los widgets; los visibles van en el orden en que se ven. */
  order: DashboardCardKey[];
  hidden: DashboardCardKey[];
  sizes: Record<DashboardCardKey, WidgetSize>;
}

function visibleOf(layout: DashboardLayout): DashboardCardKey[] {
  return layout.order.filter((k) => !layout.hidden.includes(k));
}

/** Deja los visibles en el orden en que se ven y los ocultos al final. */
function settle(layout: DashboardLayout, visible: readonly DashboardCardKey[] = visibleOf(layout)): DashboardLayout {
  const order = visualOrder(visible, layout.sizes) as DashboardCardKey[];
  return { ...layout, order: [...order, ...layout.order.filter((k) => !order.includes(k))] };
}

export const DEFAULT_LAYOUT: DashboardLayout = settle({ order: [...DASHBOARD_CARDS], hidden: [], sizes: { ...DEFAULT_SIZES } });

function isSize(v: unknown): v is WidgetSize {
  return typeof v === 'string' && (WIDGET_SIZES as readonly string[]).includes(v);
}

/** Widgets nuevos tan importantes que llegan hasta arriba de un Inicio ya acomodado. */
const NEW_ON_TOP: readonly DashboardCardKey[] = ['paycheck', 'streak'];

/**
 * Normaliza un layout guardado (también los de versiones anteriores, que no tenían tamaños):
 * quita claves desconocidas, agrega al final los widgets nuevos y completa tamaños.
 */
export function normalizeLayout(saved: Partial<DashboardLayout> | undefined): DashboardLayout {
  const known = new Set<string>(DASHBOARD_CARDS);
  const order = (saved?.order ?? []).filter((k, i, a) => known.has(k) && a.indexOf(k) === i);
  const missing = DASHBOARD_CARDS.filter((k) => !order.includes(k));
  // FM-38: el reparto de tu pago aparece arriba también a quien ya tenía Inicio acomodado.
  const top = order.length ? missing.filter((k) => NEW_ON_TOP.includes(k)) : [];
  order.unshift(...top);
  order.push(...missing.filter((k) => !top.includes(k)));
  const sizes = { ...DEFAULT_SIZES };
  for (const k of DASHBOARD_CARDS) {
    const s = saved?.sizes?.[k];
    if (isSize(s)) sizes[k] = s;
  }
  return { order, hidden: (saved?.hidden ?? []).filter((k) => known.has(k)), sizes };
}

/** Guarda el orden que dejó un arrastre (solo trae los visibles). */
export function reorderWidgets(layout: DashboardLayout, visible: readonly string[]): DashboardLayout {
  const known = visibleOf(layout);
  const next = visible.filter((k): k is DashboardCardKey => known.includes(k as DashboardCardKey));
  for (const k of known) if (!next.includes(k)) next.push(k);
  return settle(layout, next);
}

/** Mueve un widget `delta` lugares entre los visibles (acciones de VoiceOver "Mover antes/después"). */
export function moveCard(layout: DashboardLayout, key: DashboardCardKey, delta: number): DashboardLayout {
  const visible = visibleOf(layout);
  const from = visible.indexOf(key);
  const to = Math.min(visible.length - 1, Math.max(0, from + delta));
  if (from < 0 || from === to) return layout;
  visible.splice(to, 0, ...visible.splice(from, 1));
  return settle(layout, visible);
}

export function resizeWidget(layout: DashboardLayout, key: DashboardCardKey, size: WidgetSize): DashboardLayout {
  if (layout.sizes[key] === size) return layout;
  return settle({ ...layout, sizes: { ...layout.sizes, [key]: size } });
}

/** Quita o vuelve a poner un widget. Al volver aparece al final de la cuadrícula. */
export function toggleCard(layout: DashboardLayout, key: DashboardCardKey): DashboardLayout {
  if (layout.hidden.includes(key)) {
    const order = [...layout.order.filter((k) => k !== key)];
    const hidden = layout.hidden.filter((k) => k !== key);
    const lastVisible = order.findLastIndex((k) => !hidden.includes(k));
    order.splice(lastVisible + 1, 0, key);
    return settle({ ...layout, order, hidden });
  }
  return settle({ ...layout, hidden: [...layout.hidden, key] });
}
