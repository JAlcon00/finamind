import {
  DASHBOARD_CARDS,
  DEFAULT_LAYOUT,
  DEFAULT_SIZES,
  dragOrder,
  moveCard,
  nextSize,
  normalizeLayout,
  packWidgets,
  placementOf,
  reorderWidgets,
  resizeWidget,
  sizeFromSpan,
  toggleCard,
  visualOrder,
  type WidgetSize,
} from '../widgets';

const grid = (keys: string[], sizes: Record<string, WidgetSize>) => packWidgets(keys, sizes).placements.map((p) => `${p.key}@${p.row},${p.col} ${p.w}x${p.h}`);

describe('FM-28 cuadrícula de widgets', () => {
  it('acomoda pequeños en pares y medianos/grandes a lo ancho', () => {
    expect(grid(['a', 'b', 'c', 'd'], { a: 's', b: 's', c: 'm', d: 'l' })).toEqual(['a@0,0 1x1', 'b@0,1 1x1', 'c@1,0 2x1', 'd@2,0 2x2']);
    expect(packWidgets(['a', 'b', 'c', 'd'], { a: 's', b: 's', c: 'm', d: 'l' }).rows).toBe(4);
  });

  it('llena los huecos como Lego: un pequeño posterior sube junto al pequeño solo', () => {
    expect(grid(['a', 'b', 'c'], { a: 's', b: 'l', c: 's' })).toEqual(['a@0,0 1x1', 'b@1,0 2x2', 'c@0,1 1x1']);
    expect(visualOrder(['a', 'b', 'c'], { a: 's', b: 'l', c: 's' })).toEqual(['a', 'c', 'b']);
  });

  it('usa pequeño si no conoce el tamaño y nunca rebasa las columnas', () => {
    expect(grid(['x'], {})).toEqual(['x@0,0 1x1']);
    expect(grid(['a'], { a: 'm' }).length).toBe(1);
    expect(packWidgets(['a'], { a: 'l' }, 1).placements[0]).toEqual({ key: 'a', col: 0, row: 0, w: 1, h: 2 });
    expect(packWidgets([], {}).rows).toBe(0);
  });

  it('el orden visual reproduce la misma cuadrícula', () => {
    const sizes: WidgetSize[] = ['s', 'm', 'l'];
    for (let seed = 0; seed < 200; seed++) {
      const keys = Array.from({ length: 7 }, (_, i) => `k${i}`);
      const map: Record<string, WidgetSize> = {};
      keys.forEach((k, i) => (map[k] = sizes[(seed * 7 + i * i + (seed >> i)) % 3]));
      const before = packWidgets(keys, map).placements;
      const after = packWidgets(visualOrder(keys, map), map).placements;
      for (const p of before) expect(after.find((q) => q.key === p.key)).toEqual(p);
    }
  });

  it('encuentra un widget dentro del acomodo', () => {
    const packing = packWidgets(['a'], { a: 's' });
    expect(placementOf(packing, 'a')?.col).toBe(0);
    expect(placementOf(packing, 'z')).toBeNull();
  });

  it('al arrastrar lleva el widget al lugar más cercano al dedo', () => {
    const sizes: Record<string, WidgetSize> = { a: 's', b: 's', c: 'm' };
    // c (mediano en la fila 1) arrastrado hasta arriba
    expect(dragOrder(['a', 'b', 'c'], sizes, 'c', 1, 0.5)).toEqual(['c', 'a', 'b']);
    // a (arriba a la izquierda) arrastrado a la derecha
    expect(dragOrder(['a', 'b', 'c'], sizes, 'a', 1.5, 0.5)).toEqual(['b', 'a', 'c']);
    // sin moverse lo suficiente se queda donde estaba
    expect(dragOrder(['a', 'b', 'c'], sizes, 'a', 0.7, 0.5)).toEqual(['a', 'b', 'c']);
    // un widget que no está no cambia nada
    expect(dragOrder(['a', 'b'], sizes, 'z', 0, 0)).toEqual(['a', 'b']);
  });

  it('estirar o encoger desde la esquina elige el tamaño', () => {
    expect(sizeFromSpan(1, 1)).toBe('s');
    expect(sizeFromSpan(1.6, 1.2)).toBe('m');
    expect(sizeFromSpan(1, 1.6)).toBe('l');
    expect(nextSize('s')).toBe('m');
    expect(nextSize('m')).toBe('l');
    expect(nextSize('l')).toBe('s');
  });
});

