import { CATEGORY_ICONS, DEFAULT_CATEGORIES, HEALTH_LEVELS } from '@/domain';

import { FALLBACK_ICON, ICONS, isIconName, platformSymbol, toIconName } from '../icons';

describe('set estándar de íconos', () => {
  it('cubre todos los íconos que se guardan en la base', () => {
    const stored = [...CATEGORY_ICONS, ...DEFAULT_CATEGORIES.map((c) => c.icon), ...HEALTH_LEVELS.map((l) => l.icon)];
    expect(stored.filter((n) => !isIconName(n))).toEqual([]);
  });

  it('usa un ícono neutro para nombres desconocidos o vacíos', () => {
    expect(toIconName('cart.fill')).toBe('cart.fill');
    expect(toIconName('💰')).toBe(FALLBACK_ICON);
    expect(toIconName(null)).toBe(FALLBACK_ICON);
  });

  it('da el nombre de Material Symbols en Android y web', () => {
    expect(platformSymbol('creditcard.fill')).toEqual({ ios: 'creditcard.fill', android: 'credit_card', web: 'credit_card' });
  });

  it('no contiene emojis', () => {
    const all = Object.entries(ICONS).flat().join(' ');
    expect(all).toMatch(/^[a-z0-9._ ]+$/);
  });
});
