import { contrastRatio } from '@/domain';

import { hero } from '../colors';
import tokens from '../tokens.json';

/** Parejas de la identidad FinaMind (docs/IDENTIDAD.md): texto ≥4.5:1 en claro y en oscuro. */
describe('contraste de la identidad FinaMind', () => {
  const modes = ['light', 'dark'] as const;

  it.each(modes)('texto principal y secundario sobre fondo y tarjeta (%s)', (m) => {
    const t = tokens[m];
    for (const bg of [t.canvas, t.card]) {
      expect(contrastRatio(t.ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.ink2, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(modes)('enlaces sobre fondo, tarjeta y realce de marca (%s)', (m) => {
    const t = tokens[m];
    for (const bg of [t.canvas, t.card, t.brandSoft]) expect(contrastRatio(t.link, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(modes)('texto tinta sobre el botón lima (%s)', (m) => {
    expect(contrastRatio(tokens[m].onBrand, tokens[m].brand)).toBeGreaterThanOrEqual(4.5);
  });

  it('el lima nunca es texto sobre claro: para eso está limeText', () => {
    expect(contrastRatio(tokens.light.brand, tokens.light.card)).toBeLessThan(3);
    expect(contrastRatio(tokens.light.limeText, tokens.light.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens.dark.limeText, tokens.dark.card)).toBeGreaterThanOrEqual(4.5);
  });

  it('Puedes gastar hoy: monto blanco y etiqueta lima en todo el degradado', () => {
    for (const bg of [hero.from, hero.to]) {
      expect(contrastRatio('#FFFFFF', bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(hero.label, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('los apartados se distinguen por claridad: Pagos fijos, Ahorro y Para gastar de oscuro a claro', () => {
    const b = tokens.buckets.light;
    const vsWhite = (c: string) => contrastRatio(c, '#FFFFFF');
    expect(vsWhite(b.fixed[1])).toBeGreaterThan(vsWhite(b.savings[1]));
    expect(vsWhite(b.savings[1])).toBeGreaterThan(vsWhite(b.free[1]));
  });
});