describe('FM-28 layout guardado', () => {
  it('el layout por defecto ya está en orden visual y trae todos los widgets', () => {
    expect([...DEFAULT_LAYOUT.order].sort()).toEqual([...DASHBOARD_CARDS].sort());
    expect(visualOrder(DEFAULT_LAYOUT.order, DEFAULT_LAYOUT.sizes)).toEqual(DEFAULT_LAYOUT.order);
  });

  it('normaliza layouts viejos (sin tamaños) y valores raros', () => {
    expect(normalizeLayout(undefined)).toEqual({ order: [...DASHBOARD_CARDS], hidden: [], sizes: DEFAULT_SIZES });
    const l = normalizeLayout({
      order: ['donut', 'xx' as never, 'donut', 'kpis'],
      hidden: ['trend', 'yy' as never],
      sizes: { kpis: 'l', health: 'gigante' as never } as never,
    });
    // El reparto de tu pago y la racha (nuevos) llegan hasta arriba; lo demás que faltaba, al final.
    expect(l.order.slice(0, 3)).toEqual(['paycheck', 'streak', 'donut']);
    expect(l.order).toHaveLength(DASHBOARD_CARDS.length);
    expect(l.hidden).toEqual(['trend']);
    expect(l.sizes.kpis).toBe('l');
    expect(l.sizes.health).toBe(DEFAULT_SIZES.health);
  });

  it('guarda el orden de un arrastre sin perder ocultos ni widgets', () => {
    const base = toggleCard(DEFAULT_LAYOUT, 'accounts');
    const next = reorderWidgets(base, ['donut', 'zz', 'kpis']);
    expect(next.order[0]).toBe('donut');
    expect(next.order.at(-1)).toBe('accounts');
    expect(next.order).toHaveLength(DASHBOARD_CARDS.length);
  });

  it('mueve entre los visibles sin salirse', () => {
    const first = DEFAULT_LAYOUT.order[0];
    expect(moveCard(DEFAULT_LAYOUT, first, -1)).toBe(DEFAULT_LAYOUT);
    expect(moveCard(toggleCard(DEFAULT_LAYOUT, 'kpis'), 'kpis', 1).hidden).toEqual(['kpis']);
    const moved = moveCard(DEFAULT_LAYOUT, 'donut', -99);
    expect(moved.order[0]).toBe('donut');
  });

  it('cambia de tamaño y reacomoda', () => {
    expect(resizeWidget(DEFAULT_LAYOUT, 'kpis', DEFAULT_LAYOUT.sizes.kpis)).toBe(DEFAULT_LAYOUT);
    const big = resizeWidget(DEFAULT_LAYOUT, 'health', 'l');
    expect(big.sizes.health).toBe('l');
    expect(visualOrder(big.order, big.sizes)).toEqual(big.order);
  });

  it('quita y vuelve a poner un widget al final de los visibles', () => {
    const hidden = toggleCard(DEFAULT_LAYOUT, 'kpis');
    expect(hidden.hidden).toEqual(['kpis']);
    expect(hidden.order.at(-1)).toBe('kpis');
    const both = toggleCard(hidden, 'trend');
    const back = toggleCard(both, 'kpis');
    expect(back.hidden).toEqual(['trend']);
    expect(back.order.at(-1)).toBe('trend');
    expect(back.order.at(-2)).toBe('kpis');
  });
});
