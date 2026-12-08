import {
  CARD_ASPECT_RATIO,
  CARD_DESIGNS,
  cardDesign,
  cardLookFromInput,
  nextDesignKey,
  cardSpokenLabel,
  cleanCardLabel,
  cleanLast4,
  contrastRatio,
  LABEL_MAX,
  maskedNumber,
  networkLabel,
  worstContrast,
} from '../card-design';

describe('Tarjetas como tarjetas físicas', () => {
  it('usa la proporción ISO ID-1 (85.6 × 54 mm)', () => {
    expect(CARD_ASPECT_RATIO).toBeCloseTo(1.586, 3);
  });

  it('cada diseño tiene texto con contraste AA (≥4.5:1) en todo su degradado', () => {
    for (const d of CARD_DESIGNS) {
      expect(worstContrast(d, d.ink)).toBeGreaterThanOrEqual(4.5);
      expect(worstContrast(d, d.ink2)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('las claves de diseño son únicas', () => {
    expect(new Set(CARD_DESIGNS.map((d) => d.key)).size).toBe(CARD_DESIGNS.length);
  });

  it('respeta el diseño elegido', () => {
    expect(cardDesign('x', 'oro').key).toBe('oro');
  });

  it('sin diseño (tarjetas anteriores) asigna uno estable según el id', () => {
    const a = cardDesign('tarjeta-1');
    expect(cardDesign('tarjeta-1', null)).toBe(a);
    expect(cardDesign('tarjeta-1', 'no-existe')).toBe(a);
    const keys = new Set(Array.from({ length: 40 }, (_, i) => cardDesign(`id-${i}`).key));
    expect(keys.size).toBeGreaterThan(3);
  });

  it('enmascara los últimos 4 dígitos como en el plástico', () => {
    expect(maskedNumber('1234')).toBe('•••• 1234');
    expect(maskedNumber('12')).toBeUndefined();
    expect(maskedNumber(undefined)).toBeUndefined();
    expect(maskedNumber(null)).toBeUndefined();
  });

  it('limpia lo capturado en últimos 4 y en la etiqueta', () => {
    expect(cleanLast4('12-34 56')).toBe('1234');
    expect(cleanCardLabel('  Gastos   de casa ')).toBe('Gastos de casa');
    expect(cleanCardLabel('   ')).toBeUndefined();
    expect(cleanCardLabel('x'.repeat(40))).toHaveLength(LABEL_MAX);
  });

  it('nombra la red como texto', () => {
    expect(networkLabel('amex')).toBe('American Express');
    expect(networkLabel(undefined)).toBeUndefined();
  });

  it('VoiceOver lee la tarjeta completa en una frase', () => {
    expect(cardSpokenLabel({ kind: 'credit', name: 'BBVA Azul', label: 'Nómina', last4: '1234', network: 'visa' })).toBe(
      'Tarjeta de crédito BBVA Azul, etiqueta Nómina, terminación 1 2 3 4, Visa',
    );
    expect(cardSpokenLabel({ kind: 'debit', name: 'Nu', network: 'other' })).toBe('Tarjeta de débito Nu');
  });

  it('calcula el contraste WCAG', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it('convierte lo capturado en apariencia guardable', () => {
    expect(cardLookFromInput({ label: ' Nómina ', last4: '12a34', network: 'visa', design: 'oro' })).toEqual({ label: 'Nómina', last4: '1234', network: 'visa', design: 'oro' });
    expect(cardLookFromInput({ label: '', last4: '12' })).toEqual({ label: undefined, last4: undefined, network: undefined, design: undefined });
  });

  it('sugiere diseños distintos para cada tarjeta nueva', () => {
    expect(nextDesignKey(0)).toBe(CARD_DESIGNS[0].key);
    expect(nextDesignKey(1)).not.toBe(nextDesignKey(0));
    expect(nextDesignKey(CARD_DESIGNS.length)).toBe(CARD_DESIGNS[0].key);
  });
});
