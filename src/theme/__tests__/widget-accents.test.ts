import { contrastRatio, DASHBOARD_CARDS } from '@/domain';

import { widgetAccent, widgetAccents, withAlpha } from '../colors';

describe('colores de los widgets de Inicio', () => {
  it('cada widget tiene su color', () => {
    expect(DASHBOARD_CARDS.filter((k) => !widgetAccents[k])).toEqual([]);
  });

  it('el ícono blanco se distingue en todo el degradado de su ficha (≥3:1)', () => {
    const weak = DASHBOARD_CARDS.flatMap((k) =>
      widgetAccent(k)
        .filter((c) => contrastRatio('#FFFFFF', c) < 3)
        .map((c) => `${k} ${c}`),
    );
    expect(weak).toEqual([]);
  });

  it('un widget desconocido usa el verde de enlaces', () => {
    expect(widgetAccent('nuevo')).toEqual(['#15803D', '#15803D']);
  });

  it('agrega transparencia a un color', () => {
    expect(withAlpha('#064E3B', 0)).toBe('#064E3B00');
    expect(withAlpha('#064E3B', 1)).toBe('#064E3Bff');
    expect(withAlpha('#064E3B', 2)).toBe('#064E3Bff');
  });
});
